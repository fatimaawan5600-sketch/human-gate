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

    // DIAGNOSTIC LOG: Request received
    console.log('='.repeat(80));
    console.log('ADMIN VERIFY REQUEST RECEIVED');
    console.log('Verify request:', { 
      address, 
      nonce: nonce ? nonce.slice(0, 10) + '...' : 'MISSING',
      signatureLength: signature ? signature.length : 0,
      messageLength: message ? message.length : 0,
    });
    console.log('='.repeat(80));

    // Validate required fields
    if (!address || typeof address !== 'string') {
      console.log('❌ Validation failed: Missing or invalid address');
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
      console.log('🔐 Calling verifyAdminSignatureAndCreateSession...');
      sessionToken = await verifyAdminSignatureAndCreateSession(
        address as Address,
        message,
        signature as Hex,
        nonce
      );
      console.log('✅ Signature verified successfully, session token created');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Signature verification failed';
      console.error('❌ Admin signature verification FAILED:', errorMessage);
      console.error('Full error object:', error);
      
      console.log('='.repeat(80));
      console.log('ADMIN VERIFY RESPONSE: 401 UNAUTHORIZED');
      console.log('Returning status: 401');
      console.log('Error message:', errorMessage);
      console.log('='.repeat(80));
      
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
    const cookieValue = createAdminSessionCookie(sessionToken);
    response.headers.set('Set-Cookie', cookieValue);

    // DIAGNOSTIC LOG: Success response
    console.log('='.repeat(80));
    console.log('ADMIN VERIFY RESPONSE: 200 SUCCESS');
    console.log('Returning status: 200');
    console.log('Setting cookie:', response.headers.get('Set-Cookie') ? 'YES' : 'NO');
    console.log('Cookie value (truncated):', cookieValue.slice(0, 100) + '...');
    console.log('Session token length:', sessionToken.length);
    console.log('='.repeat(80));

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
