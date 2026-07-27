# Design Document

## Introduction

This document presents the technical design for three Solidity smart contracts configured for deployment on the Avalanche Fuji Testnet: a Hardhat configuration file, a Proof-of-Human Soulbound Token (SBT) contract, and an Airdrop contract that distributes ERC20 tokens to verified human users.

## Architecture Overview

The system consists of three main components:

1. **Hardhat Configuration** (`hardhat.config.ts`): TypeScript configuration for the Hardhat development environment, specifying network settings, compiler versions, and deployment parameters
2. **Soulbound Token Contract** (`ProofOfHumanSBT.sol`): A non-transferable ERC721 token that serves as proof-of-humanity credentials
3. **Airdrop Token Contract** (`Airdrop.sol`): An ERC20 token distribution system that verifies SBT ownership before distributing tokens

### Component Interaction

```
┌─────────────────────┐
│  Hardhat Config     │
│  (hardhat.config.ts)│
└──────────┬──────────┘
           │ configures deployment
           ▼
┌─────────────────────┐         ┌──────────────────────┐
│   SBT Contract      │◄────────│  Airdrop Contract    │
│ (ProofOfHumanSBT)   │ verifies│     (Airdrop)        │
│                     │  owner- │                      │
│  - Non-transferable │   ship  │  - ERC20 token       │
│  - Ownable          │         │  - Claims system     │
│  - Metadata support │         │  - Reentrancy guard  │
└─────────────────────┘         └──────────────────────┘
```

## Component Designs

### 1. Hardhat Configuration

**File:** `hardhat.config.ts`

**Purpose:** Configure the Hardhat development environment for Avalanche Fuji Testnet deployment.

**Configuration Structure:**

```typescript
import "dotenv/config";
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";

const config: HardhatUserConfig = {
  solidity: "0.8.28",
  networks: {
    fuji: {
      url: process.env.AVALANCHE_FUJI_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 43113
    }
  }
};

export default config;
```

**Key Design Decisions:**

- **ESM Module Format**: Uses ES modules (`import`/`export`) for modern TypeScript compatibility
- **Environment Variables**: Loads sensitive data (RPC URL, private key) from `.env` file using `dotenv/config`
- **Compiler Version**: Targets Solidity `^0.8.28` for latest security features and gas optimizations
- **Network Configuration**: Explicitly specifies Avalanche Fuji chain ID (43113) to prevent deployment to wrong network

### 2. Soulbound Token Contract

**File:** `contracts/ProofOfHumanSBT.sol`

**Purpose:** Issue non-transferable proof-of-humanity credentials to verified users.

