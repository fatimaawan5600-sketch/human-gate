import { NextRequest, NextResponse } from 'next/server';
import { adminViemClient, withTimeout } from '@/lib/adminViemClient';
import { parseAbiItem, type Log } from 'viem';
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
 * Total operation timeout for fetching fresh timeseries
 * Prevents endpoint from hanging indefinitely if RPC is unresponsive
 * Set to 2 minutes to accommodate ~186 chunks across ~37 batches
 */
const TOTAL_FETCH_TIMEOUT_MS = 120_000; // 2 minutes

/**
 * Timeseries data point
 */
interface TimeseriesPoint {
  date: string;
  mints: number;
  claims: number;
}

/**
 * In-memory cache for timeseries with stale-while-revalidate support
 */
interface CachedTimeseries {
  data: {
    timeseries: TimeseriesPoint[];
    timestamp: string;
  };
  freshUntil: number;   // Time when data becomes stale
  staleUntil: number;   // Time when stale data expires completely
  fetchedAt: number;    // When this data was originally fetched
}

let timeseriesCache: CachedTimeseries | null = null;
let isRefreshing = false; // Prevents duplicate concurrent background refreshes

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
 * Fetches fresh timeseries data from blockchain and updates cache
 * Used for both initial load and background refresh
 */
async function fetchFreshTimeseries(): Promise<{
  timeseries: TimeseriesPoint[];
  timestamp: string;
}> {
  console.log('🔍 Fetching fresh timeseries data...');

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

  // Get unique block numbers from all events
  const allBlockNumbers = new Set<bigint>();
  sbtMintedLogs.forEach(log => {
    if (log.blockNumber) allBlockNumbers.add(log.blockNumber);
  });
  airdropClaimedLogs.forEach(log => {
    if (log.blockNumber) allBlockNumbers.add(log.blockNumber);
  });

  // Fetch block timestamps for all blocks that have events
  const blockTimestamps = await Promise.all(
    Array.from(allBlockNumbers).map(async (blockNum) => {
      const block = await adminViemClient.getBlock({ blockNumber: blockNum });
      return {
        blockNumber: blockNum,
        timestamp: Number(block.timestamp) * 1000, // Convert to milliseconds
      };
    })
  );

  // Create a map for quick lookup
  const timestampMap = new Map(
    blockTimestamps.map(bt => [bt.blockNumber, bt.timestamp])
  );

  // Aggregate events by date
  const dateAggregates = new Map<string, { mints: number; claims: number }>();

  // Process mint events
  sbtMintedLogs.forEach(log => {
    if (!log.blockNumber) return;
    const timestamp = timestampMap.get(log.blockNumber);
    if (!timestamp) return;

    const date = new Date(timestamp).toISOString().split('T')[0]; // YYYY-MM-DD
    
    if (!dateAggregates.has(date)) {
      dateAggregates.set(date, { mints: 0, claims: 0 });
    }
    dateAggregates.get(date)!.mints++;
  });

  // Process claim events
  airdropClaimedLogs.forEach(log => {
    if (!log.blockNumber) return;
    const timestamp = timestampMap.get(log.blockNumber);
    if (!timestamp) return;

    const date = new Date(timestamp).toISOString().split('T')[0]; // YYYY-MM-DD
    
    if (!dateAggregates.has(date)) {
      dateAggregates.set(date, { mints: 0, claims: 0 });
    }
    dateAggregates.get(date)!.claims++;
  });

  // Convert to array and sort chronologically (oldest first)
  const timeseries: TimeseriesPoint[] = Array.from(dateAggregates.entries())
    .map(([date, counts]) => ({
      date,
      mints: counts.mints,
      claims: counts.claims,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  console.log(`✅ Timeseries fetched: ${timeseries.length} unique dates with activity`);

  return {
    timeseries,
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
    const freshData = await fetchFreshTimeseries();
    const now = Date.now();

    timeseriesCache = {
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
 * GET /api/admin/timeseries-metrics
 * 
 * Aggregates SBTMinted and AirdropClaimed events by day (since deployment).
 * Returns daily counts for use in growth charts.
 * 
 * Returns:
 * - timeseries: Array of {date, mints, claims} sorted chronologically (oldest first)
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
    if (timeseriesCache && timeseriesCache.freshUntil > now) {
      console.log('📦 Returning fresh cached timeseries');
      return NextResponse.json(timeseriesCache.data);
    }

    // Case 2: Stale cache exists - return stale data + trigger background refresh
    if (timeseriesCache && timeseriesCache.staleUntil > now) {
      console.log('📦 Returning stale timeseries (triggering background refresh)');
      
      // Trigger background refresh asynchronously (don't await)
      refreshCacheInBackground().catch(err => 
        console.error('Background refresh error:', err)
      );

      return NextResponse.json(timeseriesCache.data);
    }

    // Case 3: No cache or completely expired - must fetch fresh (blocking)
    console.log('❄️  Cold start: fetching initial timeseries (this will be slow)...');
    
    const freshData = await withTimeout(
      fetchFreshTimeseries(),
      TOTAL_FETCH_TIMEOUT_MS,
      'Fetch timeseries metrics'
    );

    // Update cache
    timeseriesCache = {
      data: freshData,
      freshUntil: now + CACHE_FRESH_TTL_MS,
      staleUntil: now + CACHE_MAX_STALE_MS,
      fetchedAt: now,
    };

    return NextResponse.json(freshData);

  } catch (error) {
    console.error('Error fetching timeseries metrics:', error);

    // If we have stale cache even beyond staleUntil, return it with a warning
    if (timeseriesCache) {
      console.warn('⚠️  Returning very stale cache due to error');
      return NextResponse.json(timeseriesCache.data);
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
        error: 'Failed to fetch timeseries metrics', 
        details: errorMessage,
        timestamp: new Date().toISOString(),
      },
      { status: 500 } // Internal Server Error
    );
  }
}
