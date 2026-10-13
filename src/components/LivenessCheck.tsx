'use client';

import { useState, useEffect, useRef } from 'react';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { FaceLivenessDetector } from '@aws-amplify/ui-react-liveness';
import { Amplify } from 'aws-amplify';
import { useSignatureAuth } from '@/hooks/useSignatureAuth';
import type { LivenessSessionResponse, LivenessResultResponse } from '@/types';

// Configure Amplify for Face Liveness with Cognito Identity Pool
// FaceLivenessDetector requires AWS credentials via a Cognito Identity Pool (NOT User Pool)
// The Identity Pool must be configured for unauthenticated (guest) access

const identityPoolId = process.env.NEXT_PUBLIC_AWS_IDENTITY_POOL_ID || '';
const awsRegion = process.env.NEXT_PUBLIC_AWS_REGION || 'us-east-1';

// Warn if placeholder value is still present
if (!identityPoolId || identityPoolId.includes('REPLACE_WITH_REAL_IDENTITY_POOL_ID')) {
  console.warn(
    '⚠️  AWS Identity Pool ID not configured or still using placeholder value!\n' +
    'FaceLivenessDetector will fail with "No credentials provided" error.\n' +
    'Please set NEXT_PUBLIC_AWS_IDENTITY_POOL_ID in your .env.local file to a real Identity Pool ID.\n' +
    'Format: us-east-1:12345678-1234-1234-1234-123456789abc'
  );
}

Amplify.configure({
  Auth: {
    Cognito: {
      identityPoolId: identityPoolId,
      // Allow unauthenticated (guest) access - required for Face Liveness without user sign-in
      allowGuestAccess: true,
    },
  },
});

type VerificationState = 'idle' | 'requesting-signature' | 'creating-session' | 'verifying' | 'success' | 'failed';

interface LivenessCheckProps {
  onVerificationComplete?: () => void;
}

// Avalanche Fuji Snowtrace base URL
const SNOWTRACE_BASE_URL = 'https://testnet.snowtrace.io/tx';

