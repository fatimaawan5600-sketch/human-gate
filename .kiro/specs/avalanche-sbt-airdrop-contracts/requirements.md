# Requirements Document

## Introduction

This document specifies requirements for configuring three Solidity smart contracts for deployment on the Avalanche Fuji Testnet: a Hardhat configuration file, a Proof-of-Human Soulbound Token (SBT) contract, and an Airdrop contract that distributes ERC20 tokens to verified human users holding the SBT.

## Glossary

- **Hardhat_Config**: The hardhat.config.ts TypeScript configuration file that defines blockchain network settings, compiler versions, and deployment parameters
- **SBT_Contract**: The ProofOfHumanSBT.sol smart contract implementing a non-transferable ERC721 token with metadata URI storage
- **Airdrop_Contract**: The Airdrop.sol smart contract implementing an ERC20 token distribution system
- **Avalanche_Fuji**: The Avalanche Fuji Testnet blockchain network with Chain ID 43113
- **Metadata_URI**: A string identifier pointing to off-chain metadata for an NFT token
- **Immutable_Reference**: A contract state variable that is set once during construction and cannot be changed
- **ReentrancyGuard**: A security pattern preventing recursive calls to contract functions

## Requirements

### Requirement 1

**User Story:** As a blockchain developer, I want a properly configured Hardhat environment for Avalanche Fuji Testnet, so that I can compile and deploy Solidity contracts to the correct network.

#### Acceptance Criteria

1. THE Hardhat_Config SHALL specify Solidity compiler version ^0.8.28
2. THE Hardhat_Config SHALL configure Avalanche_Fuji network with Chain ID 43113
3. THE Hardhat_Config SHALL use ESM module format
4. THE Hardhat_Config SHALL import dotenv/config at the top of the file for environment variable loading
5. THE Hardhat_Config SHALL load network RPC URL from environment variables
6. THE Hardhat_Config SHALL load deployer private key from environment variables

### Requirement 2

**User Story:** As a proof-of-humanity system administrator, I want a non-transferable soulbound token contract with metadata support, so that verified humans receive a permanent, identity-bound credential.

#### Acceptance Criteria

1. THE SBT_Contract SHALL inherit from OpenZeppelin v5 ERC721 base contract
2. THE SBT_Contract SHALL inherit from OpenZeppelin v5 ERC721URIStorage extension
3. THE SBT_Contract SHALL inherit from OpenZeppelin v5 Ownable contract
4. WHEN a token transfer is attempted, THE SBT_Contract SHALL revert the transaction
5. WHEN the owner mints a token, THE SBT_Contract SHALL accept a recipient address and metadata URI as parameters
6. WHEN a token is minted, THE SBT_Contract SHALL store the Metadata_URI for the token
7. WHEN a token is minted, THE SBT_Contract SHALL emit a SBTMinted event containing the recipient address, token ID, and Metadata_URI
8. THE SBT_Contract SHALL allow only the contract owner to mint tokens
9. THE SBT_Contract SHALL prevent safeTransferFrom operations by reverting
10. THE SBT_Contract SHALL prevent transferFrom operations by reverting
11. THE SBT_Contract SHALL prevent approve operations by reverting

### Requirement 3

**User Story:** As an airdrop campaign manager, I want an ERC20 token distribution contract that verifies SBT ownership, so that only verified humans can claim tokens once.

#### Acceptance Criteria

1. THE Airdrop_Contract SHALL implement an ERC20 token named "Airdrop Testing Token" with symbol "ATT"
2. WHEN the Airdrop_Contract is deployed, THE Airdrop_Contract SHALL mint 1,000,000 ATT tokens to the deployer address
3. WHEN the Airdrop_Contract is constructed, THE Airdrop_Contract SHALL accept the SBT_Contract address as a constructor parameter
4. THE Airdrop_Contract SHALL store the SBT_Contract address as an Immutable_Reference
5. THE Airdrop_Contract SHALL inherit from OpenZeppelin v5 ReentrancyGuard
6. THE Airdrop_Contract SHALL maintain a mapping to track whether each address has claimed tokens
7. WHEN a claim function is called, THE Airdrop_Contract SHALL verify the caller owns at least one token in the SBT_Contract
8. IF the caller does not own an SBT token, THEN THE Airdrop_Contract SHALL revert the transaction
9. WHEN a claim function is called, THE Airdrop_Contract SHALL verify the caller has not previously claimed tokens
10. IF the caller has already claimed tokens, THEN THE Airdrop_Contract SHALL revert the transaction
11. WHEN a claim function is called, THE Airdrop_Contract SHALL verify the contract has sufficient ATT token balance
12. IF the contract balance is insufficient, THEN THE Airdrop_Contract SHALL revert the transaction
13. WHEN a valid claim is processed, THE Airdrop_Contract SHALL transfer 100 ATT tokens to the caller
14. WHEN a valid claim is processed, THE Airdrop_Contract SHALL mark the caller address as having claimed
15. WHEN a valid claim is processed, THE Airdrop_Contract SHALL emit an AirdropClaimed event containing the claimant address and token amount
16. THE Airdrop_Contract SHALL protect the claim function with ReentrancyGuard modifier

### Requirement 4

**User Story:** As a system integrator, I want consistent event emission across contracts, so that off-chain systems can monitor and respond to on-chain activities.

#### Acceptance Criteria

1. THE SBT_Contract SHALL define a SBTMinted event with parameters: recipient address, token ID, and Metadata_URI
2. THE Airdrop_Contract SHALL define an AirdropClaimed event with parameters: claimant address and token amount
3. WHEN important state changes occur in either contract, THE respective contract SHALL emit the appropriate event
