/**
 * Script to check Verifier Wallet status and balance
 * 
 * This script helps verify:
 * 1. The Verifier Wallet address
 * 2. Current AVAX balance (for gas fees)
 * 3. Whether the wallet is the owner of the SBT contract
 * 
 * Run with: node scripts/check-verifier-wallet.js
 */

const { createPublicClient, http } = require('viem');
const { avalancheFuji } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const SBT_CONTRACT = require('../src/contracts/SBT.json');

require('dotenv').config({ path: '.env.local' });

const FUJI_RPC_URL = process.env.AVALANCHE_FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

if (!PRIVATE_KEY) {
  console.error('❌ ERROR: PRIVATE_KEY not found in environment variables');
  process.exit(1);
}

const formattedPrivateKey = PRIVATE_KEY.startsWith('0x') ? PRIVATE_KEY : `0x${PRIVATE_KEY}`;
const account = privateKeyToAccount(formattedPrivateKey);

const publicClient = createPublicClient({
  chain: avalancheFuji,
  transport: http(FUJI_RPC_URL),
});

async function main() {
  console.log('🔍 Checking Verifier Wallet Status...\n');

  try {
    // Get wallet address
    const verifierAddress = account.address;
    console.log('✓ Verifier Wallet Address:', verifierAddress);
    console.log(`  View on Snowtrace: https://testnet.snowtrace.io/address/${verifierAddress}\n`);

    // Get AVAX balance
    const balance = await publicClient.getBalance({
      address: verifierAddress,
    });
    const avaxBalance = (Number(balance) / 1e18).toFixed(6);
    
    console.log('✓ AVAX Balance:', avaxBalance, 'AVAX');
    
    const balanceFloat = parseFloat(avaxBalance);
    if (balanceFloat < 0.1) {
      console.log('  ⚠️  WARNING: Low balance! Minting may fail due to insufficient gas.');
      console.log('  💰 Please fund this wallet with testnet AVAX from: https://core.app/tools/testnet-faucet/\n');
    } else if (balanceFloat < 0.5) {
      console.log('  ⚠️  Balance is getting low. Consider adding more testnet AVAX.\n');
    } else {
      console.log('  ✓ Balance is sufficient for minting transactions.\n');
    }

    // Check if this wallet is the owner of the SBT contract
    const contractOwner = await publicClient.readContract({
      address: SBT_CONTRACT.address,
      abi: SBT_CONTRACT.abi,
      functionName: 'owner',
    });

    console.log('✓ SBT Contract Owner:', contractOwner);
    
    if (contractOwner.toLowerCase() === verifierAddress.toLowerCase()) {
      console.log('  ✓ Verifier Wallet IS the contract owner (can mint SBTs)\n');
    } else {
      console.log('  ❌ ERROR: Verifier Wallet is NOT the contract owner!');
      console.log('  ❌ Minting will FAIL because only the owner can mint SBTs.\n');
    }

    // Additional info
    console.log('📝 SBT Contract Address:', SBT_CONTRACT.address);
    console.log(`   View contract: https://testnet.snowtrace.io/address/${SBT_CONTRACT.address}\n`);

    console.log('✅ Verifier wallet check complete!');

  } catch (error) {
    console.error('❌ Error checking verifier wallet:', error);
    process.exit(1);
  }
}

main();
