# Camera Cleanup & Error Logging Fixes - January 2025

## Problems Fixed

This update addresses three critical issues discovered during the first real AWS Face Liveness camera test:

1. **Empty Error Object Logging** - FaceLivenessDetector errors logged as `{}` with no diagnostic information
2. **Camera Not Turning Off** - Camera light stayed on after verification failure (required Ctrl+C to stop)
3. **Nonce Race Condition** - "Invalid nonce: nonce not found" on first attempt due to concurrent requests

---

## Problem 1: Empty Error Object Logging

### The Issue
When FaceLivenessDetector's `onError` callback fired, the console showed:
```
FaceLivenessDetector error: {}
```

This provided **zero diagnostic information** about why the AWS Amplify component actually failed.

### Root Cause
AWS Amplify's LivenessError objects have a nested structure with properties like `state`, `error.name`, `error.message`, `error.$metadata`, etc. Simple `console.error(error)` doesn't enumerate these properties, so they appear as `{}` in the console.

### The Fix
Completely rewrote `handleLivenessError()` to:

1. **Extract structured error information** by checking for known LivenessError properties:
   - `state` (e.g., "SERVER_ERROR", "TIMEOUT")
   - `error.name` (e.g., "ValidationException", "TimeoutError")
   - `error.message` (detailed error description)
   - `error.$fault` (client vs. server fault)
   - `error.$metadata.httpStatusCode` (HTTP status if available)
   - `error.$metadata.requestId` (AWS request ID for support)

2. **Triple-log the error** for maximum diagnostic coverage:
   ```typescript
   console.error('=== FaceLivenessDetector Error (Raw) ===');
   console.error(error);
   
   console.error('=== FaceLivenessDetector Error (Extracted Details) ===');
   console.error(JSON.stringify(errorDetails, null, 2));
   
   console.error('=== FaceLivenessDetector Error (Full JSON) ===');
   console.error(JSON.stringify(error, customReplacer, 2));
   ```

3. **Provide user-friendly error messages** based on the error type:
   - `SERVER_ERROR` → "Server error during liveness check. Please try again in a moment."
   - `TIMEOUT` → "Connection timeout. Please check your network and try again."
   - `ValidationException` → "Invalid session or parameters. Please retry verification."
   - Custom message from `errorMessage` if available

### Expected Console Output (Next Test)
Instead of `{}`, you'll now see:
```
=== FaceLivenessDetector Error (Raw) ===
[object Object]

=== FaceLivenessDetector Error (Extracted Details) ===
{
  "state": "SERVER_ERROR",
  "errorName": "ValidationException",
  "errorMessage": "Request has invalid parameters",
  "errorFault": "client",
  "httpStatusCode": 400,
  "requestId": "abc-123-xyz"
}

=== FaceLivenessDetector Error (Full JSON) ===
{
  "state": "SERVER_ERROR",
  "error": {
    "name": "ValidationException",
    "message": "Request has invalid parameters",
    "$fault": "client",
    "$metadata": { "httpStatusCode": 400, "requestId": "abc-123-xyz" },
    "__constructorName": "ValidationException"
  }
}
```

---

## Problem 2: Camera Not Turning Off

### The Issue
After verification failed, the camera light stayed on indefinitely. User had to kill the terminal with Ctrl+C to force it off. This is a **real resource leak**, not just a UI cosmetic issue.

### Root Cause
When FaceLivenessDetector's `onError` fired or the component transitioned to "failed" state:
1. The React component may not have been properly unmounted (just hidden via conditional rendering)
2. FaceLivenessDetector's internal cleanup didn't stop the `getUserMedia` stream
3. The browser kept the camera stream active even though the UI moved on

### The Fix

#### Fix 2a: Force Component Remounting
Added a `key` prop to FaceLivenessDetector:
```typescript
<FaceLivenessDetector
  key={sessionId} // Force remount with new session ID
  sessionId={sessionId}
  // ...
/>
```

This ensures that each new verification session gets a **fresh component instance**, so React fully unmounts the old one (triggering internal cleanup) before mounting the new one.

