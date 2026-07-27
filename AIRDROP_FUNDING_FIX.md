# Airdrop Contract Funding Fix

## Problem Diagnosis

The "insufficient contract balance" error when users tried to claim the airdrop was caused by the Airdrop smart contract having **0 ATT token balance**, even though the deployer wallet held the full 1,000,000 ATT supply.

### Root Cause
When the Airdrop contract was deployed:
1. ✅ The contract correctly minted 1,000,000 ATT tokens
2. ✅ These tokens were sent to the deployer wallet (as per design)
3. ❌ **These tokens were NEVER transferred from the deployer wallet INTO the Airdrop contract itself**

This meant:
- Deployer wallet: 1,000,000 ATT ✓
- Airdrop contract: 0 ATT ❌
- Users trying to claim 100 ATT: **Transaction fails due to insufficient contract balance**

## Solution Implemented

Created two operational scripts to diagnose and fix the issue:

### 1. Diagnostic Script: `scripts/check-airdrop-balance.js`

This script checks:
- Airdrop contract's ATT token balance
- Deployer wallet's ATT token balance  
- Claim amount constant (100 ATT)
- Provides diagnosis and recommendations

**Run with:**
```bash
node scripts/check-airdrop-balance.js
```

### 2. Funding Script: `scripts/fund-airdrop-contract.js`

This script:
- Transfers ATT tokens from deployer wallet to Airdrop contract
- Uses the ERC20 `transfer()` function
- Defaults to 10,000 ATT (customizable via command line)
- Shows before/after balances
- Calculates how many claims can be supported

**Run with:**
```bash
node scripts/fund-airdrop-contract.js [amount]
# Default: 10000 ATT
# Example: node scripts/fund-airdrop-contract.js 50000
```

## Execution Results

### Before Transfer
- **Airdrop Contract Balance:** 0 ATT
- **Deployer Wallet Balance:** 1,000,000 ATT
- **Status:** ❌ Cannot process any claims

### Transaction
- **Amount Transferred:** 10,000 ATT
- **Transaction Hash:** `0xc04e6c4e1dacb939ade38b2a4799a04f614db8bd37dd05b3b8cca5f941efeb50`
- **View on Snowtrace:** https://testnet.snowtrace.io/tx/0xc04e6c4e1dacb939ade38b2a4799a04f614db8bd37dd05b3b8cca5f941efeb50
- **Status:** ✅ Confirmed

### After Transfer
- **Airdrop Contract Balance:** 10,000 ATT ✅
- **Deployer Wallet Balance:** 990,000 ATT ✅
- **Possible Claims:** ~100 users (100 ATT per claim)
- **Status:** ✅ Contract can now process claims successfully

## Verification

### Tests (No Changes Expected)
```bash
npx hardhat test
```
**Result:** ✅ All 47/47 tests passing (unchanged, as expected)

### TypeScript Compilation
```bash
npx tsc --noEmit
```
**Result:** ✅ 0 errors (no contract or code changes made)

## Contract Details

- **Airdrop Contract Address:** `0x3816AD33284635daEeE9A461aa9f1369fA2F492F`
- **Deployer Wallet Address:** `0x8a323379337b3E55dAB34C4fAfF34A620F5CEB16`
- **Claim Amount:** 100 ATT per user
- **Network:** Avalanche Fuji Testnet

## Future Considerations

### For Additional Funding
If more ATT needs to be transferred to the contract:
```bash
node scripts/fund-airdrop-contract.js 50000  # Transfer 50,000 ATT
```

### Monitoring Contract Balance
Periodically check the contract balance to ensure it has sufficient funds:
```bash
node scripts/check-airdrop-balance.js
```

### Deployment Best Practices
For future deployments, consider adding a deployment script that:
1. Deploys the Airdrop contract
2. Automatically transfers an initial amount (e.g., 100,000 ATT) to the contract
3. Verifies the contract balance before announcing the airdrop

## Important Notes

- ✅ **No smart contract code was modified** — this was purely an operational funding step
- ✅ **No frontend or API changes required** — the claim logic was already correct
- ✅ **Deployer wallet retains 990,000 ATT as a safety reserve** — can be transferred later as needed
- ✅ **Transaction is permanent and confirmed on-chain** — the contract now has the funds to process claims
- ⚠️ **This is NOT a wallet gas/AVAX issue** — this was specifically about the contract's ATT token balance

## Scripts Created

1. **`scripts/check-airdrop-balance.js`** - Diagnostic tool for checking balances
2. **`scripts/fund-airdrop-contract.js`** - Funding tool for transferring ATT to the contract

Both scripts follow the established pattern from `scripts/check-verifier-wallet.js` and use viem for blockchain interactions.
