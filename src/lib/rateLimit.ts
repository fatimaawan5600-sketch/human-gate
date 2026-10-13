/**
 * Rate Limiting Utility
 * 
 * Implements in-memory rate limiting with sliding window approach.
 * Tracks requests by both IP address and wallet address to prevent abuse.
 * 
 * Sliding Window Approach:
 * - More accurate than fixed window (prevents burst attacks at window boundaries)
 * - Gradually allows new requests as old ones slide out of the time window
 * - Better user experience (more predictable behavior)
 * 
 * PRODUCTION NOTE:
 * This in-memory implementation has limitations:
 * - Resets on server restart (all rate limits cleared)
 * - Does NOT work across multiple server instances (each instance has its own memory)
 * - No persistence across deployments
 * 
 * For production, migrate to:
 * - Redis with sliding window (using sorted sets + ZREMRANGEBYSCORE)
 * - Distributed rate limiting service (e.g., Upstash, Redis Cloud)
 * - API Gateway rate limiting (e.g., Cloudflare, AWS API Gateway)
 */

import { NextRequest } from 'next/server';

/**
 * Rate limit configuration for different endpoints
 */
export const RATE_LIMITS = {
  nonce: {
    perIP: { maxRequests: 10, windowMs: 60 * 1000 },      // 10 requests per IP per minute
    perWallet: { maxRequests: 10, windowMs: 60 * 1000 },  // 10 requests per wallet per minute
  },
  verify: {
    perIP: { maxRequests: 20, windowMs: 60 * 1000 },      // 20 requests per IP per minute
    perWallet: { maxRequests: 10, windowMs: 60 * 1000 },  // 10 requests per wallet per minute
  },
} as const;

/**
 * Timestamp of a request
 */
type RequestTimestamp = number;

/**
 * In-memory store for request timestamps
 * Structure: Map<identifier, timestamp[]>
 */
const requestStore = {
  ip: new Map<string, RequestTimestamp[]>(),
  wallet: new Map<string, RequestTimestamp[]>(),
};

/**
 * Rate limit check result
 */
export interface RateLimitResult {
  allowed: boolean;
  remaining?: number;
  resetAt?: number;
  retryAfter?: number; // seconds
  identifier?: string;
  reason?: string;
}

/**
 * Extract IP address from Next.js request
 * Handles common proxy headers (x-forwarded-for, x-real-ip)
 */
export function getClientIP(request: NextRequest): string {
  // Check x-forwarded-for header (common with proxies/CDNs)
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs (client, proxy1, proxy2, ...)
    // Take the first one (original client IP)
    const ips = forwardedFor.split(',').map(ip => ip.trim());
    if (ips[0]) return ips[0];
  }

  // Check x-real-ip header (alternative proxy header)
  const realIP = request.headers.get('x-real-ip');
  if (realIP) return realIP;

  // Check cf-connecting-ip (Cloudflare)
  const cfIP = request.headers.get('cf-connecting-ip');
  if (cfIP) return cfIP;

  // Check true-client-ip (Akamai/Cloudflare)
  const trueClientIP = request.headers.get('true-client-ip');
  if (trueClientIP) return trueClientIP;

  // Ultimate fallback (for development/testing)
  // In production, one of the above headers should always be present
  return 'unknown';
}

/**
 * Check rate limit for an identifier using sliding window
 */
function checkRateLimit(
  identifier: string,
  store: Map<string, RequestTimestamp[]>,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Get existing timestamps for this identifier
  let timestamps = store.get(identifier) || [];

  // Remove timestamps outside the sliding window
  timestamps = timestamps.filter(ts => ts > windowStart);

  // Check if limit exceeded
  if (timestamps.length >= maxRequests) {
    // Calculate when the oldest request will expire
    const oldestTimestamp = timestamps[0];
    const resetAt = oldestTimestamp + windowMs;
    const retryAfter = Math.ceil((resetAt - now) / 1000); // Convert to seconds

    return {
      allowed: false,
      remaining: 0,
      resetAt,
      retryAfter: Math.max(1, retryAfter), // At least 1 second
      identifier,
      reason: 'Rate limit exceeded',
    };
  }

  // Add current timestamp
  timestamps.push(now);
  store.set(identifier, timestamps);

  return {
    allowed: true,
    remaining: maxRequests - timestamps.length,
    resetAt: now + windowMs,
    identifier,
  };
}

/**
 * Check rate limits for an API endpoint
 * Checks BOTH IP-based and wallet-based rate limits
 * 
 * @param request - Next.js request object
 * @param walletAddress - Wallet address (if available)
 * @param endpoint - Endpoint type ('nonce' or 'verify')
 * @returns Rate limit result
 */
