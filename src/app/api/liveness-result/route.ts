/**
 * Liveness Result API Endpoint
 * 
 * Retrieves the results of an AWS Rekognition Face Liveness session
 * after the frontend FaceLivenessDetector component completes.
 * 
 * Flow:
 * 1. Frontend completes FaceLivenessDetector flow with sessionId
 * 2. Frontend calls this endpoint with sessionId
 * 3. Backend retrieves results from AWS Rekognition
 * 4. Backend evaluates confidence score against threshold
 * 5. Returns pass/fail result to frontend
 * 
 * Rate Limiting:
 * - 5 requests per IP per minute
 * - 3 requests per wallet per minute
 * 
 * Confidence Threshold:
 * AWS Rekognition Face Liveness returns a confidence score (0-100).
 * Based on AWS documentation recommendations:
 * - High confidence: >90% (recommended for security-critical applications)
 * - Medium confidence: 80-90% (acceptable for most use cases)
 * - Low confidence: <80% (not recommended, high false positive rate)
 * 
 * For this Sybil-resistance use case, we use >90% threshold.
 * Source: https://docs.aws.amazon.com/rekognition/latest/dg/face-liveness.html
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress, type Address } from 'viem';
import { checkRateLimits, cleanupOldTimestamps } from '@/lib/rateLimit';
import { RekognitionClient, GetFaceLivenessSessionResultsCommand } from '@aws-sdk/client-rekognition';
import { checkHasSBT, mintSBT } from '@/lib/verifierWallet';

// Initialize AWS Rekognition client
const rekognitionClient = new RekognitionClient({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

// Confidence threshold for passing liveness check
// AWS recommends >90% for security-critical applications
const CONFIDENCE_THRESHOLD = 90;

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    const { sessionId, address } = body;

    // Validate required fields
    if (!sessionId || typeof sessionId !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid sessionId', success: false },
        { status: 400 }
      );
    }

    if (!address || typeof address !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid address', success: false },
        { status: 400 }
      );
    }

    // Validate Ethereum address format
    if (!isAddress(address)) {
      return NextResponse.json(
        { error: 'Invalid Ethereum address format', success: false },
        { status: 400 }
      );
    }

    // Check rate limits (both IP and wallet-based)
    const rateLimitResult = checkRateLimits(request, address, 'verify');
    if (!rateLimitResult.allowed) {
      const response = NextResponse.json(
        {
          error: rateLimitResult.reason || 'Too many requests',
          success: false,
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

    // Clean up expired rate limit data opportunistically
    cleanupOldTimestamps();

    // MOCK_AWS_VERIFICATION fallback for demo-day safety
    // If enabled, skip real AWS call and return simulated success
    if (process.env.MOCK_AWS_VERIFICATION === 'true') {
      console.log('[MOCK MODE] Skipping real AWS Rekognition results call, returning mock success');
      
      // Simulate realistic confidence score (92-98%)
      const mockConfidence = 92 + Math.random() * 6;
      
      // Check if user already has an SBT
      let alreadyHasSBT = false;
      let txHash: string | undefined;

      try {
        alreadyHasSBT = await checkHasSBT(address as Address);
        
        if (alreadyHasSBT) {
          console.log(`User ${address} already has an SBT, skipping mint`);
        } else {
          // Mint SBT (even in mock mode, since contracts are live and this is a separate concern)
          console.log(`Minting SBT to ${address} after successful mock verification`);
          txHash = await mintSBT(address as Address, mockConfidence);
        }
      } catch (error) {
        console.error('Error during SBT check/mint in mock mode:', error);
        return NextResponse.json({
          success: false,
          error: `Verification passed but minting failed: ${error instanceof Error ? error.message : 'unknown error'}`,
        }, { status: 500 });
      }
      
      return NextResponse.json({
        success: true,
        confidence: parseFloat(mockConfidence.toFixed(2)),
        status: 'SUCCEEDED',
        txHash,
        alreadyHasSBT,
      });
    }

    // Retrieve AWS Rekognition Face Liveness session results
    try {
      const command = new GetFaceLivenessSessionResultsCommand({
        SessionId: sessionId,
      });

      const response = await rekognitionClient.send(command);

      // Check session status
      if (response.Status !== 'SUCCEEDED') {
        console.warn(`Liveness session ${sessionId} status: ${response.Status}`);
        return NextResponse.json({
          success: false,
          status: response.Status,
          error: `Session status: ${response.Status}`,
        });
      }

      // Extract confidence score
      const confidence = response.Confidence || 0;
      const passed = confidence >= CONFIDENCE_THRESHOLD;

      console.log(`Liveness check for ${address}: confidence=${confidence.toFixed(2)}%, passed=${passed}`);

      // If verification passed, mint SBT
      let txHash: string | undefined;
      let alreadyHasSBT = false;

      if (passed) {
        try {
          // Check if user already has an SBT (avoid double-minting)
          alreadyHasSBT = await checkHasSBT(address as Address);
          
          if (alreadyHasSBT) {
            console.log(`User ${address} already has an SBT, skipping mint`);
          } else {
            // Mint SBT to the verified address
            console.log(`Minting SBT to ${address} after successful liveness verification`);
            txHash = await mintSBT(address as Address, confidence);
            console.log(`SBT minted successfully: ${txHash}`);
          }
        } catch (error) {
          console.error('Error during SBT check/mint:', error);
          
          // Return error but still indicate verification was successful
          // (user can retry minting later if needed)
          return NextResponse.json({
            success: false,
            confidence: parseFloat(confidence.toFixed(2)),
            status: response.Status,
            error: `Verification passed but minting failed: ${error instanceof Error ? error.message : 'unknown error'}`,
          }, { status: 500 });
        }
      }

      return NextResponse.json({
        success: passed,
        confidence: parseFloat(confidence.toFixed(2)),
        status: response.Status,
        txHash,
        alreadyHasSBT,
      });

    } catch (error) {
      console.error('AWS Rekognition GetFaceLivenessSessionResults error:', error);
      
      // Check for specific AWS errors
      if (error instanceof Error) {
        // Session not found or expired
        if (error.name === 'SessionNotFoundException' || error.message.includes('SessionNotFoundException')) {
          return NextResponse.json(
            { 
              error: 'Session not found or expired',
              success: false,
              status: 'NOT_FOUND'
            },
            { status: 404 }
          );
        }

        // Session results not ready yet
        if (error.name === 'ThrottlingException' || error.message.includes('ThrottlingException')) {
          return NextResponse.json(
            { 
              error: 'Results not ready yet, please retry in a moment',
              success: false,
              status: 'THROTTLED'
            },
            { status: 429 }
          );
        }
      }
      
      return NextResponse.json(
        { 
          error: 'Failed to retrieve liveness results',
          success: false,
          details: error instanceof Error ? error.message : 'Unknown error'
        },
        { status: 500 }
      );
    }

  } catch (error) {
    console.error('Liveness result endpoint error:', error);
    return NextResponse.json(
      { error: 'Internal server error', success: false },
      { status: 500 }
    );
  }
}
