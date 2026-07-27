# Signature-Based Authentication Implementation

## Overview

This document describes the nonce-based signature verification system implemented to prevent API bypass attacks on the `/api/verify` endpoint. The system ensures that only requests from authenticated wallet owners who have signed a specific message can proceed with verification logic.

## Architecture Decision

**Chosen approach:** Separate `/api/nonce` endpoint for nonce generation + enhanced `/api/verify` endpoint for verification.

**Rationale:**
- Clean separation of concerns (nonce generation vs. verification)
- Frontend can request nonce before asking user to sign
- Easier to extend with additional authentication flows in the future
- RESTful design pattern

## Security Flow

```
┌──────────┐          ┌──────────┐          ┌──────────┐
│ Frontend │          │  Backend │          │  Wallet  │
└────┬─────┘          └────┬─────┘          └────┬─────┘
     │                     │                      │
     │ 1. POST /api/nonce  │                      │
     │ { address }         │                      │
     ├────────────────────>│                      │
     │                     │                      │
     │ 2. Generate nonce   │                      │
     │    Build message    │                      │
     │    Store nonce      │                      │
     │                     │                      │
     │ 3. { nonce, message }                      │
     │<────────────────────┤                      │
     │                     │                      │
     │ 4. Request signature│                      │
     │────────────────────────────────────────────>│
     │                     │                      │
     │                     │   5. User approves   │
     │                     │                      │
     │ 6. { signature }    │                      │
     │<────────────────────────────────────────────┤
     │                     │                      │
     │ 7. POST /api/verify │                      │
     │ { address, message, │                      │
     │   signature, nonce }│                      │
     ├────────────────────>│                      │
     │                     │                      │
     │ 8. Verify signature │                      │
     │    Check nonce      │                      │
     │    Mark nonce used  │                      │
     │                     │                      │
     │ 9. { verified: true }                      │
     │<────────────────────┤                      │
     │                     │                      │
```

## Components

### 1. Auth Library (`src/lib/auth.ts`)

Core authentication utilities:

**Functions:**
- `generateNonce()` - Generate cryptographically secure random nonce (32 bytes)
- `buildVerificationMessage(address, nonce)` - Build SIWE-style message
- `storeNonce(nonce, address)` - Store nonce in memory for later verification
- `verifySignatureAndNonce(address, message, signature, nonce)` - Verify signature and nonce validity
- `cleanupExpiredNonces()` - Clean up expired nonces (called opportunistically)

**Security Features:**
- 5-minute nonce expiry
- One-time use enforcement (nonce marked as used after successful verification)
- Address binding (nonce tied to specific wallet address)
- Cryptographically secure random nonce generation

**Production Considerations:**
- Current implementation uses in-memory Map for nonce storage
- **MUST** be replaced with Redis or database in production for:
  - Horizontal scaling across multiple server instances
  - Persistence across server restarts
  - Better performance at scale
- See comments in code for migration guidance

### 2. Nonce Endpoint (`src/app/api/nonce/route.ts`)

**Endpoint:** `POST /api/nonce`

**Request:**
```typescript
{
  address: string; // Ethereum address
}
```

**Response:**
```typescript
{
  nonce: string;      // 64-character hex string
  message: string;    // SIWE-style message to sign
  expiresIn: number;  // 300 seconds (5 minutes)
}
```

**Error Responses:**
- `400`: Missing/invalid address
- `500`: Internal server error

### 3. Verify Endpoint (`src/app/api/verify/route.ts`)

**Endpoint:** `POST /api/verify`

**Request:**
```typescript
{
  address: string;   // Ethereum address
  message: string;   // The message that was signed
  signature: string; // Hex signature from wallet
  nonce: string;     // Nonce from /api/nonce
}
```

**Response (Success):**
```typescript
{
  verified: true,
  stage: "signature-ok",
  message: "Signature verification successful..."
}
```

**Error Responses:**
- `400`: Missing/invalid required fields
- `401`: Signature verification failed (invalid signature, expired/used nonce, etc.)
- `500`: Internal server error

**Verification Steps:**
1. Validate request parameters
2. Check nonce exists in store
3. Check nonce hasn't been used
4. Check nonce hasn't expired (5 min TTL)
5. Verify nonce address matches claimed address
6. Verify signature using `viem.verifyMessage()`
7. Mark nonce as used
8. Return success

### 4. Frontend Hook (`src/hooks/useSignatureAuth.ts`)

