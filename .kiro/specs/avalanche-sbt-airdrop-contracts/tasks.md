# Implementation Plan: Avalanche SBT Airdrop Contracts

## Overview

This implementation plan covers the configuration and deployment of three components: a Hardhat configuration file for Avalanche Fuji Testnet, a Proof-of-Human Soulbound Token (SBT) contract, and an Airdrop contract that distributes ERC20 tokens to verified human users. The implementation will use Solidity ^0.8.28 for smart contracts and TypeScript for configuration and deployment scripts.

## Tasks

- [ ] 1. Configure Hardhat environment for Avalanche Fuji Testnet
  - Update hardhat.config.ts with Avalanche Fuji network settings
  - Set Solidity compiler version to 0.8.28
  - Configure environment variable loading using dotenv/config
  - Add network configuration with Chain ID 43113, RPC URL, and private key from environment variables
  - Use ESM module format (import/export)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

- [ ] 2. Implement ProofOfHumanSBT contract
  - [ ] 2.1 Create ProofOfHumanSBT.sol with base contract structure
    - Import OpenZeppelin v5 contracts: ERC721, ERC721URIStorage, Ownable
    - Define contract inheriting from ERC721, ERC721URIStorage, and Ownable
    - Initialize with constructor setting token name "ProofOfHuman" and symbol "POH"
    - Add private _nextTokenId counter for token ID tracking
    - _Requirements: 2.1, 2.2, 2.3_
  
  - [ ] 2.2 Implement soulbound token transfer prevention
    - Override _update() function to prevent all transfers after initial minting
    - Add revert condition when both from and to addresses are non-zero
    - Allow minting (from == address(0)) and burning (to == address(0))
    - Override approve() function to revert all approval attempts
    - Override setApprovalForAll() function to revert all operator approvals
    - _Requirements: 2.4, 2.9, 2.10, 2.11_
  
  - [ ] 2.3 Implement minting functionality with metadata support
    - Create safeMint() function with onlyOwner modifier
    - Accept recipient address and metadata URI as parameters
    - Increment _nextTokenId counter and mint token to recipient
    - Store metadata URI using _setTokenURI()
    - Define SBTMinted event with indexed recipient, indexed tokenId, and metadataURI
    - Emit SBTMinted event after successful mint
    - _Requirements: 2.5, 2.6, 2.7, 2.8, 4.1_
  
  - [ ] 2.4 Add required function overrides for multiple inheritance
    - Override tokenURI() to resolve ERC721 and ERC721URIStorage conflict
    - Override supportsInterface() to resolve ERC721 and ERC721URIStorage conflict
    - Ensure both functions call super implementation
    - _Requirements: 2.2_
  
  - [ ]* 2.5 Write property test for soulbound transfer prevention
    - **Property 1: Soulbound Transfer Prevention**
    - **Validates: Requirements 2.4, 2.9, 2.10**
    - Generate random recipient addresses and mint tokens
    - Attempt transferFrom and safeTransferFrom operations
    - Assert all transfer operations revert regardless of caller/recipient
  
  - [ ]* 2.6 Write property test for approval prevention
    - **Property 2: Approval Prevention**
    - **Validates: Requirements 2.11**
    - Generate random operator addresses
    - Attempt approve() and setApprovalForAll() operations
    - Assert all approval operations revert
  
  - [ ]* 2.7 Write property test for metadata URI preservation
    - **Property 3: Metadata URI Preservation**
    - **Validates: Requirements 2.6**
    - Generate random metadata URIs and recipient addresses
    - Mint tokens with various metadata URIs
    - Assert tokenURI() returns exact same string provided during minting
  
  - [ ]* 2.8 Write property test for SBT minting event emission
    - **Property 4: SBT Minting Event Emission**
    - **Validates: Requirements 2.7, 4.1**
    - Generate random recipient addresses and metadata URIs
    - Capture SBTMinted events during minting
    - Assert event contains correct recipient, tokenId, and metadataURI
  
  - [ ]* 2.9 Write property test for owner-only minting access control
    - **Property 5: Owner-Only Minting Access Control**
    - **Validates: Requirements 2.8**
    - Generate random non-owner addresses
    - Attempt safeMint() calls from non-owner addresses
    - Assert all calls revert with ownership error

