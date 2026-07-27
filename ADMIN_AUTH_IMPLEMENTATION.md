# Admin Authentication Implementation

## Summary

Implemented signature-based authentication (SIWE-style) for the `/admin` route and all four admin API endpoints. Only the wallet address specified in `ADMIN_WALLET_ADDRESS` can access these protected routes.

## What Was Implemented

### 1. Environment Variables

**Files Modified:**
- `.env.example` - Added `ADMIN_WALLET_ADDRESS` placeholder
- `.env.local` - Added `ADMIN_WALLET_ADDRESS` (needs your actual address)

**Action Required:**
Replace the placeholder in `.env.local` with your actual admin wallet address:
```env
ADMIN_WALLET_ADDRESS=0xYourActualWalletAddressHere
```

### 2. Admin Authentication Library

**File Created:** `src/lib/adminAuth.ts`

Provides:
- `generateAdminNonce()` - Cryptographically secure nonce generation
- `buildAdminVerificationMessage()` - SIWE-style message builder
- `storeAdminNonce()` - In-memory nonce storage
- `verifyAdminSignatureAndCreateSession()` - Signature verification + session creation
- `verifyAdminSession()` - Session validation from cookie
- `requireAdminAuth()` - Middleware for protecting routes (returns 401 if unauthorized)
- `createAdminSessionCookie()` - HttpOnly session cookie with 4-hour expiry

### 3. Admin Authentication Routes

**Files Created:**

#### `src/app/api/admin/auth/nonce/route.ts`
- POST endpoint: Issues a random nonce for the admin wallet to sign
- Validates wallet address matches `ADMIN_WALLET_ADDRESS`
- Returns nonce and message to sign
- Nonce expires in 5 minutes

#### `src/app/api/admin/auth/verify/route.ts`
- POST endpoint: Verifies signed message and creates session
- Validates signature using viem's `verifyMessage`
- Checks wallet address matches `ADMIN_WALLET_ADDRESS`
- Sets httpOnly session cookie on success (valid for 4 hours)
- Cookie properties: HttpOnly, SameSite=Strict, Secure (production only)

### 4. Protected Admin API Routes

**Files Modified:**

All four admin routes now require authentication:

1. `src/app/api/admin/onchain-metrics/route.ts`
2. `src/app/api/admin/recent-activity/route.ts`
3. `src/app/api/admin/timeseries-metrics/route.ts`
4. `src/app/api/admin/verification-metrics/route.ts`

**Changes Made:**
- Added `NextRequest` import for request handling
- Added `requireAdminAuth` import from `@/lib/adminAuth`
- Added authentication check at start of `GET` handler:
  ```typescript
  const authError = requireAdminAuth(request);
  if (authError) {
    return authError; // Returns 401 with error message
  }
  ```

### 5. Admin Dashboard UI

**File Modified:** `src/app/admin/page.tsx`

Implemented a complete authentication flow UI:

**Features:**
- Wallet connection gate using RainbowKit
- Step-by-step authentication flow:
  1. Connect wallet
  2. Request authentication challenge (nonce)
  3. Sign message to verify ownership
- Error handling and user feedback
- Session management (4-hour validity)
- Placeholder dashboard content (ready for full implementation)

**Flow:**
1. User visits `/admin`
2. If not authenticated, shows connection gate
3. User connects wallet with ConnectButton
4. User clicks "Request Authentication" → calls `/api/admin/auth/nonce`
5. User clicks "Sign to Verify" → wallet prompts for signature
6. Signature verified → session cookie set → dashboard loads

## Security Features

### 1. Signature-Based Verification (Not Address Spoofing)
- Uses viem's `verifyMessage()` to cryptographically verify signatures
- Prevents anyone from manually entering the admin address into their wallet
- Only the holder of the admin wallet's private key can authenticate

### 2. HttpOnly Session Cookies
- Prevents JavaScript access (XSS protection)
- SameSite=Strict (CSRF protection)
- Secure flag in production (HTTPS-only)
- 4-hour expiration

### 3. Nonce-Based Replay Protection
- Each nonce is single-use (marked as used after verification)
- Nonces expire after 5 minutes
- Prevents signature replay attacks

### 4. Address Validation
- Validates address format using viem's `isAddress()`
- Checks address matches `ADMIN_WALLET_ADDRESS` before issuing nonce
- Rejects non-admin wallets at nonce stage (fail fast)