export function LivenessCheck({ onVerificationComplete }: LivenessCheckProps) {
  const [mounted, setMounted] = useState(false);
  const [verificationState, setVerificationState] = useState<VerificationState>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [mockMode, setMockMode] = useState(true); // Default to mock mode for safety
  const [mintTxHash, setMintTxHash] = useState<string | null>(null);
  const [alreadyHadSBT, setAlreadyHadSBT] = useState(false);
  
  // Guard to prevent concurrent verification attempts (React Strict Mode / double-click protection)
  const verificationInProgressRef = useRef(false);
  
  const { address } = useAccount();
  const { nonce, message, signature, requestNonce, signMessage, reset: resetAuth } = useSignatureAuth();

  useEffect(() => {
    setMounted(true);
    
    // Fetch mock mode configuration from server
    fetch('/api/config')
      .then(res => res.json())
      .then(data => setMockMode(data.mockMode))
      .catch(err => {
        console.error('Failed to fetch config:', err);
        // Default to mock mode on error for safety
        setMockMode(true);
      });
  }, []);

  const handleStartVerification = async () => {
    if (!address) {
      toast.error('Wallet not connected');
      return;
    }

    // Prevent concurrent verification attempts (React Strict Mode double-firing, double-clicks, etc.)
    if (verificationInProgressRef.current) {
      console.log('Verification already in progress, ignoring duplicate call');
      return;
    }

    verificationInProgressRef.current = true;

    try {
      // Step 1: Request nonce and sign message
      setVerificationState('requesting-signature');
      toast.loading('Requesting signature...', { id: 'verification' });

      const nonceData = await requestNonce();
      if (!nonceData) {
        throw new Error('Failed to request nonce');
      }

      // Pass the message directly to signMessage to avoid race condition with React state updates
      const sig = await signMessage(nonceData.message);
      if (!sig) {
        throw new Error('Signature request failed or was rejected. Please try again.');
      }

      // Step 2: Create liveness session
      setVerificationState('creating-session');
      toast.loading('Creating verification session...', { id: 'verification' });

      const sessionResponse = await fetch('/api/liveness-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          address,
          message: nonceData.message,
          signature: sig,
          nonce: nonceData.nonce,
        }),
      });

      if (!sessionResponse.ok) {
        const errorData = await sessionResponse.json();
        
        // Handle rate limit specifically
        if (sessionResponse.status === 429) {
          const retryAfter = errorData.retryAfter;
          const waitMessage = retryAfter 
            ? `Too many attempts. Please wait ${retryAfter} seconds and try again.`
            : 'Too many attempts. Please wait a moment and try again.';
          throw new Error(waitMessage);
        }
        
        throw new Error(errorData.error || 'Failed to create session');
      }

      const sessionData: LivenessSessionResponse = await sessionResponse.json();
      setSessionId(sessionData.sessionId);

      // Step 3: Verifying
      setVerificationState('verifying');
      toast.loading('Verifying... Please look at the camera', { id: 'verification' });

      // MOCK MODE: Simulate the face liveness check
      // In real mode, the FaceLivenessDetector component will render (see verifying state below)
      if (mockMode) {
        // Simulate a 3-second verification process
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // Proceed to get results
        await handleGetResults(sessionData.sessionId);
      }
      // In real mode, FaceLivenessDetector's onAnalysisComplete will trigger handleGetResults
    } catch (error) {
      console.error('Verification error:', error);
      setVerificationState('failed');
      
      const errorMessage = error instanceof Error ? error.message : 'Verification failed';
      
      // Better error messages for different scenarios
      if (errorMessage.toLowerCase().includes('rejected')) {
        toast.error('Signature request was rejected. Please approve the signature to continue.', { id: 'verification' });
      } else if (errorMessage.toLowerCase().includes('nonce')) {
        toast.error('Failed to get verification nonce. Please check your connection and try again.', { id: 'verification' });
      } else if (errorMessage.toLowerCase().includes('session')) {
        toast.error('Failed to create verification session. Please try again.', { id: 'verification' });
      } else {
        toast.error(errorMessage, { id: 'verification' });
      }
    } finally {
      // Reset the guard flag when verification flow completes (success or error)
      verificationInProgressRef.current = false;
    }
  };

  const handleGetResults = async (sessionIdToCheck: string) => {
    try {
      // Step 4: Get liveness results
      const resultResponse = await fetch('/api/liveness-result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: sessionIdToCheck,
          address,
        }),
      });

      if (!resultResponse.ok) {
        const errorData = await resultResponse.json();
        throw new Error(errorData.error || 'Failed to get results');
      }

      const resultData: LivenessResultResponse = await resultResponse.json();

      if (resultData.success) {
        // Success state
        setVerificationState('success');
        
        // Store mint transaction hash if available
        if (resultData.txHash) {
          setMintTxHash(resultData.txHash);
        }
        
        // Store whether user already had an SBT
        if (resultData.alreadyHasSBT) {
          setAlreadyHadSBT(true);
        }
        
        // Show appropriate success message
        const successMessage = resultData.alreadyHasSBT 
          ? `Verification successful! You already have an SBT. Confidence: ${resultData.confidence?.toFixed(1)}%`
          : `Verification successful! SBT minted. Confidence: ${resultData.confidence?.toFixed(1)}%`;
        
        toast.success(successMessage, { id: 'verification', duration: 5000 });
        
        // Notify parent component to trigger refetch of on-chain state
        if (onVerificationComplete) {
          onVerificationComplete();
        }
      } else {
        // Failed state
        setVerificationState('failed');
        toast.error(
          `Verification failed. ${resultData.confidence ? `Confidence: ${resultData.confidence.toFixed(1)}%` : ''}`,
          { id: 'verification' }
        );
      }
    } catch (error) {
      console.error('Results retrieval error:', error);
      setVerificationState('failed');
      const errorMessage = error instanceof Error ? error.message : 'Failed to get results';
      toast.error(errorMessage, { id: 'verification' });
    }
  };

  const handleLivenessError = (error: unknown) => {
    console.error('=== FaceLivenessDetector Error (Raw) ===');
    console.error(error);
    
    // AWS Amplify LivenessError objects often have nested structure that doesn't show in simple console.error
    // Extract all available error information for debugging
    try {
      // Try to extract structured error information
      let errorDetails: Record<string, unknown> = {};
      
      if (error && typeof error === 'object') {
        // Check for common LivenessError properties based on AWS Amplify SDK patterns
        const errorObj = error as Record<string, unknown>;
        
        // Extract state (e.g., "SERVER_ERROR", "TIMEOUT", etc.)
        if ('state' in errorObj) {
          errorDetails.state = errorObj.state;
        }
        
        // Extract nested error object
        if ('error' in errorObj && errorObj.error && typeof errorObj.error === 'object') {
          const nestedError = errorObj.error as Record<string, unknown>;
          errorDetails.errorName = nestedError.name;
          errorDetails.errorMessage = nestedError.message;
          errorDetails.errorFault = nestedError.$fault;
          
          // Extract metadata if available
          if ('$metadata' in nestedError && nestedError.$metadata && typeof nestedError.$metadata === 'object') {
            const metadata = nestedError.$metadata as Record<string, unknown>;
            errorDetails.httpStatusCode = metadata.httpStatusCode;
            errorDetails.requestId = metadata.requestId;
          }
        }
        
        // Extract message if it's directly on the error object
        if ('message' in errorObj && typeof errorObj.message === 'string') {
          errorDetails.message = errorObj.message;
        }
        
        // Extract code if available
        if ('code' in errorObj) {
          errorDetails.code = errorObj.code;
        }
        
        // Extract name if available
        if ('name' in errorObj) {
          errorDetails.name = errorObj.name;
        }
      }
      
      console.error('=== FaceLivenessDetector Error (Extracted Details) ===');
      console.error(JSON.stringify(errorDetails, null, 2));
      
      // Also try stringifying the entire error object with a custom replacer
      console.error('=== FaceLivenessDetector Error (Full JSON) ===');
      console.error(JSON.stringify(error, (key, value) => {
        // Handle circular references
        if (typeof value === 'object' && value !== null) {
          // Check for constructor name
          if (value.constructor && value.constructor.name) {
            return { ...value, __constructorName: value.constructor.name };
          }
        }
        return value;
      }, 2));
      
      // Build user-friendly error message based on what we found
      let userMessage = 'Liveness check failed. Please try again.';
      
      if (errorDetails.state === 'SERVER_ERROR') {
        userMessage = 'Server error during liveness check. Please try again in a moment.';
      } else if (errorDetails.state === 'TIMEOUT' || errorDetails.errorName === 'TimeoutError') {
        userMessage = 'Connection timeout. Please check your network and try again.';
      } else if (errorDetails.errorName === 'ValidationException') {
        userMessage = 'Invalid session or parameters. Please retry verification.';
      } else if (errorDetails.errorMessage && typeof errorDetails.errorMessage === 'string') {
        userMessage = `Liveness check failed: ${errorDetails.errorMessage}`;
      }
      
      toast.error(userMessage, { id: 'verification' });
    } catch (loggingError) {
      console.error('Error while logging LivenessError:', loggingError);
      toast.error('Liveness check failed. Please try again.', { id: 'verification' });
    }
    
    setVerificationState('failed');
  };

  const handleRetry = () => {
    setVerificationState('idle');
    setSessionId(null);
    setMintTxHash(null);
    setAlreadyHadSBT(false);
    resetAuth();
    verificationInProgressRef.current = false; // Reset the guard flag on retry
  };
  
  // Cleanup effect: Stop any active media streams when component unmounts or leaves verifying state
  useEffect(() => {
    return () => {
      // Cleanup function runs when component unmounts
      // Stop all active media streams (camera/microphone) to prevent camera light staying on
      if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false })
          .then(stream => {
            stream.getTracks().forEach(track => track.stop());
          })
          .catch(() => {
            // Ignore errors - this is best-effort cleanup
          });
      }
    };
  }, []);
  
  // Additional cleanup: Stop media streams when leaving the "verifying" state
  useEffect(() => {
    if (verificationState !== 'verifying' && typeof navigator !== 'undefined' && navigator.mediaDevices) {
      // When we transition away from verifying state, ensure camera is released
      // This is a safety net in case FaceLivenessDetector didn't clean up properly
      navigator.mediaDevices.enumerateDevices()
        .then(devices => {
          // Check if there are any active video input devices
          const videoDevices = devices.filter(device => device.kind === 'videoinput');
          if (videoDevices.length > 0) {
            // Attempt to get and immediately stop any active streams
            navigator.mediaDevices.getUserMedia({ video: true, audio: false })
              .then(stream => {
                console.log('Cleaning up active camera stream');
                stream.getTracks().forEach(track => {
                  console.log(`Stopping track: ${track.kind} - ${track.label}`);
                  track.stop();
                });
              })
              .catch(() => {
                // No active stream or permission denied - that's fine
              });
          }
        })
        .catch(() => {
          // Ignore errors in device enumeration
        });
    }
  }, [verificationState]);

  // SSR hydration guard - prevent state mismatch
  if (!mounted) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Loading...</h2>
          <p className="text-gray-600">Preparing verification</p>
        </div>
      </div>
    );
  }

  // State 1: Idle
  if (verificationState === 'idle') {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <div className="mb-4">
            {/* Camera icon placeholder */}
            <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Liveness Verification</h2>
          <p className="text-gray-600 mb-6">
            Complete a quick face verification to receive your Proof of Human SBT
          </p>
          <button
            onClick={handleStartVerification}
            className="w-full px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors"
          >
            Start Verification
          </button>
        </div>
      </div>
    );
  }

  // State 2: Requesting signature
  if (verificationState === 'requesting-signature') {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-yellow-100 rounded-full flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-yellow-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Requesting Signature</h2>
          <p className="text-gray-600">
            Please sign the message in your wallet...
          </p>
        </div>
      </div>
    );
  }

  // State 3: Creating session
  if (verificationState === 'creating-session') {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Creating Session</h2>
          <p className="text-gray-600">
            Setting up verification session...
          </p>
        </div>
      </div>
    );
  }

  // State 4: Verifying
  if (verificationState === 'verifying') {
    // MOCK MODE: Show placeholder UI
    if (mockMode) {
      return (
        <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
          <div className="text-center">
            <div className="mb-4">
              <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">Verifying...</h2>
            <p className="text-gray-600 mb-4">
              Please look at the camera and hold still
            </p>
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-700">
                📸 Analyzing your liveness... (MOCK MODE)
              </p>
              {sessionId && (
                <p className="text-xs text-blue-600 mt-2 font-mono break-all">
                  Session: {sessionId.substring(0, 20)}...
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    // REAL MODE: Render AWS Amplify FaceLivenessDetector
    if (!sessionId) {
      return (
        <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-red-200">
          <div className="text-center">
            <p className="text-red-600">Error: No session ID available</p>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full max-w-3xl mx-auto">
        <FaceLivenessDetector
          key={sessionId} // Force remount with new session ID to ensure clean camera initialization
          sessionId={sessionId}
          region={process.env.NEXT_PUBLIC_AWS_REGION || 'us-east-1'}
          onAnalysisComplete={async () => {
            // When face liveness analysis completes, get the results
            await handleGetResults(sessionId);
          }}
          onError={(error) => {
            handleLivenessError(error);
          }}
        />
      </div>
    );
  }

  // State 5: Success
  if (verificationState === 'success') {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-green-200 bg-green-50">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-green-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Verification Successful! ✓</h2>
          
          {alreadyHadSBT ? (
            <div>
              <p className="text-gray-700 mb-4">
                You already have a Proof of Human SBT!
              </p>
              <div className="bg-blue-100 p-4 rounded-lg">
                <p className="text-sm text-blue-800">
                  Your existing SBT is still valid. You can now claim your airdrop if you haven&apos;t already.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-gray-700 mb-4">
                Your Proof of Human SBT has been minted!
              </p>
              <div className="bg-green-100 p-4 rounded-lg mb-4">
                <p className="text-sm text-green-800 mb-2">
                  You&apos;ve been verified as a unique human! Your SBT is now in your wallet.
                </p>
                {mintTxHash && (
                  <div className="mt-3 pt-3 border-t border-green-200">
                    <p className="text-xs text-green-700 mb-2 font-medium">Transaction Hash:</p>
                    <div className="bg-white p-2 rounded border border-green-300">
                      <p className="text-xs font-mono text-gray-700 break-all mb-2">
                        {mintTxHash}
                      </p>
                      <a
                        href={`${SNOWTRACE_BASE_URL}/${mintTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        View on Snowtrace
                        <svg
                          className="w-3 h-3 ml-1"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                          />
                        </svg>
                      </a>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-sm text-gray-600">
                You can now proceed to claim your airdrop!
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // State 6: Failed
  if (verificationState === 'failed') {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-red-200 bg-red-50">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-red-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-red-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Verification Failed</h2>
          <p className="text-gray-700 mb-4">
            We couldn&apos;t verify your liveness. Please try again.
          </p>
          <div className="bg-red-100 p-4 rounded-lg mb-4">
            <p className="text-sm text-red-800">
              Make sure you&apos;re in a well-lit area and looking directly at the camera.
            </p>
          </div>
          <button
            onClick={handleRetry}
            className="w-full px-6 py-3 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 active:bg-red-800 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return null;
}
