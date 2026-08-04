import { createPublicClient, http } from 'viem';
import { avalancheFuji } from 'viem/chains';

/**
 * Read-only Viem public client for Avalanche Fuji Testnet
 * Used by admin dashboard to fetch on-chain metrics
 * 
 * SECURITY: This client has NO wallet client and NO private key access
 * It can only perform read-only operations (getContract, readContract, etc.)
 * 
 * TIMEOUT CONFIGURATION:
 * - Individual request timeout: 30s (prevents indefinite hangs on slow/unresponsive RPC)
 * - Retry count: 3 attempts (handles transient RPC failures)
 * - Retry delay: 1s between attempts (avoids overwhelming rate-limited RPC)
 */
export const adminViemClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL, {
    timeout: 30_000,  // 30 seconds per individual request
    retryCount: 3,    // Retry failed requests 3 times
    retryDelay: 1000, // 1 second between retries
  }),
});

/**
 * Helper to verify this is a read-only client
 */
export function isReadOnlyClient() {
  return !('account' in adminViemClient) && !('wallet' in adminViemClient);
}

/**
 * Wraps a promise with a timeout that rejects if the operation takes too long
 * Used to prevent admin API endpoints from hanging indefinitely on RPC issues
 * 
 * @param promise - The async operation to wrap
 * @param timeoutMs - Maximum time to wait in milliseconds
 * @param operationName - Name of operation for error messages
 * @returns Promise that resolves with the operation result or rejects on timeout
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operationName: string = 'Operation'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`${operationName} timed out after ${timeoutMs}ms`)),
        timeoutMs
      )
    ),
  ]);
}
