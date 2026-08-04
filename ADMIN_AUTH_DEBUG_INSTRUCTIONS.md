# Admin Auth Debug Instructions

## ✅ Diagnostic Logging Added

Comprehensive logging has been added to diagnose the admin authentication loop issue.

### Files Modified:
1. **Backend API Route:** `src/app/api/admin/auth/verify/route.ts`
2. **Backend Verification Logic:** `src/lib/adminAuth.ts`  
3. **Frontend Page:** `src/app/admin/page.tsx`

---

## 🚀 How to Reproduce & Capture Logs

### Step 1: Start the Dev Server

```powershell
npm run dev
```

**Wait for:** `✓ Ready on http://localhost:3000`

### Step 2: Open Two Windows Side-by-Side

1. **Browser:** Navigate to `http://localhost:3000/admin`
2. **Terminal:** Keep your dev server terminal visible (for backend logs)
3. **Browser Console:** Open DevTools (F12) → Console tab (for frontend logs)

### Step 3: Clear Previous Logs

- **Terminal:** Scroll to bottom (fresh output will appear here)
- **Browser Console:** Click "Clear console" (trash icon) or press Ctrl+L

### Step 4: Go Through Auth Flow

1. **Click "Connect Wallet"** in the admin gate page
   - Connect with wallet `0x8a323379337b3E55dAB34C4fAfF34A620F5CEB16`
   
2. **Click "Request Authentication"** (Step 2)
   - Backend will log nonce generation (terminal)
   - Frontend will receive nonce (browser console)
   
3. **Click "Sign to Verify"** (Step 3)
   - MetaMask will pop up → Click "Sign"
   - **Frontend logs** will appear in browser console
   - **Backend logs** will appear in terminal

### Step 5: Capture the Logs

**If authentication FAILS (loops back to Step 2):**

#### Backend Terminal Logs - Look for:
```
================================================================================
ADMIN VERIFY REQUEST RECEIVED
Verify request: { address: '0x8a32...', nonce: 'abc123...', ... }
================================================================================

🔐 Calling verifyAdminSignatureAndCreateSession...
  → Step 1: Checking if admin wallet is configured...
  ✓ Step 1 PASSED: Admin wallet configured: 0x8a32...
  → Step 2: Checking if provided address matches admin wallet...
  ...
  [One of these steps will FAIL - this is the root cause]
  ❌ Step X FAILED: [exact error message]

❌ Admin signature verification FAILED: [error message]

================================================================================
ADMIN VERIFY RESPONSE: 401 UNAUTHORIZED
Returning status: 401
Error message: [exact error]
================================================================================
```

#### Browser Console Logs - Look for:
```
================================================================================
FRONTEND: Starting sign and verify flow
Address: 0x8a323379337b3E55dAB34C4fAfF34A620F5CEB16
Nonce (first 10 chars): abc123...
================================================================================

→ Requesting signature from MetaMask...
✓ Signature received, length: 132
→ Sending verification request to /api/admin/auth/verify...

================================================================================
FRONTEND: Verify response received
Verify response status: 401    ← This is the failure!
Verify response ok: false
================================================================================

Verify response data: { error: '[exact error message]', verified: false }
❌ Verification failed with status: 401
```

---

## 🔍 What to Look For

### Key Questions the Logs Will Answer:

1. **Which verification step fails?**
   - Look for `❌ Step X FAILED` in terminal
   - Step 1: Admin wallet not configured?
   - Step 2: Address mismatch?
   - Step 3: Nonce not found in store? ← Likely if hot-reload happened
   - Step 4: Nonce already used? ← Likely if clicked "Sign" twice
   - Step 5: Nonce expired? ← Unlikely (5 min expiry)
   - Step 6: Nonce address mismatch?
   - Step 7: Signature verification failed? ← Likely if message mismatch
   
2. **What's the exact error message?**
   - Terminal: `Error message: [exact text]`
   - Browser: `Verify response data: { error: '...' }`

3. **Is the response status 401 or something else?**
   - Browser console: `Verify response status: XXX`

4. **Are cookies being set on success?** (if it somehow succeeds)
   - Terminal: `Setting cookie: YES` or `NO`

---

## 📋 What to Send Me

After reproducing the issue, send me:

1. **Full backend terminal output** from the verification attempt (everything between the `====` lines)
2. **Full browser console output** from the verification attempt
3. **Confirm which step failed** (e.g., "Step 3 FAILED: nonce not found")

---

## 🔧 Temporary Nature

This is **diagnostic logging only** - no logic has changed.
- All existing behavior is preserved
- Logs are verbose but temporary
- After we identify the root cause, we'll remove most of these logs and fix the actual issue

---

## ⚠️ Important Notes

- Make sure the dev server is **fully restarted** before testing (to ensure fresh nonce stores)
- The wallet you connect with MUST be `0x8a323379337b3E55dAB34C4fAfF34A620F5CEB16`
- Don't click "Sign to Verify" multiple times rapidly - give each attempt time to complete
- The cookie is `httpOnly`, so `document.cookie` won't show it (this is expected and secure)

---

## ✅ Expected Success Pattern (for reference)

If authentication works correctly, you'll see:

**Terminal:**
```
✅ Signature verified successfully, session token created
Setting cookie: YES
ADMIN VERIFY RESPONSE: 200 SUCCESS
```

**Browser:**
```
✓ Verification successful!
→ Setting isAuthenticated to true
```

Then the dashboard should load.