React hook for frontend signature authentication:

**Usage:**
```typescript
const {
  nonce,
  message,
  signature,
  isRequestingNonce,
  isSigning,
  error,
  requestNonce,
  signMessage,
  reset
} = useSignatureAuth();

// Step 1: Request nonce
const nonceData = await requestNonce();

// Step 2: Sign message
const sig = await signMessage();

// Step 3: Use signature in API call
// (Integration with LivenessCheck.tsx is a future task)
```

**Note:** NOT wired into `LivenessCheck.tsx` yet - that's a future integration task. The hook is exported and ready for integration when needed.

### 5. TypeScript Types (`src/types/index.ts`)

Added type definitions:
- `NonceRequest`
- `NonceResponse`
- `VerificationRequest`
- `VerificationResponse`
- `SignatureVerificationResult`

## Message Format

SIWE-style message with clear structure:

```
Human Gate - Liveness Verification

Please sign this message to verify your identity.

Address: 0x1234...5678
Nonce: abc123...
Issued At: 2024-01-15T12:00:00.000Z
Expires At: 2024-01-15T12:05:00.000Z

This signature will be used for one-time verification only.
```

## Security Properties

✅ **Prevents replay attacks** - Nonce can only be used once
✅ **Prevents expired signatures** - 5-minute time window
✅ **Prevents impersonation** - Signature must match claimed address
✅ **Prevents nonce hijacking** - Nonce tied to specific address
✅ **Cryptographically secure** - Uses viem's verifyMessage based on ECDSA

## Testing

### Manual Testing with cURL

**1. Request a nonce:**
```bash
curl -X POST http://localhost:3000/api/nonce \
  -H "Content-Type: application/json" \
  -d '{"address":"0xYourAddress"}'
```

**2. Sign the message with your wallet** (use MetaMask, Rainbow, or eth-sig-util)

**3. Verify signature:**
```bash
curl -X POST http://localhost:3000/api/verify \
  -H "Content-Type: application/json" \
  -d '{
    "address":"0xYourAddress",
    "message":"<message from step 1>",
    "signature":"0x<signature from step 2>",
    "nonce":"<nonce from step 1>"
  }'
```

### Expected Behaviors

✅ **Valid signature:** Returns `{ verified: true, stage: "signature-ok", ... }`
❌ **Invalid signature:** Returns `401` with error message
❌ **Used nonce:** Returns `401` with "nonce already used"
❌ **Expired nonce:** Returns `401` with "nonce expired"
❌ **Address mismatch:** Returns `401` with "address mismatch"
❌ **Missing fields:** Returns `400` with specific field error

## Verification Results

✅ **npx tsc --noEmit** → 0 errors
✅ **npx hardhat compile** → Success
✅ **npx hardhat test** → 47/47 tests passing
✅ **npm run dev** → Started cleanly in 9.9s

## Future Tasks

### Upcoming (mentioned in code TODOs):
- **Task 6.4.2:** Rate limiting implementation
- **Task 6.4.3:** AWS Rekognition integration
- **UI Integration:** Wire `useSignatureAuth` into `LivenessCheck.tsx`

### Production Readiness:
- [ ] Migrate nonce store from in-memory Map to Redis
- [ ] Add monitoring/logging for signature verification attempts
- [ ] Add metrics for nonce generation/usage rates
- [ ] Consider SIWE library for standardized message format
- [ ] Add support for EIP-712 typed data signatures (more structured)
- [ ] Implement nonce cleanup scheduled job (cron)

## Dependencies

- **viem** (v2.55.4) - Used for signature verification via `verifyMessage()`
- **wagmi** (v2.19.5) - Used in frontend hook via `useSignMessage()`

No additional dependencies required.

## Files Modified/Created

**Created:**
- `src/lib/auth.ts` - Authentication utilities
- `src/app/api/nonce/route.ts` - Nonce generation endpoint
- `src/hooks/useSignatureAuth.ts` - Frontend signing hook
- `docs/SIGNATURE_AUTH.md` - This documentation

**Modified:**
- `src/app/api/verify/route.ts` - Enhanced with signature verification
- `src/types/index.ts` - Added request/response types

**Not Modified:**
- No changes to smart contracts
- No changes to `ClaimAirdrop.tsx`
- No changes to `useHumanGate.ts`
- No AWS Rekognition code added (future task)
- No rate limiting added (future task)
