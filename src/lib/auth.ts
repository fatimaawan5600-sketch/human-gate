/**
 * Authentication utilities for signature-based verification
 * 
 * Implements nonce-based signature verification to prevent API bypass attacks.
 * Uses SIWE-style (Sign-In With Ethereum) message format.
 */

import { verifyMessage } from 'viem';
import type { Address, Hex } from 'viem';

// Nonce expiry time: 5 minutes
const NONCE_EXPIRY_MS = 5 * 60 * 1000;

// In-memory nonce store (dev-mode-safe: survives Next.js hot-reload)
// Suitable for single-instance deployment; use Redis/database for multi-instance scaling
interface NonceData {
  address: Address;
  timestamp: number;
  used: boolean;
}

// Store on globalThis to survive Next.js hot-reload in dev mode
const nonceStore = (globalThis as any).__humanGateNonceStore as Map<string, NonceData> | undefined 
  ?? ((globalThis as any).__humanGateNonceStore = new Map<string, NonceData>());

/**
 * Generate a random nonce (cryptographically secure)
 */
export function generateNonce(): string {
  // Generate 32 random bytes and convert to hex
  const array = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    // Fallback for Node.js environments without Web Crypto API
    const nodeCrypto = require('crypto');
    nodeCrypto.randomFillSync(array);
  }
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Build a SIWE-style verification message
 */
export function buildVerificationMessage(address: Address, nonce: string): string {
  const timestamp = Date.now();
  const expiresAt = new Date(timestamp + NONCE_EXPIRY_MS).toISOString();
  
  return `Human Gate - Liveness Verification

Please sign this message to verify your identity.

Address: ${address}
Nonce: ${nonce}
Issued At: ${new Date(timestamp).toISOString()}
Expires At: ${expiresAt}

This signature will be used for one-time verification only.`;
}

/**
 * Store a nonce for later verification
 */
export function storeNonce(nonce: string, address: Address): void {
  nonceStore.set(nonce, {
    address,
    timestamp: Date.now(),
    used: false,
  });
}

/**
 * Verify a signature and nonce
 * 
 * @returns true if signature is valid and nonce is unused/unexpired
 * @throws Error with specific reason if verification fails
 */
export async function verifySignatureAndNonce(
  address: Address,
  message: string,
  signature: Hex,
  nonce: string
): Promise<boolean> {
  // Step 1: Check if nonce exists in store
  const nonceData = nonceStore.get(nonce);
  if (!nonceData) {
    throw new Error('Invalid nonce: nonce not found');
  }

  // Step 2: Check if nonce has been used
  if (nonceData.used) {
    throw new Error('Invalid nonce: nonce already used');
  }

  // Step 3: Check if nonce has expired
  const now = Date.now();
  const age = now - nonceData.timestamp;
  if (age > NONCE_EXPIRY_MS) {
    // Clean up expired nonce
    nonceStore.delete(nonce);
    throw new Error('Invalid nonce: nonce expired');
  }

  // Step 4: Check if nonce address matches claimed address
  if (nonceData.address.toLowerCase() !== address.toLowerCase()) {
    throw new Error('Invalid nonce: address mismatch');
  }

  // Step 5: Verify the signature
  let isValid: boolean;
  try {
    isValid = await verifyMessage({
      address,
      message,
      signature,
    });
  } catch (error) {
    throw new Error(`Signature verification failed: ${error instanceof Error ? error.message : 'unknown error'}`);
  }

  if (!isValid) {
    throw new Error('Invalid signature: signature does not match message');
  }

  // Step 6: Mark nonce as used
  nonceData.used = true;
  nonceStore.set(nonce, nonceData);

  return true;
}

/**
 * Clean up expired nonces (should be called periodically)
 * In production, this would be handled by Redis TTL or a scheduled job
 */
export function cleanupExpiredNonces(): number {
  const now = Date.now();
  let cleaned = 0;

  for (const [nonce, data] of nonceStore.entries()) {
    const age = now - data.timestamp;
    if (age > NONCE_EXPIRY_MS) {
      nonceStore.delete(nonce);
      cleaned++;
    }
  }

  return cleaned;
}

/**
 * Get nonce store size (for debugging/monitoring)
 */
export function getNonceStoreSize(): number {
  return nonceStore.size;
}
