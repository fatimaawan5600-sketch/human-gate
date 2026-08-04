# Fast Refresh State Loss - Root Cause Analysis

## 🎯 FINDINGS

### Root Cause Identified: Two-Part Problem

#### **Part 1: Fast Refresh Triggers Component Remount**
- Next.js Fast Refresh is triggering automatically (even without file saves)
- This causes the admin page component to remount
- On remount, all React state resets to initial values
- `isAuthenticated` goes from `true` back to `false`
- Result: User sees Step 2 again even though backend auth succeeded

#### **Part 2: useEffect Watches for Address Changes (Line 96-108)**
**CRITICAL FINDING:**

```typescript
// Watch for wallet changes and reset authentication
useEffect(() => {
  if (mounted && isAuthenticated) {
    // When wallet changes, reset auth state to re-verify
    setIsAuthenticated(false);  // ← RESETS AUTH!
    setNonce(null);
    setMessage(null);
    // ... more resets
  }
}, [address, mounted, isAuthenticated]);  // ← Dependency on 'address'
```

**The Problem:**
- This useEffect is triggered whenever `address` changes
- During Fast Refresh or component remount, wagmi's `useAccount()` hook may:
  - Briefly return `undefined` for address
  - Re-initialize and return the address again
  - This causes `address` to "change" even though it's the same wallet
- When `address` dependency changes + `isAuthenticated` is `true`, the useEffect fires
- It resets `isAuthenticated` to `false`
- **This is the smoking gun!**

---

## 🔍 What's Triggering Fast Refresh?

### Possible Causes:

1. **TypeScript Build Info Updates**
   - `tsconfig.tsbuildinfo` may be auto-updating
   - TypeScript compiler writes this file during type-checking
   - Next.js might be watching this file

2. **Next.js Cache Updates**
   - `.next/` directory files may be regenerating
   - Build artifacts, traces, or hot-reload manifests

3. **Editor Auto-Save / Format-on-Save**
   - Some editors auto-save or format files
   - VSCode with Kiro might have auto-save enabled

4. **File System Watchers**
   - Some antivirus or backup software triggers file events
   - Can cause spurious "file changed" notifications

5. **Hot Module Replacement (HMR) Bug**
   - Next.js HMR might have a bug in this version
   - Some dependency update might trigger false rebuilds

---

## 📊 Diagnostic Logging Added

### Component Mount Detection
```typescript
console.log('🔄 [ADMIN PAGE] Component mounted/rendered at:', new Date().toISOString());
```
- Logs every time the component function runs
- Will show if Fast Refresh causes remount

### State Tracking
```typescript
console.log('📊 [ADMIN PAGE] Current state:', {
  mounted,
  isAuthenticated,
  isAuthenticating,
  hasNonce: !!nonce,
  hasError: !!authError,
});
```
- Shows current state on every render
- Will reveal state changes after Fast Refresh

### useEffect Wallet Watch
```typescript
console.log('⚠️ [ADMIN PAGE] Wallet watch useEffect triggered', {
  mounted,
  isAuthenticated,
  address,
  isConnected,
});

if (mounted && isAuthenticated) {
  console.log('🔴 [ADMIN PAGE] RESETTING AUTH STATE due to wallet change!');
  setIsAuthenticated(false);
  // ...
}
```
- Logs every time the wallet watch useEffect fires
- Shows if address is changing (causing the reset)

---

## 🧪 What to Test Next

### Test 1: Confirm Component Remount
**Look for in browser console:**
```
🔄 [ADMIN PAGE] Component mounted/rendered at: 2026-07-29T...
```
- If this appears **after** successful auth → Component remounted
- If it appears **multiple times during the test** → Fast Refresh is happening

### Test 2: Confirm useEffect Reset
**Look for in browser console:**
```
⚠️ [ADMIN PAGE] Wallet watch useEffect triggered
🔴 [ADMIN PAGE] RESETTING AUTH STATE due to wallet change!
```
- If this appears **after setting isAuthenticated to true** → useEffect is the culprit
- Check what the `address` value is before/after

### Test 3: Monitor Fast Refresh
**Look for in terminal:**
```
[Fast Refresh] rebuilding
```
- Count how many times this appears during a single test
- Note the timing (does it happen right after "Setting isAuthenticated to true"?)