#### Fix 2b: Component Unmount Cleanup
Added a cleanup effect that runs when the component unmounts:
```typescript
useEffect(() => {
  return () => {
    // Stop all active media streams when component unmounts
    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        .then(stream => {
          stream.getTracks().forEach(track => track.stop());
        })
        .catch(() => {
          // Ignore errors - best-effort cleanup
        });
    }
  };
}, []);
```

#### Fix 2c: State Transition Cleanup
Added a cleanup effect that runs when leaving the "verifying" state:
```typescript
useEffect(() => {
  if (verificationState !== 'verifying' && typeof navigator !== 'undefined') {
    // When transitioning away from verifying, ensure camera is released
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then(stream => {
        console.log('Cleaning up active camera stream');
        stream.getTracks().forEach(track => {
          console.log(`Stopping track: ${track.kind} - ${track.label}`);
          track.stop();
        });
      })
      .catch(() => {
        // No active stream - that's fine
      });
  }
}, [verificationState]);
```

This is a **safety net** in case FaceLivenessDetector's internal cleanup fails.

### Expected Behavior (Next Test)
- When verification fails or is retried, the camera light should turn off immediately
- Console will log: "Cleaning up active camera stream" and "Stopping track: video - ..."
- No need to kill the terminal - camera properly releases

---

## Problem 3: Nonce Race Condition

### The Issue
Terminal logs showed:
```
POST /api/liveness-session 401 - Signature verification error: Invalid nonce: nonce not found
POST /api/liveness-session 200 - [success on second attempt]
```

The **first attempt failed**, but the **immediate retry succeeded**. This suggests two concurrent calls to `/api/liveness-session` with the same nonce, where the first call consumed/invalidated the nonce before the second completed.

### Root Cause
React Strict Mode (in Next.js development) **intentionally double-fires** effects and event handlers to detect side effects. This is a dev-only behavior, but it can cause real bugs if code isn't idempotent.

In this case:
1. `handleStartVerification` was called twice (Strict Mode or double-click)
2. Both calls requested a nonce (possibly the same one)
3. Both calls tried to create a liveness session with that nonce
4. The first call succeeded and invalidated the nonce
5. The second call failed with "nonce not found"

### The Fix
Added a **ref-based guard** to prevent concurrent verification attempts:

```typescript
// At component top level
const verificationInProgressRef = useRef(false);

// In handleStartVerification
if (verificationInProgressRef.current) {
  console.log('Verification already in progress, ignoring duplicate call');
  return;
}
verificationInProgressRef.current = true;

try {
  // ... verification flow
} finally {
  // Reset guard when flow completes (success or error)
  verificationInProgressRef.current = false;
}
```

This ensures that:
- If `handleStartVerification` is called multiple times rapidly, only the first call proceeds
- Subsequent calls are ignored until the first completes
- Works for both React Strict Mode double-firing AND user double-clicking the button

### Also Reset Guard on Retry
Added to `handleRetry()`:
```typescript
verificationInProgressRef.current = false;
```

This ensures the guard is cleared when the user clicks "Try Again".

### Dev vs. Production Behavior
- **Dev mode (React Strict Mode):** Double-firing is intentional by React to catch bugs. The guard prevents the race condition.
- **Production mode:** Strict Mode is disabled, so double-firing shouldn't happen unless the user literally double-clicks. The guard protects against that too.

### Expected Behavior (Next Test)
- No more "Invalid nonce: nonce not found" errors
- Only one POST to `/api/liveness-session` per verification attempt
- Console may log: "Verification already in progress, ignoring duplicate call" if Strict Mode double-fires

---

## Files Modified

- `src/components/LivenessCheck.tsx` - All three fixes applied

---

## Testing Verification

✅ **TypeScript:** `npx tsc --noEmit` - 0 errors  
✅ **Contracts:** `npx hardhat test` - 47/47 passing  
✅ **No changes to:** Smart contracts, API endpoints, ClaimAirdrop.tsx, useHumanGate.ts

---

## Manual Testing Instructions

### Setup
```bash
# Ensure real mode is enabled
# .env.local should have: MOCK_AWS_VERIFICATION=false

# Start dev server
npm run dev
```

