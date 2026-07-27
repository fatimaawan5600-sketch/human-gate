# Signature Flow Bug Fix - January 2025

## Problem Summary

When using real (non-mock) verification with `MOCK_AWS_VERIFICATION=false`, the signature flow failed immediately with "Failed to sign message" before the user ever saw the MetaMask signature popup. This happened because of a **React state update race condition**.

## Root Cause Analysis

### The Bug
In `LivenessCheck.tsx` (line 70-77), the code was:

```typescript
const nonceData = await requestNonce();
if (!nonceData) {
  throw new Error('Failed to request nonce');
}

const sig = await signMessage();  // ❌ BUG HERE
if (!sig) {
  throw new Error('Failed to sign message');
}
```

### Why It Failed

1. `requestNonce()` calls `setMessage(data.message)` inside the hook
2. React state updates are **asynchronous** - they don't take effect immediately
3. `signMessage()` was called immediately after `requestNonce()` returned
4. Inside `useSignatureAuth.ts`, `signMessage()` checks `if (!message)` using the hook's internal state
5. Since the state update hadn't processed yet, `message` was still `null`
6. This caused `signMessage()` to return `null` immediately **without ever calling `signMessageAsync()`**
7. Result: MetaMask never received the signing request, so no popup appeared

## The Fix

### 1. Updated `useSignatureAuth.ts`

Modified `signMessage()` to accept an optional `messageToSign` parameter:

```typescript
const signMessage = async (messageToSign?: string): Promise<string | null> => {
  const msgToSign = messageToSign || message;
  
  if (!msgToSign) {
    setError('No message to sign. Call requestNonce() first or provide a message parameter.');
    return null;
  }

  // ... rest of implementation
}
```

This allows the caller to pass the message directly, bypassing the state race condition.

### 2. Updated `LivenessCheck.tsx`

Changed the call to pass the message directly:

```typescript
const nonceData = await requestNonce();
if (!nonceData) {
  throw new Error('Failed to request nonce');
}

// Pass the message directly to avoid race condition ✅
const sig = await signMessage(nonceData.message);
if (!sig) {
  throw new Error('Signature request failed or was rejected. Please try again.');
}
```

### 3. Improved Error Handling

Added distinction between different failure modes:

**In `useSignatureAuth.ts`:**
- Detects user rejection vs. other errors
- Logs appropriately based on the error type

**In `LivenessCheck.tsx`:**
- Shows specific error messages for nonce failures, signature rejections, and session creation failures
- Makes debugging much easier for users and developers

## Testing Verification

✅ **TypeScript Compilation:** `npx tsc --noEmit` - 0 errors  
✅ **Contract Tests:** `npx hardhat test` - 47/47 passing  
✅ **No Changes to:** AWS Rekognition logic, session/result endpoints, minting flow

## Manual Testing Steps for User

To verify the fix works with real MetaMask:

1. **Setup:**
   - Ensure `.env.local` has `MOCK_AWS_VERIFICATION=false`
   - Ensure MetaMask is installed and connected to Avalanche Fuji
   - Fund wallet with AVAX for gas

2. **Test Flow:**
   ```bash
   npm run dev
   ```
   - Navigate to `http://localhost:3000`
   - Click "Connect Wallet" - should connect successfully
   - Click "Start Verification"
   
3. **Expected Behavior (NEW):**
   - UI shows "Requesting signature..." state
   - **MetaMask popup appears** with message to sign
   - User can review and approve/reject the signature
   - If approved: proceeds to "Creating session..." then camera flow
   - If rejected: shows clear error "Signature request was rejected"

4. **What Was Broken (OLD):**
   - "Start Verification" → immediate "Verification Failed"
   - No MetaMask popup ever appeared
   - Console showed: "Failed to sign message"

## Technical Details

### Why This Pattern?

The fix uses a common React pattern for handling async state updates:
- **Don't rely on state immediately after setState** - it's async
- **Use the direct return value** when available
- **Pass values as parameters** to avoid state dependencies

### Alternative Approaches Considered

1. ❌ **Use `useEffect`** - Too complex, introduces more race conditions
2. ❌ **Add delays/polling** - Hacky, unreliable
3. ✅ **Pass value directly** - Simple, reliable, React-idiomatic

### Backwards Compatibility

The change is backwards compatible:
- `signMessage()` can still be called without parameters (uses hook state)
- `signMessage(customMessage)` can be called with a message parameter (bypasses state)
- Both patterns work correctly

## Error Message Improvements

### Before
- Generic: "Failed to sign message"
- Could mean: code bug, user rejection, network issue, wallet not connected

### After
- User rejection: "Signature request was rejected. Please approve the signature to continue."
- Nonce failure: "Failed to get verification nonce. Please check your connection and try again."
- Session failure: "Failed to create verification session. Please try again."
- Other: Specific error message from the actual failure

## Files Modified

1. `src/hooks/useSignatureAuth.ts` - Added optional parameter, improved error detection
2. `src/components/LivenessCheck.tsx` - Fixed race condition, improved error messages

## Confidence Level

**Very High (95%+)** - The root cause was a clear React state timing issue. The fix:
- Eliminates the state dependency that caused the race condition
- Uses wagmi's `signMessageAsync` correctly
- Follows React best practices
- Passes all existing tests
- Is a minimal, focused change

The only remaining variability is environmental (MetaMask extension state, network conditions), which the improved error handling now addresses.
