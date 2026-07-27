# Cognito Identity Pool Configuration Fix

## Problem Fixed

The FaceLivenessDetector was failing with "No credentials provided" error because the Amplify configuration was using dummy User Pool credentials instead of a proper Cognito Identity Pool.

**Root Cause:** FaceLivenessDetector requires temporary AWS credentials, which are provided by a Cognito **Identity Pool** configured for unauthenticated (guest) access, NOT a Cognito User Pool.

---

## Changes Made

### 1. Updated Amplify Configuration (`src/components/LivenessCheck.tsx`)

**Before (WRONG - User Pool):**
```typescript
Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: 'dummy',
      userPoolClientId: 'dummy',
    },
  },
});
```

**After (CORRECT - Identity Pool):**
```typescript
const identityPoolId = process.env.NEXT_PUBLIC_AWS_IDENTITY_POOL_ID || '';
const awsRegion = process.env.NEXT_PUBLIC_AWS_REGION || 'us-east-1';

// Warn if placeholder value is still present
if (!identityPoolId || identityPoolId.includes('REPLACE_WITH_REAL_IDENTITY_POOL_ID')) {
  console.warn(
    '⚠️  AWS Identity Pool ID not configured or still using placeholder value!\n' +
    'FaceLivenessDetector will fail with "No credentials provided" error.\n' +
    'Please set NEXT_PUBLIC_AWS_IDENTITY_POOL_ID in your .env.local file.\n' +
    'Format: us-east-1:12345678-1234-1234-1234-123456789abc'
  );
}

Amplify.configure({
  Auth: {
    Cognito: {
      identityPoolId: identityPoolId,
      allowGuestAccess: true,  // Required for unauthenticated access
    },
  },
});
```

### 2. Added Environment Variable

Added `NEXT_PUBLIC_AWS_IDENTITY_POOL_ID` to:
- `.env` (with placeholder)
- `.env.local` (with placeholder)
- `.env.example` (with example)

**Format:**
```bash
# Cognito Identity Pool ID for Face Liveness (unauthenticated/guest access)
# IMPORTANT: Replace the placeholder with your real Identity Pool ID from AWS Console
# Format: us-east-1:12345678-1234-1234-1234-123456789abc
# This is required for FaceLivenessDetector to obtain temporary AWS credentials
NEXT_PUBLIC_AWS_IDENTITY_POOL_ID=us-east-1:REPLACE_WITH_REAL_IDENTITY_POOL_ID
```

### 3. Added Runtime Warning

The code now checks if the Identity Pool ID is missing or still contains the placeholder text, and displays a clear warning in the browser console:

```
⚠️  AWS Identity Pool ID not configured or still using placeholder value!
FaceLivenessDetector will fail with "No credentials provided" error.
Please set NEXT_PUBLIC_AWS_IDENTITY_POOL_ID in your .env.local file.
Format: us-east-1:12345678-1234-1234-1234-123456789abc
```

---

## What You Need to Do Next

### Step 1: Get Your Identity Pool ID from AWS Console

Once your AWS Console setup is complete (Identity Pool creation with unauthenticated access enabled), you'll receive an Identity Pool ID that looks like:

```
us-east-1:12345678-1234-1234-1234-123456789abc
```

### Step 2: Update Both .env Files

Replace the placeholder in **BOTH** files:

**`.env`:**
```bash
NEXT_PUBLIC_AWS_IDENTITY_POOL_ID=us-east-1:12345678-1234-1234-1234-123456789abc
```

**`.env.local`:**
```bash
NEXT_PUBLIC_AWS_IDENTITY_POOL_ID=us-east-1:12345678-1234-1234-1234-123456789abc
```

### Step 3: Restart the Dev Server

```bash
# Stop the current server (Ctrl+C)
# Then restart
npm run dev
```

### Step 4: Verify the Configuration

1. Open `http://localhost:3000` in your browser
2. Open the browser console (F12)
3. **If configured correctly:** No warning about Identity Pool ID
4. **If still using placeholder:** You'll see the warning message (this is expected until you update the value)

---

## Architecture Notes

### User Pool vs. Identity Pool

