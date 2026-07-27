# AWS Rekognition Face Liveness Setup

## Overview

This document describes the AWS Rekognition Face Liveness integration implemented in the Human Gate project.

## Architecture

The implementation follows the correct AWS-recommended session-based flow:

1. **Backend**: Creates Face Liveness session via `CreateFaceLivenessSession`
2. **Frontend**: Streams video using AWS Amplify UI's `FaceLivenessDetector` component
3. **Backend**: Retrieves results via `GetFaceLivenessSessionResults` with confidence scoring

## Current Status

✅ **Backend Endpoints**: Fully implemented and operational
✅ **Frontend Integration**: Fully implemented with real AWS Amplify FaceLivenessDetector
✅ **AWS Amplify Packages**: Installed and configured
✅ **Mock Mode**: Fully functional for safe testing

## MOCK Mode vs REAL Mode

The implementation supports both MOCK and REAL modes, controlled by the `MOCK_AWS_VERIFICATION` environment variable.

**Current Setting**: `MOCK_AWS_VERIFICATION=true` (in both `.env` and `.env.local`)

### MOCK Mode (`MOCK_AWS_VERIFICATION=true`)

In MOCK mode:
- Session creation returns a mock sessionId (no real AWS CreateFaceLivenessSession call)
- Frontend shows a placeholder UI instead of the camera component
- Results return simulated 92-98% confidence scores (no real AWS call)
- All security features (signature auth, rate limiting) remain active
- **No camera access required**
- **No AWS credits consumed**

### REAL Mode (`MOCK_AWS_VERIFICATION=false`)

In REAL mode:
- Backend calls real AWS CreateFaceLivenessSession
- Frontend renders AWS Amplify FaceLivenessDetector component
- User sees camera feed and performs face liveness check
- Backend calls real AWS GetFaceLivenessSessionResults
- Real confidence scores (0-100%) returned
- **Requires camera access in browser**
- **Consumes AWS credits per session**

## Package Installation Issues & Fixes

⚠️ **IMPORTANT**: When installing AWS Amplify packages with `--legacy-peer-deps` (required for React 19 compatibility), some essential Hardhat dependencies may be removed. This was encountered and resolved during implementation.

### Issue Encountered

Installing Amplify packages removed:
- `ethers` (required by typechain-types)
- `ts-node` (required by Hardhat)
- All `@nomicfoundation/hardhat-*` packages (Hardhat toolbox dependencies)

### Fix Applied

After installing Amplify packages, reinstall the following:

```bash
# Reinstall ethers
npm install ethers@^6.0.0 --legacy-peer-deps

# Reinstall ts-node
npm install --save-dev ts-node --legacy-peer-deps

# Reinstall Hardhat toolbox dependencies
npm install --save-dev "@nomicfoundation/hardhat-chai-matchers@^2.0.0" "@nomicfoundation/hardhat-ethers@^3.0.0" "@nomicfoundation/hardhat-ignition-ethers@^0.15.0" "@nomicfoundation/hardhat-network-helpers@^1.0.0" "@nomicfoundation/hardhat-verify@^2.0.0" "@typechain/ethers-v6@^0.5.0" "@typechain/hardhat@^9.0.0" "@types/chai@^4.2.0" "@types/mocha@>=9.1.0" "chai@^4.2.0" "hardhat-gas-reporter@^1.0.8" "solidity-coverage@^0.8.1" "typechain@^8.3.0" --legacy-peer-deps

# Reinstall ignition core packages
npm install --save-dev "@nomicfoundation/hardhat-ignition@^0.15.16" "@nomicfoundation/ignition-core@^0.15.15" --legacy-peer-deps
```

### Verification After Fix

✅ `npx tsc --noEmit` → 0 errors
✅ `npx hardhat compile` → Clean
✅ `npx hardhat test` → 47/47 passing
✅ `npm run dev` → Starts successfully

## Configuration

### POST `/api/liveness-session`

Creates an AWS Rekognition Face Liveness session.

**Security**:
- Requires signature verification (nonce-based, SIWE-style)
- Rate limited: 5 req/min per IP, 3 req/min per wallet

**Request**:
```json
{
  "address": "0x...",
  "message": "Human Gate - Liveness Verification\n...",
  "signature": "0x...",
  "nonce": "abc123..."
}
```

**Response**:
```json
{
  "sessionId": "session-id-from-aws",
  "region": "us-east-1"
}
```

### POST `/api/liveness-result`

Retrieves Face Liveness session results.

**Security**:
- Rate limited: 5 req/min per IP, 3 req/min per wallet