**Contract Structure:**

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract ProofOfHumanSBT is ERC721, ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;

    event SBTMinted(address indexed recipient, uint256 indexed tokenId, string metadataURI);

    constructor() ERC721("ProofOfHuman", "POH") Ownable(msg.sender) {}

    function safeMint(address to, string memory uri) public onlyOwner {
        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        emit SBTMinted(to, tokenId, uri);
    }

    // Override to prevent transfers (soulbound)
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal virtual override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            revert("SBT: Soulbound tokens cannot be transferred");
        }
        return super._update(to, tokenId, auth);
    }

    // Override to prevent approvals (soulbound)
    function approve(address, uint256) public virtual override {
        revert("SBT: Soulbound tokens cannot be approved");
    }

    function setApprovalForAll(address, bool) public virtual override {
        revert("SBT: Soulbound tokens cannot be approved");
    }

    // Required overrides for multiple inheritance
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
```

**Key Design Decisions:**

- **Inheritance Hierarchy**: Extends `ERC721` (base NFT), `ERC721URIStorage` (metadata), and `Ownable` (access control)
- **Soulbound Enforcement**: Overrides `_update()` to block all transfers after initial minting, making tokens permanently bound to their recipient
- **Approval Prevention**: Overrides `approve()` and `setApprovalForAll()` to prevent delegation of transfer rights
- **Metadata Storage**: Uses `ERC721URIStorage` to store unique metadata URIs per token
- **Access Control**: Only contract owner can mint tokens via `onlyOwner` modifier
- **Event Emission**: Emits `SBTMinted` event with recipient, token ID, and metadata URI for off-chain indexing

**Soulbound Implementation:**

The soulbound nature is enforced by overriding the internal `_update()` function from ERC721. This function is called by all transfer mechanisms (`transferFrom`, `safeTransferFrom`, etc.). By checking if both `from` and `to` are non-zero (indicating a transfer rather than mint/burn), we can revert all transfer attempts while allowing minting (from=0) and burning (to=0).

### 3. Airdrop Token Contract

**File:** `contracts/Airdrop.sol`

**Purpose:** Distribute ERC20 tokens to verified humans holding the SBT.

**Contract Structure:**

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Airdrop is ERC20, ReentrancyGuard {
    IERC721 public immutable sbtContract;
    mapping(address => bool) public hasClaimed;
    uint256 public constant CLAIM_AMOUNT = 100 * 10**18; // 100 tokens

    event AirdropClaimed(address indexed claimant, uint256 amount);

    constructor(address _sbtContract) ERC20("Airdrop Testing Token", "ATT") {
        require(_sbtContract != address(0), "Invalid SBT contract address");
        sbtContract = IERC721(_sbtContract);
        _mint(msg.sender, 1_000_000 * 10**18); // Mint 1 million tokens to deployer
    }

    function claim() external nonReentrant {
        // Check if caller owns at least one SBT
        require(sbtContract.balanceOf(msg.sender) > 0, "Must own SBT to claim");
        
        // Check if caller has already claimed
        require(!hasClaimed[msg.sender], "Already claimed");
        
        // Check if contract has sufficient balance
        require(balanceOf(address(this)) >= CLAIM_AMOUNT, "Insufficient contract balance");
        
        // Mark as claimed
        hasClaimed[msg.sender] = true;
        
        // Transfer tokens
        _transfer(address(this), msg.sender, CLAIM_AMOUNT);
        
        emit AirdropClaimed(msg.sender, CLAIM_AMOUNT);
    }

    // Allow contract to receive tokens
    function fundContract(uint256 amount) external {
        _transfer(msg.sender, address(this), amount);
    }
}
```

**Key Design Decisions:**

- **ERC20 Implementation**: Standard fungible token with name "Airdrop Testing Token" and symbol "ATT"
- **Immutable SBT Reference**: Stores SBT contract address as immutable to prevent post-deployment modification
- **Claim Requirements**: 
  1. Caller must own at least one SBT token
  2. Caller must not have previously claimed
  3. Contract must have sufficient token balance
- **Fixed Claim Amount**: Each eligible user can claim exactly 100 ATT tokens (with 18 decimals)
- **Reentrancy Protection**: Uses OpenZeppelin's `ReentrancyGuard` to prevent reentrancy attacks on the claim function
- **Initial Supply**: Mints 1,000,000 ATT tokens to deployer address for distribution
- **State Tracking**: Uses `hasClaimed` mapping to track which addresses have claimed, preventing duplicate claims

**Security Considerations:**

1. **Checks-Effects-Interactions Pattern**: Updates `hasClaimed` state before transferring tokens to prevent reentrancy
2. **ReentrancyGuard**: Provides additional protection against reentrancy attacks
3. **Balance Validation**: Explicitly checks contract balance before attempting transfer
4. **Immutable SBT Address**: Prevents malicious contract owner from changing verification logic post-deployment

## Data Models

### SBT Token Data

```solidity
struct TokenData {
    uint256 tokenId;        // Unique identifier for the token
    address owner;          // Current owner (immutable after minting)
    string metadataURI;     // URI pointing to off-chain metadata
}
```

### Airdrop Claim State

```solidity
struct ClaimState {
    address claimant;       // Address attempting to claim
    bool hasClaimedBefore;  // Whether this address has claimed
    uint256 sbtBalance;     // Number of SBT tokens owned
    uint256 contractBalance;// ATT tokens available in contract
}
```

## Interfaces

### SBT Contract Public Interface

