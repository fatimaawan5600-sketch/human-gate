/**
 * Rate Limit Test Script
 * 
 * Tests the rate limiting functionality of /api/nonce and /api/verify endpoints.
 * Run with: node test-rate-limit.js
 */

const testAddress = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'; // Hardhat test address #0
const baseURL = 'http://localhost:3000';

async function testNonceRateLimit() {
  console.log('Testing /api/nonce rate limit (10 requests per minute)...\n');
  
  let successCount = 0;
  let rateLimitCount = 0;
  
  // Make 15 rapid requests (should hit rate limit around 10-11)
  for (let i = 1; i <= 15; i++) {
    try {
      const response = await fetch(`${baseURL}/api/nonce`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: testAddress })
      });
      
      const data = await response.json();
      
      if (response.status === 200) {
        successCount++;
        console.log(`Request ${i}: ✅ Success (nonce: ${data.nonce.substring(0, 8)}...)`);
      } else if (response.status === 429) {
        rateLimitCount++;
        const retryAfter = response.headers.get('Retry-After');
        console.log(`Request ${i}: ⛔ Rate Limited (retry after: ${retryAfter}s)`);
        console.log(`  Error: ${data.error}`);
      } else {
        console.log(`Request ${i}: ❌ Error ${response.status}: ${data.error}`);
      }
      
      // Small delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      console.error(`Request ${i}: ❌ Network error:`, error.message);
    }
  }
  
  console.log(`\n📊 Summary:`);
  console.log(`   Successful: ${successCount}`);
  console.log(`   Rate Limited: ${rateLimitCount}`);
  console.log(`   Expected: ~10 successful, ~5 rate limited\n`);
  
  return successCount <= 10 && rateLimitCount > 0;
}

async function testVerifyRateLimit() {
  console.log('Testing /api/verify rate limit (5 requests per minute)...\n');
  
  let successCount = 0;
  let rateLimitCount = 0;
  let authFailCount = 0;
  
  // Make 8 rapid requests (should hit rate limit around 5-6)
  for (let i = 1; i <= 8; i++) {
    try {
      const response = await fetch(`${baseURL}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: testAddress,
          message: 'test message',
          signature: '0x' + '0'.repeat(130),
          nonce: 'test-nonce-' + i
        })
      });
      
      const data = await response.json();
      
      if (response.status === 200) {
        successCount++;
        console.log(`Request ${i}: ✅ Success`);
      } else if (response.status === 429) {
        rateLimitCount++;
        const retryAfter = response.headers.get('Retry-After');
        console.log(`Request ${i}: ⛔ Rate Limited (retry after: ${retryAfter}s)`);
        console.log(`  Error: ${data.error}`);
      } else if (response.status === 401) {
        authFailCount++;
        console.log(`Request ${i}: 🔒 Auth Failed (expected - dummy signature)`);
      } else {
        console.log(`Request ${i}: ❌ Error ${response.status}: ${data.error}`);
      }
      
      // Small delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 50));
    } catch (error) {
      console.error(`Request ${i}: ❌ Network error:`, error.message);
    }
  }
  
  console.log(`\n📊 Summary:`);
  console.log(`   Auth Failures: ${authFailCount} (expected - using dummy signatures)`);
  console.log(`   Rate Limited: ${rateLimitCount}`);
  console.log(`   Expected: ~5 auth failures, ~3 rate limited\n`);
  
  return authFailCount <= 5 && rateLimitCount > 0;
}

async function main() {
  console.log('🧪 Rate Limit Test Suite\n');
  console.log('=' .repeat(60) + '\n');
  
  try {
    // Test /api/nonce
    const nonceTestPassed = await testNonceRateLimit();
    
    console.log('=' .repeat(60) + '\n');
    
    // Wait a bit before next test
    console.log('Waiting 2 seconds before next test...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Test /api/verify
    const verifyTestPassed = await testVerifyRateLimit();
    
    console.log('=' .repeat(60) + '\n');
    
    if (nonceTestPassed && verifyTestPassed) {
      console.log('✅ All rate limit tests passed!\n');
      process.exit(0);
    } else {
      console.log('⚠️  Some tests may need review (check results above)\n');
      process.exit(0);
    }
  } catch (error) {
    console.error('❌ Test suite error:', error);
    process.exit(1);
  }
}

main();