---

## 🛠️ PROPOSED FIXES

### Option A: Session-Based Authentication (Recommended)

**Problem:** React state is lost on remount.

**Solution:** Check session validity on component mount using the httpOnly cookie.

**Implementation:**
1. Add a new API endpoint: `GET /api/admin/auth/check-session`
2. On component mount, call this endpoint
3. If session cookie is valid, backend returns `{ authenticated: true }`
4. Frontend sets `isAuthenticated` based on backend response
5. Result: Even if component remounts, it re-checks auth status

**Advantages:**
- Survives Fast Refresh / remounts
- Survives page refreshes
- More secure (single source of truth is backend session)
- Handles session expiry properly

**Code Changes:**
```typescript
// New endpoint: src/app/api/admin/auth/check-session/route.ts
export async function GET(request: NextRequest) {
  const sessionToken = getAdminSessionFromRequest(request);
  const isValid = verifyAdminSession(sessionToken);
  
  if (isValid) {
    return NextResponse.json({ authenticated: true });
  }
  
  return NextResponse.json({ authenticated: false }, { status: 401 });
}

// Admin page: Check on mount
useEffect(() => {
  if (mounted) {
    checkExistingSession();
  }
}, [mounted]);

async function checkExistingSession() {
  try {
    const response = await fetch('/api/admin/auth/check-session', {
      credentials: 'include',
    });
    
    if (response.ok) {
      setIsAuthenticated(true);
    }
  } catch (error) {
    // Session invalid or expired
    setIsAuthenticated(false);
  }
}
```

---

### Option B: Fix useEffect Dependencies

**Problem:** useEffect resets auth when `address` dependency changes.

**Solution:** Make the dependency check more robust.

**Implementation:**
```typescript
// Use useRef to track previous address
const prevAddressRef = useRef<string | undefined>(address);

useEffect(() => {
  // Only reset if address actually changed (not just re-initialized)
  if (mounted && isAuthenticated && address !== prevAddressRef.current) {
    console.log('Address changed from', prevAddressRef.current, 'to', address);
    // Reset auth state
    setIsAuthenticated(false);
    // ... rest of resets
  }
  
  prevAddressRef.current = address;
}, [address, mounted, isAuthenticated]);
```

**Advantages:**
- Simpler change
- Still resets on real wallet switches

**Disadvantages:**
- Doesn't survive page refresh
- Still vulnerable to Fast Refresh if address briefly becomes undefined

---

### Option C: Eliminate Fast Refresh Triggers

**Problem:** Something is causing unwanted Fast Refresh events.

**Solution:** Find and eliminate the source.

**Investigation Steps:**
1. Check if `tsconfig.tsbuildinfo` is being watched
   - Add to `.gitignore` or `.next/watch-ignore` (if exists)
2. Disable TypeScript build in dev mode (use babel only)
3. Check Next.js config for custom watch settings
4. Upgrade/downgrade Next.js version if it's a known bug

**Advantages:**
- Fixes the underlying issue

**Disadvantages:**
- Hard to identify exact cause
- May not be under your control (editor, OS, etc.)

---

## 🎯 RECOMMENDED APPROACH

**Implement Option A (Session-Based Auth)** - This is the most robust solution:

1. ✅ Survives Fast Refresh
2. ✅ Survives page refresh
3. ✅ Handles session expiry
4. ✅ Single source of truth (backend)
5. ✅ Industry best practice

**AND optionally also do Option B** (fix useEffect) as defense-in-depth.

---

## 📋 Next Steps

1. **Run test with new logging** to confirm:
   - Component is remounting (multiple mount logs)
   - useEffect is firing and resetting state (reset logs)
   - Exact timing of Fast Refresh vs state changes

2. **Based on logs, decide:**
   - If remounting is the issue → Implement Option A
   - If useEffect is firing incorrectly → Implement Option B
   - If Fast Refresh is excessive → Investigate Option C

3. **Implement fix and retest**

---

## ⚠️ Current Diagnostic State

**Files Modified:**
- `src/app/admin/page.tsx` - Added mount/state/useEffect logging
- No logic changed yet - only diagnostic logging

**Ready for Testing:**
- Run auth flow again
- Watch for new log patterns in browser console
- Send me the results to confirm root cause before implementing fix
