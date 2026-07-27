/**
 * Liveness Session Creation API Endpoint
 * 
 * Creates an AWS Rekognition Face Liveness session after signature verification.
 * 
 * Security flow:
 * 1. Frontend requests nonce from /api/nonce
 * 2. User signs message containing nonce with their wallet
 * 3. Frontend sends signed message + signature to this endpoint
 * 4. Backend verifies signature matches wallet address
 * 5. Backend creates AWS Rekognition Face Liveness session
 * 6. Returns sessionId for frontend FaceLivenessDetector component
 * 
 * Rate Limiting:
 * - 5 requests per IP per minute
 * - 3 requests per wallet per minute
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress, type Address, type Hex } from 'viem';
import { verifySignatureAndNonce, cleanupExpiredNonces } from '@/lib/auth';
import { checkRateLimits, cleanupOldTimestamps } from '@/lib/rateLimit';
import { RekognitionClient, CreateFaceLivenessSessionCommand } from '@aws-sdk/client-rekognition';

// Initialize AWS Rekognition client
const rekognitionClient = new RekognitionClient({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    const { address, message, signature, nonce } = body;

    // Validate required fields
    if (!address || typeof address !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid address' },
        { status: 400 }
      );
    }

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid message' },
        { status: 400 }
      );
    }

    if (!signature || typeof signature !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid signature' },
        { status: 400 }
      );
    }

    if (!nonce || typeof nonce !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid nonce' },
        { status: 400 }
      );
    }

    // Validate Ethereum address format
    if (!isAddress(address)) {
      return NextResponse.json(
        { error: 'Invalid Ethereum address format' },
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
        { error: errorMessage },
        { status: 401 }
      );
    }

    // Signature verification passed!
    // Clean up expired nonces and rate limit data opportunistically
    cleanupExpiredNonces();
    cleanupOldTimestamps();

    // MOCK_AWS_VERIFICATION fallback for demo-day safety
    // If enabled, skip real AWS call and return simulated session
    if (process.env.MOCK_AWS_VERIFICATION === 'true') {
      console.log('[MOCK MODE] Skipping real AWS Rekognition call, returning mock sessionId');
      return NextResponse.json({
        sessionId: `mock-session-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        region: process.env.AWS_REGION || 'us-east-1',
      });
    }

    // Create AWS Rekognition Face Liveness session
    try {
      const command = new CreateFaceLivenessSessionCommand({
        // Optional: Add settings like timeout
        Settings: {
          // OutputConfig can be added here if you want to store video in S3
        },
      });

      const response = await rekognitionClient.send(command);

      if (!response.SessionId) {
        throw new Error('AWS Rekognition did not return a SessionId');
      }

      return NextResponse.json({
        sessionId: response.SessionId,
        region: process.env.AWS_REGION || 'us-east-1',
      });

    } catch (error) {
      console.error('AWS Rekognition CreateFaceLivenessSession error:', error);
      
      return NextResponse.json(
        { 
          error: 'Failed to create liveness session',
          details: error instanceof Error ? error.message : 'Unknown error'
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('Liveness session endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