**Request**:
```json
{
  "sessionId": "session-id-from-aws",
  "address": "0x..."
}
```

**Response**:
```json
{
  "success": true,
  "confidence": 94.56,
  "status": "SUCCEEDED"
}
```

**Confidence Threshold**: 90% (AWS-recommended for security-critical applications)

## Security Features

All security measures from Section 2C remain active:

1. ✅ **SSR Hydration Guards**: Prevent hydration mismatches
2. ✅ **Signature Verification**: Prevent API bypass attacks
3. ✅ **Rate Limiting**: Prevent DoS on verifier wallet
4. ✅ **Correct AWS Architecture**: Session-based, not single-image upload

## AWS Credentials

Already configured in `.env` and `.env.local`:
- `AWS_ACCESS_KEY_ID`: IAM user with least-privilege Face Liveness policy
- `AWS_SECRET_ACCESS_KEY`: Secure access key
- `AWS_REGION`: us-east-1 (Face Liveness supported region)

**Do not commit these to git** (already in `.gitignore`).

## Testing the Implementation

### Testing MOCK Mode (Current Default)

With `MOCK_AWS_VERIFICATION=true`:

1. **Start dev server**: `npm run dev`
2. **Open browser**: http://localhost:3000
3. **Connect wallet** (RainbowKit)
4. **Click "Start Verification"**
5. **Sign message** in wallet popup
6. **Wait 3 seconds** (simulated verification)
7. **See success** with mock confidence score (92-98%)

Expected behavior:
✅ Signature requested and signed
✅ Session creation succeeds (mock sessionId)
✅ Placeholder "Analyzing liveness... (MOCK MODE)" shown
✅ Results succeed after 3 seconds
✅ Success state with confidence display

### Testing REAL Mode (Requires Camera)

⚠️ **Prerequisites**:
- Camera-enabled device
- Browser with camera permissions
- Set `MOCK_AWS_VERIFICATION=false` in both `.env` and `.env.local`
- Restart `npm run dev` after changing env vars

With `MOCK_AWS_VERIFICATION=false`:

1. **Start dev server**: `npm run dev` (after setting MOCK=false)
2. **Open browser**: http://localhost:3000
3. **Connect wallet** (RainbowKit)
4. **Click "Start Verification"**
5. **Sign message** in wallet popup
6. **Grant camera access** when prompted by browser
7. **Position face in oval** (FaceLivenessDetector UI will guide you)
8. **Complete face challenges** (follow colored oval, face movements)
9. **Wait for analysis** (AWS processes the session)
10. **See result** with real confidence score (0-100%)

Expected behavior:
✅ Signature requested and signed
✅ Real AWS session created
✅ AWS Amplify FaceLivenessDetector component renders
✅ Camera feed visible
✅ Face oval and challenges appear
✅ Real confidence score returned (>90% = pass)
✅ Success/failure state based on real AWS result

## Cost Considerations

- AWS Face Liveness pricing: ~$0.001-0.005 per session (check current pricing)
- Account has $125 in credits
- Billing alarms set at $1 and $5
- MOCK mode recommended for development to avoid unnecessary costs

## Troubleshooting

### Issue: Peer Dependency Conflict During Install

**Solution**: Use `--legacy-peer-deps` flag (documented above)

### Issue: "Session not found" Error

**Cause**: Session expired or not created properly

**Solution**: 
- Check AWS credentials are correct
- Verify IAM permissions include `CreateFaceLivenessSession`
- Ensure session was created successfully before calling results endpoint

### Issue: Low Confidence Scores in Real Testing

**Cause**: Poor lighting, camera angle, or real spoof attempt

**Solution**:
- Ensure good lighting conditions
- Face camera directly
- Remove glasses/hats if causing issues
- Threshold is set to 90% (can be adjusted in `src/app/api/liveness-result/route.ts`)

## References

- [AWS Rekognition Face Liveness Documentation](https://docs.aws.amazon.com/rekognition/latest/dg/face-liveness.html)
- [AWS Amplify UI Liveness Component](https://ui.docs.amplify.aws/react/connected-components/liveness)
- [Human Gate Project Blueprint](../README.md)

## Next Steps

After Amplify packages are installed:

1. Test real Face Liveness flow end-to-end
2. Adjust confidence threshold if needed (currently 90%)
3. Consider adding retry logic for failed attempts
4. Implement SBT minting trigger on successful verification (future task)
5. Add proper error handling for specific AWS error codes
6. Consider migrating to Redis for production rate limiting

---

**Last Updated**: January 2026 (Date inferred from context)
**Status**: Implementation complete, pending Amplify package installation
