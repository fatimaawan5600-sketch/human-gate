import { createPublicClient, http } from 'viem';
import { avalancheFuji } from 'viem/chains';

/**
 * Read-only Viem public client for Avalanche Fuji Testnet
 * Used by admin dashboard to fetch on-chain metrics
 * 
 * SECURITY: This client has NO wallet client and NO private key access
 * It can only perform read-only operations (getContract, readContract, etc.)
 */
export const adminViemClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL),
});

/**
 * Helper to verify this is a read-only client
 */
export function isReadOnlyClient() {
  return !('account' in adminViemClient) && !('wallet' in adminViemClient);
}
