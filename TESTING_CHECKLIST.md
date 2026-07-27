# Testing Checklist - Camera & Error Fixes

## Quick Test Steps

### 1. Start the Application
```bash
npm run dev
```
Navigate to `http://localhost:3000`

### 2. Perform Verification
1. Connect wallet (MetaMask on Avalanche Fuji)
2. Click "Start Verification"
3. Sign the MetaMask message
4. Wait for camera to activate

### 3. What to Observe

#### ✅ SUCCESS INDICATORS

**Camera Cleanup:**
- [ ] Camera light turns off immediately if verification fails
- [ ] Camera light turns off when clicking "Try Again"
- [ ] No need to Ctrl+C the terminal to stop camera

**Browser Console Shows:**
```
Cleaning up active camera stream
Stopping track: video - [Camera Name]
```

**No Nonce Race:**
- [ ] Terminal shows only ONE POST to `/api/liveness-session`
- [ ] No "Invalid nonce: nonce not found" errors

**Error Logging (if failure occurs):**
- [ ] Console shows three sections:
  - `=== FaceLivenessDetector Error (Raw) ===`
  - `=== FaceLivenessDetector Error (Extracted Details) ===`
  - `=== FaceLivenessDetector Error (Full JSON) ===`
- [ ] Extracted Details shows actual error information (not empty `{}`)

#### 📋 INFORMATION TO COLLECT

If verification fails, please report:

1. **Complete browser console output** (all three error log sections)
2. **Camera behavior:** Did it turn off immediately? (Yes/No)
3. **Terminal logs:** How many `/api/liveness-session` requests? Any 401 errors?
4. **Environment details:**
   - Browser: Chrome/Firefox/Safari version
   - Operating System: Windows/Mac/Linux
   - Camera type: Built-in laptop camera / External USB camera / Phone camera
   - Network: WiFi / Ethernet / Mobile hotspot

### 4. Interpreting Error Details

Look for the `errorName` and `errorMessage` in the Extracted Details section:

**Common Error Types:**

```json
{ "errorName": "ValidationException", "errorMessage": "Session not found" }
```
→ Session already used or expired. Click "Try Again" to create a new session.

```json
{ "state": "TIMEOUT", "errorName": "TimeoutError" }
```
→ Network connection too slow. Try again with better connection.

```json
{ "errorName": "ValidationException", "errorMessage": "Request has invalid parameters" }
```
→ Region mismatch or session configuration issue. Check `.env.local` settings.

```json
{ "state": "SERVER_ERROR" }
```
→ AWS Rekognition backend issue. Wait a moment and retry.

### 5. Environment Check

Verify your `.env.local` file contains:
```
MOCK_AWS_VERIFICATION=false
NEXT_PUBLIC_AWS_REGION=us-east-1  # Should match your backend region
```

And `.env` contains valid AWS credentials:
```
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
```

### 6. Success Criteria

All fixes are working correctly if:

- ✅ Camera turns off immediately when verification ends (success or failure)
- ✅ No duplicate nonce errors in terminal
- ✅ Detailed error information appears in console if failure occurs
- ✅ Error messages are user-friendly (not just "Liveness check failed")

### 7. Next Steps After Testing

**If camera flow works but fails at detection:**
- Copy the FULL "Extracted Details" JSON from browser console
- Report back what the actual error is
- We can then address the specific AWS Rekognition issue

**If camera doesn't turn off:**
- Report which cleanup mechanism didn't work
- Check if browser console shows "Cleaning up active camera stream"
- Try in a different browser to isolate the issue

**If nonce race still occurs:**
- Report if you see "Verification already in progress" in console
- Check if React DevTools shows Strict Mode is enabled
- Let us know the exact timing/sequence of events

---

## Summary of Fixes

1. **Error Logging:** Now extracts and displays full error details (state, name, message, HTTP status, etc.)
2. **Camera Cleanup:** Three redundant mechanisms ensure camera releases:
   - Component unmount cleanup
   - State transition cleanup
   - Forced remount with key prop
3. **Nonce Guard:** Ref-based guard prevents concurrent verification attempts

**All tests passing:**
- TypeScript: 0 errors
- Hardhat: 47/47 tests passing
- Dev server: Starts successfully

**Read `CAMERA_AND_ERROR_FIXES.md` for full technical details.**
