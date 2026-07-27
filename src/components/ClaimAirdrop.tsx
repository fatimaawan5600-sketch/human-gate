'use client';

import { useEffect, useState } from 'react';
import { useHumanGate } from '@/hooks/useHumanGate';
import toast from 'react-hot-toast';

export function ClaimAirdrop() {
  const [mounted, setMounted] = useState(false);
  
  const {
    address,
    isConnected,
    hasSBT,
    isSBTLoading,
    hasClaimed,
    isClaimedLoading,
    claimAirdrop,
    isClaiming,
    isClaimSuccess,
    claimTxHash,
  } = useHumanGate();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Show toast notifications for claim lifecycle
  useEffect(() => {
    if (isClaiming) {
      toast.loading('Claiming airdrop...', { id: 'claim' });
    }
  }, [isClaiming]);

  useEffect(() => {
    if (isClaimSuccess && claimTxHash) {
      toast.success('Airdrop claimed successfully!', { id: 'claim' });
    }
  }, [isClaimSuccess, claimTxHash]);

  const handleClaim = () => {
    try {
      claimAirdrop();
      toast.loading('Initiating claim transaction...', { id: 'claim-start' });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to claim airdrop';
      toast.error(errorMessage, { id: 'claim-error' });
      console.error('Claim error:', error);
    }
  };

  // SSR hydration guard - prevent wallet state mismatch
  if (!mounted) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="flex items-center justify-center space-x-2">
          <div className="w-5 h-5 border-2 border-gray-300 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Loading state while checking status
  if (isSBTLoading || isClaimedLoading) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="flex items-center justify-center space-x-2">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-600">Checking status...</p>
        </div>
      </div>
    );
  }

  // State 1: Wallet not connected
  if (!isConnected || !address) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Claim Airdrop</h2>
          <p className="text-gray-600">Connect your wallet to continue</p>
        </div>
      </div>
    );
  }

  // State 2: No SBT (verification incomplete)
  if (!hasSBT) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Claim Airdrop</h2>
          <p className="text-gray-600 mb-4">
            You need to complete verification and receive an SBT before claiming the airdrop.
          </p>
          <button
            disabled
            className="w-full px-6 py-3 bg-gray-300 text-gray-500 font-medium rounded-lg cursor-not-allowed"
          >
            Claim Not Available
          </button>
        </div>
      </div>
    );
  }

  // State 3: Already claimed
  if (hasClaimed) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-green-200 bg-green-50">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Airdrop Claimed</h2>
          <p className="text-gray-700 mb-4">You&apos;ve already claimed your airdrop!</p>
          <div className="inline-flex items-center px-4 py-2 bg-green-100 text-green-800 rounded-lg">
            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-medium">Claimed</span>
          </div>
        </div>
      </div>
    );
  }

  // State 6: Claim success
  if (isClaimSuccess && claimTxHash) {
    return (
      <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-green-200">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Success!</h2>
          <p className="text-gray-700 mb-4">
            Your airdrop has been claimed successfully! 🎉
          </p>
          <div className="bg-gray-50 p-4 rounded-lg mb-4">
            <p className="text-sm text-gray-600 mb-2">Transaction Hash:</p>
            <a
              href={`https://testnet.snowtrace.io/tx/${claimTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 text-sm font-mono break-all underline"
            >
              {claimTxHash}
            </a>
          </div>
          <p className="text-sm text-gray-500">
            View your transaction on the explorer ↑
          </p>
        </div>
      </div>
    );
  }

  // State 4 & 5: Can claim OR claiming in progress
  return (
    <div className="w-full max-w-md mx-auto p-6 bg-white rounded-lg shadow-md border border-gray-200">
      <div className="text-center">
        <h2 className="text-xl font-semibold text-gray-800 mb-2">Claim Airdrop</h2>
        <p className="text-gray-600 mb-4">
          You&apos;re eligible to claim 100 ATT tokens!
        </p>
        <button
          onClick={handleClaim}
          disabled={isClaiming}
          className={`w-full px-6 py-3 font-medium rounded-lg transition-colors ${
            isClaiming
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800'
          }`}
        >
          {isClaiming ? (
            <span className="flex items-center justify-center space-x-2">
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Claiming...</span>
            </span>
          ) : (
            'Claim Airdrop'
          )}
        </button>
        {address && (
          <p className="text-xs text-gray-500 mt-3">
            Connected: {address.slice(0, 6)}...{address.slice(-4)}
          </p>
        )}
      </div>
    </div>
  );
}
