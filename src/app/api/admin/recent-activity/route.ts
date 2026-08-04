import { NextRequest, NextResponse } from 'next/server';
import { adminViemClient, withTimeout } from '@/lib/adminViemClient';
import { parseAbiItem, type Log, type GetLogsReturnType } from 'viem';
import SBTContract from '@/contracts/SBT.json';
import AirdropContract from '@/contracts/Airdrop.json';
import { requireAdminAuth } from '@/lib/adminAuth';

/**
 * Contract deployment block numbers on Avalanche Fuji
 * Source: Binary search via eth_getCode (scripts/find-deployment-blocks.mjs)
 * - ProofOfHumanSBT (0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0): Block 57145820 (exact)
 * - Airdrop (0x3816AD33284635daEeE9A461aa9f1369fA2F492F): Block 57145823 (exact)
 * 
 * Using the earlier block (SBT deployment) as safe starting point for both contracts
 * This creates a ~95K block scan range instead of 57M (99.83% reduction)
 */
const DEPLOYMENT_BLOCK = 57145820n;

/**
 * Block range chunk size for getLogs queries
 * CONFIRMED HARD LIMIT: Avalanche Fuji public RPC enforces 2048 blocks maximum
 * Error if exceeded: "requested too many blocks from X to Y, maximum is set to 2048"
 */
const CHUNK_SIZE = 2048n;

/**
 * Number of chunks to fetch in parallel per batch
 * REDUCED from 10 to 5 to avoid overwhelming public RPC with concurrent requests
 * With ~186 chunks total (380K blocks ÷ 2048), this means ~37 batches
 */
const PARALLEL_BATCH_SIZE = 5;

/**
 * Cache configuration for stale-while-revalidate pattern
 * - Fresh TTL: Data is considered fresh for 60 seconds
 * - Stale TTL: After 60s, serve stale data while refreshing in background
 * - Max stale age: Serve stale data up to 10 minutes old while refreshing
 */
const CACHE_FRESH_TTL_MS = 60_000; // 60 seconds
const CACHE_MAX_STALE_MS = 600_000; // 10 minutes

/**
 * Total operation timeout for fetching fresh activity
 * Prevents endpoint from hanging indefinitely if RPC is unresponsive
 * Set to 2 minutes to accommodate ~186 chunks across ~37 batches
 */
const TOTAL_FETCH_TIMEOUT_MS = 120_000; // 2 minutes

/**
 * Activity event type
 */
interface ActivityEvent {
  type: 'mint' | 'claim';
  walletAddress: string;
  truncatedAddress: string;
  txHash: string;
  blockNumber: number;
  timestamp: string;
}

/**
 * In-memory cache for activity with stale-while-revalidate support
 */
interface CachedActivity {
  data: {
    activity: ActivityEvent[];
    timestamp: string;
  };
  freshUntil: number;   // Time when data becomes stale
  staleUntil: number;   // Time when stale data expires completely
  fetchedAt: number;    // When this data was originally fetched
}

let activityCache: CachedActivity | null = null;
let isRefreshing = false; // Prevents duplicate concurrent background refreshes

/**
 * Truncates an Ethereum address to format: 0x1234...abcd
 */
function truncateAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Fetches event logs in chunks with controlled parallelism
 * Processes chunks in batches to balance speed and RPC provider load
 */
async function fetchLogsInChunks(
  address: `0x${string}`,
  eventSignature: string,
  fromBlock: bigint,
  toBlock: bigint
): Promise<Log[]> {
  // Generate all chunk ranges upfront
  const chunkRanges: Array<{ from: bigint; to: bigint }> = [];
  let currentFrom = fromBlock;

  while (currentFrom <= toBlock) {
    const currentTo = currentFrom + CHUNK_SIZE - 1n > toBlock 
      ? toBlock 
      : currentFrom + CHUNK_SIZE - 1n;

    chunkRanges.push({ from: currentFrom, to: currentTo });
    currentFrom = currentTo + 1n;

    if (currentTo >= toBlock) break;
  }

  console.log(`   📊 Total chunks: ${chunkRanges.length}, fetching in batches of ${PARALLEL_BATCH_SIZE}`);

  // Fetch chunks in parallel batches
  const allLogs: Log[] = [];
  
  for (let i = 0; i < chunkRanges.length; i += PARALLEL_BATCH_SIZE) {
    const batch = chunkRanges.slice(i, i + PARALLEL_BATCH_SIZE);
    
    // Fetch this batch in parallel
    const batchPromises = batch.map(({ from, to }) =>
      adminViemClient.getLogs({
        address,
        event: parseAbiItem(eventSignature) as any,
        fromBlock: from,
        toBlock: to,
      })
    );

    const batchResults = await Promise.all(batchPromises);
    
    // Aggregate logs from this batch
    for (const logs of batchResults) {
      allLogs.push(...logs);
    }

    console.log(`   ✓ Batch ${Math.floor(i / PARALLEL_BATCH_SIZE) + 1}/${Math.ceil(chunkRanges.length / PARALLEL_BATCH_SIZE)} complete (${allLogs.length} events so far)`);
  }

  return allLogs;
}

