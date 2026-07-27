/**
 * Signature Authentication Hook
 * 
 * Provides utilities for nonce-based signature authentication.
 * NOT wired into LivenessCheck.tsx yet - that's a future integration task.
 * 
 * Usage:
 * 1. Call requestNonce() to get a nonce from the backend
 * 2. Call signMessage() to sign the message with the user's wallet
 * 3. Use the signature for API calls that require authentication
 */

import { useState } from 'react';
import { useSignMessage, useAccount } from 'wagmi';
import type { NonceRequest, NonceResponse } from '@/types';

interface UseSignatureAuthReturn {
  // State
  nonce: string | null;
  message: string | null;
  signature: string | null;
  isRequestingNonce: boolean;
  isSigning: boolean;
  error: string | null;
  
  // Actions
  requestNonce: () => Promise<{ nonce: string; message: string } | null>;
  signMessage: (messageToSign?: string) => Promise<string | null>;
  reset: () => void;
}

export function useSignatureAuth(): UseSignatureAuthReturn {
  const { address } = useAccount();
  const { signMessageAsync, isPending: isSigningMessage } = useSignMessage();
  
  const [nonce, setNonce] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [isRequestingNonce, setIsRequestingNonce] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Request a nonce from the backend
   */
  const requestNonce = async (): Promise<{ nonce: string; message: string } | null> => {
    if (!address) {
      setError('Wallet not connected');
      return null;
    }

    setIsRequestingNonce(true);
    setError(null);

    try {
      const requestBody: NonceRequest = { address };
      
      const response = await fetch('/api/nonce', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to request nonce');
      }

      const data: NonceResponse = await response.json();
      
      setNonce(data.nonce);
      setMessage(data.message);
      
      return {
        nonce: data.nonce,
        message: data.message,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to request nonce';
      setError(errorMessage);
      console.error('Nonce request error:', err);
      return null;
    } finally {
      setIsRequestingNonce(false);
    }
  };

  /**
   * Sign the message with the user's wallet
   * Can accept a message parameter or use the stored message from requestNonce()
   * @param messageToSign - Optional message to sign. If not provided, uses the stored message from requestNonce()
   */
  const signMessage = async (messageToSign?: string): Promise<string | null> => {
    const msgToSign = messageToSign || message;
    
    if (!msgToSign) {
      setError('No message to sign. Call requestNonce() first or provide a message parameter.');
      return null;
    }

    if (!address) {
      setError('Wallet not connected');
      return null;
    }

    setError(null);

    try {
      const sig = await signMessageAsync({ message: msgToSign });
      setSignature(sig);
      return sig;
    } catch (err) {
      // Distinguish between user rejection and other errors
      const errorMessage = err instanceof Error ? err.message : 'Failed to sign message';
      
      // Check if this is a user rejection (common patterns across wallet providers)
      const isUserRejection = errorMessage.toLowerCase().includes('user rejected') ||
                              errorMessage.toLowerCase().includes('user denied') ||
                              errorMessage.toLowerCase().includes('user cancelled');
      
      if (isUserRejection) {
        setError('Signature request was rejected by user');
        console.log('User rejected signature request');
      } else {
        setError(errorMessage);
        console.error('Message signing error:', err);
      }
      
      return null;
    }
  };

  /**
   * Reset all state
   */
  const reset = () => {
    setNonce(null);
    setMessage(null);
    setSignature(null);
    setError(null);
  };

  return {
    nonce,
    message,
    signature,
    isRequestingNonce,
    isSigning: isSigningMessage,
    error,
    requestNonce,
    signMessage,
    reset,
  };
}
