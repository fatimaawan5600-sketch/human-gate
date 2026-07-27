/**
 * Script to check Airdrop Contract ATT Token Balance
 * 
 * This script verifies:
 * 1. The Airdrop contract's ATT token balance
 * 2. The deployer wallet's ATT token balance
 * 3. Diagnoses if the contract has sufficient balance to pay out claims
 * 
 * Run with: node scripts/check-airdrop-balance.js
 */

const { createPublicClient, http, formatUnits } = require('viem');
const { avalancheFuji } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const AIRDROP_CONTRACT = require('../src/contracts/Airdrop.json');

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
  console.log('🔍 Checking Airdrop Contract ATT Token Balance...\n');

  try {
    const airdropAddress = AIRDROP_CONTRACT.address;
    const deployerAddress = account.address;

    console.log('✓ Airdrop Contract Address:', airdropAddress);
    console.log(`  View on Snowtrace: https://testnet.snowtrace.io/address/${airdropAddress}\n`);
    
    console.log('✓ Deployer Wallet Address:', deployerAddress);
    console.log(`  View on Snowtrace: https://testnet.snowtrace.io/address/${deployerAddress}\n`);

    // Get Airdrop contract's ATT balance
    const airdropBalance = await publicClient.readContract({
      address: airdropAddress,
      abi: AIRDROP_CONTRACT.abi,
      functionName: 'balanceOf',
      args: [airdropAddress],
    });

    const airdropBalanceFormatted = formatUnits(airdropBalance, 18);
    console.log('📊 Airdrop Contract ATT Balance:', airdropBalanceFormatted, 'ATT');
    console.log('   Raw:', airdropBalance.toString(), 'wei\n');

    // Get deployer wallet's ATT balance
    const deployerBalance = await publicClient.readContract({
      address: airdropAddress,
      abi: AIRDROP_CONTRACT.abi,
      functionName: 'balanceOf',
      args: [deployerAddress],
    });

    const deployerBalanceFormatted = formatUnits(deployerBalance, 18);
    console.log('📊 Deployer Wallet ATT Balance:', deployerBalanceFormatted, 'ATT');
    console.log('   Raw:', deployerBalance.toString(), 'wei\n');

    // Get the claim amount constant
    const claimAmount = await publicClient.readContract({
      address: airdropAddress,
      abi: AIRDROP_CONTRACT.abi,
      functionName: 'CLAIM_AMOUNT',
    });

    const claimAmountFormatted = formatUnits(claimAmount, 18);
    console.log('💰 Claim Amount per User:', claimAmountFormatted, 'ATT\n');

    // Diagnosis
    console.log('📋 DIAGNOSIS:');
    console.log('─'.repeat(60));
    
    const airdropBalanceNum = parseFloat(airdropBalanceFormatted);
    const claimAmountNum = parseFloat(claimAmountFormatted);
    const deployerBalanceNum = parseFloat(deployerBalanceFormatted);

    if (airdropBalanceNum === 0) {
      console.log('❌ PROBLEM CONFIRMED: Airdrop contract has 0 ATT balance!');
      console.log('   Users cannot claim because the contract has no tokens.');
    } else if (airdropBalanceNum < claimAmountNum) {
      console.log('❌ PROBLEM CONFIRMED: Airdrop contract balance too low!');
      console.log(`   Contract has ${airdropBalanceFormatted} ATT but needs ${claimAmountFormatted} ATT per claim.`);
    } else {
      console.log('✓ Contract has sufficient balance for at least one claim.');
      const possibleClaims = Math.floor(airdropBalanceNum / claimAmountNum);
      console.log(`   Can support approximately ${possibleClaims} claims.`);
    }

    console.log('');
    
    if (deployerBalanceNum > 0) {
      console.log(`✓ Deployer wallet holds ${deployerBalanceFormatted} ATT`);
      console.log('   These tokens need to be transferred to the Airdrop contract.');
    } else {
      console.log('❌ WARNING: Deployer wallet also has 0 ATT balance!');
      console.log('   This is unexpected - the deployer should have received the initial supply.');
    }
    
    console.log('─'.repeat(60));

    if (airdropBalanceNum < claimAmountNum && deployerBalanceNum >= 10000) {
      console.log('\n💡 SOLUTION:');
      console.log('   Run the funding script to transfer ATT to the contract:');
      console.log('   node scripts/fund-airdrop-contract.js');
    }

    console.log('\n✅ Balance check complete!');

  } catch (error) {
    console.error('❌ Error checking balances:', error);
    process.exit(1);
  }
}

main();
