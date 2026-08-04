'use client';

/**
 * Admin Dashboard
 * 
 * Protected route - requires signature-based authentication from ADMIN_WALLET_ADDRESS.
 * Shows wallet connection gate and signature verification before displaying dashboard.
 * 
 * Session Management:
 * - Checks for existing valid session on mount (survives Fast Refresh / remounts)
 * - Only prompts for signature if no valid session exists
 * - Session stored in httpOnly cookie (secure, persistent)
 */

import { useEffect, useState, useRef } from 'react';
import { useAccount, useSignMessage } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { AdminStatCard } from '@/components/AdminStatCard';
import { AdminActivityTable } from '@/components/AdminActivityTable';
import { AdminMetricsChart } from '@/components/AdminMetricsChart';

// Types for API responses
interface OnchainMetrics {
  totalSBTsMinted: number;
  totalATTClaimed: number;
  attRemainingBalance: number; // API returns number, not string
  claimRate: number; // API returns "claimRate", not "claimRatePercentage"
  timestamp: string;
}

interface ActivityEvent {
  type: 'mint' | 'claim';
  walletAddress: string; // API returns "walletAddress", not "wallet"
  truncatedAddress: string; // API also provides this
  txHash: string;
  blockNumber: number;
  timestamp: string; // API returns ISO string, not unix timestamp number
}

interface RecentActivity {
  activity: ActivityEvent[];
  timestamp: number;
}

interface TimeseriesDataPoint {
  date: string;
  mints: number;
  claims: number;
}

interface TimeseriesMetrics {
  timeseries: TimeseriesDataPoint[];
  timestamp: number;
}

interface VerificationMetrics {
  totalAttempts: number;
  successfulVerifications: number;
  failedVerifications: number;
  last24hAttempts: number;
  timestamp: number;
}

