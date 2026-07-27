/**
 * Configuration API Endpoint
 * 
 * Returns public configuration values to the frontend.
 * Used to check if MOCK_AWS_VERIFICATION is enabled.
 */

import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    mockMode: process.env.MOCK_AWS_VERIFICATION === 'true',
  });
}
