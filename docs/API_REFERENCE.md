# API Reference - Human Gate

## Authentication Endpoints

### POST /api/nonce

Generate a nonce for signature-based authentication.

**Rate Limits:**
- 10 requests per IP address per minute
- 10 requests per wallet address per minute

**Request Body:**
```json
{
  "address": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb"
}
```

**Success Response (200):**
```json
{
  "nonce": "a1b2c3d4e5f6...",
  "message": "Human Gate - Liveness Verification\n\nPlease sign this message...",
  "expiresIn": 300
}
```

**Error Responses:**
- `400 Bad Request` - Invalid or missing address
```json
{
  "error": "Missing or invalid address"
}
```

- `429 Too Many Requests` - Rate limit exceeded
```json
{
  "error": "Rate limit exceeded for IP address. Try again in 45 seconds.",
  "retryAfter": 45
}
```
*Note: Response includes `Retry-After` header with seconds to wait*

---

### POST /api/verify

Verify a signed message and authenticate the user.

**Rate Limits:**
- 5 requests per IP address per minute
- 3 requests per wallet address per minute

**Request Body:**
```json
{
  "address": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
  "message": "Human Gate - Liveness Verification...",
  "signature": "0x1234567890abcdef...",
  "nonce": "a1b2c3d4e5f6..."
}
```

**Success Response (200):**
```json
{
  "verified": true,
  "stage": "signature-ok",
  "message": "Signature verification successful. AWS Rekognition integration pending."
}
```

**Error Responses:**

- `400 Bad Request` - Invalid or missing required fields
```json
{
  "error": "Missing or invalid address",
  "verified": false
}
```

- `401 Unauthorized` - Signature verification failed
```json
{
  "error": "Invalid nonce: nonce already used",
  "verified": false
}
```

Possible error messages:
- `"Invalid nonce: nonce not found"`
- `"Invalid nonce: nonce already used"`
- `"Invalid nonce: nonce expired"`
- `"Invalid nonce: address mismatch"`
- `"Invalid signature: signature does not match message"`

- `429 Too Many Requests` - Rate limit exceeded
```json
{
  "error": "Rate limit exceeded for wallet address. Try again in 32 seconds.",
  "verified": false,
  "retryAfter": 32
}
```
*Note: Response includes `Retry-After` header with seconds to wait*

- `500 Internal Server Error`
```json
{
  "error": "Internal server error",
  "verified": false
}
```

---

## Rate Limiting

### Overview

Both endpoints implement rate limiting to prevent abuse and protect backend resources:

| Endpoint | IP Limit | Wallet Limit | Window |
|----------|----------|--------------|--------|
| `/api/nonce` | 10 requests | 10 requests | 60 seconds |
| `/api/verify` | 5 requests | 3 requests | 60 seconds |

### Implementation Details

- **Sliding Window:** Uses sliding window algorithm for accurate rate limiting
- **Dual Tracking:** Limits are enforced per IP address AND per wallet address
- **Headers:** `429` responses include `Retry-After` header (seconds)
- **Production:** Current in-memory implementation should be replaced with Redis

### Handling Rate Limits

**Client-side retry logic:**
```typescript
async function makeRequestWithRetry(url: string, data: any, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      const waitSeconds = retryAfter ? parseInt(retryAfter) : 60;
      
      console.log(`Rate limited. Retrying in ${waitSeconds} seconds...`);
      await new Promise(resolve => setTimeout(resolve, waitSeconds * 1000));
      continue;
    }
    
    return response;
  }
  
  throw new Error('Max retries exceeded');
}
```

---

## Usage Example (JavaScript/TypeScript)

```typescript
// 1. Request nonce
const nonceResponse = await fetch('/api/nonce', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ address: userAddress })
});

// Check for rate limiting
if (nonceResponse.status === 429) {
  const retryAfter = nonceResponse.headers.get('Retry-After');
  console.error(`Rate limited. Retry after ${retryAfter} seconds`);
  return;
}

const { nonce, message } = await nonceResponse.json();

// 2. Sign message with wallet (using wagmi)
import { useSignMessage } from 'wagmi';
const { signMessageAsync } = useSignMessage();
const signature = await signMessageAsync({ message });

// 3. Verify signature
const verifyResponse = await fetch('/api/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    address: userAddress,
    message,
    signature,
    nonce
  })
});

// Check for rate limiting
if (verifyResponse.status === 429) {
  const retryAfter = verifyResponse.headers.get('Retry-After');
  console.error(`Rate limited. Retry after ${retryAfter} seconds`);
  return;
}

const result = await verifyResponse.json();

if (result.verified) {
  console.log('Authentication successful!');
}
```

---

## Using the React Hook

```typescript
import { useSignatureAuth } from '@/hooks/useSignatureAuth';

function MyComponent() {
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

  const handleAuth = async () => {
    // Step 1: Request nonce
    const nonceData = await requestNonce();
    if (!nonceData) {
      console.error('Failed to get nonce:', error);
      return;
    }

    // Step 2: Sign message
    const sig = await signMessage();
    if (!sig) {
      console.error('Failed to sign message:', error);
      return;
    }

    // Step 3: Use signature in verification API call
    // (Implementation depends on your specific needs)
    console.log('Signature obtained:', sig);
  };

  return (
    <button onClick={handleAuth} disabled={isRequestingNonce || isSigning}>
      {isRequestingNonce ? 'Getting nonce...' : 
       isSigning ? 'Signing...' : 
       'Authenticate'}
    </button>
  );
}
```

---

## Security Notes

1. **Nonce Expiry:** Nonces expire after 5 minutes
2. **One-Time Use:** Each nonce can only be used once
3. **Address Binding:** Nonces are tied to specific addresses
4. **Signature Verification:** Uses ECDSA signature recovery via viem
5. **Rate Limiting:** Sliding window algorithm prevents abuse
6. **Production:** Replace in-memory stores with Redis for production deployments

---

## Error Handling Best Practices

```typescript
try {
  const response = await fetch('/api/verify', { /* ... */ });
  const data = await response.json();
  
  if (!response.ok) {
    // Handle specific error cases
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      console.error(`Rate limited. Wait ${retryAfter} seconds`);
      // Show user-friendly message with countdown
    } else if (response.status === 401) {
      console.error('Authentication failed:', data.error);
      // Might need to request a new nonce
    } else if (response.status === 400) {
      console.error('Invalid request:', data.error);
    }
    return;
  }
  
  if (data.verified) {
    // Success!
  }
} catch (error) {
  console.error('Network error:', error);
}
```

---

## Future Enhancements

### CAPTCHA Integration (Planned)

Future versions may include CAPTCHA verification (e.g., Cloudflare Turnstile) to:
- Bypass or relax rate limits for verified humans
- Add additional protection against bot attacks
- Improve user experience for legitimate users

The codebase includes extension points for CAPTCHA integration. See `src/lib/rateLimit.ts` for implementation guidance.