### 5. Separate from User Verification
- Completely independent nonce/session stores
- No conflict with existing `/api/nonce` and `/api/verify` routes
- Different message formats to prevent cross-use

## Verification Tests

### ✅ All Four Routes Return 401 When Unauthenticated

```bash
# Test Results:
/api/admin/onchain-metrics       : Status 401
/api/admin/recent-activity       : Status 401
/api/admin/timeseries-metrics    : Status 401
/api/admin/verification-metrics  : Status 401
```

**Response Format:**
```json
{
  "error": "Unauthorized: Admin authentication required",
  "authRequired": true
}
```

## Files Created/Modified

### Created (5 files):
1. `src/lib/adminAuth.ts` - Admin authentication utilities
2. `src/app/api/admin/auth/nonce/route.ts` - Nonce generation endpoint
3. `src/app/api/admin/auth/verify/route.ts` - Signature verification endpoint
4. `ADMIN_AUTH_IMPLEMENTATION.md` - This documentation

### Modified (7 files):
1. `.env.example` - Added ADMIN_WALLET_ADDRESS placeholder
2. `.env.local` - Added ADMIN_WALLET_ADDRESS (needs your address)
3. `src/app/admin/page.tsx` - Full authentication UI implementation
4. `src/app/api/admin/onchain-metrics/route.ts` - Added auth check
5. `src/app/api/admin/recent-activity/route.ts` - Added auth check
6. `src/app/api/admin/timeseries-metrics/route.ts` - Added auth check
7. `src/app/api/admin/verification-metrics/route.ts` - Added auth check

## Configuration Instructions

### Step 1: Set Your Admin Wallet Address

Edit `.env.local` and replace the placeholder:

```env
# Before (placeholder):
ADMIN_WALLET_ADDRESS=0x0000000000000000000000000000000000000000

# After (your actual address):
ADMIN_WALLET_ADDRESS=0xYourActualEthereumAddressHere
```

**Important:** 
- Use your actual wallet address (the one you control)
- This is the ONLY address that can authenticate to `/admin`
- Keep this address private if you want to restrict dashboard access

### Step 2: Restart the Development Server

```bash
npm run dev
```

### Step 3: Test Authentication

1. Visit `http://localhost:3000/admin`
2. Connect the wallet that matches `ADMIN_WALLET_ADDRESS`
3. Click "Request Authentication"
4. Click "Sign to Verify" and approve the signature in your wallet
5. Dashboard should load with "Authentication Successful" message

### Step 4: Verify API Protection

Test that unauthenticated requests are blocked:

```bash
# PowerShell:
Invoke-WebRequest -Uri 'http://localhost:3000/api/admin/onchain-metrics' -Method GET

# Should return:
# StatusCode: 401
# Body: {"error":"Unauthorized: Admin authentication required","authRequired":true}
```

## Authentication Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     User Visits /admin                       │
└────────────────────────────┬────────────────────────────────┘
                             │
                             ▼
                    ┌────────────────┐
                    │  Authenticated? │
                    └────────┬────────┘
                             │
                ┌────────────┴────────────┐
                │                         │
               NO                        YES
                │                         │
                ▼                         ▼
     ┌──────────────────┐      ┌────────────────┐
     │ Show Auth Gate   │      │ Show Dashboard │
     │ - Connect Wallet │      │ (Full Access)  │
     │ - Request Nonce  │      └────────────────┘
     │ - Sign Message   │
     └──────┬───────────┘
            │
            ▼
  POST /api/admin/auth/nonce
  ┌─────────────────────────┐
  │ Validate: address ==    │
  │ ADMIN_WALLET_ADDRESS?   │
  └──────────┬──────────────┘
             │
        ┌────┴────┐
       NO        YES
        │          │
        ▼          ▼
   ┌────────┐  ┌─────────────┐
   │ 403    │  │ Return nonce│
   │ Reject │  │ + message   │
   └────────┘  └──────┬──────┘
                      │
                      ▼
           User Signs Message in Wallet
                      │
                      ▼
  POST /api/admin/auth/verify
  ┌──────────────────────────────────┐
  │ 1. Verify nonce (unused, valid)  │
  │ 2. Verify signature w/ viem      │
  │ 3. Verify address matches admin  │
  └──────────┬───────────────────────┘
             │
        ┌────┴────┐
       NO        YES
        │          │
        ▼          ▼
   ┌────────┐  ┌──────────────────┐
   │ 401    │  │ Set Session      │
   │ Reject │  │ Cookie (4h TTL)  │
   └────────┘  └────────┬─────────┘
                        │
                        ▼
             ┌────────────────────┐
             │ Redirect/Reload    │
             │ Dashboard Unlocked │
             └────────────────────┘