```solidity
interface IProofOfHumanSBT {
    // Mint new SBT token to recipient with metadata
    function safeMint(address to, string memory uri) external;
    
    // Get metadata URI for a token
    function tokenURI(uint256 tokenId) external view returns (string memory);
    
    // Standard ERC721 interface
    function balanceOf(address owner) external view returns (uint256);
    function ownerOf(uint256 tokenId) external view returns (address);
    
    // Events
    event SBTMinted(address indexed recipient, uint256 indexed tokenId, string metadataURI);
}
```

### Airdrop Contract Public Interface

```solidity
interface IAirdrop {
    // Claim airdrop tokens (requires SBT ownership)
    function claim() external;
    
    // Fund the airdrop contract with tokens
    function fundContract(uint256 amount) external;
    
    // Check if address has claimed
    function hasClaimed(address account) external view returns (bool);
    
    // Get SBT contract reference
    function sbtContract() external view returns (address);
    
    // Standard ERC20 interface
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    
    // Events
    event AirdropClaimed(address indexed claimant, uint256 amount);
}
```

## Error Handling

### SBT Contract Errors

| Error Scenario | Error Message | Trigger Condition |
|----------------|---------------|-------------------|
| Unauthorized mint | "Ownable: caller is not the owner" | Non-owner attempts to mint |
| Transfer attempt | "SBT: Soulbound tokens cannot be transferred" | Any transfer after initial mint |
| Approval attempt | "SBT: Soulbound tokens cannot be approved" | Any approval attempt |
| Invalid token query | "ERC721: invalid token ID" | Query for non-existent token |

### Airdrop Contract Errors

| Error Scenario | Error Message | Trigger Condition |
|----------------|---------------|-------------------|
| No SBT ownership | "Must own SBT to claim" | Caller doesn't own any SBT tokens |
| Already claimed | "Already claimed" | Caller has previously claimed |
| Insufficient balance | "Insufficient contract balance" | Contract has less than 100 ATT available |
| Invalid SBT address | "Invalid SBT contract address" | Constructor called with zero address |
| Reentrancy attempt | (ReentrancyGuard revert) | Recursive call to claim function |

## Deployment Workflow

```
1. Configure environment variables (.env file):
   - AVALANCHE_FUJI_RPC_URL
   - PRIVATE_KEY

2. Deploy SBT Contract:
   - Deploy ProofOfHumanSBT.sol
   - Record deployed address

3. Deploy Airdrop Contract:
   - Deploy Airdrop.sol with SBT address as constructor parameter
   - Deployer receives 1,000,000 ATT tokens
   - Fund airdrop contract if deployer wants contract to hold tokens

4. Mint SBT tokens to verified humans:
   - Call safeMint(address, metadataURI) as contract owner
   - Off-chain verification process determines eligibility

5. Users claim airdrop:
   - SBT holders call claim() on Airdrop contract
   - Receive 100 ATT tokens per claim
```

## Gas Optimization Considerations

1. **Immutable Variables**: SBT contract address marked as `immutable` to reduce SLOAD costs
2. **Constant Claim Amount**: Fixed claim amount defined as `constant` for gas efficiency
3. **Minimal Storage**: Only essential state stored on-chain (hasClaimed mapping)
4. **Efficient Checks**: Fail-fast validation checks in claim function to save gas on invalid calls
5. **ERC721URIStorage**: Only stores URI for tokens that need metadata, not all tokens

## Testing Strategy

The system will be tested using a combination of unit tests for specific examples and property-based tests for universal behaviors:

### Unit Tests
- Deployment and initialization checks
- Specific example scenarios (e.g., successful claim flow)
- Edge cases (depleted contract, zero address checks)
- Reentrancy attack simulation

### Property-Based Tests
- See Correctness Properties section below
- Minimum 100 iterations per property test
- Tests universal properties across randomized inputs

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Soulbound Transfer Prevention

*For any* soulbound token that has been minted, all transfer operations (`transferFrom`, `safeTransferFrom`) SHALL revert regardless of the caller, recipient, or authorization status.

**Validates: Requirements 2.4, 2.9, 2.10**

### Property 2: Approval Prevention

*For any* soulbound token, all approval operations (`approve`, `setApprovalForAll`) SHALL revert regardless of the caller, operator, or approval status.