- [ ] 3. Implement Airdrop contract
  - [ ] 3.1 Create Airdrop.sol with base contract structure
    - Import OpenZeppelin v5 contracts: ERC20, IERC721, ReentrancyGuard
    - Define contract inheriting from ERC20 and ReentrancyGuard
    - Add immutable IERC721 reference for SBT contract
    - Add mapping to track claimed addresses (hasClaimed)
    - Define constant CLAIM_AMOUNT as 100 * 10^18
    - Define AirdropClaimed event with indexed claimant and amount
    - _Requirements: 3.1, 3.4, 3.5, 3.6, 4.2_
  
  - [ ] 3.2 Implement Airdrop constructor
    - Accept SBT contract address as constructor parameter
    - Initialize ERC20 with name "Airdrop Testing Token" and symbol "ATT"
    - Validate SBT address is not zero address
    - Store SBT contract reference as immutable variable
    - Mint 1,000,000 * 10^18 ATT tokens to msg.sender (deployer)
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  
  - [ ] 3.3 Implement claim functionality with eligibility checks
    - Create claim() function with nonReentrant modifier
    - Verify caller owns at least one SBT token (balanceOf check)
    - Verify caller has not previously claimed (hasClaimed check)
    - Verify contract has sufficient balance (>= CLAIM_AMOUNT)
    - Mark caller as having claimed in hasClaimed mapping
    - Transfer CLAIM_AMOUNT (100 ATT) tokens to caller
    - Emit AirdropClaimed event with claimant address and amount
    - _Requirements: 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15, 3.16, 4.2, 4.3_
  
  - [ ]* 3.4 Write property test for SBT address immutability
    - **Property 6: SBT Address Immutability**
    - **Validates: Requirements 3.4**
    - Deploy Airdrop contract with various SBT addresses
    - Assert sbtContract() always returns the address provided at construction
    - Verify no function exists that can modify the SBT address
  
  - [ ]* 3.5 Write property test for claim eligibility
    - **Property 7: Claim Eligibility Requires SBT Ownership**
    - **Validates: Requirements 3.7, 3.8**
    - Generate random addresses with and without SBT ownership
    - Attempt claims from both eligible and ineligible addresses
    - Assert claims succeed only when caller owns at least one SBT
  
  - [ ]* 3.6 Write property test for claim idempotence
    - **Property 8: Claim Idempotence**
    - **Validates: Requirements 3.9, 3.10, 3.14**
    - Generate random eligible addresses
    - First claim should succeed and mark address as claimed
    - All subsequent claim attempts should revert with "Already claimed"
  
  - [ ]* 3.7 Write property test for exact claim amount transfer
    - **Property 9: Exact Claim Amount Transfer**
    - **Validates: Requirements 3.13**
    - Track claimant and contract balances before/after claim
    - Assert claimant balance increases by exactly 100 * 10^18 wei
    - Assert contract balance decreases by exactly 100 * 10^18 wei
  
  - [ ]* 3.8 Write property test for airdrop claim event emission
    - **Property 10: Airdrop Claim Event Emission**
    - **Validates: Requirements 3.15, 4.2**
    - Generate random eligible claimants
    - Capture AirdropClaimed events during claim operations
    - Assert event contains correct claimant address and amount (100 * 10^18)
  
  - [ ]* 3.9 Write property test for balance requirement enforcement
    - **Property 11: Balance Requirement Enforcement**
    - **Validates: Requirements 3.11, 3.12**
    - Deplete contract balance to less than 100 tokens
    - Attempt claims from eligible addresses
    - Assert all claims revert with "Insufficient contract balance"

- [ ] 4. Checkpoint - Ensure all tests pass
  - Compile all contracts with Hardhat
  - Run unit tests and property tests
  - Verify all contracts meet requirements
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Create deployment script
  - [ ] 5.1 Create deployment script for contracts
    - Create scripts/deploy.ts file if it doesn't exist
    - Add deployment logic for ProofOfHumanSBT contract
    - Add deployment logic for Airdrop contract with SBT address parameter
    - Log deployed contract addresses
    - Add verification that deployer receives 1,000,000 ATT tokens
    - _Requirements: 3.2_
  
  - [ ]* 5.2 Write integration test for deployment flow
    - Test complete deployment sequence
    - Verify SBT contract deploys successfully
    - Verify Airdrop contract deploys with correct SBT reference
    - Verify deployer receives correct initial token supply

- [ ] 6. Create environment configuration documentation
  - [ ] 6.1 Update .env.example with required variables
    - Add AVALANCHE_FUJI_RPC_URL placeholder
    - Add PRIVATE_KEY placeholder
    - Add comments explaining each variable's purpose
    - _Requirements: 1.5, 1.6_

- [ ] 7. Final checkpoint - Ensure all tests pass
  - Run full test suite including unit tests and property tests
  - Verify contracts compile without warnings
  - Verify deployment script works with test network
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation of contract functionality
- Property tests validate universal correctness properties across randomized inputs
- Unit tests validate specific examples and edge cases
- The implementation uses OpenZeppelin v5 contracts for security and standards compliance
- All property tests should run a minimum of 100 iterations to ensure robust validation
- The soulbound token implementation prevents transfers by overriding the internal _update() function
- The airdrop contract uses ReentrancyGuard to prevent reentrancy attacks on the claim function

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4"] },
    { "id": 3, "tasks": ["2.5", "2.6", "2.7", "2.8", "2.9", "3.1"] },
    { "id": 4, "tasks": ["3.2"] },
    { "id": 5, "tasks": ["3.3"] },
    { "id": 6, "tasks": ["3.4", "3.5", "3.6", "3.7", "3.8", "3.9"] },
    { "id": 7, "tasks": ["5.1"] },
    { "id": 8, "tasks": ["5.2", "6.1"] }
  ]
}
```