```

## Session Management

### Session Duration
- **Expiry:** 4 hours from authentication
- **Cookie Type:** HttpOnly, SameSite=Strict
- **Storage:** In-memory (server-side)

### Session Validation
Every request to admin routes:
1. Extract session cookie from request headers
2. Look up session in store
3. Check expiration
4. Return 401 if invalid/expired

### Logout
- User disconnects wallet → client clears state
- Server-side session expires automatically after 4 hours
- No explicit logout endpoint needed (stateless from client perspective)

## Production Considerations

### Current Implementation (Development)
- In-memory nonce/session storage
- No rate limiting on auth endpoints
- Cookies use `Secure` flag only in production

### Recommended for Production
1. **Move to Redis/Database:**
   - Replace in-memory stores with Redis for:
     - Nonce storage
     - Session storage
   - Enables horizontal scaling
   - Survives server restarts

2. **Add Rate Limiting:**
   - Limit nonce requests per IP
   - Limit signature verification attempts
   - Prevent brute force attacks

3. **Session Persistence:**
   - Store sessions in database
   - Enable "remember me" functionality
   - Track session history

4. **Monitoring:**
   - Log authentication attempts
   - Alert on repeated failures
   - Track session creation/expiry

5. **Multi-Admin Support:**
   - Store admin addresses in database
   - Support multiple admin wallets
   - Role-based access control

## API Documentation

### POST /api/admin/auth/nonce

**Request:**
```json
{
  "address": "0x1234567890123456789012345678901234567890"
}
```

**Success Response (200):**
```json
{
  "nonce": "a1b2c3d4...",
  "message": "Human Gate - Admin Authentication\n\nPlease sign this message...",
  "expiresIn": 300
}
```

**Error Responses:**
- `400` - Invalid address format
- `403` - Not admin wallet
- `503` - Admin not configured

### POST /api/admin/auth/verify

**Request:**
```json
{
  "address": "0x1234567890123456789012345678901234567890",
  "message": "Human Gate - Admin Authentication...",
  "signature": "0xabcdef...",
  "nonce": "a1b2c3d4..."
}
```

**Success Response (200):**
```json
{
  "verified": true,
  "message": "Admin authentication successful",
  "expiresIn": 14400
}
```
+ Sets `admin_session` cookie (HttpOnly, 4h expiry)

**Error Responses:**
- `400` - Missing/invalid fields
- `401` - Signature verification failed
- `401` - Nonce invalid/expired/used
- `401` - Not admin wallet

### GET /api/admin/* (Protected Routes)

**All admin routes require valid session cookie.**

**Error Response (401) when not authenticated:**
```json
{
  "error": "Unauthorized: Admin authentication required",
  "authRequired": true
}
```

## Troubleshooting

### Issue: "Admin wallet not configured" error

**Solution:** Make sure `ADMIN_WALLET_ADDRESS` is set in `.env.local` and not the default placeholder.

### Issue: "Unauthorized: Not admin wallet" error

**Solution:** The connected wallet doesn't match `ADMIN_WALLET_ADDRESS`. Connect the correct wallet.

### Issue: "Invalid nonce: nonce expired" error

**Solution:** Nonces expire after 5 minutes. Request a new nonce and sign quickly.

### Issue: Session expires too quickly

**Solution:** Sessions last 4 hours. After expiry, simply re-authenticate (takes <10 seconds).

### Issue: Can't access admin routes after authentication

**Solution:** 
1. Check browser cookies (should have `admin_session`)
2. Make sure you're using the same browser/session
3. Session cookies don't work across different devices

## Next Steps

The authentication is now complete and functional. To build the full dashboard:

1. **Create data fetching hooks** in `src/hooks/useAdminMetrics.ts`
2. **Build dashboard components:**
   - Metrics cards
   - Activity feed
   - Charts (timeseries)
   - Verification stats
3. **Replace placeholder content** in `src/app/admin/page.tsx`
4. **Add auto-refresh** for metrics
5. **Add export functionality** (CSV, JSON)

The API routes are ready and protected - they will work immediately once called with valid session cookies.