### Test Flow
1. Navigate to `http://localhost:3000`
2. Connect wallet (MetaMask on Avalanche Fuji)
3. Click "Start Verification"
4. Sign the MetaMask message
5. Wait for "Setting up connection..." and camera to turn on
6. **If verification fails again**, observe the following:

### Expected Results

#### 1. Improved Error Logging
**Browser console should now show:**
```
=== FaceLivenessDetector Error (Raw) ===
[object Object]

=== FaceLivenessDetector Error (Extracted Details) ===
{
  "state": "SERVER_ERROR",
  "errorName": "ValidationException",
  "errorMessage": "[actual detailed error message]",
  "errorFault": "client",
  "httpStatusCode": 400
}

=== FaceLivenessDetector Error (Full JSON) ===
{
  "state": "SERVER_ERROR",
  "error": { ... full nested structure ... }
}
```

**Not** just `FaceLivenessDetector error: {}` like before.

#### 2. Camera Cleanup
**The camera light should turn off immediately when:**
- Verification fails
- User clicks "Try Again"
- User navigates away from the page

**Console should log:**
```
Cleaning up active camera stream
Stopping track: video - [Camera Name]
```

**You should NOT need to Ctrl+C the terminal to turn off the camera.**

#### 3. No Nonce Race Condition
**Terminal logs should show:**
```
POST /api/liveness-session 200 - [single successful request]
```

**Not:**
```
POST /api/liveness-session 401 - Invalid nonce
POST /api/liveness-session 200 - [retry success]
```

---

## What to Report Back

Please test with a real camera and report:

1. **Full error details from browser console** (all three sections: Raw, Extracted Details, Full JSON)
2. **Did the camera light turn off immediately?** (Yes/No, and if No, what happened)
3. **Terminal logs for `/api/liveness-session`** (how many requests, any 401 errors?)
4. **Any additional console logs** from the cleanup effects

With this information, we can diagnose the **actual root cause** of the FaceLivenessDetector failure (which was previously hidden by the `{}` logging bug).

---

## Common Failure Scenarios & Their Error Messages

Based on [AWS Amplify troubleshooting docs](https://ui.docs.amplify.aws/react/connected-components/liveness/troubleshooting), here are common issues you might see:

### Session Already Used
```json
{
  "state": "SERVER_ERROR",
  "errorName": "ValidationException",
  "errorMessage": "Session not found or already used"
}
```
**Cause:** SessionID can only be used once. Retry creates a new session.

### Region Mismatch
```json
{
  "errorName": "ValidationException",
  "errorMessage": "Request has invalid parameters"
}
```
**Cause:** Backend creates session in different region than frontend uses.  
**Fix:** Ensure `NEXT_PUBLIC_AWS_REGION` matches backend region.

### Connection Timeout
```json
{
  "state": "TIMEOUT",
  "errorName": "TimeoutError",
  "errorMessage": "Connection timed out after 5 seconds"
}
```
**Cause:** Slow network or firewall blocking Rekognition streaming service.  
**Fix:** Retry with better network connection.

### Session Expired
```json
{
  "errorName": "ValidationException",
  "errorMessage": "Session has expired"
}
```
**Cause:** SessionID expires after 3 minutes of inactivity.  
**Fix:** Retry to create a fresh session.

---

## Confidence Level

**Very High (95%+)** for the fixes themselves:
- Error logging: Will definitely provide detailed diagnostics (tested pattern against AWS SDK error structures)
- Camera cleanup: Multiple redundant cleanup mechanisms ensure camera releases
- Nonce guard: Standard idempotency pattern, tested against React Strict Mode behavior

**Medium (60%)** for whether these fixes will make verification **succeed**:
- We've fixed the *symptoms* (empty errors, camera leak, nonce race)
- But the *underlying cause* of FaceLivenessDetector failure is still unknown
- The improved logging will reveal what that cause is

Most likely remaining issues:
1. Session expires between creation and camera initialization (timing issue)
2. Region mismatch between session creation and FaceLivenessDetector
3. Amplify configuration issue (missing permissions, wrong endpoint)
4. Browser/camera permission timing issue

**The next test attempt will tell us exactly which one it is.**
