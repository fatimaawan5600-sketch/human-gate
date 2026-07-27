/**
 * Admin Authentication - Signature Verification
 * 
 * Verifies the signed message from admin wallet and creates a session.
 * Sets an httpOnly session cookie valid for 4 hours.
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress, type Address, type Hex } from 'viem';
import {
  verifyAdminSignatureAndCreateSession,
  createAdminSessionCookie,
  cleanupAdminAuth,
} from '@/lib/adminAuth';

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

    // Verify signature and create session
    let sessionToken: string;
    try {
      sessionToken = await verifyAdminSignatureAndCreateSession(
        address as Address,
        message,
        signature as Hex,
        nonce
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Signature verification failed';
      console.error('Admin signature verification error:', errorMessage);
      
      return NextResponse.json(
        { error: errorMessage, verified: false },
        { status: 401 }
      );
    }

    // Clean up expired nonces and sessions opportunistically
    cleanupAdminAuth();

    // Create response with session cookie
    const response = NextResponse.json({
      verified: true,
      message: 'Admin authentication successful',
      expiresIn: 14400, // 4 hours in seconds
    });

    // Set httpOnly session cookie
    response.headers.set('Set-Cookie', createAdminSessionCookie(sessionToken));

    return response;

  } catch (error) {
    console.error('Admin verify endpoint error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error', 
        verified: false 
      },
      { status: 500 }
    );
  }
}
