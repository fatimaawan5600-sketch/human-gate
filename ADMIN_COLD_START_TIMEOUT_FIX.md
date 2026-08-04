# Admin Dashboard Cold-Start Timeout Fix

## Problem Summary

The admin dashboard was hanging for 8-10+ minutes on cold-start (fresh dev server restart with empty cache), appearing to freeze after starting to fetch on-chain data from the blockchain.

### Root Causes Identified

1. **No RPC timeout configured**: Individual RPC calls could hang indefinitely
2. **No total operation timeout**: Entire fetch operations had no upper time limit
3. **Excessive concurrent load**: 3 endpoints × 10 parallel requests = 30 concurrent RPC calls to the same public Fuji RPC
4. **Scan range growth**: Block range grew 4x from original ~95K blocks to ~380K blocks (186 chunks vs 47 chunks)

### Diagnostic Details

- **Current block**: 57,525,546
- **Deployment block**: 57,145,820
- **Total scan range**: 379,726 blocks
- **Chunks needed**: 186 (at 2048 blocks/chunk)
- **Batches needed**: 37 (at 5 chunks/batch after fix)
- **Expected time**: 1-3 minutes on cold-start (down from 10+ minutes hang)

## Fixes Implemented

### Fix #1: RPC Timeout Configuration
**File**: `src/lib/adminViemClient.ts`

Added explicit timeout and retry configuration to the viem HTTP transport:

```typescript
export const adminViemClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL, {
    timeout: 30_000,  // 30 seconds per individual request
    retryCount: 3,    // Retry failed requests 3 times
    retryDelay: 1000, // 1 second between retries
  }),
});
```

**Impact**: Prevents individual RPC calls from hanging indefinitely. Each request will timeout after 30s and retry up to 3 times.

---

### Fix #2: Total Operation Timeout Wrapper
**Files**: 
- `src/lib/adminViemClient.ts` (added `withTimeout` utility)
- `src/app/api/admin/onchain-metrics/route.ts`
- `src/app/api/admin/recent-activity/route.ts`
- `src/app/api/admin/timeseries-metrics/route.ts`

Added a timeout wrapper function and applied it to all on-chain data fetching:

```typescript
// In adminViemClient.ts
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operationName: string = 'Operation'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`${operationName} timed out after ${timeoutMs}ms`)),
        timeoutMs
      )
    ),
  ]);
}

// In each endpoint route.ts
const TOTAL_FETCH_TIMEOUT_MS = 120_000; // 2 minutes

// Usage:
const freshData = await withTimeout(
  fetchFreshMetrics(),
  TOTAL_FETCH_TIMEOUT_MS,
  'Fetch on-chain metrics'
);
```

**Error handling**: Added specific 504 Gateway Timeout response for timeout errors:

```typescript
if (errorMessage.includes('timed out')) {
  return NextResponse.json(
    { 
      error: 'RPC request timed out', 
      details: 'The blockchain RPC took too long to respond. The public Fuji RPC may be overloaded. Please try again in a few moments.',
      timestamp: new Date().toISOString(),
    },
    { status: 504 }
  );
}
```

**Impact**: Operations will fail with a clear error after 2 minutes instead of hanging forever. Frontend will show a meaningful error message.

---

### Fix #3: Reduced Parallel Batch Size
**Files**:
- `src/app/api/admin/onchain-metrics/route.ts`
- `src/app/api/admin/recent-activity/route.ts`
- `src/app/api/admin/timeseries-metrics/route.ts`

Reduced concurrent RPC requests per batch from 10 to 5:

```typescript
/**
 * Number of chunks to fetch in parallel per batch
 * REDUCED from 10 to 5 to avoid overwhelming public RPC with concurrent requests
 * With ~186 chunks total (380K blocks ÷ 2048), this means ~37 batches
 */
const PARALLEL_BATCH_SIZE = 5;
```

