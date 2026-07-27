/**
 * Admin Authentication - Nonce Generation
 * 
 * Issues a unique nonce for the admin wallet to sign.
 * This is separate from the user verification nonce system.
 */

import { NextRequest, NextResponse } from 'next/server';
import { isAddress } from 'viem';
import type { Address } from 'viem';
import {
  generateAdminNonce,
  buildAdminVerificationMessage,
  storeAdminNonce,
  getAdminWalletAddress,
} from '@/lib/adminAuth';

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

    // Check if admin wallet is configured
    const adminAddress = getAdminWalletAddress();
    if (!adminAddress) {
      return NextResponse.json(
        { error: 'Admin authentication not configured' },
        { status: 503 }
      );
    }

    // Check if provided address matches admin wallet
    if (address.toLowerCase() !== adminAddress.toLowerCase()) {
      return NextResponse.json(
        { error: 'Unauthorized: Not admin wallet' },
        { status: 403 }
      );
    }

    // Generate nonce and build message
    const nonce = generateAdminNonce();
    const message = buildAdminVerificationMessage(address as Address, nonce);

    // Store nonce for later verification
    storeAdminNonce(nonce, address as Address);

    return NextResponse.json({
      nonce,
      message,
      expiresIn: 300, // 5 minutes in seconds
    });

  } catch (error) {
    console.error('Admin nonce generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate admin nonce' },
      { status: 500 }
    );
  }
}
