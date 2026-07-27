/**
 * Liveness Verification API Endpoint
 * 
 * Phase 3 implementation with signature-based authentication and rate limiting.
 * 
 * Security flow:
 * 1. Frontend requests nonce from /api/nonce
 * 2. User signs message containing nonce with their wallet
 * 3. Frontend sends signed message + signature to this endpoint
 * 4. Backend verifies signature matches wallet address
 * 5. Only then proceeds with liveness verification
 * 
 * Rate Limiting:
 * - 5 requests per IP per minute
 * - 3 requests per wallet per minute
 * 
 * TODO (upcoming tasks):
 * - 6.4.3: AWS Rekognition integration
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress, type Address, type Hex } from 'viem';
import { verifySignatureAndNonce, cleanupExpiredNonces } from '@/lib/auth';
import { checkRateLimits, cleanupOldTimestamps } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    const { address, message, signature, nonce } = body;

    // Validate required fields
    if (!address || typeof address !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid address', verified: false },
        { status: 400 }
      );
    }

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid message', verified: false },
        { status: 400 }
      );
    }

    if (!signature || typeof signature !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid signature', verified: false },
        { status: 400 }
      );
    }

    if (!nonce || typeof nonce !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid nonce', verified: false },
        { status: 400 }
      );
    }

    // Validate Ethereum address format
    if (!isAddress(address)) {
      return NextResponse.json(
        { error: 'Invalid Ethereum address format', verified: false },
        { status: 400 }
      );
    }

    // Check rate limits (both IP and wallet-based)
    // This happens BEFORE signature verification to prevent abuse
    const rateLimitResult = checkRateLimits(request, address, 'verify');
    if (!rateLimitResult.allowed) {
      const response = NextResponse.json(
        {
          error: rateLimitResult.reason || 'Too many requests',
          verified: false,
          retryAfter: rateLimitResult.retryAfter,
        },
        { status: 429 }
      );
      
      // Set Retry-After header (in seconds)
      if (rateLimitResult.retryAfter) {
        response.headers.set('Retry-After', rateLimitResult.retryAfter.toString());
      }
      
      return response;
    }

    // Verify signature and nonce
    try {
      await verifySignatureAndNonce(
        address as Address,
        message,
        signature as Hex,
        nonce
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Signature verification failed';
      console.error('Signature verification error:', errorMessage);
      
      return NextResponse.json(
        { error: errorMessage, verified: false },
        { status: 401 }
      );
    }

    // Signature verification passed!
    // Clean up expired nonces and rate limit data opportunistically
    cleanupExpiredNonces();
    cleanupOldTimestamps();

    // TODO (Task 6.4.3): Implement AWS Rekognition liveness detection here
    // For now, return success placeholder
    return NextResponse.json({
      verified: true,
      stage: 'signature-ok',
      message: 'Signature verification successful. AWS Rekognition integration pending.',
    });

  } catch (error) {
    console.error('Verify endpoint error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        verified: false 
      },
      { status: 500 }
    );
  }
}