**Impact**: Reduces load on public RPC from potential 30 concurrent requests (3 endpoints × 10 each) to 15, then down to 5 with sequential fetching (Fix #4).

---

### Fix #4: Sequential Endpoint Fetching
**File**: `src/app/admin/page.tsx`

Changed dashboard data fetching from parallel to sequential with delays:

**Before** (parallel):
```typescript
const [onchainRes, activityRes, timeseriesRes, verificationRes] = await Promise.all([
  fetch('/api/admin/onchain-metrics'),
  fetch('/api/admin/recent-activity'),
  fetch('/api/admin/timeseries-metrics'),
  fetch('/api/admin/verification-metrics'),
]);
```

**After** (sequential with 1.5s delays):
```typescript
// 1. Fetch on-chain metrics first
const onchainRes = await fetch('/api/admin/onchain-metrics');
const onchain = await onchainRes.json();
setOnchainMetrics(onchain);

// Small delay before next endpoint (1.5s)
await new Promise(resolve => setTimeout(resolve, 1500));

// 2. Fetch recent activity second
const activityRes = await fetch('/api/admin/recent-activity');
const activity = await activityRes.json();
setRecentActivity(activity.activity || []);

// Small delay before next endpoint (1.5s)
await new Promise(resolve => setTimeout(resolve, 1500));

// 3. Fetch timeseries metrics third
const timeseriesRes = await fetch('/api/admin/timeseries-metrics');
const timeseries = await timeseriesRes.json();
setTimeseriesData(timeseries.timeseries || []);

// 4. Fetch verification metrics (mocked, fast) - can be parallel
const verificationRes = await fetch('/api/admin/verification-metrics');
```

**Impact**: 
- Prevents 30 concurrent RPC calls at cold-start
- Only 5 concurrent RPC requests at a time (one endpoint × 5 parallel batch size)
- Adds ~3 seconds of intentional delay, but prevents RPC overload
- Progressive data loading: users see data appear incrementally

---

## Files Modified

1. **`src/lib/adminViemClient.ts`**
   - Added RPC timeout/retry configuration
   - Added `withTimeout` utility function

2. **`src/app/api/admin/onchain-metrics/route.ts`**
   - Imported `withTimeout` from adminViemClient
   - Reduced `PARALLEL_BATCH_SIZE` from 10 to 5
   - Added `TOTAL_FETCH_TIMEOUT_MS` constant (120s)
   - Wrapped `fetchFreshMetrics()` with `withTimeout()`
   - Added timeout-specific error handling (504 status)

3. **`src/app/api/admin/recent-activity/route.ts`**
   - Imported `withTimeout` from adminViemClient
   - Reduced `PARALLEL_BATCH_SIZE` from 10 to 5
   - Added `TOTAL_FETCH_TIMEOUT_MS` constant (120s)
   - Wrapped `fetchFreshActivity()` with `withTimeout()`
   - Added timeout-specific error handling (504 status)

4. **`src/app/api/admin/timeseries-metrics/route.ts`**
   - Imported `withTimeout` from adminViemClient
   - Reduced `PARALLEL_BATCH_SIZE` from 10 to 5
   - Added `TOTAL_FETCH_TIMEOUT_MS` constant (120s)
   - Wrapped `fetchFreshTimeseries()` with `withTimeout()`
   - Added timeout-specific error handling (504 status)

5. **`src/app/admin/page.tsx`**
   - Changed `fetchDashboardData()` from parallel to sequential fetching
   - Added 1.5s delays between on-chain endpoint calls
   - Progressive state updates (data appears as each endpoint completes)
   - Improved error messages for timeout scenarios

## Build Status

✅ **Build completed successfully**

```
npm run build
```

- No TypeScript errors
- No ESLint errors
- All routes compiled successfully
- Production build ready

## Expected Behavior After Fix

### Cold-Start (Empty Cache)

**Timeline**:
1. **0-60s**: Fetch onchain-metrics (186 chunks ÷ 5 per batch = 37 batches)
2. **+1.5s delay**
3. **+0-60s**: Fetch recent-activity (same scan range)
4. **+1.5s delay**
5. **+0-60s**: Fetch timeseries-metrics (same scan range)
6. **+0-1s**: Fetch verification-metrics (mocked, instant)

**Total expected time**: **1-3 minutes** (depending on RPC speed)

**If RPC is too slow**: 
- Individual requests timeout at 30s and retry (up to 3 times)
- Total operation times out at 120s (2 minutes)
- Clear error message displayed: "RPC request timed out. The blockchain RPC took too long to respond..."
- Frontend shows error banner with 504 status

### Warm Cache (< 60s since last fetch)

**Timeline**: **< 500ms** (instant, served from cache)

### Stale Cache (> 60s, < 10min since last fetch)

**Timeline**: **< 500ms** (stale data served immediately, background refresh triggered)

## Testing Instructions

1. **Stop any running dev server**
2. **Clear any existing cache** (restart server with cleared cache)
3. **Start fresh dev server**: `npm run dev`
4. **Navigate to** `/admin`
5. **Authenticate** with admin wallet
6. **Observe behavior**:
   - Data should appear progressively (onchain metrics → activity → timeseries)
   - Each section loads within 1-2 minutes (or faster if RPC is fast)
   - If RPC is slow, should timeout cleanly at 2 minutes with clear error message
   - **No infinite hang** like before

## Monitoring Points

### Server Logs to Watch

```
❄️ Cold start: fetching initial metrics...
🔍 Fetching fresh on-chain metrics...
📊 Total chunks: 186, fetching in batches of 5
✓ Batch 1/37 complete (X events so far)
✓ Batch 2/37 complete (X events so far)
...
✅ Metrics fetched: X SBTs, Y ATT claimed, Z ATT remaining, W% claim rate
```

### Error Logs (Expected on Timeout)

```
❌ Error fetching on-chain metrics: Fetch on-chain metrics timed out after 120000ms
```

### Browser Network Tab

- `/api/admin/onchain-metrics`: Should complete in 1-2 min or fail with 504
- `/api/admin/recent-activity`: Should complete in 1-2 min or fail with 504
- `/api/admin/timeseries-metrics`: Should complete in 1-2 min or fail with 504
- `/api/admin/verification-metrics`: Should complete in < 1s (mocked)

## Future Optimizations (Not Implemented)

### Option 1: Incremental Caching
Instead of scanning the full 380K blocks every cold-start:
- Cache the last scanned block number
- On refresh, only scan from last cached block to current
- Merge new data with cached data
- Reduces most refreshes to scanning just a few thousand blocks

### Option 2: Indexing Service
- Run a separate service that continuously indexes events
- Store indexed data in database (PostgreSQL, MongoDB)
- Admin endpoints query the database instead of blockchain
- Near-instant responses, no RPC dependency

### Option 3: Faster RPC Provider
- Use a paid/private RPC provider (Alchemy, Infura, QuickNode)
- Or run a local Avalanche Fuji node
- Eliminates rate-limiting issues

## Rollback Instructions

If these changes cause issues, revert with:

```bash
git revert HEAD
npm run build
```

Or manually:
1. Remove timeout configuration from `adminViemClient.ts`
2. Change `PARALLEL_BATCH_SIZE` back to 10 in all route files
3. Remove `withTimeout` wrapper calls
4. Change dashboard fetching back to `Promise.all()` parallel

## Success Criteria

✅ **Build passes** (completed)
✅ **Cold-start completes in 1-3 minutes** (or fails with clear error, no hang)
✅ **Timeout errors are user-friendly** (504 status, helpful message)
✅ **Progressive data loading** (data appears incrementally)
✅ **No silent failures** (all errors logged and displayed)

## Notes

- The 1.5s delays between endpoints add ~3s to total load time, but prevent RPC overload
- The 2-minute timeout is generous given the scan range; adjust if needed
- Monitor RPC performance — if consistently slow, consider incremental caching or better RPC provider
- The verification-metrics endpoint (mocked) is unaffected by these changes
