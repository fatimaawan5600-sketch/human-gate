/**
 * Nonce Generation API Endpoint
 * 
 * Generates a unique nonce for signature-based authentication.
 * Frontend requests a nonce, then asks the user to sign a message containing it.
 * 
 * Rate Limiting:
 * - 10 requests per IP per minute
 * - 10 requests per wallet per minute
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress } from 'viem';
import { generateNonce, buildVerificationMessage, storeNonce } from '@/lib/auth';
import { checkRateLimits, cleanupOldTimestamps } from '@/lib/rateLimit';
import type { Address } from 'viem';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address } = body;

    // Validate address
    if (!address || typeof address !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid address' },
        { status: 400 }
      );
    }

    if (!isAddress(address)) {
      return NextResponse.json(
        { error: 'Invalid Ethereum address format' },
        { status: 400 }
      );
    }

    // Check rate limits (both IP and wallet-based)
    const rateLimitResult = checkRateLimits(request, address, 'nonce');
    if (!rateLimitResult.allowed) {
      const response = NextResponse.json(
        {
          error: rateLimitResult.reason || 'Too many requests',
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

    // Generate nonce and build message
    const nonce = generateNonce();
    const message = buildVerificationMessage(address as Address, nonce);

    // Store nonce for later verification
    storeNonce(nonce, address as Address);

    // Clean up old rate limit data opportunistically
    cleanupOldTimestamps();

    return NextResponse.json({
      nonce,
      message,
      expiresIn: 300, // 5 minutes in seconds
    });

  } catch (error) {
    console.error('Nonce generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate nonce' },
      { status: 500 }
    );
  }
}
