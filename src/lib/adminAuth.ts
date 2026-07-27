/**
 * Admin Authentication Utilities
 * 
 * Implements signature-based admin authentication separate from user verification.
 * Only wallets matching ADMIN_WALLET_ADDRESS can access admin routes.
 */

import { verifyMessage } from 'viem';
import type { Address, Hex } from 'viem';
import { NextRequest, NextResponse } from 'next/server';

// Session expiry time: 4 hours
const SESSION_EXPIRY_MS = 4 * 60 * 60 * 1000;

// Nonce expiry time: 5 minutes
const NONCE_EXPIRY_MS = 5 * 60 * 1000;

// Session cookie name
const ADMIN_SESSION_COOKIE = 'admin_session';

// In-memory nonce store (admin-specific, separate from user verification)
interface AdminNonceData {
  address: Address;
  timestamp: number;
  used: boolean;
}

const adminNonceStore = new Map<string, AdminNonceData>();

// In-memory session store (admin-specific)
interface AdminSessionData {
  address: Address;
  timestamp: number;
  expiresAt: number;
}

const adminSessionStore = new Map<string, AdminSessionData>();

/**
 * Get the configured admin wallet address from environment
 */
export function getAdminWalletAddress(): Address | null {
  const adminAddress = process.env.ADMIN_WALLET_ADDRESS;
  if (!adminAddress || adminAddress === '0x0000000000000000000000000000000000000000') {
    return null;
  }
  return adminAddress as Address;
}

/**
 * Generate a random nonce (cryptographically secure)
 */
export function generateAdminNonce(): string {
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
 * Build an admin authentication message
 */
export function buildAdminVerificationMessage(address: Address, nonce: string): string {
  const timestamp = Date.now();
  const expiresAt = new Date(timestamp + NONCE_EXPIRY_MS).toISOString();
  
  return `Human Gate - Admin Authentication

Please sign this message to access the admin dashboard.

Address: ${address}
Nonce: ${nonce}
Issued At: ${new Date(timestamp).toISOString()}
Expires At: ${expiresAt}

This signature will grant admin access for 4 hours.`;
}

/**
 * Store an admin nonce for later verification
 */
export function storeAdminNonce(nonce: string, address: Address): void {
  adminNonceStore.set(nonce, {
    address,
    timestamp: Date.now(),
    used: false,
  });
}

/**
 * Verify admin signature and nonce, then create a session
 * 
 * @returns session token if successful
 * @throws Error with specific reason if verification fails
 */
export async function verifyAdminSignatureAndCreateSession(
  address: Address,
  message: string,
  signature: Hex,
  nonce: string
): Promise<string> {
  // Step 1: Check if admin wallet is configured
  const adminAddress = getAdminWalletAddress();
  if (!adminAddress) {
    throw new Error('Admin wallet not configured');
  }

  // Step 2: Check if provided address matches admin wallet
  if (address.toLowerCase() !== adminAddress.toLowerCase()) {
    throw new Error('Unauthorized: Not admin wallet');
  }

  // Step 3: Check if nonce exists in store
  const nonceData = adminNonceStore.get(nonce);
  if (!nonceData) {
    throw new Error('Invalid nonce: nonce not found');
  }

  // Step 4: Check if nonce has been used
  if (nonceData.used) {
    throw new Error('Invalid nonce: nonce already used');
  }

  // Step 5: Check if nonce has expired
  const now = Date.now();
  const age = now - nonceData.timestamp;
  if (age > NONCE_EXPIRY_MS) {
    adminNonceStore.delete(nonce);
    throw new Error('Invalid nonce: nonce expired');
  }

  // Step 6: Check if nonce address matches claimed address
  if (nonceData.address.toLowerCase() !== address.toLowerCase()) {
    throw new Error('Invalid nonce: address mismatch');
  }

  // Step 7: Verify the signature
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

  // Step 8: Mark nonce as used
  nonceData.used = true;
  adminNonceStore.set(nonce, nonceData);

  // Step 9: Create session token
  const sessionToken = generateAdminNonce(); // Reuse nonce generation for session token
  const expiresAt = now + SESSION_EXPIRY_MS;
  
  adminSessionStore.set(sessionToken, {
    address,
    timestamp: now,
    expiresAt,
  });

  return sessionToken;
}

/**
 * Verify admin session token from cookie
 * 
 * @returns true if session is valid
 */
export function verifyAdminSession(sessionToken: string | undefined): boolean {
  if (!sessionToken) {
    return false;
  }

  const sessionData = adminSessionStore.get(sessionToken);
  if (!sessionData) {
    return false;
  }

  const now = Date.now();
  if (now > sessionData.expiresAt) {
    adminSessionStore.delete(sessionToken);
    return false;
  }

  return true;
}

/**
 * Extract admin session token from request cookies
 */
export function getAdminSessionFromRequest(request: NextRequest): string | undefined {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    return undefined;
  }

  const cookies = cookieHeader.split(';').map(c => c.trim());
  const sessionCookie = cookies.find(c => c.startsWith(`${ADMIN_SESSION_COOKIE}=`));
  
  if (!sessionCookie) {
    return undefined;
  }

  return sessionCookie.split('=')[1];
}

/**
 * Middleware function to check admin authentication
 * Returns 401 response if not authenticated, or null if authenticated
 */
export function requireAdminAuth(request: NextRequest): NextResponse | null {
  const sessionToken = getAdminSessionFromRequest(request);
  const isValid = verifyAdminSession(sessionToken);

  if (!isValid) {
    return NextResponse.json(
      { 
        error: 'Unauthorized: Admin authentication required',
        authRequired: true,
      },
      { status: 401 }
    );
  }

  return null;
}

/**
 * Create a session cookie response header value
 */
export function createAdminSessionCookie(sessionToken: string): string {
  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_MS);
  
  // httpOnly: prevents JavaScript access (XSS protection)
  // secure: only send over HTTPS (disabled in development)
  // sameSite: CSRF protection
  // path: cookie only applies to /api/admin routes
  return `${ADMIN_SESSION_COOKIE}=${sessionToken}; HttpOnly; SameSite=Strict; Path=/; Expires=${expiresAt.toUTCString()}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

/**
 * Clean up expired nonces and sessions (should be called periodically)
 */
export function cleanupAdminAuth(): { nonces: number; sessions: number } {
  const now = Date.now();
  let noncesCleaned = 0;
  let sessionsCleaned = 0;

  // Clean up expired nonces
  for (const [nonce, data] of adminNonceStore.entries()) {
    const age = now - data.timestamp;
    if (age > NONCE_EXPIRY_MS) {
      adminNonceStore.delete(nonce);
      noncesCleaned++;
    }
  }

  // Clean up expired sessions
  for (const [token, data] of adminSessionStore.entries()) {
    if (now > data.expiresAt) {
      adminSessionStore.delete(token);
      sessionsCleaned++;
    }
  }

  return { nonces: noncesCleaned, sessions: sessionsCleaned };
}

/**
 * Get admin auth store sizes (for debugging/monitoring)
 */
export function getAdminAuthStats(): { nonces: number; sessions: number } {
  return {
    nonces: adminNonceStore.size,
    sessions: adminSessionStore.size,
  };
}
