/**
 * Verifier Wallet Utility
 * 
 * Backend-only utility for minting SBTs using the deployer/Verifier Wallet.
 * 
 * SECURITY DESIGN DECISION:
 * We reuse the deployer's PRIVATE_KEY for minting. This is acceptable because:
 * 1. The deployer wallet is already the contract owner (onlyOwner for safeMint)
 * 2. This is a testnet proof-of-concept, not production
 * 3. Separating verifier/deployer keys would add complexity without security benefit in this context
 * 
 * For production, consider:
 * - Using a dedicated Verifier Wallet with only minting privileges (if contract supports role-based access)
 * - Implementing a more sophisticated key management system (AWS KMS, HashiCorp Vault, etc.)
 * - Adding additional verification steps before minting
 * 
 * METADATA DESIGN DECISION:
 * To minimize gas costs with limited testnet AVAX balance, we use a simplified
 * metadata format with NO embedded image. The tokenURI is a data URI with minimal JSON:
 * - name: "Proof of Human"
 * - description: Brief verification statement
 * - verified_at: ISO 8601 timestamp
 * - confidence: Verification confidence score
 * 
 * This reduces the tokenURI from ~1301 characters to ~217 characters (~83% reduction),
 * saving approximately 73,712 gas per mint (~0.0017 AVAX at 25 gwei).
 * 
 * Format: data:application/json;base64,<base64-encoded-json>
 * 
 * FUTURE IMPROVEMENT: Host metadata on IPFS or a centralized server for richer content
 * (images, additional attributes, etc.) once more testnet funds are available or a proper
 * metadata hosting solution is set up.
 */

import { createWalletClient, createPublicClient, http, type Address, type Hash } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { avalancheFuji } from 'viem/chains';
import SBT_CONTRACT from '@/contracts/SBT.json';

// Avalanche Fuji RPC URL
const FUJI_RPC_URL = process.env.AVALANCHE_FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc';

// Verifier wallet private key (deployer's key)
const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!PRIVATE_KEY) {
  throw new Error('PRIVATE_KEY environment variable not set - cannot initialize verifier wallet');
}

// Ensure private key has 0x prefix for viem
const formattedPrivateKey = PRIVATE_KEY.startsWith('0x') ? PRIVATE_KEY : `0x${PRIVATE_KEY}`;

// Create account from private key
const account = privateKeyToAccount(formattedPrivateKey as `0x${string}`);

// Create wallet client for transactions (signing)
const walletClient = createWalletClient({
  account,
  chain: avalancheFuji,
  transport: http(FUJI_RPC_URL),
});

// Create public client for reading blockchain state
const publicClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(FUJI_RPC_URL),
});

/**
 * Generate a minimal data URI tokenURI with JSON metadata
 * 
 * GAS OPTIMIZATION: This uses a simplified metadata format with NO embedded image
 * to minimize gas costs for on-chain storage via _setTokenURI.
 * 
 * With the Verifier Wallet's limited testnet AVAX balance (0.15 AVAX), we prioritize
 * gas efficiency over metadata richness. A richer metadata/image solution can be
 * implemented later once proper metadata hosting (IPFS, etc.) is available.
 * 
 * @param recipient - Address receiving the SBT
 * @param confidence - Liveness confidence score (0-100)
 * @returns Minimal data URI string suitable for ERC721 tokenURI
 */
function generateTokenURI(recipient: Address, confidence: number): string {
  // Minimal metadata: name, description, and essential verification data
  const metadata = {
    name: 'Proof of Human',
    description: 'Verified human via AWS Face Liveness',
    verified_at: new Date().toISOString(),
    confidence: confidence.toFixed(2),
  };

  // Convert to JSON and then to base64
  const jsonString = JSON.stringify(metadata);
  const base64 = Buffer.from(jsonString).toString('base64');
  
  return `data:application/json;base64,${base64}`;
}

/**
 * Check if an address already has an SBT (balanceOf > 0)
 * 
 * @param address - Address to check
 * @returns true if address has at least one SBT
 */
export async function checkHasSBT(address: Address): Promise<boolean> {
  try {
    const balance = await publicClient.readContract({
      address: SBT_CONTRACT.address as Address,
      abi: SBT_CONTRACT.abi,
      functionName: 'balanceOf',
      args: [address],
    });

    return Number(balance) > 0;
  } catch (error) {
    console.error('Error checking SBT balance:', error);
    throw new Error(`Failed to check SBT ownership: ${error instanceof Error ? error.message : 'unknown error'}`);
  }
}