**Cognito User Pool:**
- Used for user authentication (sign-up, sign-in, passwords)
- Provides JWT tokens after user logs in
- **NOT what we need for FaceLivenessDetector**

**Cognito Identity Pool:**
- Used to provide temporary AWS credentials
- Can work with unauthenticated (guest) users
- Provides temporary access key ID, secret key, and session token
- **This is what FaceLivenessDetector requires**

### Why allowGuestAccess: true?

FaceLivenessDetector needs to:
1. Access AWS Rekognition streaming service
2. Send video frames to AWS for liveness detection
3. Retrieve session results

All of this requires AWS credentials. Since users don't sign in to your app, we use an Identity Pool with guest access, which provides temporary credentials without requiring authentication.

### Identity Pool IAM Role Requirements

Your Identity Pool's unauthenticated role must have permissions for:
- `rekognition:StartFaceLivenessSession`
- `rekognition:GetFaceLivenessSessionResults`
- Streaming to Rekognition endpoints

(You're handling this in the AWS Console separately - not part of this code change)

---

## Amplify v6 Configuration Reference

Based on research of Amplify v6 API and AWS documentation, the correct configuration shape for Identity Pool with guest access is:

```typescript
Amplify.configure({
  Auth: {
    Cognito: {
      identityPoolId: string,      // Required: Your Identity Pool ID
      allowGuestAccess: boolean,   // Required: true for unauthenticated access
    },
  },
});
```

**Sources:**
- [AWS Amplify v6 Identity Pool Configuration](https://stackoverflow.com/questions/78898872)
- [AWS Cognito Identity Pools Documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/identity-pools.html)
- [Amplify UI Liveness Troubleshooting](https://ui.docs.amplify.aws/react/connected-components/liveness/troubleshooting)

---

## Testing Verification

✅ **TypeScript:** `npx tsc --noEmit` - 0 errors  
✅ **Contracts:** `npx hardhat test` - 47/47 passing  
✅ **Dev Server:** `npm run dev` - Starts successfully  
✅ **Placeholder Warning:** Displays correctly in browser console (until real ID is configured)

---

## Files Modified

1. **`src/components/LivenessCheck.tsx`** - Updated Amplify.configure() to use Identity Pool
2. **`.env`** - Added NEXT_PUBLIC_AWS_IDENTITY_POOL_ID with placeholder
3. **`.env.local`** - Added NEXT_PUBLIC_AWS_IDENTITY_POOL_ID with placeholder
4. **`.env.example`** - Added NEXT_PUBLIC_AWS_IDENTITY_POOL_ID with example

---

## Expected Behavior After Your AWS Setup

**Before updating the ID (current state):**
- Browser console shows warning about placeholder value
- FaceLivenessDetector will still fail with "No credentials provided"
- This is **expected and correct** until you paste the real ID

**After updating the ID (next step):**
- No warning in browser console
- FaceLivenessDetector should initialize properly
- Camera should activate
- Face liveness detection should work

---

## Troubleshooting

### Still seeing "No credentials provided" after updating?

1. **Verify the ID format:** Should be `region:uuid`, e.g., `us-east-1:12345678-1234-1234-1234-123456789abc`
2. **Verify the region matches:** `NEXT_PUBLIC_AWS_REGION` should match the Identity Pool region
3. **Restart the dev server:** Changes to .env files require a restart
4. **Check IAM roles:** Identity Pool's unauthenticated role must have Rekognition permissions
5. **Check browser console:** Look for the warning or any other error messages

### Identity Pool not created yet?

That's fine! The code is ready. Just:
1. Complete your AWS Console setup (Identity Pool creation)
2. Copy the Identity Pool ID
3. Paste it into both `.env` and `.env.local`
4. Restart `npm run dev`

---

## Summary

**What was fixed:** Changed Amplify configuration from dummy User Pool to real Identity Pool with guest access

**What you need to do:** Paste your real Identity Pool ID from AWS Console into both `.env` and `.env.local`

**Environment variable name:** `NEXT_PUBLIC_AWS_IDENTITY_POOL_ID`

**Next test:** After updating the ID, the "No credentials provided" error should be resolved, and FaceLivenessDetector should initialize properly.
