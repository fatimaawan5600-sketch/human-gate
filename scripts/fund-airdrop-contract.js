/**
 * Script to Fund the Airdrop Contract with ATT Tokens
 * 
 * This script transfers ATT tokens from the deployer wallet
 * to the Airdrop contract so it can pay out claims.
 * 
 * Run with: node scripts/fund-airdrop-contract.js [amount]
 * Default amount: 10000 ATT
 * 
 * Example: node scripts/fund-airdrop-contract.js 10000
 */

const { createPublicClient, createWalletClient, http, formatUnits, parseUnits } = require('viem');
const { avalancheFuji } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const AIRDROP_CONTRACT = require('../src/contracts/Airdrop.json');

require('dotenv').config({ path: '.env.local' });

const FUJI_RPC_URL = process.env.AVALANCHE_FUJI_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc';
const PRIVATE_KEY = process.env.PRIVATE_KEY;

// Get amount from command line args or use default
const TRANSFER_AMOUNT = process.argv[2] ? parseFloat(process.argv[2]) : 10000;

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

const walletClient = createWalletClient({
  account,
  chain: avalancheFuji,
  transport: http(FUJI_RPC_URL),
});

async function checkBalance(address, label) {
  const balance = await publicClient.readContract({
    address: AIRDROP_CONTRACT.address,
    abi: AIRDROP_CONTRACT.abi,
    functionName: 'balanceOf',
    args: [address],
  });
  const formatted = formatUnits(balance, 18);
  console.log(`${label}: ${formatted} ATT`);
  return { raw: balance, formatted };
}

async function main() {
  console.log('💰 Funding Airdrop Contract with ATT Tokens...\n');

  try {
    const airdropAddress = AIRDROP_CONTRACT.address;
    const deployerAddress = account.address;

    console.log('✓ Airdrop Contract:', airdropAddress);
    console.log('✓ Deployer Wallet:', deployerAddress);
    console.log(`✓ Transfer Amount: ${TRANSFER_AMOUNT} ATT\n`);

    // Check BEFORE balances
    console.log('📊 BEFORE Transfer:');
    console.log('─'.repeat(60));
    const contractBalanceBefore = await checkBalance(airdropAddress, '   Contract Balance');
    const deployerBalanceBefore = await checkBalance(deployerAddress, '   Deployer Balance');
    console.log('─'.repeat(60));
    console.log('');

    // Validate deployer has enough tokens
    const deployerBalanceNum = parseFloat(deployerBalanceBefore.formatted);
    if (deployerBalanceNum < TRANSFER_AMOUNT) {
      console.error(`❌ ERROR: Deployer only has ${deployerBalanceBefore.formatted} ATT`);
      console.error(`   Cannot transfer ${TRANSFER_AMOUNT} ATT`);
      process.exit(1);
    }

    // Prepare transfer amount (convert to wei with 18 decimals)
    const transferAmountWei = parseUnits(TRANSFER_AMOUNT.toString(), 18);
    
    console.log('📤 Initiating Transfer...');
    console.log(`   Transferring ${TRANSFER_AMOUNT} ATT from deployer to contract\n`);

    // Execute the transfer using the ERC20 transfer function
    const hash = await walletClient.writeContract({
      address: airdropAddress,
      abi: AIRDROP_CONTRACT.abi,
      functionName: 'transfer',
      args: [airdropAddress, transferAmountWei],
    });

    console.log('✓ Transaction Submitted!');
    console.log('   Transaction Hash:', hash);
    console.log(`   View on Snowtrace: https://testnet.snowtrace.io/tx/${hash}\n`);

    // Wait for transaction confirmation
    console.log('⏳ Waiting for confirmation...');
    const receipt = await publicClient.waitForTransactionReceipt({
      hash,
      confirmations: 1,
    });

    if (receipt.status === 'success') {
      console.log('✅ Transaction Confirmed!\n');
    } else {
      console.error('❌ Transaction Failed!\n');
      process.exit(1);
    }

    // Check AFTER balances
    console.log('📊 AFTER Transfer:');
    console.log('─'.repeat(60));
    const contractBalanceAfter = await checkBalance(airdropAddress, '   Contract Balance');
    const deployerBalanceAfter = await checkBalance(deployerAddress, '   Deployer Balance');
    console.log('─'.repeat(60));
    console.log('');

    // Show the change
    const contractIncrease = parseFloat(contractBalanceAfter.formatted) - parseFloat(contractBalanceBefore.formatted);
    const deployerDecrease = parseFloat(deployerBalanceBefore.formatted) - parseFloat(deployerBalanceAfter.formatted);

    console.log('📈 Balance Changes:');
    console.log(`   Contract: +${contractIncrease.toFixed(2)} ATT`);
    console.log(`   Deployer: -${deployerDecrease.toFixed(2)} ATT\n`);

    // Verify sufficient for claims
    const claimAmount = await publicClient.readContract({
      address: airdropAddress,
      abi: AIRDROP_CONTRACT.abi,
      functionName: 'CLAIM_AMOUNT',
    });
    const claimAmountFormatted = parseFloat(formatUnits(claimAmount, 18));
    const contractBalanceNum = parseFloat(contractBalanceAfter.formatted);
    const possibleClaims = Math.floor(contractBalanceNum / claimAmountFormatted);

    console.log('✅ Funding Complete!');
    console.log(`   The contract can now support approximately ${possibleClaims} claims`);
    console.log(`   (${claimAmountFormatted} ATT per claim)\n`);

  } catch (error) {
    console.error('❌ Error funding contract:', error);
    if (error.message) {
      console.error('   Message:', error.message);
    }
    process.exit(1);
  }
}

main();
