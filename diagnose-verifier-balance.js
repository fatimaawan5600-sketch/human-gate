/**
 * DIAGNOSTIC SCRIPT - Verifier Wallet Balance Check
 * 
 * This script prints:
 * - The verifier address derived from PRIVATE_KEY
 * - The RPC URL being used
 * - The raw balance in wei
 * - The converted balance in AVAX
 * 
 * Run with: node diagnose-verifier-balance.js
 */

require('dotenv').config({ path: '.env.local' });
const { createPublicClient, http } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const { avalancheFuji } = require('viem/chains');

// Read environment variables
const FUJI_RPC_URL = process.env.AVALANCHE_FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

console.log('='.repeat(80));
console.log('DIAGNOSTIC: Verifier Wallet Balance Check');
console.log('='.repeat(80));

if (!PRIVATE_KEY) {
  console.error('ERROR: PRIVATE_KEY environment variable not set');
  process.exit(1);
}

// Ensure private key has 0x prefix
const formattedPrivateKey = PRIVATE_KEY.startsWith('0x') ? PRIVATE_KEY : `0x${PRIVATE_KEY}`;

// Derive account from private key
const account = privateKeyToAccount(formattedPrivateKey);

console.log('\n1. VERIFIER ADDRESS:');
console.log(`   ${account.address}`);

console.log('\n2. RPC URL BEING USED:');
console.log(`   ${FUJI_RPC_URL}`);

console.log('\n3. CHAIN:');
console.log(`   Avalanche Fuji (chainId: ${avalancheFuji.id})`);

// Create public client
const publicClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(FUJI_RPC_URL),
});

// Check balance
async function checkBalance() {
  try {
    console.log('\n4. CHECKING BALANCE...');
    
    const balanceWei = await publicClient.getBalance({
      address: account.address,
    });

    console.log('\n5. BALANCE RESULTS:');
    console.log(`   Raw balance (wei): ${balanceWei.toString()}`);
    
    const avaxBalance = Number(balanceWei) / 1e18;
    console.log(`   Converted balance (AVAX): ${avaxBalance.toFixed(18)} AVAX`);
    console.log(`   Rounded for display: ${avaxBalance.toFixed(6)} AVAX`);

    console.log('\n6. ANALYSIS:');
    if (avaxBalance < 0.001) {
      console.log(`   ⚠️  WARNING: Balance is very low (${avaxBalance.toFixed(6)} AVAX)`);
      console.log(`   ⚠️  Typical gas cost for mint: ~0.002-0.005 AVAX`);
    } else if (avaxBalance < 0.01) {
      console.log(`   ⚠️  CAUTION: Balance is low (${avaxBalance.toFixed(6)} AVAX)`);
      console.log(`   ⚠️  May not be enough for multiple transactions`);
    } else {
      console.log(`   ✓  Balance looks sufficient (${avaxBalance.toFixed(6)} AVAX)`);
    }

    console.log('\n' + '='.repeat(80));
    console.log('NEXT STEPS:');
    console.log('1. Compare the VERIFIER ADDRESS above with the address you funded on Snowtrace');
    console.log('2. Check if the BALANCE shown matches what Snowtrace shows');
    console.log('3. If address or balance differs, there may be a config issue');
    console.log('='.repeat(80) + '\n');

  } catch (error) {
    console.error('\nERROR fetching balance:');
    console.error(error);
    console.log('\nPossible causes:');
    console.log('- RPC URL is not responding');
    console.log('- Network connectivity issues');
    console.log('- Invalid private key format');
  }
}

checkBalance();