**Validates: Requirements 2.11**

### Property 3: Metadata URI Preservation

*For any* valid metadata URI and recipient address, after minting a token with that URI, querying the token's URI SHALL return the exact same metadata URI string.

**Validates: Requirements 2.6**

### Property 4: SBT Minting Event Emission

*For any* successful mint operation with recipient address and metadata URI, the contract SHALL emit a `SBTMinted` event containing the recipient address, the newly minted token ID, and the exact metadata URI provided.

**Validates: Requirements 2.7, 4.1**

### Property 5: Owner-Only Minting Access Control

*For any* address that is not the contract owner, all attempts to call the `safeMint` function SHALL revert with an ownership error.

**Validates: Requirements 2.8**

### Property 6: SBT Address Immutability

*For any* SBT contract address provided during Airdrop contract construction, querying the stored `sbtContract` address SHALL always return the exact same address, and no function SHALL exist that can modify this value.

**Validates: Requirements 3.4**

### Property 7: Claim Eligibility Requires SBT Ownership

*For any* address attempting to claim airdrop tokens, the claim SHALL succeed if and only if the address owns at least one SBT token in the referenced SBT contract.

**Validates: Requirements 3.7, 3.8**

### Property 8: Claim Idempotence

*For any* eligible address, the first call to `claim()` SHALL succeed and mark the address as having claimed, and all subsequent calls to `claim()` by the same address SHALL revert with an "Already claimed" error, regardless of time elapsed or contract state changes.

**Validates: Requirements 3.9, 3.10, 3.14**

### Property 9: Exact Claim Amount Transfer

*For any* valid claim by an eligible address, the claimant's ATT token balance SHALL increase by exactly 100 tokens (100 * 10^18 wei), and the contract's balance SHALL decrease by the same amount.

**Validates: Requirements 3.13**

### Property 10: Airdrop Claim Event Emission

*For any* successful claim operation, the contract SHALL emit an `AirdropClaimed` event containing the claimant's address and the exact amount of tokens transferred (100 * 10^18 wei).

**Validates: Requirements 3.15, 4.2**

### Property 11: Balance Requirement Enforcement

*For any* claim attempt, if the contract's ATT balance is less than 100 tokens (100 * 10^18 wei), the claim SHALL revert with an "Insufficient contract balance" error, regardless of the caller's eligibility status.

**Validates: Requirements 3.11, 3.12**

## Security Considerations

### SBT Contract

1. **Non-Transferability**: Critical for soulbound semantics; prevents token marketplace trading
2. **Owner Centralization**: Only owner can mint; requires trust in owner or consider multi-sig
3. **Metadata Immutability**: Token URIs cannot be updated after minting; consider design implications

### Airdrop Contract

1. **Reentrancy Protection**: `nonReentrant` modifier prevents recursive claim attacks
2. **Immutable SBT Reference**: Prevents post-deployment logic tampering
3. **Sybil Resistance**: Relies on SBT contract's verification process; airdrop contract trusts SBT ownership
4. **Balance Management**: Contract must be funded with tokens before claims can succeed
5. **No Claim Limit**: Contract will accept claims until balance depleted; consider adding claim window

## Future Enhancements

1. **Time-Bounded Claims**: Add start/end timestamps for claim window
2. **Graduated Claim Amounts**: Different claim amounts based on SBT metadata or tenure
3. **Batch Minting**: Add function to mint multiple SBTs in single transaction
4. **SBT Revocation**: Add owner function to burn SBTs if verification is invalidated
5. **Dynamic Claim Amounts**: Allow owner to adjust claim amount based on contract balance
6. **Multi-Token Claims**: Support claiming different token types with single SBT

## Conclusion

This design provides a secure, gas-efficient implementation of a soulbound token system with an integrated airdrop mechanism. The soulbound enforcement ensures proof-of-humanity credentials cannot be transferred or traded, while the airdrop contract provides a fair distribution mechanism that prevents duplicate claims and protects against reentrancy attacks.

The modular design separates concerns (identity verification via SBT, token distribution via Airdrop) and uses well-audited OpenZeppelin contracts as building blocks, reducing security risks and improving code maintainability.