/**
 * Get the Verifier Wallet's AVAX balance
 * 
 * @returns Balance in AVAX (as a string to preserve precision)
 */
export async function getVerifierBalance(): Promise<string> {
  try {
    const balance = await publicClient.getBalance({
      address: account.address,
    });

    // Convert from wei to AVAX (divide by 10^18)
    const avaxBalance = Number(balance) / 1e18;
    return avaxBalance.toFixed(6);
  } catch (error) {
    console.error('Error getting verifier balance:', error);
    throw new Error(`Failed to get verifier balance: ${error instanceof Error ? error.message : 'unknown error'}`);
  }
}

/**
 * Mint an SBT to a recipient address
 * 
 * @param recipient - Address to receive the SBT
 * @param confidence - Liveness confidence score (for metadata)
 * @returns Transaction hash
 * @throws Error if minting fails
 */
export async function mintSBT(recipient: Address, confidence: number): Promise<Hash> {
  try {
    // DIAGNOSTIC: Check balance before minting
    const balanceWei = await publicClient.getBalance({
      address: account.address,
    });
    const avaxBalance = Number(balanceWei) / 1e18;
    
    console.log('='.repeat(60));
    console.log('DIAGNOSTIC: Pre-Mint Balance Check');
    console.log(`Verifier Address: ${account.address}`);
    console.log(`RPC URL: ${FUJI_RPC_URL}`);
    console.log(`Raw Balance (wei): ${balanceWei.toString()}`);
    console.log(`Balance (AVAX): ${avaxBalance.toFixed(18)}`);
    console.log(`Balance (rounded): ${avaxBalance.toFixed(6)} AVAX`);
    console.log('='.repeat(60));
    
    // Generate tokenURI with metadata
    const tokenURI = generateTokenURI(recipient, confidence);

    console.log(`Minting SBT to ${recipient} with confidence ${confidence.toFixed(2)}%`);
    console.log(`Verifier wallet: ${account.address}`);

    // Call safeMint on the SBT contract
    // Note: Explicit gas limit set to prevent viem estimation issues on Avalanche Fuji
    // Typical safeMint with URI storage costs ~200-300k gas; we set 500k for safety margin
    // Avalanche Fuji block gas limit is 15M, so 500k is well within bounds
    const txHash = await walletClient.writeContract({
      address: SBT_CONTRACT.address as Address,
      abi: SBT_CONTRACT.abi,
      functionName: 'safeMint',
      args: [recipient, tokenURI],
      gas: 500000n, // Explicit gas limit: 500k gas units
    });

    console.log(`SBT mint transaction sent: ${txHash}`);

    // Wait for transaction confirmation
    const receipt = await publicClient.waitForTransactionReceipt({
      hash: txHash,
      confirmations: 1,
    });

    if (receipt.status !== 'success') {
      throw new Error(`Transaction reverted: ${txHash}`);
    }

    console.log(`SBT minted successfully to ${recipient} in tx ${txHash}`);

    return txHash;
  } catch (error) {
    console.error('Error minting SBT:', error);
    
    // Log the full error object for debugging
    if (error instanceof Error) {
      console.error('Full error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack,
      });
    }

    // Parse common errors for better user feedback
    if (error instanceof Error) {
      const errorMessage = error.message.toLowerCase();

      // Check for ACTUAL insufficient funds error (not just any "gas" mention)
      if (errorMessage.includes('insufficient funds for gas') || 
          errorMessage.includes('insufficient funds for transfer') ||
          errorMessage.includes('insufficient balance')) {
        throw new Error('Verifier wallet has insufficient AVAX balance to pay for gas. Please fund the wallet.');
      }

      // Gas limit exceeded (estimation or execution issue)
      if (errorMessage.includes('exceeds block gas limit') || 
          errorMessage.includes('gas limit exceeded') ||
          errorMessage.includes('exceeds allowance')) {
        throw new Error(`Gas limit issue: ${error.message}. This may indicate a contract state problem or RPC estimation failure.`);
      }

      // Contract execution reverted
      if (errorMessage.includes('revert') || errorMessage.includes('execution reverted')) {
        throw new Error('Minting transaction reverted. The recipient may already have an SBT or contract state is invalid.');
      }

      // Generic error with original message (preserve actual error details)
      throw new Error(`Failed to mint SBT: ${error.message}`);
    }

    throw new Error('Failed to mint SBT: unknown error');
  }
}

/**
 * Get the Verifier Wallet address
 */
export function getVerifierAddress(): Address {
  return account.address;
}

