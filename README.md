# Human Gate

**AI-Powered Sybil-Resistant Protocol**

A blockchain-based identity verification system that combines AWS Rekognition Face Liveness detection with Ethereum Soulbound Tokens (SBTs) to prevent Sybil attacks and enable fair airdrop distribution. Built for the Avalanche Fuji testnet as a university project demonstrating real-world integration of AI, blockchain, and digital signature authentication.

---

## 1. Overview

### What is Human Gate?

Human Gate is a proof-of-concept protocol that solves the **Sybil attack problem** in blockchain airdrops and decentralized applications. A Sybil attack occurs when a single user creates multiple fake identities to gain unfair advantages—claiming multiple airdrops, manipulating governance votes, or gaming reward systems.

### The Problem: Sybil Attacks

Traditional blockchain systems cannot distinguish between one person with 100 wallets and 100 different people with one wallet each. This makes fair distribution mechanisms nearly impossible:

- **Airdrop abuse**: One person claims rewards meant for 100 users
- **Governance manipulation**: Single actors control multiple votes
- **Reputation gaming**: Fake identities inflate credibility metrics
- **Resource exhaustion**: Bots overwhelm systems designed for humans

### The Solution

Human Gate combines **AI-powered liveness detection** with **non-transferable blockchain tokens**:

1. **Face Liveness Verification**: AWS Rekognition Face Liveness proves the user is a real, physically present human (not a photo, video, or deepfake)
2. **Soulbound Tokens (SBTs)**: Non-transferable ERC-721 tokens permanently bind the verification to a single wallet address
3. **On-chain Proof**: The SBT serves as on-chain proof that a liveness check was passed for that wallet, enabling Sybil-resistant applications

**Key Mechanism**: The liveness check ensures a real human was present for that verification session, and the SBT binds that proof to a specific wallet address permanently.

---

## 2. Live Demo & Repository

### Live Deployment

