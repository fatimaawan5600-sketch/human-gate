'use client';

import { useEffect, useState } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { LivenessCheck } from '@/components/LivenessCheck';
import { ClaimAirdrop } from '@/components/ClaimAirdrop';
import { useHumanGate } from '@/hooks/useHumanGate';
import { useChainId, useSwitchChain } from 'wagmi';
import { toast } from 'react-hot-toast';

const FUJI_CHAIN_ID = 43113;

export default function Home() {
  const [mounted, setMounted] = useState(false);
  
  const { isConnected, hasSBT, refetchSBT } = useHumanGate();
  const chainId = useChainId();
  const { switchChain, isPending } = useSwitchChain();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isOnWrongNetwork = isConnected && chainId !== FUJI_CHAIN_ID;

  const handleVerificationComplete = () => {
    toast.success('Verification complete! Refreshing status...');
    // Trigger refetch of SBT ownership after minting
    refetchSBT();
  };

  const handleSwitchNetwork = () => {
    switchChain({ chainId: FUJI_CHAIN_ID });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Human Gate
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            AI-Powered Sybil-Resistant Protocol
          </p>
        </header>

        {/* Wallet Connection Section */}
        <div className="flex justify-center mb-8">
          <ConnectButton />
        </div>

        {/* Conditional Rendering Based on Connection & SBT Status */}
        <main className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {/* SSR hydration guard - prevent wallet state mismatch */}
          {!mounted ? (
            <div className="text-center py-12">
              <div className="flex items-center justify-center space-x-2 mb-4">
                <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-gray-600 dark:text-gray-300">Loading application...</p>
              </div>
            </div>
          ) : (
            <>
              {/* Wrong Network Warning */}
              {isOnWrongNetwork && (
                <div className="mb-8 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-400 dark:border-yellow-600 rounded-xl p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 text-3xl">⚠️</div>
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                        Wrong Network Detected
                      </h3>
                      <p className="text-yellow-700 dark:text-yellow-300 mb-4">
                        Please switch to <strong>Avalanche Fuji Testnet</strong> to continue. 
                        This application only works on Fuji (Chain ID: 43113).
                      </p>
                      <button
                        onClick={handleSwitchNetwork}
                        disabled={isPending}
                        className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-yellow-400 text-white font-semibold px-6 py-3 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
                      >
                        {isPending ? 'Switching...' : 'Switch to Avalanche Fuji'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Main Content - Only show if on correct network or not connected */}
              {!isOnWrongNetwork && (
                <>
                  {!isConnected && (
                    <div className="text-center py-12">
                      <h2 className="text-3xl font-semibold text-gray-800 dark:text-white mb-4">
                        Welcome to Human Gate
                      </h2>
                      <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
                        Connect your wallet to prove you&apos;re human and claim your airdrop.
                        Our AI-powered liveness verification ensures only real humans can participate.
                      </p>
                      <div className="flex flex-col items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                        <div className="flex items-center gap-2">
                          <span className="text-green-500">✓</span>
                          <span>Facial liveness verification</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-green-500">✓</span>
                          <span>Soulbound Token (SBT) minting</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-green-500">✓</span>
                          <span>Sybil-resistant airdrop claims</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {isConnected && !hasSBT && (
                    <div>
                      <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-6 text-center">
                        Verify Your Humanity
                      </h2>
                      <p className="text-gray-600 dark:text-gray-300 mb-8 text-center">
                        Complete the liveness check to receive your Soulbound Token and unlock airdrop claims.
                      </p>
                      <LivenessCheck onVerificationComplete={handleVerificationComplete} />
                    </div>
                  )}

                  {isConnected && hasSBT && (
                    <div>
                      <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-6 text-center">
                        Claim Your Airdrop
                      </h2>
                      <p className="text-gray-600 dark:text-gray-300 mb-8 text-center">
                        You&apos;re verified! Claim your airdrop rewards below.
                      </p>
                      <ClaimAirdrop />
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="text-center mt-12 text-sm text-gray-500 dark:text-gray-400">
          <p>Powered by AWS Rekognition & Ethereum Smart Contracts</p>
        </footer>
      </div>
    </div>
  );
}