export default function AdminDashboard() {
  const [mounted, setMounted] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true); // New: session check loading state
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Dashboard data states
  const [onchainMetrics, setOnchainMetrics] = useState<OnchainMetrics | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityEvent[]>([]);
  const [timeseriesData, setTimeseriesData] = useState<TimeseriesDataPoint[]>([]);
  const [verificationMetrics, setVerificationMetrics] = useState<VerificationMetrics | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  // Track previous address to detect actual changes (Option B: defense-in-depth)
  const prevAddressRef = useRef<string | undefined>(address);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check for existing session on mount (Option A: session-based auth)
  useEffect(() => {
    if (mounted) {
      checkExistingSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Check if valid session already exists
  const checkExistingSession = async () => {
    setIsCheckingSession(true);
    
    try {
      const response = await fetch('/api/admin/auth/check-session', {
        method: 'GET',
        credentials: 'include', // Include httpOnly cookie
      });

      if (response.ok) {
        const data = await response.json();
        if (data.authenticated) {
          setIsAuthenticated(true);
        }
      }
    } catch (error) {
      // Session check failed - user needs to authenticate
      console.error('Session check error:', error);
    } finally {
      setIsCheckingSession(false);
    }
  };

  // Watch for wallet changes and reset authentication (Option B: fixed)
  useEffect(() => {
    // Only reset if address ACTUALLY changed to a different value
    // (not just re-initialized to the same value or briefly undefined)
    if (mounted && isAuthenticated && address && prevAddressRef.current && address !== prevAddressRef.current) {
      // Real wallet switch detected - reset auth state
      setIsAuthenticated(false);
      setNonce(null);
      setMessage(null);
      setAuthError(null);
      setOnchainMetrics(null);
      setRecentActivity([]);
      setTimeseriesData([]);
      setVerificationMetrics(null);
    }
    
    // Update ref to current address (only if defined)
    if (address) {
      prevAddressRef.current = address;
    }
  }, [address, mounted, isAuthenticated]);

  // Fetch dashboard data after authentication
  useEffect(() => {
    if (isAuthenticated && !isLoadingData && !onchainMetrics) {
      fetchDashboardData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const fetchDashboardData = async () => {
    setIsLoadingData(true);
    setDataError(null);

    try {
      // Fetch endpoints SEQUENTIALLY with delays to avoid overwhelming RPC
      // This prevents 30 concurrent RPC requests (3 endpoints × 10 parallel each)
      
      // 1. Fetch on-chain metrics first
      const onchainRes = await fetch('/api/admin/onchain-metrics');
      if (!onchainRes.ok) {
        if (onchainRes.status === 401) {
          throw new Error('Session expired. Please re-authenticate.');
        }
        throw new Error('Failed to fetch on-chain metrics');
      }
      const onchain = await onchainRes.json();
      setOnchainMetrics(onchain);

      // Small delay before next endpoint (1.5s)
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 2. Fetch recent activity second
      const activityRes = await fetch('/api/admin/recent-activity');
      if (!activityRes.ok) {
        if (activityRes.status === 401) {
          throw new Error('Session expired. Please re-authenticate.');
        }
        throw new Error('Failed to fetch recent activity');
      }
      const activity = await activityRes.json();
      setRecentActivity(activity.activity || []);

      // Small delay before next endpoint (1.5s)
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 3. Fetch timeseries metrics third
      const timeseriesRes = await fetch('/api/admin/timeseries-metrics');
      if (!timeseriesRes.ok) {
        if (timeseriesRes.status === 401) {
          throw new Error('Session expired. Please re-authenticate.');
        }
        throw new Error('Failed to fetch timeseries metrics');
      }
      const timeseries = await timeseriesRes.json();
      setTimeseriesData(timeseries.timeseries || []);

      // No delay needed after last on-chain endpoint
      
      // 4. Fetch verification metrics (mocked, fast) - can be parallel
      const verificationRes = await fetch('/api/admin/verification-metrics');
      if (!verificationRes.ok) {
        if (verificationRes.status === 401) {
          throw new Error('Session expired. Please re-authenticate.');
        }
        throw new Error('Failed to fetch verification metrics');
      }
      const verification = await verificationRes.json();
      setVerificationMetrics(verification);

    } catch (error) {
      console.error('Dashboard data fetch error:', error);
      setDataError(error instanceof Error ? error.message : 'Failed to load dashboard data');
      
      // If session expired, reset authentication
      if (error instanceof Error && error.message.includes('Session expired')) {
        setIsAuthenticated(false);
        setNonce(null);
        setMessage(null);
      }
    } finally {
      setIsLoadingData(false);
    }
  };

  // Request nonce when wallet connects
  const requestNonce = async () => {
    if (!address) return;

    setIsAuthenticating(true);
    setAuthError(null);

    try {
      const response = await fetch('/api/admin/auth/nonce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to get nonce');
      }

      setNonce(data.nonce);
      setMessage(data.message);
    } catch (error) {
      console.error('Nonce request error:', error);
      setAuthError(error instanceof Error ? error.message : 'Failed to request nonce');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Sign message and verify
  const handleSignAndVerify = async () => {
    if (!address || !message || !nonce) return;

    setIsAuthenticating(true);
    setAuthError(null);

    try {
      // Request signature from wallet
      const signature = await signMessageAsync({ message });

      // Verify signature with backend
      const response = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address,
          message,
          signature,
          nonce,
        }),
        credentials: 'include', // Important: include cookies in request
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Verification failed');
      }

      // Success - session cookie is set automatically
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Verification error:', error);
      setAuthError(error instanceof Error ? error.message : 'Verification failed');
      // Reset nonce on error
      setNonce(null);
      setMessage(null);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // SSR hydration guard + session check loading
  if (!mounted || isCheckingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-gray-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">{!mounted ? 'Loading...' : 'Checking session...'}</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show gate
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="max-w-md w-full mx-4">
          <div className="bg-white rounded-2xl shadow-xl p-8">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="text-4xl mb-4">🔐</div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                Admin Access
              </h1>
              <p className="text-gray-600">
                Signature-based authentication required
              </p>
            </div>

            {/* Wallet Connection */}
            {!isConnected ? (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800 text-center">
                    Step 1: Connect your admin wallet
                  </p>
                </div>
                <div className="flex justify-center">
                  <ConnectButton />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Connected - Request Nonce */}
                {!nonce ? (
                  <>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <p className="text-sm text-green-800 text-center mb-2">
                        ✓ Wallet connected: {address?.slice(0, 6)}...{address?.slice(-4)}
                      </p>
                      <p className="text-sm text-gray-600 text-center">
                        Step 2: Request authentication challenge
                      </p>
                    </div>
                    <button
                      onClick={requestNonce}
                      disabled={isAuthenticating}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
                    >
                      {isAuthenticating ? 'Requesting...' : 'Request Authentication'}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <p className="text-sm text-amber-800 text-center mb-2">
                        ✓ Challenge received
                      </p>
                      <p className="text-sm text-gray-600 text-center">
                        Step 3: Sign message to prove ownership
                      </p>
                    </div>
                    <button
                      onClick={handleSignAndVerify}
                      disabled={isAuthenticating}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed"
                    >
                      {isAuthenticating ? 'Verifying...' : 'Sign to Verify'}
                    </button>
                  </>
                )}

                {/* Error Display */}
                {authError && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-sm text-red-800 text-center">
                      ⚠️ {authError}
                    </p>
                  </div>
                )}

                {/* Disconnect Button */}
                <div className="pt-4 border-t border-gray-200">
                  <div className="flex justify-center">
                    <ConnectButton />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Info Footer */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Only the configured admin wallet can access this dashboard
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated - show dashboard
  const verificationSuccessRate = verificationMetrics
    ? verificationMetrics.totalAttempts > 0
      ? Math.round((verificationMetrics.successfulVerifications / verificationMetrics.totalAttempts) * 100)
      : 0
    : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="text-gray-600 mt-1">
                Authenticated as: {address?.slice(0, 6)}...{address?.slice(-4)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchDashboardData}
                disabled={isLoadingData}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isLoadingData ? '↻ Refreshing...' : '↻ Refresh'}
              </button>
              <ConnectButton />
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {dataError && (
          <div className="mb-8 bg-red-50 border border-red-200 rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="text-2xl">⚠️</div>
              <div>
                <h3 className="text-lg font-semibold text-red-900">Error Loading Data</h3>
                <p className="text-red-700">{dataError}</p>
              </div>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
          <AdminStatCard
            title="Total SBTs Minted"
            value={onchainMetrics?.totalSBTsMinted ?? '-'}
            icon="🎫"
            subtitle="Unique verified humans"
            loading={isLoadingData && !onchainMetrics}
          />
          <AdminStatCard
            title="Total ATT Claimed"
            value={onchainMetrics?.totalATTClaimed ?? '-'}
            icon="🪙"
            subtitle="Tokens distributed"
            loading={isLoadingData && !onchainMetrics}
          />
          <AdminStatCard
            title="ATT Remaining"
            value={onchainMetrics?.attRemainingBalance ? onchainMetrics.attRemainingBalance.toLocaleString() : '-'}
            icon="💰"
            subtitle="Available in airdrop"
            loading={isLoadingData && !onchainMetrics}
          />
          <AdminStatCard
            title="Claim Rate"
            value={onchainMetrics?.claimRate !== undefined ? `${onchainMetrics.claimRate.toFixed(1)}%` : '-'}
            icon="📊"
            subtitle="Users who claimed"
            loading={isLoadingData && !onchainMetrics}
          />
          <AdminStatCard
            title="Verification Attempts"
            value={verificationMetrics?.totalAttempts ?? '-'}
            icon="🔍"
            subtitle="Total liveness checks"
            loading={isLoadingData && !verificationMetrics}
          />
          <AdminStatCard
            title="Success Rate"
            value={verificationMetrics ? `${verificationSuccessRate}%` : '-'}
            icon="✅"
            subtitle="Successful verifications"
            loading={isLoadingData && !verificationMetrics}
          />
          <AdminStatCard
            title="Last 24h Attempts"
            value={verificationMetrics?.last24hAttempts ?? '-'}
            icon="📅"
            subtitle="Recent activity"
            loading={isLoadingData && !verificationMetrics}
          />
          <AdminStatCard
            title="Failed Verifications"
            value={verificationMetrics?.failedVerifications ?? '-'}
            icon="❌"
            subtitle="Rejected or abandoned"
            loading={isLoadingData && !verificationMetrics}
          />
        </div>

        {/* Charts and Tables Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 mb-8">
          {/* Chart - Takes 2 columns */}
          <div className="xl:col-span-2">
            <AdminMetricsChart 
              data={timeseriesData} 
              loading={isLoadingData && timeseriesData.length === 0}
            />
          </div>

          {/* Activity Table - Takes 1 column */}
          <div className="xl:col-span-1">
            <AdminActivityTable 
              activities={recentActivity} 
              loading={isLoadingData && recentActivity.length === 0}
            />
          </div>
        </div>

        {/* Footer Info */}
        <div className="text-center text-sm text-gray-500">
          <p>Session valid for 4 hours • Last updated: {onchainMetrics?.timestamp ? new Date(onchainMetrics.timestamp).toLocaleTimeString() : '-'}</p>
        </div>
      </div>
    </div>
  );
}