**Demo URL**: [https://sybil-zero.vercel.app](https://sybil-zero.vercel.app)

The application is deployed on Vercel with automatic deployment from the `main` branch. Any push to `main` triggers a new production build.

### Repository

**GitHub**: [HanzalaMalik543/Sybil-Zero](https://github.com/HanzalaMalik543/Sybil-Zero)

### Branches

- **`main`**: Current submission version. The admin dashboard is **hidden behind a feature flag** via `src/middleware.ts` which returns 404 for `/admin` and `/api/admin` routes unless `NEXT_PUBLIC_ENABLE_ADMIN` is set to `"true"`.
  
- **`full-version`** (tagged as `v1-full`): Complete version with admin analytics dashboard and enhanced UI/UX. Includes:
  - Real-time verification metrics dashboard at `/admin`
  - Time-series analytics charts
  - Recent activity monitoring
  - Admin-specific authentication
  - Visual enhancements (animated backgrounds, confetti celebrations, cursor spotlights)

To enable the admin dashboard on `main`, set `NEXT_PUBLIC_ENABLE_ADMIN=true` in `.env.local`.

---

## 3. Tech Stack

### Frontend & Web Framework

- **Next.js 15** (package.json range ^15.1.6; installed 15.5.20): React framework with server-side rendering, API routes, and optimized production builds. Chosen for its unified frontend/backend architecture and Vercel deployment integration.
  
- **TypeScript 5.7.3**: Static typing for improved code quality, better IDE support, and early error detection.
  
- **Tailwind CSS 3.4.17**: Utility-first CSS framework for rapid UI development with consistent design patterns.

### Blockchain & Web3

- **wagmi 2.19.5**: React Hooks for Ethereum, providing typed contract interactions and wallet state management.
  
- **viem 2.55.4**: Low-level TypeScript Ethereum library, successor to ethers.js, chosen for type safety and tree-shaking.
  
- **RainbowKit 2.2.11**: Beautiful wallet connection UI with support for 100+ wallets. Provides unified UX across MetaMask, WalletConnect, Coinbase Wallet, etc.
  
- **Hardhat 2.28.6**: Ethereum development environment for compiling, testing, and deploying smart contracts.
  
- **OpenZeppelin Contracts 5.6.1**: Battle-tested, audited smart contract library. Used for ERC-721 (SBT), ERC-20 (Airdrop), Ownable, and ReentrancyGuard.

### AI & Verification

- **AWS Rekognition Face Liveness**: Amazon's AI service that detects whether a face in front of a camera is live (real person) or spoofed (photo, video, mask, deepfake). Uses challenge-response checks.
  
- **Amazon Cognito Identity Pool**: Provides temporary, limited AWS credentials to browser clients for direct Rekognition API access, without exposing permanent credentials.
  
- **@aws-amplify/ui-react-liveness 3.6.7**: React component that handles the liveness detection UI, video streaming, and AWS integration.
  
- **@aws-sdk/client-rekognition 3.1091.0**: Server-side SDK for creating liveness sessions and retrieving results.

### Blockchain Network

- **Avalanche Fuji Testnet (Chain ID: 43113)**: Fast, low-cost EVM-compatible testnet. Chosen for:
  - Free testnet AVAX from faucet
  - Fast block times (~2 seconds vs Ethereum's ~12 seconds)
  - Low transaction costs for student project testing
  - Snowtrace block explorer support
  - Full EVM compatibility (all Ethereum tooling works)

---

## 4. Architecture

### System Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           BROWSER (Client)                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌────────────┐    ┌──────────────────┐    ┌──────────────────┐        │
│  │  Wallet    │───▶│  RainbowKit/     │───▶│  User Signs      │        │
│  │  (MetaMask)│    │  wagmi Hooks     │    │  Message         │        │
│  └────────────┘    └──────────────────┘    └──────────────────┘        │
│                              │                       │                   │
│                              ▼                       ▼                   │
│                    ┌──────────────────────────────────────┐             │
│                    │   Next.js Frontend Components        │             │
│                    │   - LivenessCheck.tsx                │             │
│                    │   - ClaimAirdrop.tsx                 │             │
│                    │   - useSignatureAuth hook            │             │
│                    └──────────────────────────────────────┘             │
│                              │                                           │
│                              ▼                                           │
│              ┌───────────────────────────────────┐                      │
│              │  FaceLivenessDetector Component    │                      │
│              │  (AWS Amplify UI)                  │                      │
│              └───────────────────────────────────┘                      │
│                              │                                           │
│                              │ Video Stream                              │
│                              │ (Direct to AWS)                           │
└──────────────────────────────┼───────────────────────────────────────────┘
                               │
                               ▼
              ┌────────────────────────────────────────┐
              │         AWS Cloud Services             │
              ├────────────────────────────────────────┤
              │                                        │
              │  ┌──────────────────────────────┐    │
              │  │  Amazon Cognito Identity     │    │
              │  │  Pool (us-east-1)            │    │
              │  │  - Provides temp AWS creds   │    │
              │  │  - Unauthenticated access    │    │
              │  └──────────────────────────────┘    │
              │              │                        │
              │              ▼                        │
              │  ┌──────────────────────────────┐    │
              │  │  AWS Rekognition             │    │
              │  │  - Face Liveness Detection   │    │
              │  │  - Session management        │    │
              │  │  - Confidence scoring        │    │
              │  └──────────────────────────────┘    │
              │                                        │
              └────────────────────────────────────────┘
                               │
                               │ Results
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   NEXT.JS SERVER (API Routes)                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  API Routes (src/app/api/)                                      │    │
│  │  - /api/nonce           : Generate auth nonce                   │    │
│  │  - /api/liveness-session: Create AWS session                    │    │
│  │  - /api/liveness-result : Fetch verification result             │    │
│  │  - /api/config          : Return mock mode status               │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                │                                                         │
│                ▼                                                         │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  Backend Libraries (src/lib/)                                   │    │
│  │  - auth.ts          : Nonce/signature verification              │    │
│  │  - rateLimit.ts     : In-memory rate limiting                   │    │
│  │  - verifierWallet.ts: SBT minting with private key              │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                │                                                         │
│                ▼                                                         │
│       Verifier Wallet (Backend)                                         │
│       - Uses PRIVATE_KEY from env                                       │
│       - Mints SBT after successful liveness                             │
│                                                                           │
└───────────────────────────┬───────────────────────────────────────────┘
                            │
                            │ Smart Contract Calls (viem)
                            ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                  AVALANCHE FUJI TESTNET                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────┐      │
│  │  ProofOfHumanSBT.sol                                          │      │
│  │  Address: 0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0         │      │
│  │  - ERC-721 Soulbound Token                                    │      │
│  │  - Blocks all transfers (only mint/burn)                      │      │
│  │  - Owner: Deployer wallet                                     │      │
│  │  - Minter: Verifier wallet (same as deployer)                │      │
│  └──────────────────────────────────────────────────────────────┘      │
│                                                                           │
│  ┌──────────────────────────────────────────────────────────────┐      │
│  │  Airdrop.sol                                                  │      │
│  │  Address: 0x3816AD33284635daEeE9A461aa9f1369fA2F492F         │      │
│  │  - ERC-20 Token: "Airdrop Testing Token" (ATT)               │      │
│  │  - Requires SBT ownership to claim                            │      │
│  │  - 100 ATT per claim                                          │      │
│  │  - One claim per wallet                                       │      │
│  └──────────────────────────────────────────────────────────────┘      │
│                                                                           │
│            User Wallet (MetaMask, etc.)                                  │
│            - Receives SBT (non-transferable)                             │
│            - Claims airdrop tokens (transferable)                        │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

### Client-Side vs Server-Side Execution

**Browser (Client-Side)**:
- Wallet connection and signature generation (private key never leaves wallet)
- Face liveness video capture and streaming (streamed directly from browser to AWS, not through Next.js server)
- Smart contract read operations (balanceOf, hasClaimed) via wagmi/viem
- Airdrop claim transactions (user signs and broadcasts)

**Next.js API Routes (Server-Side)**:
- Nonce generation and signature verification
- AWS Rekognition session creation (requires AWS credentials)
- AWS Rekognition result fetching
- Rate limiting enforcement
- SBT minting (verifier wallet signs and broadcasts transaction)

**AWS Cloud**:
- Temporary credential provisioning (Cognito Identity Pool)
- Face liveness analysis (Rekognition)
- Video data processing (never stored or logged)

**Blockchain (On-Chain)**:
- SBT storage and ownership records
- Airdrop token balances and claim history
- Smart contract logic execution

**Key Security Boundary**: The user's private key remains in their browser wallet. The server never sees it. Signatures prove wallet ownership without exposing the key.

---

## 5. Protocol Workflow

### Complete Verification and Claim Flow

```
USER ACTION                    FILE & FUNCTION                           DESCRIPTION
─────────────────────────────────────────────────────────────────────────────────────

1. Load Application
   ├─> src/app/page.tsx                                                  Main app entry point
   │   └─> Home() component renders ConnectButton
   │
   └─> src/components/Web3Provider.tsx                                   Wraps app with wagmi/RainbowKit
       └─> Configures wallet connection with Avalanche Fuji

2. Connect Wallet (MetaMask, etc.)
   ├─> @rainbow-me/rainbowkit                                            RainbowKit handles connection UI
   │   └─> User approves wallet connection
   │
   └─> src/hooks/useHumanGate.ts                                         Hook checks SBT ownership
       └─> useHumanGate().hasSBT reads ProofOfHumanSBT.balanceOf()

3. Network Check
   ├─> src/app/page.tsx                                                  Checks if chainId === 43113
   │   └─> If wrong network, shows switch button
   │
   └─> wagmi.useSwitchChain()                                            User switches to Fuji

4. Start Verification (if no SBT)
   └─> src/components/LivenessCheck.tsx                                  
       └─> handleStartVerification() triggered by button click

5. Request Nonce
   ├─> src/hooks/useSignatureAuth.ts                                     
   │   └─> requestNonce() calls /api/nonce
   │
   └─> src/app/api/nonce/route.ts (POST)                                 Server generates nonce
       ├─> src/lib/auth.ts: generateNonce()                              32 random bytes as hex (64 chars)
       ├─> src/lib/auth.ts: buildVerificationMessage()                   SIWE-inspired message with nonce
       ├─> src/lib/rateLimit.ts: storeNonce()                            Stores in memory (5min expiry)
       └─> src/lib/rateLimit.ts: checkRateLimits()                       10 req/wallet/min, 10 req/IP/min

6. Sign Message
   ├─> src/hooks/useSignatureAuth.ts                                     
   │   └─> signMessage() calls wallet.signMessage()
   │
   └─> User's Wallet (MetaMask)                                          
       └─> User approves signature                                       Private key signs, never leaves wallet

7. Create Liveness Session
   ├─> src/components/LivenessCheck.tsx                                  
   │   └─> Sends signature + nonce to /api/liveness-session
   │
   └─> src/app/api/liveness-session/route.ts (POST)                      Server creates AWS session
       ├─> src/lib/rateLimit.ts: checkRateLimits()                       10 req/wallet/min, 20 req/IP/min ('verify' bucket)
       ├─> src/lib/auth.ts: verifySignatureAndNonce()                    Validates signature matches address
       │   ├─> Checks nonce exists and not used
       │   ├─> Checks nonce not expired (5 minutes)
       │   ├─> Verifies signature using viem.verifyMessage()
       │   └─> Marks nonce as used
       │
       ├─> @aws-sdk/client-rekognition                                   
       │   └─> CreateFaceLivenessSessionCommand                          Creates session with AWS
       │
       └─> Returns sessionId to client

8. Face Liveness Capture
   ├─> src/components/LivenessCheck.tsx                                  
   │   └─> Renders <FaceLivenessDetector sessionId={sessionId} />
   │
   ├─> @aws-amplify/ui-react-liveness                                    Amplify Liveness Component
   │   ├─> Requests camera permission
   │   ├─> Captures video stream
   │   ├─> Gets temp AWS creds from Cognito Identity Pool
   │   └─> Streams video directly to AWS Rekognition
   │
   └─> AWS Rekognition Face Liveness (us-east-1)                         
       ├─> Analyzes video frames in real-time
       ├─> Challenges user with randomized tests
       ├─> Detects spoofing attempts (photos, videos, masks)
       ├─> Generates confidence score (0-100)
       └─> Stores result linked to sessionId

9. Fetch Liveness Result
   ├─> src/components/LivenessCheck.tsx                                  
   │   └─> handleGetResults() calls /api/liveness-result
   │
   └─> src/app/api/liveness-result/route.ts (POST)                       Server fetches result
       ├─> src/lib/rateLimit.ts: checkRateLimits()                       Same 'verify' bucket as session
       │
       ├─> @aws-sdk/client-rekognition                                   
       │   └─> GetFaceLivenessSessionResultsCommand                      Gets result from AWS
       │       └─> Returns confidence score + status
       │
       ├─> Check if confidence >= 90%                                    CONFIDENCE_THRESHOLD constant
       │
       └─> If passed:
           ├─> src/lib/verifierWallet.ts: checkHasSBT()                  Check for existing SBT
           │   └─> Calls ProofOfHumanSBT.balanceOf(address)
           │
           └─> If no SBT:
               └─> src/lib/verifierWallet.ts: mintSBT()                  Mint SBT to verified user
                   ├─> generateTokenURI()                                Creates minimal metadata URI
                   ├─> viem.walletClient.writeContract()                 Calls safeMint on-chain
                   │   └─> Gas: 500,000 units (explicit limit)
                   ├─> viem.publicClient.waitForTransactionReceipt()     Wait for confirmation
                   └─> Returns transaction hash

10. SBT Minted On-Chain
    └─> ProofOfHumanSBT.sol (0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0)
        ├─> safeMint(recipient, tokenURI)                                Called by verifier wallet
        │   ├─> Requires msg.sender == owner (onlyOwner modifier)
        │   ├─> Mints new token ID
        │   ├─> Sets token URI metadata
        │   └─> Emits SBTMinted event
        │
        └─> SBT now in user's wallet (visible in balanceOf)

11. UI Updates
    ├─> src/components/LivenessCheck.tsx                                 
    │   └─> Shows success UI with transaction hash
    │
    ├─> src/app/page.tsx                                                  
    │   └─> Calls refetchSBT() hook
    │
    └─> UI switches from LivenessCheck to ClaimAirdrop component

12. Claim Airdrop
    ├─> src/components/ClaimAirdrop.tsx                                  
    │   └─> User clicks "Claim Airdrop" button
    │
    ├─> src/hooks/useHumanGate.ts                                        
    │   └─> claimAirdrop() calls wagmi.writeContract()
    │
    ├─> User's Wallet                                                     
    │   └─> User approves transaction (pays gas)
    │
    └─> Airdrop.sol (0x3816AD33284635daEeE9A461aa9f1369fA2F492F)
        └─> claim() function executes on-chain
            ├─> Requires sbtContract.balanceOf(msg.sender) > 0          Must own SBT
            ├─> Requires !hasClaimed[msg.sender]                        First claim only
            ├─> Requires balanceOf(address(this)) >= CLAIM_AMOUNT       Contract has funds
            ├─> Sets hasClaimed[msg.sender] = true                      Mark as claimed
            ├─> Transfers 100 ATT from contract to user                 _transfer() with ReentrancyGuard
            └─> Emits AirdropClaimed event

13. Claim Complete
    └─> src/components/ClaimAirdrop.tsx                                  
        └─> Shows success UI with transaction hash + Snowtrace link
```

### Key Points

- **Steps 5-7** happen entirely in the frontend/backend without touching the blockchain
- **Step 8** streams video directly from browser to AWS (bypasses Next.js server for bandwidth efficiency)
- **Step 9** is the critical verification point where the backend mints the SBT
- **Step 12** is a user-initiated blockchain transaction (user pays gas, not the backend)
- **Nonce is single-use**: Marked as used in step 7, cannot be replayed
- **Rate limits** apply to steps 5, 7, and 9 separately, protecting both signature requests and verification attempts


---

## 6. Smart Contracts

### 6.1 ProofOfHumanSBT.sol

**Deployed Address**: `0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0`  
**Snowtrace**: [https://testnet.snowtrace.io/address/0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0](https://testnet.snowtrace.io/address/0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0)

**Inheritance**: `ERC721`, `ERC721URIStorage`, `Ownable`

**Purpose**: A non-transferable ERC-721 token (Soulbound Token) that proves the holder has passed face liveness verification. Once minted, the SBT cannot be transferred, approved, or traded—it is permanently bound to the recipient's address.

#### Public Functions

**`safeMint(address to, string memory uri)`** (onlyOwner)
- **Purpose**: Mints a new SBT to `to` address with metadata `uri`
- **Access**: Only callable by contract owner (verifier wallet)
- **Process**:
  1. Increments `_nextTokenId` counter
  2. Calls `_safeMint(to, tokenId)` (ERC-721 standard mint)
  3. Calls `_setTokenURI(tokenId, uri)` (stores metadata URI)
  4. Emits `SBTMinted(to, tokenId, uri)` event
- **Gas**: ~300k-500k (depends on URI length and whether `to` is a contract)
- **Metadata URI**: Currently uses minimal data URIs (no IPFS) to save gas

**`balanceOf(address owner)`** (view, inherited from ERC721)
- **Purpose**: Returns number of SBTs owned by `owner`
- **Returns**: `uint256` (the contract allows multiple SBTs per address; the server avoids this via checkHasSBT)
- **Used by**: Frontend to check if user has SBT, Airdrop contract to verify eligibility

**`ownerOf(uint256 tokenId)`** (view, inherited from ERC721)
- **Purpose**: Returns owner address of a specific token ID
- **Reverts**: If token ID doesn't exist

**`tokenURI(uint256 tokenId)`** (view, overridden)
- **Purpose**: Returns metadata URI for a token
- **Override reason**: Resolves conflict between ERC721 and ERC721URIStorage
- **Format**: `data:application/json;base64,<base64-json>`
- **Contains**: name, description, verified_at timestamp, confidence score

**`supportsInterface(bytes4 interfaceId)`** (view, overridden)
- **Purpose**: ERC-165 interface detection
- **Override reason**: Same conflict resolution as tokenURI
- **Returns**: true for IERC721, IERC721Metadata, IERC165

#### Blocked Functions (Soulbound Enforcement)

**`approve(address to, uint256 tokenId)`** (public, overridden)
- **Behavior**: Always reverts with `"SBT: Soulbound tokens cannot be approved"`
- **Reason**: Prevents users from granting transfer permissions to marketplaces or other contracts

**`setApprovalForAll(address operator, bool approved)`** (public, overridden)
- **Behavior**: Always reverts with `"SBT: Soulbound tokens cannot be approved"`
- **Reason**: Prevents blanket approvals for all tokens

**`_update(address to, uint256 tokenId, address auth)`** (internal, overridden)
- **Core Transfer Blocking Logic**:
  ```solidity
  address from = _ownerOf(tokenId);
  if (from != address(0) && to != address(0)) {
      revert("SBT: Soulbound tokens cannot be transferred");
  }
  ```
- **Allows**: Minting (`from == address(0)`) and burning (`to == address(0)`)
- **Blocks**: All transfers where both `from` and `to` are non-zero addresses
- **Called by**: All ERC-721 transfer functions (transferFrom, safeTransferFrom)

#### Modifiers

**`onlyOwner`** (inherited from Ownable)
- **Applied to**: `safeMint()`
- **Enforces**: Only contract owner (deployer/verifier wallet) can mint SBTs
- **Reverts with**: `OwnableUnauthorizedAccount(msg.sender)` if caller is not owner

#### Events

**`SBTMinted(address indexed recipient, uint256 indexed tokenId, string metadataURI)`**
- **Emitted**: When a new SBT is successfully minted
- **Indexed parameters**: recipient address, token ID (for efficient log filtering)
- **Use case**: Off-chain indexing, analytics, verification history

**Standard ERC-721 Events** (inherited):
- `Transfer(from, to, tokenId)`: Emitted on mint/burn (never on transfer due to soulbound)
- `Approval(owner, approved, tokenId)`: Never emitted (approve() reverts)
- `ApprovalForAll(owner, operator, approved)`: Never emitted (setApprovalForAll() reverts)

#### Owner Management

- **Initial Owner**: Set to `msg.sender` (deployer) in constructor
- **Transfer Ownership**: Inherited from Ownable via `transferOwnership()` and `renounceOwnership()`
- **Current Owner**: Deployer wallet (same as verifier wallet for this project)

#### Key Design Decisions

1. **Why ERC-721 (not custom)?**: Maintains compatibility with wallets, explorers, and indexers that support NFTs. Users can see their SBT in MetaMask.

2. **Why block approvals?**: Even with blocked transfers, approvals could create confusion or enable social engineering attacks ("approve this to claim rewards").

3. **Why allow burning?**: Future feature for revocation if liveness check is proven fraudulent, or if user requests removal.

4. **Why minimal metadata?**: Gas optimization. Full IPFS metadata with images would cost more gas per mint.

5. **Why not role-based access?**: onlyOwner is sufficient for this project. OpenZeppelin's AccessControl could be added for multiple verifier addresses in production.

---

### 6.2 Airdrop.sol

**Deployed Address**: `0x3816AD33284635daEeE9A461aa9f1369fA2F492F`  
**Snowtrace**: [https://testnet.snowtrace.io/address/0x3816AD33284635daEeE9A461aa9f1369fA2F492F](https://testnet.snowtrace.io/address/0x3816AD33284635daEeE9A461aa9f1369fA2F492F)

**Inheritance**: `ERC20`, `ReentrancyGuard`

**Purpose**: An ERC-20 token airdrop contract that requires proof of humanity (SBT ownership) to claim tokens. Reduces Sybil attacks by requiring users to pass a liveness check before claiming.

**Token Details**:
- **Name**: "Airdrop Testing Token"
- **Symbol**: "ATT"
- **Decimals**: 18 (inherited from ERC20)
- **Total Supply**: 1,000,000 ATT (minted to deployer on construction)
- **Claim Amount**: 100 ATT per verified user

#### Public Variables

**`sbtContract`** (public immutable IERC721)
- **Purpose**: Reference to ProofOfHumanSBT contract
- **Immutable**: Set in constructor, cannot be changed
- **Used for**: Checking if claimant owns an SBT via `balanceOf()`

**`hasClaimed`** (public mapping(address => bool))
- **Purpose**: Tracks which addresses have already claimed airdrop
- **Key**: User wallet address
- **Value**: true if claimed, false otherwise
- **Use case**: Prevents double-claiming

**`CLAIM_AMOUNT`** (public constant uint256)
- **Value**: 100 * 10^18 (100 tokens with 18 decimals)
- **Purpose**: Fixed amount each verified user can claim
- **Immutable**: Cannot be changed after deployment

#### Functions

**`constructor(address _sbtContract)`**
- **Parameters**: Address of deployed ProofOfHumanSBT contract
- **Validation**: Requires `_sbtContract != address(0)`
- **Actions**:
  1. Sets `sbtContract` to provided address
  2. Mints 1,000,000 ATT to `msg.sender` (deployer)
  3. Initializes ERC20 with name and symbol
- **Security**: Immutable SBT address prevents malicious replacement

**`claim()`** (external, nonReentrant)
- **Purpose**: Allows SBT holders to claim their one-time airdrop
- **Access**: Anyone can call (checks happen inside function)
- **Process** (in order):
  1. **Check 1**: `require(sbtContract.balanceOf(msg.sender) > 0, "Must own SBT to claim")`
     - Calls ProofOfHumanSBT.balanceOf() to verify SBT ownership
     - Reverts if user has no SBT
  
  2. **Check 2**: `require(!hasClaimed[msg.sender], "Already claimed")`
     - Checks mapping to prevent double-claiming
     - Reverts if user already claimed
  
  3. **Check 3**: `require(balanceOf(address(this)) >= CLAIM_AMOUNT, "Insufficient contract balance")`
     - Ensures contract has enough tokens to pay out
     - Protects against failed transfers (though should never happen if properly funded)
  
  4. **State Update**: `hasClaimed[msg.sender] = true`
     - **CRITICAL**: Marked BEFORE transfer (Checks-Effects-Interactions pattern)
     - Prevents reentrancy even with ReentrancyGuard
  
  5. **Transfer**: `_transfer(address(this), msg.sender, CLAIM_AMOUNT)`
     - Transfers 100 ATT from contract to user
     - Uses internal `_transfer()` (safe, no external calls)
  
  6. **Event**: `emit AirdropClaimed(msg.sender, CLAIM_AMOUNT)`
     - Logs successful claim for off-chain indexing

- **Gas**: ~50k-70k (storage writes + transfer)
- **Reverts if**:
  - User doesn't own SBT
  - User already claimed
  - Contract has insufficient balance
  - Reentrancy attempt (blocked by modifier)

**Standard ERC-20 Functions** (inherited):
- `transfer()`, `transferFrom()`, `approve()`, `balanceOf()`, etc.
- **Note**: ATT tokens are fully transferable (not soulbound) once claimed

#### Modifiers

**`nonReentrant`** (from ReentrancyGuard)
- **Applied to**: `claim()`
- **Purpose**: Prevents reentrancy attacks
- **Mechanism**: Sets lock before function, clears after
- **Gas cost**: ~2100 for first call, ~100 for subsequent calls in same transaction

#### Events

**`AirdropClaimed(address indexed claimant, uint256 amount)`**
- **Emitted**: When user successfully claims airdrop
- **Parameters**:
  - `claimant` (indexed): Address that claimed
  - `amount`: Number of tokens claimed (always 100 * 10^18 currently)
- **Use case**: Off-chain monitoring, analytics dashboard, leaderboards

**Standard ERC-20 Events** (inherited):
- `Transfer(from, to, value)`: Emitted on all token transfers including claims
- `Approval(owner, spender, value)`: Emitted when allowances are set

#### Security Analysis

**Why ReentrancyGuard?**

Even though `claim()` uses `_transfer()` (internal function with no external calls), ReentrancyGuard provides defense-in-depth:
- **Current protection**: `hasClaimed` mapping prevents double-claiming even without reentrancy guard
- **Future-proofing**: If `_transfer()` is later replaced with external calls, protection is already in place
- **Best practice**: Standard security pattern for functions that transfer value
- **Cost**: Minimal (~2100 gas for lock, ~100 gas for unlock)

**Checks-Effects-Interactions Pattern**:
```solidity
// 1. CHECKS (input validation)
require(sbtContract.balanceOf(msg.sender) > 0, ...);
require(!hasClaimed[msg.sender], ...);
require(balanceOf(address(this)) >= CLAIM_AMOUNT, ...);

// 2. EFFECTS (state changes)
hasClaimed[msg.sender] = true;

// 3. INTERACTIONS (external calls)
_transfer(address(this), msg.sender, CLAIM_AMOUNT);
```

This ordering prevents reentrancy by updating state BEFORE the transfer. Even if an attacker could reenter via `_transfer()` (they can't—it's internal), the second call would fail at Check 2 because `hasClaimed[msg.sender]` is already true.

**Why Not Use `pull` Pattern?**

The contract uses a `push` pattern (_transfer directly to user) rather than `pull` (user calls `withdraw()`):
- **Pro**: Simpler UX (one transaction instead of two)
- **Pro**: No unclaimed token tracking needed
- **Con**: Slightly higher gas (but still <70k)
- **Security**: Safe because we control the token contract (ERC-20 standard, no hooks)

**Why Immutable sbtContract?**

```solidity
IERC721 public immutable sbtContract;
```

If this were mutable, a malicious owner could replace the SBT contract with a fake one that claims anyone owns an SBT, allowing unlimited claims. Immutability provides:
- **Trustlessness**: Users can verify the SBT contract address once and trust it forever
- **No governance risk**: Even the deployer cannot change this
- **Gas savings**: Immutable variables stored in bytecode, not storage (~100 gas saved per read)

#### Funding the Contract

After deployment, the contract must be funded:

```javascript
// Deployer holds 1M tokens initially
// Transfer tokens to contract for distribution
await airdrop.transfer(airdropContractAddress, ethers.parseEther("50000"));
```

**Funding Status**: The live contract has been funded with tokens for testing (exact amount depends on ongoing testing, check contract balance on Snowtrace).

**Maximum Claims**: With 1M total supply and 100 ATT per claim, maximum possible claims = 10,000.

#### Why No Pause Mechanism?

The contract does not include OpenZeppelin's Pausable because:
1. **Immutable design**: SBT reference cannot be changed, so no need to pause for upgrades
2. **Sybil resistance**: Double-claim protection is cryptographic (hasClaimed mapping), not administrative
3. **Simplicity**: Fewer admin functions = smaller attack surface
4. **Trustless**: No central authority can freeze claims

If production deployment required pause functionality (e.g., for emergency response), it would be added via:
```solidity
import "@openzeppelin/contracts/utils/Pausable.sol";
contract Airdrop is ERC20, ReentrancyGuard, Pausable {
    function claim() external nonReentrant whenNotPaused { ... }
}
```

---

## 7. Backend API Reference

All API routes are in `src/app/api/`. Admin routes (`/api/admin/*`) are blocked on `main` branch by `src/middleware.ts` unless `NEXT_PUBLIC_ENABLE_ADMIN=true`.

### 7.1 Public Routes

#### POST /api/nonce

**Purpose**: Generates a cryptographic nonce for signature-based authentication.

**Authentication**: None (public endpoint)

**Rate Limit**: `'nonce'` bucket - 10 requests/wallet/minute, 10 requests/IP/minute

**Request Body**:
```typescript
{
  address: string // Ethereum address (e.g., "0xABC...")
}
```

**Response (200 OK)**:
```typescript
{
  nonce: string      // 32 random bytes as 64 hex characters (e.g., "3fa8c...")
  message: string    // SIWE-inspired message to sign
  expiresIn: number  // 300 (seconds, 5 minutes)
}
```

**Response (400 Bad Request)**:
```typescript
{
  error: "Missing or invalid address" | "Invalid Ethereum address format"
}
```

**Response (429 Too Many Requests)**:
```typescript
{
  error: "Too many requests"
  retryAfter: number // Seconds until rate limit resets
}
```

**Implementation**: `src/app/api/nonce/route.ts`
- Calls `generateNonce()` (crypto.randomBytes)
- Calls `buildVerificationMessage()` (SIWE-inspired format)
- Calls `storeNonce()` (in-memory Map, 5min TTL)
- Calls `checkRateLimits()` before processing

**Message Format**:
```
Human Gate - Liveness Verification

Please sign this message to verify your identity.

Address: 0xABC...
Nonce: 3fa8c...
Issued At: 2024-01-15T10:30:00.000Z
Expires At: 2024-01-15T10:35:00.000Z

This signature will be used for one-time verification only.
```

---

#### POST /api/liveness-session

**Purpose**: Creates an AWS Rekognition Face Liveness session after verifying signature.

**Authentication**: Signature-based (nonce + signature in request body)

**Rate Limit**: `'verify'` bucket - 10 requests/wallet/minute, 20 requests/IP/minute

**Request Body**:
```typescript
{
  address: string    // Ethereum address
  message: string    // Message that was signed
  signature: string  // Hex signature from wallet
  nonce: string      // Nonce from /api/nonce
}
```

**Response (200 OK)**:
```typescript
{
  sessionId: string  // AWS Rekognition session ID
  region: string     // "us-east-1"
}
```

**Response (400 Bad Request)**:
```typescript
{
  error: "Missing or invalid address" | "Missing or invalid message" | 
         "Missing or invalid signature" | "Missing or invalid nonce" |
         "Invalid Ethereum address format"
}
```

**Response (401 Unauthorized)**:
```typescript
{
  error: "Invalid nonce: nonce not found" | "Invalid nonce: nonce already used" |
         "Invalid nonce: nonce expired" | "Invalid nonce: address mismatch" |
         "Invalid signature: signature does not match message"
}
```

**Response (429 Too Many Requests)**:
```typescript
{
  error: "Rate limit exceeded for wallet address. Try again in N seconds."
  retryAfter: number
}
```

**Response (500 Internal Server Error)**:
```typescript
{
  error: "Failed to create liveness session"
  details: string  // AWS error message
}
```

**Implementation**: `src/app/api/liveness-session/route.ts`
- Calls `checkRateLimits()` BEFORE signature verification (DoS protection)
- Calls `verifySignatureAndNonce()` to validate signature
- Marks nonce as used (prevents replay)
- Calls AWS `CreateFaceLivenessSessionCommand`
- Returns sessionId for FaceLivenessDetector component

**Mock Mode**: If `MOCK_AWS_VERIFICATION=true`, returns mock session ID without calling AWS:
```typescript
{
  sessionId: "mock-session-1234567890-abc123"
  region: "us-east-1"
}
```

---

#### POST /api/liveness-result

**Purpose**: Fetches liveness verification result from AWS and mints SBT if successful.

**Authentication**: None. No wallet signature required. The sessionId is not bound to the address used at session creation, and the sessionId is not single-use. Within the AWS session validity window (approximately 3 minutes), one passed liveness session could potentially be used to mint SBTs to multiple addresses.

**Rate Limit**: `'verify'` bucket - 10 requests/wallet/minute, 20 requests/IP/minute (shared with /api/liveness-session)

**Request Body**:
```typescript
{
  sessionId: string  // AWS session ID from /api/liveness-session
  address: string    // Ethereum address to mint SBT to
}
```

**Response (200 OK - Passed)**:
```typescript
{
  success: true
  confidence: number         // 90.00 - 100.00
  status: "SUCCEEDED"
  txHash?: string           // Present if SBT was minted
  alreadyHasSBT?: boolean   // true if user already had SBT
}
```

**Response (200 OK - Failed)**:
```typescript
{
  success: false
  confidence: number   // 0.00 - 89.99
  status: "SUCCEEDED" | "FAILED"
}
```

**Response (400 Bad Request)**:
```typescript
{
  error: "Missing or invalid sessionId" | "Missing or invalid address" |
         "Invalid Ethereum address format"
  success: false
}
```

**Response (404 Not Found)**:
```typescript
{
  error: "Session not found or expired"
  success: false
  status: "NOT_FOUND"
}
```

**Response (429 Too Many Requests)**:
```typescript
{
  error: "Results not ready yet, please retry in a moment" | 
         "Rate limit exceeded for wallet address. Try again in N seconds."
  success: false
  retryAfter?: number
}
```

**Response (500 Internal Server Error)**:
```typescript
{
  success: false
  error: "Verification passed but minting failed: <details>"
}
```

**Implementation**: `src/app/api/liveness-result/route.ts`
- Calls `checkRateLimits()`
- Calls AWS `GetFaceLivenessSessionResultsCommand`
- Checks `confidence >= 90` (CONFIDENCE_THRESHOLD)
- If passed:
  - Calls `checkHasSBT()` to avoid double-minting
  - If no SBT: Calls `mintSBT()` (verifier wallet signs transaction)
  - Returns `txHash` of mint transaction
- If failed: Returns confidence score

**Mock Mode**: If `MOCK_AWS_VERIFICATION=true`:
- Simulates 92-98% confidence
- Still calls real `checkHasSBT()` and `mintSBT()` (contracts are live)
- Skips AWS call entirely

**Confidence Threshold**: 90% chosen based on AWS recommendations for security-critical applications. Lower thresholds (80-90%) increase false positives (bots passing), higher thresholds (>95%) increase false negatives (real humans failing).

---

#### GET /api/config

**Purpose**: Returns public configuration values (currently just mock mode status).

**Authentication**: None (public endpoint)

**Rate Limit**: None

**Request**: None (GET request, no body)

**Response (200 OK)**:
```typescript
{
  mockMode: boolean  // true if MOCK_AWS_VERIFICATION=true
}
```

**Implementation**: `src/app/api/config/route.ts`
- Simple check of `process.env.MOCK_AWS_VERIFICATION === 'true'`
- Used by frontend to show mock mode indicator

---

#### POST /api/verify (LEGACY)

**Purpose**: Legacy signature verification endpoint (no longer used by frontend).

**Status**: Functional but unused. Left in codebase for reference.

**Authentication**: Signature-based

**Rate Limit**: `'verify'` bucket (same as liveness routes)

**Implementation**: Same as `/api/liveness-session` but returns `{ verified: true }` instead of creating AWS session.

---

### 7.2 Admin Routes (Hidden on main)

**Status**: All `/api/admin/*` routes exist on `main` branch but are hidden by `src/middleware.ts` unless `NEXT_PUBLIC_ENABLE_ADMIN=true`. The admin dashboard page and related API routes are present on `main`; only the visual components `AnimatedBackground`, `CursorSpotlight`, and `ConfettiCelebration`, plus the `/api/admin/check-wallet` endpoint, exist only on `full-version` branch.

**Admin Authentication**: Uses separate nonce/signature flow with admin wallet check.

**Routes** (implemented on `main`, hidden by middleware):
- `POST /api/admin/auth/nonce`: Generate admin auth nonce
- `POST /api/admin/auth/verify`: Verify admin signature
- `GET /api/admin/auth/check-session`: Check if admin session is valid
- `GET /api/admin/verification-metrics`: Aggregate verification stats
- `GET /api/admin/timeseries-metrics`: Time-series data for charts
- `GET /api/admin/recent-activity`: Recent verification attempts
- `GET /api/admin/onchain-metrics`: On-chain SBT and airdrop stats

**Note**: Admin routes read from blockchain and server-side state; they do not call AWS or perform verification. The admin dashboard is read-only analytics.

---

## 8. Security Design

### 8.1 Signature-Based Authentication

**Why Signatures Instead of Passwords?**

Traditional username/password authentication requires:
- Server-side user database (attack surface)
- Password storage (hashing, salting, key derivation)
- Password reset flows (email verification, security questions)
- Session management (cookies, JWTs)

Signature-based auth requires:
- User's wallet (already exists for blockchain interaction)
- Public/private key cryptography (proven, no central database)
- Public-key digital signatures (server never sees private key)

**How It Works**:

1. **Server generates nonce**: `crypto.randomBytes(32)` creates a unique, unpredictable challenge
2. **User signs message**: Wallet uses private key to sign: `signature = sign(message, privateKey)`
3. **Server verifies**: `verifyMessage(message, signature) === userAddress`

**Security Properties**:
- **Authenticity**: Only the owner of `userAddress` can produce a valid signature
- **Non-repudiation**: User cannot deny they signed the message
- **Integrity**: Any tampering with `message` invalidates the signature
- **Replay protection**: Nonce ensures signature is single-use

**Implementation** (`src/lib/auth.ts`):
```typescript
// Nonce: 32 random bytes as 64 hex characters
const nonce = crypto.randomBytes(32).toString('hex');

// Message: SIWE-inspired (Sign-In With Ethereum)
const message = `Human Gate - Liveness Verification

Please sign this message to verify your identity.

Address: ${address}
Nonce: ${nonce}
Issued At: ${new Date().toISOString()}
Expires At: ${new Date(Date.now() + 5*60*1000).toISOString()}

This signature will be used for one-time verification only.`;

// Verification (uses viem)
const isValid = await verifyMessage({ address, message, signature });
```

---

### 8.2 Nonce Replay Protection

**Attack Scenario Without Nonces**:
1. Attacker intercepts victim's signature
2. Attacker replays signature to mint additional SBTs
3. Attacker bypasses liveness check

**Defense**:

**Nonce Storage** (`src/lib/auth.ts`):
```typescript
interface NonceData {
  address: Address;
  timestamp: number;
  used: boolean;  // <-- CRITICAL: marked after first use
}

const nonceStore = new Map<string, NonceData>();
```

**Nonce Lifecycle**:
1. **Creation** (POST /api/nonce): Generate + store `{ address, timestamp, used: false }`
2. **Verification** (POST /api/liveness-session):
   - Check nonce exists: `if (!nonceStore.has(nonce))` → reject
   - Check not used: `if (nonceData.used)` → reject "nonce already used"
   - Check not expired: `if (Date.now() - nonceData.timestamp > 5*60*1000)` → reject "nonce expired"
   - Check address matches: `if (nonceData.address !== claimedAddress)` → reject "address mismatch"
   - Verify signature: `verifyMessage(...)` → reject if invalid
   - **Mark as used**: `nonceData.used = true` ← PREVENTS REPLAY
3. **Cleanup**: Expired nonces (>5 min old) removed periodically via `cleanupExpiredNonces()`

**Why 5 Minutes?**
- Too short: User might not finish signing in time (mobile wallet delays)
- Too long: Nonces stay in memory longer, more storage overhead
- Balance: 5 minutes is enough for any realistic user flow

**Production Improvement**: Use Redis with TTL for distributed systems:
```javascript
// In-memory (current): Local to each server instance
nonceStore.set(nonce, { ...data, used: false });

// Redis (production): Shared across all instances
await redis.setex(`nonce:${nonce}`, 300, JSON.stringify(data));
```

---

### 8.3 Rate Limiting

**Purpose**: Prevent brute-force attacks, DoS, and spam.

**Implementation**: `src/lib/rateLimit.ts` - In-memory sliding window

**Rate Limit Buckets**:

| Bucket | Endpoint(s) | Per IP | Per Wallet | Window |
|--------|-------------|--------|------------|--------|
| `nonce` | /api/nonce | 10 req | 10 req | 60s |
| `verify` | /api/liveness-session, /api/liveness-result | 20 req | 10 req | 60s |

**Why Two Limits (IP + Wallet)?**

- **IP-based**: Prevents one machine (or VPN exit node) from spamming
- **Wallet-based**: Prevents one user from creating many wallets and spamming from different IPs

**Sliding Window Algorithm**:
```typescript
// Store timestamps of recent requests
const requestStore = {
  ip: Map<string, timestamp[]>,
  wallet: Map<string, timestamp[]>
};

// On each request:
1. Remove timestamps older than 60 seconds
2. Count remaining timestamps
3. If count >= limit: reject with 429
4. Else: add current timestamp, allow request
```

**Why Sliding Window (Not Fixed Window)?**

Fixed window:
```
Window 1: 00:00-00:59 → 100 requests at 00:59
Window 2: 01:00-01:59 → 100 requests at 01:00
Result: 200 requests in 1 second (burst attack)
```

Sliding window:
```
Every request checks last 60 seconds
Result: True rate limiting, no burst loopholes
```

**Why `verify` Bucket Shared?**

One complete verification attempt = 2 requests:
1. `POST /api/liveness-session` (create session)
2. `POST /api/liveness-result` (fetch result)

If they had separate limits:
- Attacker could spam 10 session creations + 10 result fetches = 20 req/min
- With shared limit: 10 per wallet shared across session and result endpoints = 5 complete attempts per wallet, and 20 per IP = 10 complete attempts per IP

**Recent Fix**: Limit was raised from 3 to 10 requests/wallet because:
- Old: 3 requests = 1.5 verification attempts (2nd retry hits limit)
- New: 10 requests = 5 verification attempts (allows 4 retries)
- Testnet users need more attempts due to network instability

**Limitations (Acknowledged)**:

1. **In-Memory Storage**: Each serverless instance has separate counters
   - **Impact**: Counters are per-instance and unreliable in multi-instance deployments
   - **Severity**: Medium (users could bypass limits by triggering different Lambda instances)
   - **Production Fix**: Use Redis with `INCR` and `EXPIRE` for shared state

2. **No Persistent Storage**: Limits reset on server restart
   - **Impact**: All counters cleared, fresh limits for everyone
   - **Severity**: Medium (could enable burst attacks during deployments)
   - **Production Fix**: Redis persists across deployments

3. **IP Spoofing**: X-Forwarded-For header can be spoofed
   - **Current**: We trust `x-forwarded-for` header from Vercel
   - **Mitigation**: Vercel sets this header correctly, but custom reverse proxies could be tricked
   - **Production Fix**: Use Cloudflare or AWS WAF with IP reputation checks

**Code Location**: `src/lib/rateLimit.ts`
- Used by all API routes via `checkRateLimits(request, address, bucket)`

---

### 8.4 AWS IAM & Cognito Security

**Principle of Least Privilege**: Grant only the minimum permissions needed.

**AWS Components**:

1. **Cognito Identity Pool** (us-east-1)
   - **Purpose**: Provides temporary AWS credentials to browser clients
   - **Configuration**: Unauthenticated (guest) access enabled
   - **Credentials Lifetime**: 1 hour (STS temporary tokens)
   - **Permissions**: ONLY `rekognition:StartFaceLivenessSession` (via attached IAM role)

2. **IAM Role for Cognito**:
   ```json
   {
     "Effect": "Allow",
     "Action": "rekognition:StartFaceLivenessSession",
     "Resource": "*"
   }
   ```
   - **Does NOT grant**: `rekognition:GetFaceLivenessSessionResults` (this would let client fetch own results)
   - **Does NOT grant**: `rekognition:DeleteFaceLivenessSession`, `rekognition:ListFaces`, etc.

3. **Server-Side IAM Credentials**:
   - **Access Key ID**: `AWS_ACCESS_KEY_ID` (in `.env.local`, NOT committed)
   - **Secret Access Key**: `AWS_SECRET_ACCESS_KEY` (in `.env.local`, NOT committed)
   - **Permissions**:
     - `rekognition:CreateFaceLivenessSession` (start session server-side)
     - `rekognition:GetFaceLivenessSessionResults` (fetch results server-side)

**Why This Separation?**

| Operation | Caller | Reason |
|-----------|--------|--------|
| Create session | Server | Requires signature verification first (prevent spam) |
| Start liveness | Browser | Streams directly to AWS (avoid server bandwidth) |
| Get results | Server | Mints SBT, must prevent client tampering |

**Attack Scenarios Prevented**:

❌ **Attacker tries to create fake session**:
- Requires valid nonce + signature → Server rejects before AWS call

❌ **Attacker tries to fetch results directly**:
- Browser credentials don't have `GetFaceLivenessSessionResults` permission
- AWS rejects with `AccessDenied`

⚠️ **Attacker intercepts sessionId and calls server**:
- This attack is NOT prevented
- The sessionId is not bound to the wallet address provided during session creation
- The sessionId is not marked as single-use after a successful result fetch
- An attacker who obtains a valid sessionId (e.g., via network interception) could call `/api/liveness-result` with their own address within the session validity window (~3 minutes)
- The only mitigations are rate limits (20/IP, 10/wallet per minute) and the SBT duplication check (`checkHasSBT`)

❌ **Attacker tries to replay video from previous session**:
- Each session has unique challenge-response checks
- Replay would fail AWS's liveness detection

**Credentials Storage**:
- **Server**: Environment variables (`.env.local`, not committed)
- **Client**: Temporary STS tokens (Cognito provides via API, stored in memory, 1-hour TTL)

**Amplify Configuration** (`src/components/LivenessCheck.tsx`):
```typescript
Amplify.configure({
  Auth: {
    Cognito: {
      identityPoolId: process.env.NEXT_PUBLIC_AWS_IDENTITY_POOL_ID,
      allowGuestAccess: true,  // <-- No sign-in required
    },
  },
});
```

---

### 8.5 Verifier Wallet Security

**Design Decision**: Backend mints SBTs using a private key, not users.

**Why Backend Minting?**

| Approach | User Mints (Self-Minting) | Backend Mints (Current) |
|----------|---------------------------|-------------------------|
| **Trust Model** | User calls AWS, mints own SBT | Server calls AWS, verifies, then mints |
| **Attack** | User bypasses liveness, calls `safeMint()` | Impossible: only backend has private key |
| **Gas Cost** | User pays | Backend pays (testnet only, free AVAX from faucet) |
| **UX** | 2 transactions (liveness + mint) | 1 transaction (liveness), mint is automatic |
| **Security** | ❌ Requires on-chain verification | ✅ Off-chain verification, on-chain result |

**Current Implementation**:

1. **Private Key**: `PRIVATE_KEY` environment variable (deployer wallet)
2. **Wallet Client**: viem `createWalletClient()` with `privateKeyToAccount()`
3. **Signing**: `walletClient.writeContract()` calls `safeMint(userAddress, tokenURI)`
4. **Gas Limit**: Explicit `gas: 500000n` to prevent viem estimation issues
5. **Confirmation**: `publicClient.waitForTransactionReceipt()`

**Key Reuse**: Deployer and verifier wallet are the same for this project.
- **Why**: Deployer is already contract owner (`onlyOwner` on `safeMint`)
- **Production**: Separate keys recommended (deployer = cold storage, verifier = hot wallet)

**Private Key Format**:
```bash
# .env.local
PRIVATE_KEY=abc123...  # 64 hex chars, no 0x prefix
```

**Gas Funding**: Verifier wallet holds testnet AVAX from faucet. Check actual gas usage on Snowtrace.

**Balance Monitoring** (`src/lib/verifierWallet.ts`):
```typescript
// Logs balance before every mint for diagnostics
const balance = await publicClient.getBalance({ address });
console.log(`Balance: ${(Number(balance) / 1e18).toFixed(6)} AVAX`);
```

**Production Recommendations**:
1. **Separate verifier key**: Hot wallet with only minting permissions
2. **AWS KMS or HashiCorp Vault**: Secure key storage
3. **Spending limits**: Alert if verifier wallet balance drops below threshold
4. **Key rotation**: Rotate verifier key every N months
5. **Role-based access**: Use OpenZeppelin AccessControl instead of Ownable

---

### 8.6 Known Limitations

#### /api/liveness-result Security Gap

**Issue**: The `/api/liveness-result` endpoint has no wallet signature requirement, no session-to-address binding, and no single-use check for sessionIds.

**Confirmed Facts**:
1. No wallet signature is required to call `/api/liveness-result`
2. The sessionId is not bound to the address used during session creation
3. The sessionId is not marked as single-use after a successful result fetch

**Attack Scenario**:
Within the AWS session validity window (approximately 3 minutes), an attacker who intercepts a valid sessionId (e.g., via network interception, XSS, or browser extension) could call `/api/liveness-result` with multiple different wallet addresses and mint SBTs to all of them using a single liveness verification.

**Current Mitigations** (Partial):
- Rate limiting: 20 requests/IP/minute, 10 requests/wallet/minute
- SBT duplication check: `checkHasSBT()` prevents minting multiple SBTs to the same address
- AWS session expiration: sessionIds are only valid for ~3 minutes

**Proposed Mitigation** (Future Work):
1. Server issues an HMAC-signed token at session creation binding the sessionId to the wallet address
2. `/api/liveness-result` verifies this token before proceeding
3. Used sessionIds are tracked in shared storage (Redis, database) and rejected on reuse
4. Token includes timestamp and is validated against a tight expiration window

**Note**: The file header comment in `src/app/api/liveness-result/route.ts` mentions "5 per IP, 3 per wallet" which is stale; the actual implemented limits are 20 per IP and 10 per wallet.

---

### 8.7 MOCK_AWS_VERIFICATION Mode

**Purpose**: Demo/testing fallback when AWS is unavailable or credentials are not configured.

**Behavior**:

When `MOCK_AWS_VERIFICATION=true`:

| Step | Real Mode | Mock Mode |
|------|-----------|-----------|
| Create session | Calls AWS `CreateFaceLivenessSessionCommand` | Returns `mock-session-{timestamp}-{random}` |
| Liveness check | FaceLivenessDetector streams video to AWS | Shows "MOCK MODE" placeholder UI |
| Get results | Calls AWS `GetFaceLivenessSessionResultsCommand` | Returns `{ success: true, confidence: 92-98 }` |
| Mint SBT | Real blockchain transaction | **Real blockchain transaction** |
| Claim airdrop | Real blockchain transaction | Real blockchain transaction |

**Key Point**: Mock mode ONLY skips AWS calls. Smart contracts are still live and real.

**Configuration**:
```bash
# .env.local
MOCK_AWS_VERIFICATION=true   # Mock mode ON
MOCK_AWS_VERIFICATION=false  # Real AWS mode
```

**Frontend Detection** (`src/components/LivenessCheck.tsx`):
```typescript
const [mockMode, setMockMode] = useState(true);

useEffect(() => {
  fetch('/api/config')
    .then(res => res.json())
    .then(data => setMockMode(data.mockMode));
}, []);
```

**Security Implications**:

✅ **Safe for Testing**:
- Enables development without AWS setup
- Allows smart contract testing without liveness complexity
- Students can demo without AWS credits

⚠️ **DANGEROUS for Production**:
- Anyone can "verify" without proving liveness
- Defeats entire Sybil-resistance mechanism
- SBTs would be worthless (no proof of humanity)

**Production Deployment**:
```bash
# Vercel production environment
MOCK_AWS_VERIFICATION=false  # MUST be false
# Or omit entirely (defaults to false)
```

**Why Keep Mock Mode?**

1. **Onboarding**: New developers can run project without AWS account
2. **Testing**: Smart contract logic can be tested independently
3. **Fallback**: If AWS has an outage, mock mode allows partial functionality for demos

**Honest Assessment**: This is a development feature, not a security bypass. It should be removed or moved to a development-only build in production.

---

### 8.7 Secrets Management

**Environment Variables** (see Section 10 for full list):

**Never Committed** (in `.gitignore`):
- `.env.local` (local development secrets)
- `.env` (alternative local secrets file)

**Committed** (safe, no secrets):
- `.env.example` (template with placeholder values)

**`.gitignore` Configuration**:
```
.env*
!.env.example
```

**Vercel Deployment**:
1. Environment variables set in Vercel dashboard (Settings → Environment Variables)
2. Encrypted at rest
3. Injected at build time and runtime
4. Separate values for Production/Preview/Development

**Local Development**:
```bash
# Copy template
cp .env.example .env.local

# Fill in real values
PRIVATE_KEY=your_deployer_private_key
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
NEXT_PUBLIC_AWS_IDENTITY_POOL_ID=us-east-1:your_pool_id
```

**Public vs Server-Only Variables**:

| Variable | Type | Exposure |
|----------|------|----------|
| `NEXT_PUBLIC_*` | Public | Bundled in client JS, visible in browser |
| All others | Server | Only available in API routes, never sent to browser |

**Example**: `NEXT_PUBLIC_RPC_URL` is safe to expose (public RPC endpoint).  
**Example**: `PRIVATE_KEY` is server-only (exposing this would compromise the verifier wallet).

**Production Best Practices**:
1. **Rotate keys regularly**: Especially `PRIVATE_KEY` and AWS credentials
2. **Use different keys per environment**: Dev/staging/prod have separate AWS accounts
3. **Restrict IP access**: AWS IAM policies can limit access to specific IPs (e.g., Vercel's IP range)
4. **Monitor CloudWatch**: Alert on unusual Rekognition API usage
5. **Secrets manager**: Use AWS Secrets Manager or HashiCorp Vault for production
6. **Principle of least privilege**: Each service gets only the permissions it needs

---


## 9. Project Structure

### File-by-File Map

```
human-gate/
├── contracts/                           # Smart contracts
│   ├── ProofOfHumanSBT.sol             # ERC-721 Soulbound Token contract
│   └── Airdrop.sol                      # ERC-20 airdrop contract with SBT gating
│
├── scripts/                             # Deployment scripts
│   └── deploy.ts                        # Hardhat deployment script for Fuji
│
├── test/                                # Smart contract tests
│   └── HumanGate.test.ts               # 47 Hardhat tests (deployment, minting, claiming)
│
├── src/
│   ├── app/                             # Next.js App Router
│   │   ├── api/                         # Backend API routes
│   │   │   ├── nonce/route.ts          # Generate auth nonce
│   │   │   ├── liveness-session/route.ts # Create AWS Rekognition session
│   │   │   ├── liveness-result/route.ts  # Fetch liveness result + mint SBT
│   │   │   ├── verify/route.ts          # Legacy signature verification endpoint
│   │   │   ├── config/route.ts          # Return mock mode status
│   │   │   └── admin/                   # Admin analytics routes (disabled on main)
│   │   │       ├── auth/nonce/route.ts
│   │   │       ├── auth/verify/route.ts
│   │   │       ├── auth/check-session/route.ts
│   │   │       ├── verification-metrics/route.ts
│   │   │       ├── timeseries-metrics/route.ts
│   │   │       ├── recent-activity/route.ts
│   │   │       └── onchain-metrics/route.ts
│   │   ├── admin/page.tsx               # Admin dashboard UI (disabled on main)
│   │   ├── page.tsx                     # Main app page (wallet connect, liveness, claim)
│   │   ├── layout.tsx                   # Root layout with metadata
│   │   └── globals.css                  # Tailwind global styles
│   │
│   ├── components/                      # React components
│   │   ├── LivenessCheck.tsx           # Face liveness verification UI + AWS integration
│   │   ├── ClaimAirdrop.tsx            # Airdrop claim UI
│   │   ├── Web3Provider.tsx            # wagmi + RainbowKit provider wrapper
│   │   ├── AnimatedBackground.tsx      # Decorative background animation (full-version only)
│   │   ├── ConfettiCelebration.tsx     # Success celebration effect (full-version only)
│   │   ├── CursorSpotlight.tsx         # Cursor follow effect (full-version only)
│   │   ├── AdminStatCard.tsx           # Admin dashboard stat card (on main, hidden by middleware)
│   │   ├── AdminMetricsChart.tsx       # Admin dashboard chart (on main, hidden by middleware)
│   │   └── AdminActivityTable.tsx      # Admin dashboard activity table (on main, hidden by middleware)
│   │
│   ├── hooks/                           # Custom React hooks
│   │   ├── useHumanGate.ts             # Main hook: wallet, SBT status, airdrop claim
│   │   └── useSignatureAuth.ts         # Nonce + signature authentication hook
│   │
│   ├── lib/                             # Backend utilities
│   │   ├── auth.ts                      # Nonce generation, signature verification
│   │   ├── rateLimit.ts                # In-memory rate limiting (sliding window)
│   │   ├── verifierWallet.ts           # SBT minting with private key
│   │   ├── adminAuth.ts                # Admin wallet authentication (on main, hidden by middleware)
│   │   ├── adminViemClient.ts          # Read-only blockchain client for admin (on main, hidden by middleware)
│   │   └── aws.ts                       # AWS SDK integration (currently empty placeholder)
│   │
│   ├── config/                          # Configuration files
│   │   └── wagmi.ts                     # wagmi + RainbowKit config, contract addresses/ABIs
│   │
│   ├── contracts/                       # Auto-generated contract ABIs (from deploy script)
│   │   ├── SBT.json                     # ProofOfHumanSBT ABI + address
│   │   └── Airdrop.json                 # Airdrop ABI + address
│   │
│   ├── types/                           # TypeScript types
│   │   └── index.ts                     # API request/response types, shared interfaces
│   │
│   └── middleware.ts                    # Next.js middleware (hides /admin unless NEXT_PUBLIC_ENABLE_ADMIN=true)
│
├── .env.example                         # Environment variable template (safe to commit)
├── .gitignore                           # Git ignore rules (blocks .env.local, secrets)
├── hardhat.config.ts                    # Hardhat configuration (Fuji network, Solidity 0.8.28)
├── package.json                         # NPM dependencies and scripts
├── tsconfig.json                        # TypeScript configuration
├── tailwind.config.ts                   # Tailwind CSS configuration
├── next.config.mjs                      # Next.js configuration (currently empty)
└── README.md                            # This file
```

---

## 10. Environment Variables

### Complete Variable Reference

| Variable | Type | Purpose | Example Value |
|----------|------|---------|---------------|
| **Blockchain** |
| `AVALANCHE_FUJI_RPC_URL` | Server | RPC endpoint for Hardhat deployments | `https://api.avax-test.network/ext/bc/C/rpc` |
| `NEXT_PUBLIC_RPC_URL` | Public | RPC endpoint for frontend (wagmi) | `https://api.avax-test.network/ext/bc/C/rpc` |
| `PRIVATE_KEY` | Server (SECRET) | Deployer/verifier wallet private key (64 hex chars, NO 0x) | `your_private_key_here` |
| **WalletConnect / Reown Cloud** |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Public | WalletConnect project ID for RainbowKit (check the current dashboard URL) | `your_project_id` |
| **AWS** |
| `AWS_ACCESS_KEY_ID` | Server (SECRET) | AWS IAM access key for server-side SDK | `AKIA...` |
| `AWS_SECRET_ACCESS_KEY` | Server (SECRET) | AWS IAM secret key for server-side SDK | `your_aws_secret_access_key` |
| `AWS_REGION` | Server | AWS region for server-side Rekognition calls | `us-east-1` |
| `NEXT_PUBLIC_AWS_REGION` | Public | AWS region for client-side Cognito/Rekognition | `us-east-1` |
| `NEXT_PUBLIC_AWS_IDENTITY_POOL_ID` | Public | Cognito Identity Pool ID for browser credentials | `us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` |
| **Testing & Admin** |
| `MOCK_AWS_VERIFICATION` | Server | If `"true"`, skip real AWS calls (return mock success) | `false` (or `true` for testing) |
| `NEXT_PUBLIC_ENABLE_ADMIN` | Public | If `"true"`, enable admin dashboard on main branch | `false` (disabled on main by default) |
| `ADMIN_WALLET_ADDRESS` | Server | Admin wallet address for dashboard access | `0x0000000000000000000000000000000000000000` |

### .env.example Completeness Check

**Missing from .env.example but used in code**: ✅ None

**Present in .env.example**: All variables listed above are in `.env.example`.

**Verification**: Checked against actual code usage in:
- `hardhat.config.ts` → uses `AVALANCHE_FUJI_RPC_URL`, `PRIVATE_KEY`
- `src/config/wagmi.ts` → uses `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`
- `src/components/LivenessCheck.tsx` → uses `NEXT_PUBLIC_AWS_REGION`, `NEXT_PUBLIC_AWS_IDENTITY_POOL_ID`
- `src/app/api/liveness-session/route.ts` → uses `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `MOCK_AWS_VERIFICATION`
- `src/app/api/config/route.ts` → uses `MOCK_AWS_VERIFICATION`
- `src/middleware.ts` → uses `NEXT_PUBLIC_ENABLE_ADMIN`
- `src/lib/adminAuth.ts` → uses `ADMIN_WALLET_ADDRESS`

**Conclusion**: `.env.example` is complete and matches actual code usage.

---

## 11. Setup & Run Locally

### Prerequisites

- **Node.js**: v18 or higher (for Next.js 15)
- **NPM**: v9 or higher
- **Git**: For cloning repository
- **MetaMask** (or compatible wallet): For testing wallet connection
- **Avalanche Fuji AVAX**: Get from [faucet](https://faucet.avax.network/) for gas fees

### Installation Steps

```bash
# 1. Clone repository
git clone https://github.com/HanzalaMalik543/Sybil-Zero.git
cd Sybil-Zero

# 2. Install dependencies
npm install

# This installs:
# - Next.js, React, TypeScript (frontend)
# - wagmi, viem, RainbowKit (Web3)
# - Hardhat, ethers, OpenZeppelin (contracts)
# - AWS SDK, Amplify (liveness)
# Total: ~500MB node_modules
```

### Environment Setup

```bash
# 3. Copy environment template
cp .env.example .env.local

# 4. Edit .env.local with your values
# Required for full functionality:
# - PRIVATE_KEY: Export from MetaMask (Settings → Security → Show private key)
# - AWS credentials: Create IAM user in AWS console
# - NEXT_PUBLIC_AWS_IDENTITY_POOL_ID: Create Cognito Identity Pool
# - NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: Get from https://cloud.walletconnect.com/

# Minimal setup (mock mode):
# - PRIVATE_KEY: Required for contract deployment
# - MOCK_AWS_VERIFICATION=true (skip AWS setup)
# - NEXT_PUBLIC_RPC_URL: Use default Fuji RPC
```

### Running the Application

```bash
# 5. Start development server
npm run dev

# Example output (illustrative):
# ▲ Next.js 15
# - Local:        http://localhost:3000
# - ready in 2.3s

# 6. Open browser
# Navigate to http://localhost:3000
```

**First-time Setup Checklist**:
- [ ] Wallet connects successfully (RainbowKit modal appears)
- [ ] Network switches to Avalanche Fuji (43113)
- [ ] "Start Verification" button shows (if mock mode) or camera permission prompt (if real AWS)
- [ ] Contract addresses load in browser console (check for errors)

### Deploying Smart Contracts

```bash
# Prerequisites:
# - AVALANCHE_FUJI_RPC_URL in .env.local
# - PRIVATE_KEY in .env.local
# - Wallet funded with Fuji AVAX (get from faucet)

# 1. Compile contracts
npx hardhat compile

# Example output (illustrative):
# Compiled 15 Solidity files successfully

# 2. Deploy to Fuji testnet
npx hardhat run scripts/deploy.ts --network fuji

# Example output (illustrative):
# 🚀 Starting deployment to Avalanche Fuji Testnet...
# 📍 Deploying contracts with account: 0x...
# 💰 Deployer AVAX balance: [check actual balance]
# 📝 Deploying ProofOfHumanSBT contract...
# ✅ ProofOfHumanSBT deployed to: 0xd318...
# 📝 Deploying Airdrop contract...
# ✅ Airdrop deployed to: 0x3816...
# 💾 SBT contract info saved to src/contracts/SBT.json
# 💾 Airdrop contract info saved to src/contracts/Airdrop.json
# 🔍 Explorer Links:
#    ProofOfHumanSBT: https://testnet.snowtrace.io/address/0xd318...
#    Airdrop: https://testnet.snowtrace.io/address/0x3816...

# 3. Verify deployment was successful
# Check src/contracts/ directory for generated ABIs
ls src/contracts/
# Expected: SBT.json, Airdrop.json
```

**Post-Deployment**:
- ABIs automatically saved to `src/contracts/`
- Frontend will auto-detect new contract addresses on next load
- No manual configuration needed

### Funding the Airdrop Contract

```bash
# After deployment, airdrop contract has 0 balance
# Deployer holds 1M ATT tokens

# Use the funding script:
node scripts/fund-airdrop-contract.js <amount>
# Example: node scripts/fund-airdrop-contract.js 50000

# Check the actual balance on Snowtrace:
# https://testnet.snowtrace.io/address/<AIRDROP_CONTRACT_ADDRESS>
```

### Running Hardhat Tests

```bash
# Run all 47 tests
npx hardhat test

# Example output (illustrative):
#   HumanGate - Complete QA Test Suite
#     1. Deployment Tests
#       ✔ Should deploy ProofOfHumanSBT contract successfully
#       ✔ Should deploy Airdrop contract successfully
#       ✔ Should mint 1,000,000 ATT tokens to deployer/owner on deployment
#       ... (44 more tests)
#   
#   47 passing (~27s)

# Run specific test file
npx hardhat test test/HumanGate.test.ts

# Run with gas reporter (optional)
REPORT_GAS=true npx hardhat test

# Run with coverage (optional)
npx hardhat coverage
```

**Test Coverage**: See Section 12 for detailed breakdown.

---

## 12. Testing

### Hardhat Test Suite

**File**: `test/HumanGate.test.ts`  
**Total Tests**: 47 passing  
**Execution Time**: ~27 seconds  
**Framework**: Hardhat + Chai + ethers.js

### Test Breakdown by Category

#### 1. Deployment Tests (6 tests)
- ProofOfHumanSBT deploys successfully
- Airdrop deploys successfully
- 1M ATT tokens minted to deployer
- Immutable SBT contract address set in Airdrop
- Correct token names and symbols (POH for SBT, ATT for airdrop token)
- Total supply verification

#### 2. SBT Minting Tests (6 tests)
- Owner can mint SBT
- Non-owner cannot mint (reverts with `OwnableUnauthorizedAccount`)
- `SBTMinted` event emitted with correct parameters
- Token URI set correctly
- Multiple SBTs to same address allowed
- Token IDs increment correctly for multiple mints

#### 3. Soulbound (Non-Transferable) Tests (6 tests)
- `transferFrom()` reverts with "SBT: Soulbound tokens cannot be transferred"
- `safeTransferFrom(from, to, tokenId)` reverts
- `safeTransferFrom(from, to, tokenId, data)` reverts
- `approve()` reverts with "SBT: Soulbound tokens cannot be approved"
- `setApprovalForAll()` reverts
- Token remains with original owner after failed transfer attempt

#### 4. Airdrop Claim - Happy Path (6 tests)
- Valid SBT holder can claim successfully
- User ATT balance increases by 100 tokens after claim
- `hasClaimed` mapping updated to true
- `AirdropClaimed` event emitted with correct address and amount
- Airdrop contract balance decreases by 100 tokens
- `CLAIM_AMOUNT` constant verified to be 100 tokens

#### 5. Airdrop Claim - Edge Cases / Negative Tests (7 tests)
- User without SBT cannot claim (reverts "Must own SBT to claim")
- Double-claim reverts with "Already claimed"
- Multiple different users can claim one time each
- Each user's claim status tracked independently
- Claim reverts when airdrop pool has insufficient balance
- Claim succeeds when contract has exactly `CLAIM_AMOUNT` available
- User owning multiple SBTs can still claim only once

#### 6. Reentrancy Protection Tests (2 tests)
- `nonReentrant` modifier applied to claim function (rapid successive calls fail with "Already claimed", confirming state updated before external call)
- Checks-Effects-Interactions pattern verified (state updated before token transfer)

#### 7. Access Control Tests (5 tests)
- Only owner can mint SBTs (`onlyOwner` modifier enforced)
- Ownership transfer works and new owner can mint
- `owner()` returns correct address
- Non-owner cannot transfer ownership
- New owner address verified after transfer

#### 8. Integration Tests - Complete Flow (3 tests)
- Full flow: deploy → mint SBT → claim airdrop
- Multiple users complete flow independently
- Token metadata persistence verified after mint

#### 9. Edge Case Boundary Tests (6 tests)
- Token ID 0 handled correctly
- Empty string as tokenURI handled
- Very long tokenURI handled (500+ characters)
- Balances correctly reported after multiple operations
- ERC721 standard compliance (`supportsInterface`)
- ERC20 decimal places for ATT token verified (18)

### What Is NOT Tested

**Frontend Integration**:
- React component rendering
- Wallet connection flows
- AWS Liveness UI behavior
- User interactions (button clicks, form submissions)

**Backend API Routes**:
- Nonce generation and verification
- Signature validation
- Rate limiting behavior
- AWS SDK integration
- Error handling in API routes

**AWS Integration**:
- Face liveness video streaming
- Rekognition confidence scoring
- Cognito credential provisioning
- Network latency and timeouts

**Smart Contract Advanced Scenarios**:
- Gas optimization measurements
- Front-running attacks (not applicable to SBT/airdrop)
- Governance scenarios (no governance in current design)
- Upgradeability (contracts are not upgradeable)

**Rationale**: Smart contract security is the highest risk area (funds at stake, immutable code). Frontend bugs are fixable post-deployment. API bugs are fixable in <1 minute via Vercel. Contract bugs require full redeployment.

---

## 13. Deployment

### Live Deployment

**Platform**: Vercel (https://vercel.com)  
**URL**: [https://sybil-zero.vercel.app](https://sybil-zero.vercel.app)  
**Repository**: Connected to GitHub `main` branch  
**Auto-Deploy**: Enabled

### Deployment Pipeline

```
1. Developer pushes to `main` branch
   ↓
2. GitHub webhook triggers Vercel build
   ↓
3. Vercel runs build:
   - npm install (caches node_modules)
   - npx next build (production build)
   - Environment variables injected
   ↓
4. Build artifacts uploaded to Vercel CDN
   ↓
5. New deployment goes live (atomic swap)
   ↓
6. Old deployment kept for instant rollback
```

**Build Time**: ~2-3 minutes (includes TypeScript compilation, Next.js optimization, Tailwind CSS purging)

**Build Configuration**:
- **Framework**: Next.js (auto-detected)
- **Build Command**: `next build` (default)
- **Output Directory**: `.next` (default)
- **Install Command**: `npm install` (default)
- **Node Version**: 18.x (auto-detected from package.json)

### Environment Variables (Production)

Set in Vercel Dashboard → Settings → Environment Variables:

**Production Environment**:
- All variables from Section 10
- `MOCK_AWS_VERIFICATION=false` (critical!)
- `NEXT_PUBLIC_ENABLE_ADMIN=false` (admin disabled on main)

**Important**: Changing environment variables does NOT auto-redeploy. Must manually trigger redeploy:
1. Go to Vercel Dashboard → Deployments
2. Click "..." on latest deployment → Redeploy
3. Or push empty commit: `git commit --allow-empty -m "Trigger redeploy" && git push`

### Domain & SSL

- **Domain**: `sybil-zero.vercel.app` (Vercel subdomain)
- **SSL**: Automatic HTTPS via Vercel (Let's Encrypt)
- **Custom Domain**: Can add via Vercel → Domains settings

### Monitoring & Logs

**Real-time Logs**: Vercel Dashboard → Functions → View Logs  
**Analytics**: Vercel Analytics (page views, performance)  
**Error Tracking**: Console errors visible in browser DevTools

**No external monitoring setup**: For production, recommend:
- Sentry (error tracking)
- LogRocket (session replay)
- Datadog (APM)

### Rollback Procedure

**Instant Rollback**:
1. Vercel Dashboard → Deployments
2. Find previous stable deployment
3. Click "..." → Promote to Production
4. Live quickly

**Via Git**:
```bash
git revert HEAD
git push origin main
# Vercel auto-deploys previous version
```

### Deployment Limitations

**Vercel Serverless**:
- **Function Timeout**: Check Vercel documentation for your plan (typically 10s on Hobby, 60s on Pro)
- **Function Memory**: Check Vercel documentation for your plan
- **Cold Start**: ~500ms-2s for first request after idle
- **Concurrent Executions**: Check Vercel documentation for your plan

**Impact on Human Gate**:
- Liveness session creation: <1s (well under limit)
- Liveness result fetch + mint: 2-5s (under limit, but slow on cold start)
- Rate limiting: In-memory, separate per Lambda instance (see Section 8.3)

**Mitigation**:
- Keep functions warm with periodic health checks (not implemented)
- Use Vercel Pro for higher limits (if needed)
- Move to long-running server for production (e.g., AWS ECS, Railway)

---

## 14. Known Limitations & Honest Notes

### 14.1 No Face De-duplication Across Wallets

**Issue**: The current system does NOT prevent the same person from verifying multiple wallets.

**How It Works**:
- AWS Face Liveness only confirms that a live person was present for that verification session
- The SBT means "a liveness check passed for this wallet", not "one person = one wallet"
- There is no face search or comparison against previously verified faces

**Impact**: 
- A single person could verify multiple wallet addresses by passing liveness checks for each one
- Reduces the effectiveness of Sybil resistance compared to true one-person-one-wallet enforcement

**Future Mitigations**:
- **Face Search**: Use AWS Rekognition SearchFacesByImage to check if a face already exists in a collection before minting
- **KYC Integration**: Combine liveness with identity verification (sacrifices privacy)
- **Economic Barriers**: Require staking or payment to increase the cost of creating multiple identities
- **Reputation Systems**: Weight votes/rewards by account age or on-chain activity

**Why Not Implemented**: 
- Face collection storage raises privacy concerns
- KYC defeats the anonymous nature of the current design
- Sufficient for student project demonstration

**Estimated Effort for Face Search**: 4-6 hours (create face collection, modify verification flow, handle edge cases)

---

### 14.2 In-Memory Rate Limiting

**Issue**: `src/lib/rateLimit.ts` stores rate limit counters in-memory (JavaScript Map).

**Implications**:
- Each Vercel serverless instance has separate counters
- User can bypass limits by triggering different Lambda instances (cold starts)
- Counters reset on server restart or redeployment
- No persistence across deployments

**Real-World Impact**: Low on Vercel due to cold start latency making instance-hopping impractical.

**Production Fix**: Use Redis for shared, persistent rate limiting:
```typescript
// Current: In-memory Map
const requestStore = new Map<string, timestamp[]>();

// Production: Redis sorted set
await redis.zadd(`ratelimit:${identifier}`, Date.now(), requestId);
await redis.zremrangebyscore(`ratelimit:${identifier}`, 0, Date.now() - windowMs);
const count = await redis.zcard(`ratelimit:${identifier}`);
```

**Estimated Effort**: 2-3 hours (add Redis client, modify checkRateLimits function)

---

### 14.3 Local Liveness Timeouts

**Issue**: On `localhost` (npm run dev), liveness check often fails with "Stream idle timeoutExceeded".

**Symptoms**:
- FaceLivenessDetector shows error after several seconds
- Console shows: `state: "SERVER_ERROR"`, `errorName: "ValidationException"`
- Works fine on live Vercel deployment

**Likely Causes**:
- Slow or unstable local internet connection
- Possibly React Strict Mode double-mounting in development (unproven)

**Workarounds**:
- Use `MOCK_AWS_VERIFICATION=true` for local development
- Test on live deployment (Vercel has stable, fast connection to AWS us-east-1)

**Production Status**: Not an issue on Vercel (fast, stable connection to AWS).

---

### 14.4 Camera Cleanup Code Pattern

**Observation**: `src/components/LivenessCheck.tsx` lines 342-369 contain a useEffect that requests camera access whenever the component is not in the 'verifying' state.

**Pattern**: This is an unusual code pattern—the effect requests `getUserMedia()` and immediately stops all tracks. The intent appears to be cleanup, but the implementation requests a new camera stream each time rather than cleaning up an existing reference.

**Impact**: After a failed liveness attempt, users may experience issues with camera access on retry attempts.

**Confirmed Root Cause of Retry Failures**: The original retry failure issue was caused by HTTP 429 rate limit errors. The verify bucket was configured with 3 requests per wallet per minute, but each verification attempt uses 2 requests (session creation + result fetch). This meant users could only complete 1.5 attempts before hitting the limit. Fixed in commit cf2cbb7 by raising limits to 10 requests per wallet and 20 requests per IP per minute.

---

### 14.5 No Content-Security-Policy

**Issue**: No CSP headers configured anywhere in the codebase.

**Checked Locations**:
- `next.config.mjs` → Empty file
- `src/middleware.ts` → Only admin feature flag check
- `src/app/layout.tsx` → No meta tags
- No `vercel.json` file

**Impact**: Vulnerable to XSS attacks if any user-generated content is rendered without sanitization.

**Current Risk**: Low (no user-generated content rendered, no innerHTML usage found in codebase).

**Production Fix**: Add CSP headers via Next.js middleware or vercel.json:
```typescript
// src/middleware.ts
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; ..."
  );
  return response;
}
```

---

### 14.6 Verifier Wallet Gas Limitations

**Issue**: Verifier wallet holds limited testnet AVAX from faucet.

**Monitoring**: `src/lib/verifierWallet.ts` logs balance before every mint, but no automatic alerts.

**Production Fix**:
1. Fund verifier wallet with production AVAX (or mainnet equivalent)
2. Set up balance monitoring + alerts (e.g., CloudWatch alarm)
3. Automate refunding via scheduled Lambda

---

### 14.7 Metadata Minimalism (No IPFS)

**Issue**: SBT metadata uses minimal data URIs (no images, basic JSON) to save gas.

**Gas Savings**: Less gas per mint vs. full IPFS metadata with images.

**Drawback**: SBTs don't display rich content in wallets (no thumbnail image).

**Production Upgrade**: Host metadata on IPFS:
```typescript
const tokenURI = `ipfs://QmXyz.../metadata.json`;
// metadata.json contains:
{
  "name": "Proof of Human #123",
  "description": "Verified human via AWS Rekognition Face Liveness on 2024-01-15",
  "image": "ipfs://QmAbc.../sbt-image.png",
  "attributes": [
    {"trait_type": "Verification Date", "value": "2024-01-15"},
    {"trait_type": "Confidence", "value": "92.34%"},
    {"trait_type": "Network", "value": "Avalanche"}
  ]
}
```

---

### 14.8 Avalanche Fuji Testnet (Not Mainnet)

**Issue**: Contracts deployed on testnet, not Avalanche C-Chain mainnet.

**Implications**:
- SBTs have no real-world value
- Testnet can be reset or go offline
- Faucet AVAX is free but limited
- Not suitable for production use

**Migration to Mainnet**:
```bash
# 1. Update hardhat.config.ts
networks: {
  avalanche: {
    url: "https://api.avax.network/ext/bc/C/rpc",  // Mainnet RPC
    accounts: [process.env.MAINNET_PRIVATE_KEY],
    chainId: 43114,  // Mainnet chain ID
  }
}

# 2. Fund wallet with real AVAX (buy from exchange)

# 3. Deploy
npx hardhat run scripts/deploy.ts --network avalanche

# 4. Update frontend
NEXT_PUBLIC_RPC_URL=https://api.avax.network/ext/bc/C/rpc
# Update contract addresses in src/contracts/
```

**Cost Estimate**: Varies with AVAX price and actual gas usage. Check Snowtrace for deployment transaction costs.

---

### 14.9 No E2E Tests

**Issue**: No Playwright, Cypress, or Selenium tests for frontend flows.

**Untested Scenarios**:
- Wallet connection → liveness → claim flow (end-to-end)
- Error handling (rejected signatures, network switches, etc.)
- Mobile wallet integration (MetaMask mobile, Trust Wallet)
- Browser compatibility (Safari, Firefox, Edge)

**Roadmap**: Planned for next semester (Section 15).

---

### 14.10 Single Verifier Wallet (Centralization)

**Issue**: Only one wallet can mint SBTs (`onlyOwner` modifier).

**Risk**: If verifier wallet key is compromised or lost:
- Attacker can mint unlimited SBTs (Sybil attack succeeds)
- Lost key means no more SBTs can be minted (DoS)

**Production Fix**: Implement role-based access control:
```solidity
import "@openzeppelin/contracts/access/AccessControl.sol";

contract ProofOfHumanSBT is ERC721, AccessControl {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
    }
    
    function safeMint(address to, string memory uri) 
        public 
        onlyRole(MINTER_ROLE)  // Multiple addresses can have this role
    {
        // ...
    }
}
```

---

## 15. Roadmap for Next Semester

### Planned Features & Improvements

**1. Admin Dashboard Activation (Week 1-2)**
- Merge `full-version` branch to `main`
- Set `NEXT_PUBLIC_ENABLE_ADMIN=true` on Vercel
- Deploy admin-specific authentication middleware
- Add role-based access control for multiple admins

**2. UI/UX Polish (Week 2-3)**
- AnimatedBackground, ConfettiCelebration, CursorSpotlight (already in full-version)
- Dark mode toggle
- Loading skeleton screens
- Toast notification improvements
- Mobile-responsive design refinements

**3. End-to-End Testing (Week 3-4)**
- Playwright test suite setup
- Critical path tests:
  - Wallet connection flow
  - Liveness verification (mock mode)
  - Airdrop claim flow
  - Error scenarios (network errors, rejected signatures)
- CI/CD integration (GitHub Actions)

**4. Production Hardening (Week 5-6)**
- Redis-based rate limiting (replace in-memory)
- Review local liveness behavior on slow networks (optional Strict Mode test)
- Add Content-Security-Policy headers
- Verifier wallet balance monitoring + alerts
- Error tracking (Sentry integration)

**5. Metadata & IPFS (Week 7)**
- Upload SBT images to IPFS (Pinata or NFT.Storage)
- Rich metadata schema with attributes
- OpenSea-compatible formatting
- Retroactive metadata update for existing SBTs (if possible)

**6. Smart Contract Enhancements (Week 8)**
- Implement AccessControl for multiple minters
- Add SBT revocation function (burn with reason)
- Airdrop contract v2 with tiered rewards
- Gas optimizations (bitmap storage for hasClaimed)

**7. Documentation & Video (Week 9)**
- Architecture diagrams (Lucidchart or Draw.io)
- Video demo (screen recording + narration)
- API documentation (Swagger/OpenAPI)
- Developer onboarding guide

**8. Optional: Multi-Chain Support (Week 10)**
- Deploy to Polygon Mumbai testnet
- Deploy to Ethereum Sepolia
- Cross-chain SBT verification (hypothetical)

**9. Optional: Advanced Features (Future)**
- Proof-of-Personhood DAO integration
- SBT NFT marketplace (even though non-transferable, can show ownership)
- Liveness re-verification (expire SBTs after N months)
- Integration with decentralized identity standards (W3C DIDs)

---


## 16. Viva Preparation: 30+ Likely Questions & Answers

### Conceptual Understanding

**Q1: What is a Sybil attack?**

A: A Sybil attack is when a single malicious actor creates many fake identities to gain disproportionate influence or benefits in a system. Named after the book "Sybil" about dissociative identity disorder. In blockchain, one person might create 100 wallets to claim 100 airdrops meant for 100 different people.

**Q2: Why use a Soulbound Token (SBT) instead of a regular NFT?**

A: SBTs cannot be transferred after minting, while regular NFTs can be sold or traded. For proof-of-humanity, we want the verification permanently bound to one address. If SBTs were transferable:
- One person could verify once, mint 100 SBTs, sell 99 to others
- The buyer would appear "verified" without actually proving liveness
- Defeats the verification mechanism

SBTs bind the liveness proof to a specific wallet address permanently.

**Q3: How does face liveness differ from simple face recognition?**

A: Face recognition identifies WHO you are (matching against a database of known faces). Face liveness detects WHETHER you are real (live human vs. photo/video/mask). AWS Rekognition Face Liveness uses challenge-response checks and does not publish its exact detection internals. Check the AWS documentation for details.

We use liveness because we don't care WHO you are (privacy), only that you're a real, present human.

---

### Technical Architecture

**Q4: How is non-transferability enforced in ProofOfHumanSBT.sol?**

A: Three layers of enforcement:

1. **`_update()` override** (core blocking):
   ```solidity
   address from = _ownerOf(tokenId);
   if (from != address(0) && to != address(0)) {
       revert("SBT: Soulbound tokens cannot be transferred");
   }
   ```
   This reverts ALL transfers where both `from` and `to` are non-zero. Minting (from=0) and burning (to=0) still work.

2. **`approve()` override**: Always reverts. Prevents users from granting transfer permissions to marketplaces.

3. **`setApprovalForAll()` override**: Always reverts. Prevents blanket operator approvals.

**Q5: Why is ReentrancyGuard needed in Airdrop.sol, and where exactly is it used?**

A: Applied to the `claim()` function with the `nonReentrant` modifier. Defense-in-depth against reentrancy attacks:

**Scenario**: Attacker creates a malicious contract that, upon receiving tokens, calls `claim()` again before the first call completes.

**Our Protections**:
1. **Checks-Effects-Interactions**: We update `hasClaimed[msg.sender] = true` BEFORE calling `_transfer()`, so a reentrant call would fail at the "Already claimed" check.
2. **ReentrancyGuard**: Sets a lock flag before execution, clears after. If reentrancy attempted, lock is already set → reverts.

While our code is safe without it (due to #1), ReentrancyGuard provides:
- Extra safety if code is modified later
- Gas cost is minimal (~2100 first call, ~100 after)
- Best practice for any value-transferring function

**Q6: How does the signature authentication work, and what does the signature actually prove?**

A: 
**Process**:
1. Server generates random nonce: `crypto.randomBytes(32)`
2. Server builds message: `"Human Gate - Liveness Verification\n\nAddress: 0xABC...\nNonce: xyz...\n..."`
3. User signs message with wallet's private key: `signature = sign(message, privateKey)`
4. User sends `{address, message, signature, nonce}` to server
5. Server verifies: `recoverAddress(message, signature) === address` (using viem.verifyMessage)

**What It Proves**:
- User controls the private key for `address` (only the key holder can produce a valid signature)
- User approved this specific action (signed this specific message, not just any message)
- Message hasn't been tampered with (any change invalidates the signature)

**What It Does NOT Prove**:
- User is human (that's what liveness is for)
- User's identity (signature is pseudonymous)
- User owns funds (signature proves control, not balance)

**Q7: Why does the backend verifier wallet mint SBTs instead of letting users mint themselves?**

A: Security and UX:

**If Users Minted**:
- Contract would need to accept proof from AWS Rekognition (how?)
- On-chain verification of off-chain data is expensive and complex
- User could bypass AWS entirely and call `safeMint()` directly with fake data
- Would need oracle or trusted data feed (adds complexity + cost)

**Backend Minting (Current)**:
- Server verifies AWS result off-chain (cheap, fast)
- Server controls private key that calls `safeMint()` (can't be bypassed)
- User doesn't pay gas for minting (better UX)
- One transaction instead of two (liveness + mint)

Trade-off: Requires trusting the backend not to mint fake SBTs. Acceptable for this project because:
- Verifier wallet is known (address public)
- All mints are on-chain (auditable via Snowtrace)
- For production, could use decentralized oracle (Chainlink) or zero-knowledge proof systems

---

### Security & Cryptography

**Q8: What prevents someone from replaying an old signature to verify multiple times?**

A: Nonce replay protection. Each nonce is single-use:

**Implementation** (`src/lib/auth.ts`):
```typescript
interface NonceData {
  address: Address;
  timestamp: number;
  used: boolean;  // ← Marked true after first use
}
```

**Verification Flow**:
1. Check nonce exists: `if (!nonceStore.has(nonce))` → reject "nonce not found"
2. Check not used: `if (nonceData.used)` → reject "nonce already used"
3. Check not expired: `if (age > 5 minutes)` → reject "nonce expired"
4. Verify signature: `verifyMessage(...)` → reject if invalid
5. **Mark as used**: `nonceData.used = true` ← CRITICAL: prevents replay

**Example Attack (Prevented)**:
- Attacker intercepts victim's signature: `{address: 0xABC, nonce: xyz123, signature: 0xdef456}`
- Attacker tries to use same signature 10 times
- First use: ✅ Succeeds, nonce marked used
- Second use: ❌ Fails with "nonce already used"
- Attempts 3-10: ❌ All fail at step 2

**Q9: How does double-claiming prevention work in the airdrop contract?**

A: `hasClaimed` mapping + Checks-Effects-Interactions:

```solidity
mapping(address => bool) public hasClaimed;

function claim() external nonReentrant {
    // CHECK: Already claimed?
    require(!hasClaimed[msg.sender], "Already claimed");
    
    // EFFECT: Mark as claimed BEFORE transfer
    hasClaimed[msg.sender] = true;
    
    // INTERACTION: Transfer tokens
    _transfer(address(this), msg.sender, CLAIM_AMOUNT);
}
```

**Attack Scenarios Prevented**:

❌ **Direct double-claim**:
- User calls `claim()` twice
- Second call: `hasClaimed[msg.sender]` is already true → reverts at require

❌ **Reentrancy attack**:
- Attacker's malicious contract receives tokens, calls `claim()` again
- Reentrant call: `hasClaimed[msg.sender]` was already set to true → reverts
- ReentrancyGuard also blocks this (double protection)

❌ **Different addresses**:
- User creates 10 wallets, tries to claim with each
- Requires 10 SBTs (requires 10 liveness verifications)
- Note: The current system does NOT prevent the same person from verifying multiple wallets (no face de-duplication across wallets)

**Q10: What are the rate limits, and what specific attacks do they protect against?**

A: Two buckets:

| Bucket | Limits | Protects Against |
|--------|--------|------------------|
| `nonce` | 10 req/wallet/min, 10 req/IP/min | Nonce exhaustion (attacker requests 1000 nonces to fill server memory) |
| `verify` | 10 req/wallet/min, 20 req/IP/min | Spam verification attempts, AWS API cost attacks, database poisoning |

**Specific Attack Scenarios**:

1. **DoS via Nonce Spam**:
   - Attacker requests 1M nonces → fills server memory → legitimate users can't get nonces
   - **Mitigation**: 10 nonces/wallet/min = max 600 nonces/hour = manageable memory

2. **AWS Cost Attack**:
   - Attacker spams `/api/liveness-session` → creates many AWS sessions
   - **Mitigation**: Rate limits constrain session creation per wallet and IP

3. **Brute Force Signature**:
   - Attacker tries random signatures hoping one validates
   - **Mitigation**: Rate limit + signature verification makes this computationally infeasible

4. **Credential Stuffing**:
   - Attacker has leaked wallet list, tries to spam verifications
   - **Mitigation**: 10 attempts/wallet → attacker needs to wait 1 minute per wallet → slows attack

---

### AWS & Cloud Integration

**Q11: Why is the Cognito Identity Pool needed, and what permissions does it grant?**

A: **Purpose**: Provides temporary AWS credentials to browser clients so they can call AWS services directly (without proxying through our server).

**Configuration**:
- **Unauthenticated access enabled**: No user sign-in required
- **Temporary credentials**: STS tokens with 1-hour TTL
- **Permissions** (via IAM role): ONLY `rekognition:StartFaceLivenessSession`

**Why Not Use Server Credentials Directly?**

| Approach | Pros | Cons |
|----------|------|------|
| **Server proxies video** | Full control, no client perms | Bandwidth cost $$$, slower |
| **Client streams directly** (current) | Fast, low server cost | Requires Cognito setup |

**Video Streaming Path**:
```
Browser → Direct Stream → AWS Rekognition
         (bypasses Next.js server)
```

**Security**:
- Client can ONLY start liveness sessions (not fetch results)
- Server fetches results and decides whether to mint SBT
- Client can't manipulate confidence score or fake results

**Q12: What happens if AWS Rekognition is down or returns an error?**

A: **Client-side** (FaceLivenessDetector):
- Shows error UI: "Server error during liveness check. Please try again in a moment."
- `handleLivenessError()` function extracts error details and logs to console
- User can retry from failed state

**Server-side** (liveness-result route):
- Catches AWS SDK errors
- Returns 500 with error details: `{ success: false, error: "Failed to retrieve liveness results", details: "..." }`
- User sees toast notification with error
- No SBT is minted (fail-safe)

**Mock Mode Fallback**:
- If `MOCK_AWS_VERIFICATION=true`, AWS is never called
- Returns mock success with 92-98% confidence
- Still mints real SBT (contracts are live)
- Useful for demos when AWS is temporarily unavailable

**Q13: What prevents a user from calling the AWS Rekognition API directly with fake video?**

A: Challenge-response protocol + session binding:

1. **Session Creation**: Server creates session with `CreateFaceLivenessSessionCommand`
   - Returns unique `sessionId` for that specific liveness check
   - Session contains randomized challenge parameters

2. **Video Streaming**: Client streams video to AWS using `sessionId`
   - Video is streamed directly from the browser to AWS
   - AWS validates video matches the session's challenge
   - AWS detects various spoofing attempts

3. **Result Fetching**: Only server can fetch results (client lacks permissions)
   - Server calls `GetFaceLivenessSessionResultsCommand` with `sessionId`
   - AWS returns confidence score based on video analysis
   - Server verifies confidence >= 90% before minting

**Attack Scenario** (Fails):
- Attacker records their own liveness video
- Attacker creates new session for victim's address
- Attacker tries to replay recorded video
- **AWS detects**: Challenge in video doesn't match session's challenge → Fails

---

### Blockchain & Smart Contracts

**Q14: Why Avalanche Fuji specifically? Why not Ethereum Sepolia or Polygon Mumbai?**

A: **Reasons for Fuji**:

1. **Fast Block Times**: ~2 seconds (vs Ethereum's ~12 seconds)
   - Better UX: Transactions confirm faster
   - Quicker testing cycles

2. **Low Costs**: Gas is very cheap on testnet
   - Free AVAX from faucet
   - Can afford more test transactions

3. **EVM Compatibility**: Full Ethereum compatibility
   - All Solidity tooling works (Hardhat, OpenZeppelin)
   - Same APIs as Ethereum (ethers.js, viem)

4. **Good Explorer**: Snowtrace (Etherscan fork)
   - Easy to verify contracts and transactions
   - Student-friendly UI

5. **Production Path**: Avalanche C-Chain mainnet is viable for production (lower fees than Ethereum, faster than Polygon)

**Trade-offs**:
- Less ecosystem maturity than Ethereum
- Smaller community and fewer resources
- Testnet can be reset (happened in 2021)

**Q15: How are gas costs handled for SBT minting and airdrop claims?**

A: **SBT Minting**:
- **Who pays**: Verifier wallet (backend)
- **Cost**: ~0.005 AVAX per mint (~500k gas at 25 gwei)
- **Funded by**: Testnet faucet (free AVAX)
- **User pays**: Nothing (automatic background transaction)

**Airdrop Claiming**:
- **Who pays**: User (msg.sender)
- **Cost**: ~0.002 AVAX per claim (~50k gas at 25 gwei)
- **User must**: Have AVAX in wallet for gas
- **If no AVAX**: Transaction reverts, user must get AVAX from faucet first

**Production Considerations**:
- Backend minting: Need to fund verifier wallet with real AVAX (ongoing operational cost)
- Could implement EIP-2771 (meta-transactions) for gasless claiming (user signs, relayer pays gas)
- Or charge small fee: User pays 0.1 ATT for gas reimbursement

**Q16: What does each Hardhat test check, and why is smart contract testing critical?**

A: **Test Categories** (47 total):

**1. Deployment Tests** (6):
- ProofOfHumanSBT deploys successfully
- Airdrop deploys successfully
- 1M ATT tokens minted to deployer
- Immutable SBT contract address set
- Correct token names and symbols (POH for SBT, ATT for airdrop token)
- Total supply verification

**2. SBT Minting Tests** (6):
- Owner can mint SBT
- Non-owner cannot mint (reverts with `OwnableUnauthorizedAccount`)
- `SBTMinted` event emitted with correct parameters
- Token URI set correctly
- Multiple SBTs to same address allowed
- Token IDs increment correctly

**3. Soulbound (Non-Transferable) Tests** (6):
- `transferFrom()` reverts
- `safeTransferFrom(from, to, tokenId)` reverts
- `safeTransferFrom(from, to, tokenId, data)` reverts
- `approve()` reverts
- `setApprovalForAll()` reverts
- Token remains with original owner after failed transfer

**4. Airdrop Claim - Happy Path** (6):
- Valid SBT holder can claim
- User balance increases by 100 tokens
- `hasClaimed` mapping updated
- `AirdropClaimed` event emitted
- Contract balance decreases
- `CLAIM_AMOUNT` constant verified

**5. Airdrop Claim - Edge Cases** (7):
- User without SBT cannot claim
- Double-claim reverts
- Multiple users can each claim once
- Independent claim status tracking
- Insufficient contract balance handled
- Exact `CLAIM_AMOUNT` available works
- User with multiple SBTs claims only once

**6. Reentrancy Protection Tests** (2):
- `nonReentrant` modifier verified (state updated before external call)
- Checks-Effects-Interactions pattern confirmed

**7. Access Control Tests** (5):
- Only owner can mint (`onlyOwner` enforced)
- Ownership transfer works
- `owner()` returns correct address
- Non-owner cannot transfer ownership
- New owner verified after transfer

**8. Integration Tests** (3):
- Full flow: deploy → mint SBT → claim airdrop
- Multiple users complete flow
- Token metadata persistence

**9. Edge Case Boundary Tests** (6):
- Token ID 0 handled correctly
- Empty string tokenURI
- Very long tokenURI (500+ chars)
- Balances after multiple operations
- ERC721 `supportsInterface`
- ERC20 decimals (18)

**Why Critical?**:
- **Immutability**: Once deployed, contracts can't be changed (bugs are permanent)
- **Funds at Risk**: Contract holds airdrop tokens (if bug allows drain, total loss)
- **Trust**: Users must trust contract code (auditing tests builds confidence)
- **Cost**: Redeployment costs gas and requires migrating all data

**Q17: What happens if a user tries to transfer their SBT anyway (e.g., via a smart contract or custom transaction)?**

A: **ALL transfer paths are blocked**:

```solidity
function _update(address to, uint256 tokenId, address auth) 
    internal override returns (address) 
{
    address from = _ownerOf(tokenId);
    if (from != address(0) && to != address(0)) {
        revert("SBT: Soulbound tokens cannot be transferred");
    }
    return super._update(to, tokenId, auth);
}
```

**ERC-721 Transfer Functions** (all call `_update` internally):
- `transferFrom(from, to, tokenId)`
- `safeTransferFrom(from, to, tokenId)`
- `safeTransferFrom(from, to, tokenId, data)`

**Attack Attempts** (All Fail):

1. **Direct Call**: `sbt.transferFrom(alice, bob, tokenId)`
   - ❌ Reverts at `_update()` check

2. **Via Approval**: 
   - `sbt.approve(marketplace, tokenId)` → ❌ Reverts (approve overridden)
   - Even if approve worked, `marketplace.transfer()` → ❌ Reverts at `_update()`

3. **Via Custom Contract**:
   - Attacker's contract calls `sbt.transferFrom()`
   - ❌ Same revert (source doesn't matter)

4. **Low-Level Call**:
   - Attacker encodes `transferFrom()` calldata manually
   - ❌ Still routes to `_update()`, same revert

**Only Allowed Paths**:
- Minting: `from == address(0)` → allowed
- Burning: `to == address(0)` → allowed
- Transfer: `from != 0 && to != 0` → ALWAYS reverts

---

### System Limitations & Improvements

**Q18: What are the limitations of in-memory rate limiting, and how would you fix it for production?**

A: **Current Limitations**:

1. **Per-Instance Counters**: Each serverless Lambda has separate Map → user can bypass by hitting different instances
2. **No Persistence**: Counters reset on server restart/redeploy → attacker can wait for deployment
3. **No Distribution**: Multi-server setups can't share state

**Production Fix**: Redis with sliding window

```typescript
// Current (in-memory):
const store = new Map<string, timestamp[]>();

// Redis (distributed):
import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL);

async function checkRateLimit(key: string, limit: number, window: number) {
  const now = Date.now();
  const windowStart = now - window;
  
  // Remove old entries
  await redis.zremrangebyscore(key, 0, windowStart);
  
  // Count remaining
  const count = await redis.zcard(key);
  if (count >= limit) return false;
  
  // Add new entry with TTL
  await redis.zadd(key, now, `${now}-${Math.random()}`);
  await redis.expire(key, Math.ceil(window / 1000));
  
  return true;
}
```

**Benefits**:
- Shared across all instances (Vercel, AWS Lambda, etc.)
- Persists across deployments
- Atomic operations (no race conditions)
- Built-in TTL (auto-cleanup)

**Cost**: ~$5-10/month (Redis Labs free tier: 30MB)

**Q19: The admin dashboard is hidden behind a feature flag. Why, and what security considerations apply?**

A: **Why Hidden on `main`**:
- Assignment submission required clean, focused submission branch
- Admin features are extra credit, not core requirements
- Middleware (`src/middleware.ts`) returns 404 for `/admin/*` unless `NEXT_PUBLIC_ENABLE_ADMIN=true`

**Security Considerations**:

1. **Authentication**: Admin routes use separate nonce+signature flow with wallet address check
   - Only `ADMIN_WALLET_ADDRESS` can access dashboard
   - No password-based auth (wallet signature proves identity)

2. **Read-Only**: Admin routes only READ data
   - No write operations (can't mint SBTs or modify contracts)
   - No sensitive operations (just analytics queries)

3. **Public Data**: All data shown is already public
   - Blockchain data (SBT mints, airdrop claims) → public on Snowtrace
   - Verification attempts → could be sensitive but anonymized in current implementation

4. **Feature Flag Risk**: Environment variable can be accidentally set to `"true"` in production
   - **Mitigation**: Separate admin deployment or VPN-gated access for production

**Production Improvements**:
- Role-based access control (multiple admin addresses)
- Audit logging (who accessed dashboard when)
- VPN or IP whitelist (only company network can access)
- Two-factor authentication (wallet signature + TOTP)

**Q20: How would a sophisticated attacker try to bypass the liveness check, and why would it fail?**

A: **Attack Vectors**:

**1. Replay Attack** (Pre-recorded Video):
- Attacker records real human completing liveness check
- Attacker replays video for multiple wallets
- **Why Fails**: Each session has unique challenge-response checks
- AWS detects the mismatch

**2. Deepfake Attack** (AI-Generated):
- Attacker uses AI to generate synthetic human face
- Attacker animates face to match challenges
- **Why Fails**: AWS Rekognition uses challenge-response checks and does not publish exact detection methods

**3. 3D Mask Attack** (Physical Spoof):
- Attacker creates silicone mask of real human
- Wears mask during liveness check
- **Why Fails**: AWS detects various spoofing indicators in its liveness detection system

**4. Screen Spoof** (Video on Phone):
- Attacker plays video of real human on phone screen
- Points phone at camera
- **Why Fails**: AWS detects screen artifacts and lack of 3D depth

**5. Proxy Attack** (Real Human Hired):
- Attacker hires someone to complete liveness check for their wallet
- Proxy's face is verified instead
- **This Works**: Liveness proves proxy is human, mints SBT to attacker's wallet
- **Not a System Bug**: The liveness check confirms a real person was present for that session, but does NOT enforce one-person-one-wallet

**Known Limitation**: The current system does NOT prevent the same person from verifying multiple wallets (no face de-duplication across wallets). AWS Face Liveness only proves a live person was present for that session. The SBT means "a liveness check passed for this wallet", not "one person = one wallet".

**Future Mitigations**:
- Face search against a collection to detect duplicates
- KYC integration for identity verification
- Economic barriers (staking requirement) or reputation systems

---

### Project Management & Learning

**Q21: What was the biggest technical challenge, and how did you solve it?**

A: **Challenge**: Liveness check failing on localhost with "Stream idle timeoutExceeded"

**Investigation**:
1. Worked fine on Vercel, only failed locally
2. Console showed ValidationException from AWS
3. Suspected network latency or package version issue

**Diagnosis**:
- Tested locally with slower/unstable internet vs Vercel's stable connection
- Video is streamed directly from the browser to AWS
- Likely causes: slow local network, possibly React Strict Mode double-mounting (unproven)

**Solution**:
- Used `MOCK_AWS_VERIFICATION=true` for local development
- Tested on Vercel where it worked reliably
- Documented as local-only issue

**Lesson**: Not all issues need immediate fixes. Sometimes documenting and working around is sufficient for a student project.

**Q22: If you had 2 more weeks, what would you prioritize?**

A: **Week 1 Priority**: Production Hardening
1. Review local liveness behavior on slow networks (optional Strict Mode test)
2. Redis rate limiting (replace in-memory)
3. Add CSP headers
4. Sentry error tracking integration
5. Verifier wallet balance monitoring

**Week 2 Priority**: E2E Testing & Polish
1. Playwright test suite (10-15 critical path tests)
2. CI/CD pipeline (GitHub Actions: test + deploy)
3. IPFS metadata with images
4. Mobile responsive design fixes
5. Video demo recording for submission

**Why These**:
- **Hardening**: Makes project production-ready, showcases professional practices
- **Testing**: Proves reliability, catches regressions
- **Reasoning**: Both demonstrate maturity beyond "it works on my machine"

**Q23: What design decisions would you change if starting over?**

A: **Improvements**:

1. **Use Role-Based Access Control** (OpenZeppelin AccessControl instead of Ownable)
   - Multiple minter addresses instead of single owner
   - More flexible for production

2. **Implement EIP-2771 Meta-Transactions** for gasless claiming
   - Better UX: Users don't need AVAX for gas
   - Verifier wallet pays gas for both mint AND claim

3. **Use Chainlink Oracle** for AWS verification proof
   - Decentralized verification instead of trusting backend
   - More expensive and complex, but trustless

4. **Store Metadata on IPFS from Day 1**
   - Richer SBT content (images, attributes)
   - Accept higher gas costs for better user experience

5. **Implement Tiered Airdrop** (claim amount based on confidence score)
   - 90-94% confidence → 50 ATT
   - 95-97% confidence → 100 ATT
   - 98-100% confidence → 150 ATT
   - Rewards higher-quality verifications

**What Wouldn't Change**:
- Signature-based auth (simple, effective)
- Soulbound token design (core requirement)
- Avalanche Fuji (good for testing)
- Next.js + wagmi stack (excellent DX)

**Q24: How does this project demonstrate understanding of blockchain principles?**

A: **Core Principles Demonstrated**:

1. **Immutability**: 
   - Smart contracts can't be changed after deployment
   - Tested thoroughly (47 tests) before deployment

2. **Decentralization**:
   - SBTs live on-chain (not in our database)
   - Anyone can verify ownership via blockchain explorer
   - No central authority can revoke SBTs (currently—could add with burn function)

3. **Trustlessness**:
   - Airdrop contract enforces rules automatically (no admin needed)
   - hasClaimed mapping prevents cheating (trustless double-claim prevention)
   - ReentrancyGuard protects against malicious contracts

4. **Transparency**:
   - All code is open source
   - All transactions are public on Snowtrace
   - Contract logic is verifiable (ABI + source code)

5. **Cryptographic Security**:
   - Private keys never leave wallets
   - Signatures prove ownership without exposing keys
   - Non-transferability enforced by math (reverts), not trust

6. **Token Standards**:
   - ERC-721 compliance (except transfers)
   - ERC-20 compliance for airdrop
   - Following established patterns enables ecosystem integration

---

### Future Work & Scaling

**Q25: How would you scale this to 1 million users?**

A: **Technical Scaling**:

**Backend** (API Routes):
- Move from Vercel serverless to long-running servers (AWS ECS, Railway)
- Redis for rate limiting + session storage
- PostgreSQL for analytics (track verification attempts, failures)
- Queue system for SBT minting (BullMQ + Redis)
  - Decouple verification from minting (mint async in background)
  - Prevents blocking API response on blockchain transaction

**Blockchain**:
- Deploy to Avalanche C-Chain mainnet (higher capacity than Fuji)
- Batch mint SBTs (mint 10-50 in one transaction if possible)
- Use EIP-2771 relayer (Gelato, OpenZeppelin Defender) for gasless claims
- Monitor gas prices, mint during low-traffic periods

**AWS**:
- Upgrade to Rekognition enterprise tier (higher rate limits)
- Multi-region deployment (us-east-1 + eu-west-1)
- CloudFront CDN for FaceLivenessDetector assets
- Kinesis for real-time liveness result streaming

**Database** (New Component):
- Store verification attempts (address, timestamp, confidence, result)
- Track SBT mint status (pending, minted, failed)
- Admin dashboard queries (don't query blockchain for every stat)

**Cost Estimates** (1M users, rough estimates not measured):
- AWS Rekognition: Significant cost (1M verifications)
- Blockchain gas: Variable (1M mints, depends on network and gas prices)
- Redis: Depends on plan and usage
- PostgreSQL: $100/month (AWS RDS)
- Servers: $200/month (2x AWS EC2 t3.large)
- **Total**: ~$16,000-20,000 one-time + $350/month ongoing

**Q26: What legal/ethical considerations apply to storing face data?**

A: **Key Regulations**:

1. **GDPR** (EU): Face data is "biometric data" (special category)
   - Requires explicit consent
   - Must provide data deletion (right to be forgotten)
   - Must disclose data processor (AWS)

2. **CCPA** (California): Similar to GDPR
   - Right to know what data is collected
   - Right to deletion

3. **BIPA** (Illinois Biometric Information Privacy Act): Strictest in US
   - Written consent required before collection
   - Cannot sell biometric data
   - Must publish data retention policy

**Our Implementation**:
- **Good**: This app configures no S3 output or audit images in the AWS Face Liveness setup
- **Bad**: No explicit consent flow (would need checkbox + legal text)
- **Bad**: No privacy policy published
- **Bad**: No data deletion mechanism (SBTs are permanent)
- **Note**: Check the AWS Rekognition documentation for their data retention policies

**Production Requirements**:
1. Consent modal before liveness check
2. Privacy policy explaining AWS processing
3. Option to revoke SBT (burn function)
4. Data Processing Agreement with AWS
5. Geographic restrictions (don't offer in Illinois without BIPA compliance)

**Ethical Questions**:
- **Is anonymous liveness ethical?** (We don't store identity, just prove uniqueness)
- **What if government demands face data?** (We don't have it—AWS might)
- **What about vulnerable populations?** (Disabled users might struggle with liveness challenges)
- **Is preventing Sybils worth biometric surveillance?** (Trade-off: fairness vs. privacy)

---

### Comparison & Alternatives

**Q27: How does this compare to other Sybil-resistance mechanisms (Proof of Humanity, Gitcoin Passport, Worldcoin)?**

A: **Comparison Table**:

| Project | Mechanism | Pros | Cons |
|---------|-----------|------|------|
| **Human Gate** (this) | AWS Face Liveness → SBT | Fast (~1 min), automated, privacy-preserving | Requires AWS account, not fully decentralized |
| **Proof of Humanity** | Video vouching + dispute system | Fully on-chain, community-driven | Slow (days), requires social graph, disputes |
| **Gitcoin Passport** | Aggregate identity signals (GitHub, Twitter, etc.) | No biometrics, existing credentials | Gameable (fake GitHub accounts), privacy concerns |
| **Worldcoin** | Iris scan with Orb hardware | Highest accuracy, 100% unique | Requires physical Orb, centralized, invasive |

**Our Niche**:
- **Better than Proof of Humanity**: Faster, no human vouching needed
- **Better than Gitcoin Passport**: Harder to fake (biometric vs. social)
- **Better than Worldcoin**: No specialized hardware, more accessible
- **Trade-offs**: Each system has different accuracy, privacy, and decentralization characteristics
- **Worse than Proof of Humanity**: Less community governance

**Q28: Could you use this SBT mechanism for voting, not just airdrops?**

A: **Yes**, with modifications:

**Current Design** (Airdrop):
```solidity
require(sbtContract.balanceOf(msg.sender) > 0, "Must own SBT");
```

**Voting Adaptation**:
```solidity
contract Voting {
    IERC721 public sbtContract;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    
    function vote(uint256 proposalId, bool support) external {
        require(sbtContract.balanceOf(msg.sender) > 0, "Must own SBT");
        require(!hasVoted[proposalId][msg.sender], "Already voted");
        
        hasVoted[proposalId][msg.sender] = true;
        // ... record vote
    }
}
```

**Additional Considerations**:

1. **Vote Weight**: Should each human get equal weight?
   - Current: 1 SBT = 1 vote
   - Alternative: Weight by confidence score (95% confidence = 0.95 votes)

2. **SBT Expiry**: Should old SBTs allow voting?
   - Current: SBTs never expire
   - Alternative: Add `verifiedAt` timestamp, only SBTs <1 year old can vote

3. **Anonymity**: Can voters remain anonymous?
   - Current: Vote is linked to wallet address (pseudonymous)
   - Alternative: Use zero-knowledge proofs (zk-SNARKs) for private voting

4. **Sybil Attack on SBT Issuance**: What if verifier wallet is compromised?
   - Risk: Attacker mints 1000 fake SBTs → controls vote
   - Mitigation: Multi-sig verifier wallet (requires 3/5 approval to mint)

**Real-World Use Cases**:
- DAO governance (one human = one vote)
- Quadratic voting (need SBT to participate)
- Prediction markets (prevent wash trading)
- UBI distribution (one human = one payment)

---

### Debugging & Development

**Q29: You said liveness worked in production but failed locally. How did you debug this?**

A: **Two Separate Issues**:

**Issue 1: Retry Failures (Live Deployment)**
1. **Symptom**: Users experienced HTTP 429 errors when retrying after a failed verification attempt
2. **Discovery**: Found via browser DevTools Console and Network tab showing 429 responses from `/api/liveness-session`
3. **Root Cause**: Rate limit bucket was configured for 3 requests per wallet per minute, but each verification attempt uses 2 requests (session creation + result fetch). Users could only complete 1.5 attempts before hitting the limit.
4. **Fix**: Raised limits to 10 requests per wallet and 20 per IP in commit cf2cbb7

**Issue 2: Local Timeout (Development Only)**
1. **Symptom**: 
   - `npm run dev` on localhost → liveness fails with timeout
   - Deployed to Vercel → liveness works perfectly
   - Browser console: `state: "SERVER_ERROR"`, `errorName: "ValidationException"`, `errorMessage: "Stream idle timeoutExceeded"`

2. **Hypothesis Testing**:
   - Network latency: localhost to AWS us-east-1 is slower than Vercel's connection
   - Video is streamed directly from browser to AWS
   - Possibly React Strict Mode double-mounting in development (unproven)

3. **Solution**:
   - Workaround: Use `MOCK_AWS_VERIFICATION=true` for local dev
   - Test on Vercel deployment where it works reliably
   - Documented as local-only issue (Section 14.3)

**Lesson**: Not all bugs need immediate fixes. Understanding root cause + workaround + documentation = sufficient for student project.

**Q30: What would you tell a junior developer who wants to understand this codebase?**

A: **Learning Path**:

**Week 1: Frontend Basics**
1. Start with `src/app/page.tsx`: Main UI, wallet connection
2. Read `src/components/ClaimAirdrop.tsx`: Simple component, understand wagmi hooks
3. Read `src/hooks/useHumanGate.ts`: How smart contract calls work
4. Run app locally: `npm run dev`, connect wallet, explore UI

**Week 2: Smart Contracts**
1. Read `contracts/Airdrop.sol`: Simpler contract, clear logic
2. Read `contracts/ProofOfHumanSBT.sol`: Understand Soulbound mechanism
3. Read `test/HumanGate.test.ts`: See how contracts are tested
4. Deploy to testnet: `npx hardhat run scripts/deploy.ts --network fuji`

**Week 3: Backend & Auth**
1. Read `src/lib/auth.ts`: Nonce + signature flow
2. Read `src/app/api/nonce/route.ts`: How API routes work
3. Read `src/lib/rateLimit.ts`: Rate limiting logic
4. Test API: `curl -X POST http://localhost:3000/api/nonce -d '{"address":"0x..."}'`

**Week 4: AWS Integration**
1. Read `src/components/LivenessCheck.tsx`: Most complex component
2. Read `src/app/api/liveness-session/route.ts`: AWS SDK usage
3. Read `src/lib/verifierWallet.ts`: How backend mints SBTs
4. Set up AWS account (or use mock mode)

**Key Files to Understand** (in order):
1. `contracts/Airdrop.sol` (150 lines, simplest)
2. `src/hooks/useHumanGate.ts` (100 lines, core logic)
3. `src/lib/auth.ts` (150 lines, crypto)
4. `src/components/LivenessCheck.tsx` (600 lines, most complex)

**Architecture Diagram**: Draw boxes for:
- Browser → Next.js API → AWS → Blockchain
- Follow one verification flow from start to finish

**Don't Start With**:
- Admin dashboard (extra feature, not core)
- Test files (easier to understand after you know what they're testing)
- Deployment scripts (run them, but don't need to understand internals)

---

## 17. Glossary

**SBT (Soulbound Token)**: A non-transferable NFT permanently bound to a wallet address. Inspired by World of Warcraft's "soulbound" items that can't be traded. Used for representing achievements, credentials, or identity proofs.

**ERC-721**: Ethereum Request for Comment #721, the standard for Non-Fungible Tokens (NFTs). Defines functions like `balanceOf()`, `ownerOf()`, `transferFrom()`. Each token has unique ID.

**ERC-20**: Standard for fungible (interchangeable) tokens. Defines functions like `transfer()`, `approve()`, `balanceOf()`. Each token is identical (like currency).

**Sybil Attack**: Attack where one entity creates many fake identities to gain unfair advantage. Named after the book/movie "Sybil" about a woman with multiple personality disorder.

**Face Liveness Detection**: AI technique that determines if a face in front of a camera belongs to a live, physically present human (not a photo, video, mask, or deepfake). AWS Face Liveness uses challenge-response checks and does not publish its exact detection internals.

**Nonce**: "Number used once" - a cryptographic value used to prevent replay attacks. In our system: 32 random bytes represented as a 64-character hex string that can only be used for one signature.

**RPC (Remote Procedure Call)**: Interface for communicating with blockchain nodes. Our app uses Avalanche Fuji RPC to read/write blockchain data.

**wagmi**: React Hooks library for Ethereum. Provides `useAccount()`, `useReadContract()`, `useWriteContract()`, etc. Successor to web3-react.

**viem**: TypeScript library for Ethereum, successor to ethers.js. Provides low-level functions for encoding/decoding data, signing transactions, calling contracts. Optimized for type safety and tree-shaking.

**RainbowKit**: Wallet connection UI library built on wagmi. Provides the "Connect Wallet" button modal with support for 100+ wallets (MetaMask, WalletConnect, Coinbase, etc).

**Cognito Identity Pool**: AWS service that provides temporary AWS credentials to browser clients. Enables direct client-to-AWS communication without exposing permanent credentials.

**IAM (Identity and Access Management)**: AWS permission system. Defines who (identity) can do what (actions) on which resources. Uses policies attached to users, roles, or groups.

**Mainnet**: Production blockchain network with real value. Opposite of testnet.

**Testnet**: Testing blockchain network with no real value. Fuji (Avalanche), Sepolia (Ethereum), Mumbai (Polygon). Funds obtained from faucets.

**Gas**: Fee paid to execute transactions on blockchain. Measured in gas units, priced in native token (AVAX for Avalanche). Higher gas = faster confirmation.

**Signer**: Entity that can sign transactions. In web3, usually a wallet (MetaMask) or private key (backend verifier wallet).

**ABI (Application Binary Interface)**: JSON description of smart contract's functions and events. Required to encode/decode calls to the contract. Generated by Hardhat compiler.

**Snowtrace**: Blockchain explorer for Avalanche (fork of Etherscan). Shows transactions, contracts, token transfers, etc. https://testnet.snowtrace.io for Fuji.

**ReentrancyGuard**: OpenZeppelin security pattern that prevents reentrancy attacks. Uses a lock flag to ensure function can't be called again while it's still executing.

**Ownable**: OpenZeppelin contract that provides owner-only access control. Owner set in constructor, can be transferred via `transferOwnership()`.

**Immutable**: Solidity keyword indicating variable can only be set once (in constructor) and never changed. Gas-efficient (stored in bytecode, not storage).

**Modifier**: Solidity function wrapper that adds preconditions. Example: `onlyOwner` checks caller is owner before executing function.

**Event**: Solidity logging mechanism. Emitted data is stored in transaction logs (not state), cheaper than storage. Used for off-chain indexing.

**Mapping**: Solidity data structure similar to hash map or dictionary. `mapping(address => bool)` maps addresses to booleans. Only way to iterate is to track keys separately.

**Require**: Solidity error-checking statement. `require(condition, "error message")` reverts transaction if condition false. Gas refunded for unused gas.

**Revert**: Undo all state changes and return error. Can be explicit (`revert("message")`) or implicit (failed `require()`, arithmetic error, etc).

**Zero Address**: `0x0000000000000000000000000000000000000000` - special address representing "null" or "burn". Used in ERC-721 for minting/burning.

**Signature**: Cryptographic proof that message was signed by private key holder. Consists of r, s, v values (65 bytes). Verifiable using public key or address.

**SIWE (Sign-In With Ethereum)**: Standard for signature-based authentication. Message format: domain, address, nonce, timestamp. EIP-4361 specification. This project uses a SIWE-inspired format.

**Proof of Humanity**: Alternative Sybil-resistance project using video verification + vouching system. Fully on-chain. Created by Kleros team.

**UBI (Universal Basic Income)**: Concept of giving every human regular unconditional payment. Requires Sybil-resistance to prevent one person claiming multiple times.

**Quadratic Voting**: Voting system where vote cost increases quadratically (1 vote = 1 token, 2 votes = 4 tokens, etc). Requires Sybil-resistance to prevent vote splitting.

**Meta-Transaction (EIP-2771)**: Transaction where user signs, but relayer pays gas. Enables gasless user experience. Used by OpenZeppelin Defender, Gelato, Biconomy.

**Cold Start**: Serverless computing term for delay when function hasn't been called recently. Lambda needs to boot up (~500ms-2s). Opposite: warm start (<100ms).

**Rate Limiting**: Security technique to limit requests per time window. Prevents DoS, brute force, spam. Sliding window algorithm is more accurate than fixed window.

**IPFS (InterPlanetary File System)**: Decentralized storage network. Content-addressed (hash-based URLs). Used for NFT metadata, images. Pinning services: Pinata, NFT.Storage.

**CSP (Content-Security-Policy)**: HTTP header that restricts what resources browser can load. Prevents XSS attacks. Example: `default-src 'self'` only allows same-origin scripts.

---

## Conclusion

This README provides a complete reference for understanding the Human Gate project. For viva preparation, focus on:
1. Explaining the Sybil attack problem and our solution (Sections 1, 5)
2. Smart contract security mechanisms (Section 6, Q4, Q5, Q15)
3. Backend authentication flow (Section 7, 8.1, 8.2, Q6)
4. AWS integration architecture (Section 4, 8.4, Q11)
5. Known limitations and production improvements (Section 14, 15)

**Key Documentation Files in Repo**:
- This `README.md` → Comprehensive technical reference
- `.env.example` → Environment variable template
- `test/HumanGate.test.ts` → Smart contract test suite (47 tests)
- `contracts/*.sol` → Fully commented smart contract source

**Live Demo**: [https://sybil-zero.vercel.app](https://sybil-zero.vercel.app)  
**Repository**: [https://github.com/HanzalaMalik543/Sybil-Zero](https://github.com/HanzalaMalik543/Sybil-Zero)  
**Contracts on Snowtrace**: [ProofOfHumanSBT](https://testnet.snowtrace.io/address/0xd318b2a1c51b5B3ec4fe9E91Acc8f001877d98f0) | [Airdrop](https://testnet.snowtrace.io/address/0x3816AD33284635daEeE9A461aa9f1369fA2F492F)

For questions or clarifications, refer to the inline code comments, commit history, or the diagnostic documents in the repository.
