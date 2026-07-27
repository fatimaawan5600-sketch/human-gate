// Shared TypeScript types (VerificationStatus, ClaimState, etc.) — "any" se bachne ke liye

import type { Address, Hex } from 'viem';

/**
 * Nonce API Request
 */
export interface NonceRequest {
  address: string;
}

/**
 * Nonce API Response
 */
export interface NonceResponse {
  nonce: string;
  message: string;
  expiresIn: number; // seconds
}

/**
 * Verification API Request
 */
export interface VerificationRequest {
  address: string;
  message: string;
  signature: string;
  nonce: string;
  // Future: imageData will be added for AWS Rekognition
}

/**
 * Verification API Response
 */
export interface VerificationResponse {
  verified: boolean;
  stage?: string;
  message?: string;
  error?: string;
}

/**
 * Signature verification result
 */
export interface SignatureVerificationResult {
  isValid: boolean;
  address?: Address;
  error?: string;
}

/**
 * Liveness Session Creation Request
 */
export interface LivenessSessionRequest {
  address: string;
  message: string;
  signature: string;
  nonce: string;
}

/**
 * Liveness Session Creation Response
 */
export interface LivenessSessionResponse {
  sessionId: string;
  region: string;
  error?: string;
}

/**
 * Liveness Result Request
 */
export interface LivenessResultRequest {
  sessionId: string;
  address: string;
}

/**
 * Liveness Result Response
 */
export interface LivenessResultResponse {
  success: boolean;
  confidence?: number;
  status?: string;
  error?: string;
  txHash?: string; // Transaction hash if SBT was minted
  alreadyHasSBT?: boolean; // True if user already had an SBT before this verification
}
