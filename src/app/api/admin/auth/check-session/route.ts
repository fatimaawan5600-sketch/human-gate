/**
 * Admin Authentication - Session Check
 * 
 * Checks if a valid admin session exists (via httpOnly cookie).
 * Does not create a new session or nonce - only validates existing session.
 * 
 * Returns:
 * - 200 { authenticated: true } if valid session exists
 * - 401 { authenticated: false } if no session or session expired
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSessionFromRequest,
  verifyAdminSession,
} from '@/lib/adminAuth';

export async function GET(request: NextRequest) {
  try {
    // Extract session token from httpOnly cookie
    const sessionToken = getAdminSessionFromRequest(request);
    
    // Validate session (checks existence and expiry)
    const isValid = verifyAdminSession(sessionToken);

    if (isValid) {
      return NextResponse.json({
        authenticated: true,
      });
    }

    // Session invalid or expired
    return NextResponse.json(
      { authenticated: false },
      { status: 401 }
    );

  } catch (error) {
    console.error('Admin check-session error:', error);
    return NextResponse.json(
      { authenticated: false },
      { status: 401 }
    );
  }
}