export function checkRateLimits(
  request: NextRequest,
  walletAddress: string | null,
  endpoint: 'nonce' | 'verify'
): RateLimitResult {
  const config = RATE_LIMITS[endpoint];
  const ip = getClientIP(request);

  // Check IP-based rate limit
  const ipResult = checkRateLimit(
    `ip:${ip}`,
    requestStore.ip,
    config.perIP.maxRequests,
    config.perIP.windowMs
  );

  if (!ipResult.allowed) {
    return {
      ...ipResult,
      reason: `Rate limit exceeded for IP address. Try again in ${ipResult.retryAfter} seconds.`,
    };
  }

  // Check wallet-based rate limit (if wallet address provided)
  if (walletAddress) {
    const walletResult = checkRateLimit(
      `wallet:${walletAddress.toLowerCase()}`,
      requestStore.wallet,
      config.perWallet.maxRequests,
      config.perWallet.windowMs
    );

    if (!walletResult.allowed) {
      return {
        ...walletResult,
        reason: `Rate limit exceeded for wallet address. Try again in ${walletResult.retryAfter} seconds.`,
      };
    }
  }

  // Both checks passed
  return {
    allowed: true,
    remaining: Math.min(
      ipResult.remaining || 0,
      walletAddress ? (requestStore.wallet.get(`wallet:${walletAddress.toLowerCase()}`)?.length || 0) : Infinity
    ),
  };
}

/**
 * Clean up old timestamps from memory (should be called periodically)
 * Removes timestamps older than the longest window
 */
export function cleanupOldTimestamps(): number {
  const now = Date.now();
  const maxWindowMs = Math.max(
    RATE_LIMITS.nonce.perIP.windowMs,
    RATE_LIMITS.nonce.perWallet.windowMs,
    RATE_LIMITS.verify.perIP.windowMs,
    RATE_LIMITS.verify.perWallet.windowMs
  );
  const cutoff = now - maxWindowMs;

  let cleaned = 0;

  // Clean IP store
  for (const [key, timestamps] of requestStore.ip.entries()) {
    const filtered = timestamps.filter(ts => ts > cutoff);
    if (filtered.length === 0) {
      requestStore.ip.delete(key);
      cleaned++;
    } else if (filtered.length < timestamps.length) {
      requestStore.ip.set(key, filtered);
    }
  }

  // Clean wallet store
  for (const [key, timestamps] of requestStore.wallet.entries()) {
    const filtered = timestamps.filter(ts => ts > cutoff);
    if (filtered.length === 0) {
      requestStore.wallet.delete(key);
      cleaned++;
    } else if (filtered.length < timestamps.length) {
      requestStore.wallet.set(key, filtered);
    }
  }

  return cleaned;
}

/**
 * Get rate limit store size (for debugging/monitoring)
 */
export function getRateLimitStoreSize(): { ip: number; wallet: number } {
  return {
    ip: requestStore.ip.size,
    wallet: requestStore.wallet.size,
  };
}

/**
 * CAPTCHA Extension Point
 * 
 * This function is a placeholder for future CAPTCHA integration (e.g., Cloudflare Turnstile).
 * When implementing CAPTCHA:
 * 1. Accept a CAPTCHA token parameter from the request body
 * 2. Verify the token with the CAPTCHA provider's API
 * 3. Return whether verification passed
 * 4. Optionally: skip or relax rate limits for verified CAPTCHA responses
 * 
 * Example integration:
 * ```typescript
 * export async function verifyTurnstileToken(token: string, ip: string): Promise<boolean> {
 *   const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify({
 *       secret: process.env.TURNSTILE_SECRET_KEY,
 *       response: token,
 *       remoteip: ip,
 *     }),
 *   });
 *   const data = await response.json();
 *   return data.success === true;
 * }
 * ```
 * 
 * Usage in routes:
 * ```typescript
 * // In POST handler, before rate limit check:
 * const { turnstileToken } = body;
 * if (turnstileToken) {
 *   const isValid = await verifyTurnstileToken(turnstileToken, getClientIP(request));
 *   if (isValid) {
 *     // Proceed without strict rate limiting, or skip rate limit entirely
 *   }
 * }
 * ```
 */
export async function verifyCaptchaToken(
  token: string,
  ip: string
): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement CAPTCHA verification (Cloudflare Turnstile, reCAPTCHA, hCaptcha, etc.)
  // For now, always return false (not implemented)
  return {
    success: false,
    error: 'CAPTCHA verification not implemented',
  };
}