/**
 * Fetches fresh activity data from blockchain and updates cache
 * Used for both initial load and background refresh
 */
async function fetchFreshActivity(): Promise<{
  activity: ActivityEvent[];
  timestamp: string;
}> {
  console.log('🔍 Fetching fresh recent activity...');

  // Get current block number
  const latestBlock = await adminViemClient.getBlockNumber();

  // Fetch SBT minted events (chunked)
  const sbtMintedLogs = await fetchLogsInChunks(
    SBTContract.address as `0x${string}`,
    'event SBTMinted(address indexed recipient, uint256 indexed tokenId, string metadataURI)',
    DEPLOYMENT_BLOCK,
    latestBlock
  );

  // Fetch airdrop claimed events (chunked)
  const airdropClaimedLogs = await fetchLogsInChunks(
    AirdropContract.address as `0x${string}`,
    'event AirdropClaimed(address indexed claimant, uint256 amount)',
    DEPLOYMENT_BLOCK,
    latestBlock
  );

  // Process mint events
  const mintEvents: Array<ActivityEvent & { rawBlockNumber: bigint }> = sbtMintedLogs.map(log => {
    const typedLog = log as any;
    return {
      type: 'mint' as const,
      walletAddress: typedLog.args.recipient as string,
      truncatedAddress: truncateAddress(typedLog.args.recipient as string),
      txHash: log.transactionHash || '',
      blockNumber: Number(log.blockNumber),
      rawBlockNumber: log.blockNumber || 0n,
      timestamp: '', // Will be filled after fetching block timestamps
    };
  });

  // Process claim events
  const claimEvents: Array<ActivityEvent & { rawBlockNumber: bigint }> = airdropClaimedLogs.map(log => {
    const typedLog = log as any;
    return {
      type: 'claim' as const,
      walletAddress: typedLog.args.claimant as string,
      truncatedAddress: truncateAddress(typedLog.args.claimant as string),
      txHash: log.transactionHash || '',
      blockNumber: Number(log.blockNumber),
      rawBlockNumber: log.blockNumber || 0n,
      timestamp: '', // Will be filled after fetching block timestamps
    };
  });

  // Combine all events
  const allEvents = [...mintEvents, ...claimEvents];

  // Sort by block number descending (most recent first)
  allEvents.sort((a, b) => Number(b.rawBlockNumber - a.rawBlockNumber));

  // Take the most recent 10-20 events (let's use 20)
  const recentEvents = allEvents.slice(0, 20);

  // Fetch block timestamps for the recent events
  const uniqueBlockNumbers = [...new Set(recentEvents.map(e => e.rawBlockNumber))];
  
  const blockTimestamps = await Promise.all(
    uniqueBlockNumbers.map(async (blockNum) => {
      const block = await adminViemClient.getBlock({ blockNumber: blockNum });
      return {
        blockNumber: blockNum,
        timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
      };
    })
  );

  // Create a map for quick lookup
  const timestampMap = new Map(
    blockTimestamps.map(bt => [bt.blockNumber, bt.timestamp])
  );

  // Fill in timestamps
  const activity: ActivityEvent[] = recentEvents.map(event => ({
    type: event.type,
    walletAddress: event.walletAddress,
    truncatedAddress: event.truncatedAddress,
    txHash: event.txHash,
    blockNumber: event.blockNumber,
    timestamp: timestampMap.get(event.rawBlockNumber) || new Date().toISOString(),
  }));

  console.log(`✅ Activity fetched: ${activity.length} recent events (${mintEvents.length} mints, ${claimEvents.length} claims)`);

  return {
    activity,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Background refresh: updates cache without blocking the response
 * Only one refresh runs at a time (protected by isRefreshing flag)
 */
async function refreshCacheInBackground(): Promise<void> {
  if (isRefreshing) {
    console.log('⏭️  Background refresh already in progress, skipping');
    return;
  }

  isRefreshing = true;
  console.log('🔄 Starting background cache refresh...');

  try {
    const freshData = await fetchFreshActivity();
    const now = Date.now();

    activityCache = {
      data: freshData,
      freshUntil: now + CACHE_FRESH_TTL_MS,
      staleUntil: now + CACHE_MAX_STALE_MS,
      fetchedAt: now,
    };

    console.log('✅ Background refresh complete, cache updated');
  } catch (error) {
    console.error('❌ Background refresh failed:', error);
    // Keep existing stale cache on error
  } finally {
    isRefreshing = false;
  }
}

/**
 * GET /api/admin/recent-activity
 * 
 * Fetches the most recent 10-20 on-chain events (SBTMinted and AirdropClaimed)
 * sorted newest first.
 * 
 * Returns:
 * - activity: Array of events with type, wallet, tx hash, block number, timestamp
 * - timestamp: When this data was fetched
 * 
 * OPTIMIZATIONS:
 * - Starts from exact deployment block (99.83% scan reduction)
 * - Chunks: 2048 blocks per request (RPC hard limit), 10 concurrent (~47 chunks in ~5 batches)
 * - Stale-while-revalidate: Instant responses after first load, background refresh
 * 
 * SECURITY: 
 * - Requires admin authentication (signature-based session)
 * - Uses read-only client with no private key access
 */
export async function GET(request: NextRequest) {
  // Check admin authentication
  const authError = requireAdminAuth(request);
  if (authError) {
    return authError;
  }

  try {
    const now = Date.now();

    // Case 1: Fresh cache exists - return immediately
    if (activityCache && activityCache.freshUntil > now) {
      console.log('📦 Returning fresh cached activity');
      return NextResponse.json(activityCache.data);
    }

    // Case 2: Stale cache exists - return stale data + trigger background refresh
    if (activityCache && activityCache.staleUntil > now) {
      console.log('📦 Returning stale activity (triggering background refresh)');
      
      // Trigger background refresh asynchronously (don't await)
      refreshCacheInBackground().catch(err => 
        console.error('Background refresh error:', err)
      );

      return NextResponse.json(activityCache.data);
    }

    // Case 3: No cache or completely expired - must fetch fresh (blocking)
    console.log('❄️  Cold start: fetching initial activity (this will be slow)...');
    
    const freshData = await withTimeout(
      fetchFreshActivity(),
      TOTAL_FETCH_TIMEOUT_MS,
      'Fetch recent activity'
    );

    // Update cache
    activityCache = {
      data: freshData,
      freshUntil: now + CACHE_FRESH_TTL_MS,
      staleUntil: now + CACHE_MAX_STALE_MS,
      fetchedAt: now,
    };

    return NextResponse.json(freshData);

  } catch (error) {
    console.error('Error fetching recent activity:', error);

    // If we have stale cache even beyond staleUntil, return it with a warning
    if (activityCache) {
      console.warn('⚠️  Returning very stale cache due to error');
      return NextResponse.json(activityCache.data);
    }

    // Determine error type and return appropriate response
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    // Timeout errors
    if (errorMessage.includes('timed out')) {
      return NextResponse.json(
        { 
          error: 'RPC request timed out', 
          details: 'The blockchain RPC took too long to respond. The public Fuji RPC may be overloaded. Please try again in a few moments.',
          timestamp: new Date().toISOString(),
        },
        { status: 504 } // Gateway Timeout
      );
    }
    
    // RPC or network errors
    if (errorMessage.includes('fetch') || errorMessage.includes('network') || errorMessage.includes('RPC')) {
      return NextResponse.json(
        { 
          error: 'RPC connection failed', 
          details: errorMessage,
          timestamp: new Date().toISOString(),
        },
        { status: 503 } // Service Unavailable
      );
    }

    // Contract read errors
    if (errorMessage.includes('contract') || errorMessage.includes('execution reverted')) {
      return NextResponse.json(
        { 
          error: 'Contract read failed', 
          details: errorMessage,
          timestamp: new Date().toISOString(),
        },
        { status: 502 } // Bad Gateway
      );
    }

    // Generic error fallback
    return NextResponse.json(
      { 
        error: 'Failed to fetch recent activity', 
        details: errorMessage,
        timestamp: new Date().toISOString(),
      },
      { status: 500 } // Internal Server Error
    );
  }
}
