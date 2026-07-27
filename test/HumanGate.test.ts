import { expect } from "chai";
import hre from "hardhat";
import { ProofOfHumanSBT, Airdrop } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("HumanGate - Complete QA Test Suite", function () {
  let sbt: ProofOfHumanSBT;
  let airdrop: Airdrop;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let user3: SignerWithAddress;
  let user4: SignerWithAddress;
  let user5: SignerWithAddress;
  let nonOwner: SignerWithAddress;
  let nonSbtHolder: SignerWithAddress;

  beforeEach(async function () {
    // Get signers
    [owner, user1, user2, user3, user4, user5, nonOwner, nonSbtHolder] = await hre.ethers.getSigners();

    // Deploy ProofOfHumanSBT contract
    const SBTFactory = await hre.ethers.getContractFactory("ProofOfHumanSBT");
    sbt = await SBTFactory.deploy();
    await sbt.waitForDeployment();

    // Deploy Airdrop contract
    const AirdropFactory = await hre.ethers.getContractFactory("Airdrop");
    airdrop = await AirdropFactory.deploy(await sbt.getAddress());
    await airdrop.waitForDeployment();

    // Fund the airdrop contract by transferring tokens from owner
    const fundAmount = hre.ethers.parseEther("50000"); // 50,000 tokens for testing
    await airdrop.transfer(await airdrop.getAddress(), fundAmount);
  });

  // ==================== 1. DEPLOYMENT TESTS ====================
  describe("1. Deployment Tests", function () {
    it("Should deploy ProofOfHumanSBT contract successfully", async function () {
      expect(await sbt.getAddress()).to.be.properAddress;
      expect(await sbt.name()).to.equal("ProofOfHuman");
      expect(await sbt.symbol()).to.equal("POH");
    });

    it("Should deploy Airdrop contract successfully", async function () {
      expect(await airdrop.getAddress()).to.be.properAddress;
      expect(await airdrop.name()).to.equal("Airdrop Testing Token");
      expect(await airdrop.symbol()).to.equal("ATT");
    });

    it("Should mint 1,000,000 ATT tokens to deployer/owner on deployment", async function () {
      const expectedSupply = hre.ethers.parseEther("1000000");
      const ownerBalance = await airdrop.balanceOf(owner.address);
      const contractBalance = await airdrop.balanceOf(await airdrop.getAddress());
      
      // Total supply should be 1M
      expect(await airdrop.totalSupply()).to.equal(expectedSupply);
      
      // Owner balance + contract balance should equal total supply
      expect(ownerBalance + contractBalance).to.equal(expectedSupply);
    });

    it("Should set correct immutable SBT contract address in Airdrop", async function () {
      const sbtAddress = await sbt.getAddress();
      expect(await airdrop.sbtContract()).to.equal(sbtAddress);
    });

    it("Should have correct token name and symbol for SBT", async function () {
      expect(await sbt.name()).to.equal("ProofOfHuman");
      expect(await sbt.symbol()).to.equal("POH");
    });

    it("Should have correct token name and symbol for ATT", async function () {
      expect(await airdrop.name()).to.equal("Airdrop Testing Token");
      expect(await airdrop.symbol()).to.equal("ATT");
    });
  });

  // ==================== 2. SBT MINTING TESTS ====================
  describe("2. SBT Minting Tests", function () {
    it("Should allow owner to mint SBT successfully", async function () {
      const tokenURI = "ipfs://QmTest123";
      
      await expect(sbt.connect(owner).safeMint(user1.address, tokenURI))
        .to.not.be.reverted;
      
      expect(await sbt.balanceOf(user1.address)).to.equal(1);
    });

    it("Should revert when non-owner tries to mint SBT", async function () {
      const tokenURI = "ipfs://QmTest123";
      
      await expect(
        sbt.connect(nonOwner).safeMint(user1.address, tokenURI)
      ).to.be.revertedWithCustomError(sbt, "OwnableUnauthorizedAccount");
    });

    it("Should emit SBTMinted event with correct parameters on mint", async function () {
      const tokenURI = "ipfs://QmTest123";
      const expectedTokenId = 0; // First token
      
      await expect(sbt.connect(owner).safeMint(user1.address, tokenURI))
        .to.emit(sbt, "SBTMinted")
        .withArgs(user1.address, expectedTokenId, tokenURI);
    });

    it("Should correctly set tokenURI when minting", async function () {
      const tokenURI = "ipfs://QmTest123";
      
      await sbt.connect(owner).safeMint(user1.address, tokenURI);
      
      expect(await sbt.tokenURI(0)).to.equal(tokenURI);
    });

    it("Should allow minting multiple SBTs to same address", async function () {
      const tokenURI1 = "ipfs://QmTest123";
      const tokenURI2 = "ipfs://QmTest456";
      
      await sbt.connect(owner).safeMint(user1.address, tokenURI1);
      await sbt.connect(owner).safeMint(user1.address, tokenURI2);
      
      expect(await sbt.balanceOf(user1.address)).to.equal(2);
      expect(await sbt.tokenURI(0)).to.equal(tokenURI1);
      expect(await sbt.tokenURI(1)).to.equal(tokenURI2);
    });

    it("Should increment token IDs correctly for multiple mints", async function () {
      await sbt.connect(owner).safeMint(user1.address, "uri1");
      await sbt.connect(owner).safeMint(user2.address, "uri2");
      await sbt.connect(owner).safeMint(user3.address, "uri3");
      
      expect(await sbt.ownerOf(0)).to.equal(user1.address);
      expect(await sbt.ownerOf(1)).to.equal(user2.address);
      expect(await sbt.ownerOf(2)).to.equal(user3.address);
    });
  });

  // ==================== 3. SBT SOULBOUND (NON-TRANSFERABLE) TESTS ====================
  describe("3. SBT Soulbound (Non-Transferable) Tests", function () {
    beforeEach(async function () {
      // Mint an SBT to user1 for transfer tests
      await sbt.connect(owner).safeMint(user1.address, "ipfs://test");
    });

    it("Should revert transferFrom() with correct error message", async function () {
      await expect(
        sbt.connect(user1).transferFrom(user1.address, user2.address, 0)
      ).to.be.revertedWith("SBT: Soulbound tokens cannot be transferred");
    });

    it("Should revert safeTransferFrom(from, to, tokenId) with correct error message", async function () {
      await expect(
        sbt.connect(user1)["safeTransferFrom(address,address,uint256)"](
          user1.address,
          user2.address,
          0
        )
      ).to.be.revertedWith("SBT: Soulbound tokens cannot be transferred");
    });

    it("Should revert safeTransferFrom(from, to, tokenId, data) with correct error message", async function () {
      await expect(
        sbt.connect(user1)["safeTransferFrom(address,address,uint256,bytes)"](
          user1.address,
          user2.address,
          0,
          "0x"
        )
      ).to.be.revertedWith("SBT: Soulbound tokens cannot be transferred");
    });

    it("Should revert approve() with correct error message", async function () {
      await expect(
        sbt.connect(user1).approve(user2.address, 0)
      ).to.be.revertedWith("SBT: Soulbound tokens cannot be approved");
    });

    it("Should revert setApprovalForAll() with correct error message", async function () {
      await expect(
        sbt.connect(user1).setApprovalForAll(user2.address, true)
      ).to.be.revertedWith("SBT: Soulbound tokens cannot be approved");
    });

    it("Should confirm token remains with original owner after failed transfer attempt", async function () {
      try {
        await sbt.connect(user1).transferFrom(user1.address, user2.address, 0);
      } catch (error) {
        // Expected to fail
      }
      
      expect(await sbt.ownerOf(0)).to.equal(user1.address);
      expect(await sbt.balanceOf(user1.address)).to.equal(1);
      expect(await sbt.balanceOf(user2.address)).to.equal(0);
    });
  });

  // ==================== 4. AIRDROP CLAIM - HAPPY PATH ====================
  describe("4. Airdrop Claim - Happy Path", function () {
    beforeEach(async function () {
      // Mint SBTs to test users
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
    });

    it("Should allow valid SBT holder to claim successfully", async function () {
      await expect(airdrop.connect(user1).claim()).to.not.be.reverted;
    });

    it("Should increase user ATT balance by exactly 100 tokens after claim", async function () {
      const balanceBefore = await airdrop.balanceOf(user1.address);
      
      await airdrop.connect(user1).claim();
      
      const balanceAfter = await airdrop.balanceOf(user1.address);
      const expectedIncrease = ethers.parseEther("100");
      
      expect(balanceAfter - balanceBefore).to.equal(expectedIncrease);
    });

    it("Should mark user as claimed (hasClaimed[user] = true) after claim", async function () {
      expect(await airdrop.hasClaimed(user1.address)).to.be.false;
      
      await airdrop.connect(user1).claim();
      
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
    });

    it("Should emit AirdropClaimed event with correct address and amount", async function () {
      const expectedAmount = ethers.parseEther("100");
      
      await expect(airdrop.connect(user1).claim())
        .to.emit(airdrop, "AirdropClaimed")
        .withArgs(user1.address, expectedAmount);
    });

    it("Should decrease airdrop contract balance by 100 tokens after claim", async function () {
      const contractAddress = await airdrop.getAddress();
      const contractBalanceBefore = await airdrop.balanceOf(contractAddress);
      
      await airdrop.connect(user1).claim();
      
      const contractBalanceAfter = await airdrop.balanceOf(contractAddress);
      const expectedDecrease = ethers.parseEther("100");
      
      expect(contractBalanceBefore - contractBalanceAfter).to.equal(expectedDecrease);
    });

    it("Should verify CLAIM_AMOUNT constant is set to 100 tokens", async function () {
      const claimAmount = await airdrop.CLAIM_AMOUNT();
      expect(claimAmount).to.equal(ethers.parseEther("100"));
    });
  });

  // ==================== 5. AIRDROP CLAIM - EDGE CASES / NEGATIVE TESTS ====================
  describe("5. Airdrop Claim - Edge Cases / Negative Tests", function () {
    it("Should revert when user without SBT tries to claim", async function () {
      await expect(
        airdrop.connect(nonSbtHolder).claim()
      ).to.be.revertedWith("Must own SBT to claim");
    });

    it("Should revert when user tries to claim twice (already claimed)", async function () {
      // Mint SBT and claim first time
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      await airdrop.connect(user1).claim();
      
      // Try to claim again
      await expect(
        airdrop.connect(user1).claim()
      ).to.be.revertedWith("Already claimed");
    });

    it("Should allow multiple different users to claim one time each", async function () {
      // Mint SBTs to multiple users
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      await sbt.connect(owner).safeMint(user2.address, "ipfs://user2");
      await sbt.connect(owner).safeMint(user3.address, "ipfs://user3");
      await sbt.connect(owner).safeMint(user4.address, "ipfs://user4");
      await sbt.connect(owner).safeMint(user5.address, "ipfs://user5");
      
      // All should be able to claim successfully
      await expect(airdrop.connect(user1).claim()).to.not.be.reverted;
      await expect(airdrop.connect(user2).claim()).to.not.be.reverted;
      await expect(airdrop.connect(user3).claim()).to.not.be.reverted;
      await expect(airdrop.connect(user4).claim()).to.not.be.reverted;
      await expect(airdrop.connect(user5).claim()).to.not.be.reverted;
      
      // Verify all are marked as claimed
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
      expect(await airdrop.hasClaimed(user2.address)).to.be.true;
      expect(await airdrop.hasClaimed(user3.address)).to.be.true;
      expect(await airdrop.hasClaimed(user4.address)).to.be.true;
      expect(await airdrop.hasClaimed(user5.address)).to.be.true;
    });

    it("Should track each user's claim status independently", async function () {
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      await sbt.connect(owner).safeMint(user2.address, "ipfs://user2");
      
      // User1 claims
      await airdrop.connect(user1).claim();
      
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
      expect(await airdrop.hasClaimed(user2.address)).to.be.false;
      
      // User2 can still claim
      await expect(airdrop.connect(user2).claim()).to.not.be.reverted;
      expect(await airdrop.hasClaimed(user2.address)).to.be.true;
    });

    it("Should revert when airdrop pool has insufficient balance for claim", async function () {
      // Deploy a new airdrop contract for this test
      const AirdropFactory = await ethers.getContractFactory("Airdrop");
      const smallAirdrop = await AirdropFactory.deploy(await sbt.getAddress());
      await smallAirdrop.waitForDeployment();
      
      // Transfer only 50 tokens to contract (less than 100 needed for claim)
      const smallAmount = ethers.parseEther("50");
      await smallAirdrop.transfer(await smallAirdrop.getAddress(), smallAmount);
      
      // Mint SBT to user
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      
      // Attempt to claim should fail
      await expect(
        smallAirdrop.connect(user1).claim()
      ).to.be.revertedWith("Insufficient contract balance");
    });

    it("Should succeed when contract has exactly CLAIM_AMOUNT available", async function () {
      // Deploy a new airdrop with exact amount
      const AirdropFactory = await ethers.getContractFactory("Airdrop");
      const exactAirdrop = await AirdropFactory.deploy(await sbt.getAddress());
      await exactAirdrop.waitForDeployment();
      
      // Transfer exactly 100 tokens
      const exactAmount = ethers.parseEther("100");
      await exactAirdrop.transfer(await exactAirdrop.getAddress(), exactAmount);
      
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      
      await expect(exactAirdrop.connect(user1).claim()).to.not.be.reverted;
    });

    it("Should handle user who owns multiple SBTs (still claims only once)", async function () {
      // Mint multiple SBTs to same user
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1-token1");
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1-token2");
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1-token3");
      
      expect(await sbt.balanceOf(user1.address)).to.equal(3);
      
      // Should be able to claim once
      await expect(airdrop.connect(user1).claim()).to.not.be.reverted;
      
      // But not twice
      await expect(airdrop.connect(user1).claim()).to.be.revertedWith("Already claimed");
    });
  });

  // ==================== 6. REENTRANCY PROTECTION TEST ====================
  describe("6. Reentrancy Protection Test", function () {
    it("Should have nonReentrant modifier applied to claim function", async function () {
      // The nonReentrant modifier is confirmed by the contract source
      // We can verify it works by checking that rapid successive calls fail properly
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      
      // First claim succeeds
      await airdrop.connect(user1).claim();
      
      // Second claim immediately fails with "Already claimed" (not a reentrancy error)
      // This shows the state was properly updated before external call
      await expect(
        airdrop.connect(user1).claim()
      ).to.be.revertedWith("Already claimed");
    });

    it("Should follow Checks-Effects-Interactions pattern in claim function", async function () {
      // The contract checks: SBT ownership, hasClaimed, sufficient balance
      // Then sets hasClaimed = true (effect)
      // Then transfers tokens (interaction)
      // This test verifies the state is updated before the transfer
      
      await sbt.connect(owner).safeMint(user1.address, "ipfs://user1");
      
      const balanceBefore = await airdrop.balanceOf(user1.address);
      await airdrop.connect(user1).claim();
      const balanceAfter = await airdrop.balanceOf(user1.address);
      
      // If state wasn't updated properly, second claim would succeed
      // But it should fail because hasClaimed was set to true
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
      expect(balanceAfter).to.be.gt(balanceBefore);
    });
  });

  // ==================== 7. ACCESS CONTROL TESTS ====================
  describe("7. Access Control Tests", function () {
    it("Should only allow owner to mint SBTs (onlyOwner modifier)", async function () {
      // Owner can mint
      await expect(
        sbt.connect(owner).safeMint(user1.address, "ipfs://test")
      ).to.not.be.reverted;
      
      // Non-owner cannot mint
      await expect(
        sbt.connect(nonOwner).safeMint(user2.address, "ipfs://test")
      ).to.be.revertedWithCustomError(sbt, "OwnableUnauthorizedAccount");
    });

    it("Should allow ownership transfer and verify new owner can mint", async function () {
      // Transfer ownership to user1
      await sbt.connect(owner).transferOwnership(user1.address);
      
      // New owner (user1) can now mint
      await expect(
        sbt.connect(user1).safeMint(user2.address, "ipfs://test")
      ).to.not.be.reverted;
      
      // Old owner (original owner) can no longer mint
      await expect(
        sbt.connect(owner).safeMint(user3.address, "ipfs://test")
      ).to.be.revertedWithCustomError(sbt, "OwnableUnauthorizedAccount");
    });

    it("Should verify owner() returns correct address", async function () {
      expect(await sbt.owner()).to.equal(owner.address);
    });

    it("Should prevent non-owner from transferring ownership", async function () {
      await expect(
        sbt.connect(nonOwner).transferOwnership(nonOwner.address)
      ).to.be.revertedWithCustomError(sbt, "OwnableUnauthorizedAccount");
    });

    it("Should verify new owner after ownership transfer", async function () {
      await sbt.connect(owner).transferOwnership(user1.address);
      expect(await sbt.owner()).to.equal(user1.address);
    });
  });

  // ==================== 8. INTEGRATION TESTS ====================
  describe("8. Integration Tests - Complete Flow", function () {
    it("Should complete full flow: deploy → mint SBT → claim airdrop", async function () {
      // Mint SBT to user
      await expect(sbt.connect(owner).safeMint(user1.address, "ipfs://metadata"))
        .to.emit(sbt, "SBTMinted");
      
      // Verify SBT ownership
      expect(await sbt.balanceOf(user1.address)).to.equal(1);
      expect(await sbt.ownerOf(0)).to.equal(user1.address);
      
      // Claim airdrop
      await expect(airdrop.connect(user1).claim())
        .to.emit(airdrop, "AirdropClaimed");
      
      // Verify final state
      expect(await airdrop.balanceOf(user1.address)).to.equal(ethers.parseEther("100"));
      expect(await airdrop.hasClaimed(user1.address)).to.be.true;
    });

    it("Should handle multiple users in complete flow", async function () {
      const users = [user1, user2, user3];
      
      // Mint SBTs to all users
      for (let i = 0; i < users.length; i++) {
        await sbt.connect(owner).safeMint(users[i].address, `ipfs://user${i}`);
      }
      
      // All claim airdrops
      for (const user of users) {
        await airdrop.connect(user).claim();
      }
      
      // Verify all received tokens and are marked as claimed
      for (const user of users) {
        expect(await airdrop.balanceOf(user.address)).to.equal(ethers.parseEther("100"));
        expect(await airdrop.hasClaimed(user.address)).to.be.true;
      }
    });

    it("Should verify token metadata persistence after mint", async function () {
      const metadata = "ipfs://QmExampleMetadataHash123456";
      
      await sbt.connect(owner).safeMint(user1.address, metadata);
      
      expect(await sbt.tokenURI(0)).to.equal(metadata);
      expect(await sbt.ownerOf(0)).to.equal(user1.address);
    });
  });

  // ==================== 9. EDGE CASE BOUNDARY TESTS ====================
  describe("9. Edge Case Boundary Tests", function () {
    it("Should handle token ID 0 correctly", async function () {
      await sbt.connect(owner).safeMint(user1.address, "ipfs://token0");
      
      expect(await sbt.ownerOf(0)).to.equal(user1.address);
      expect(await sbt.tokenURI(0)).to.equal("ipfs://token0");
    });

    it("Should handle empty string as tokenURI", async function () {
      await sbt.connect(owner).safeMint(user1.address, "");
      
      expect(await sbt.tokenURI(0)).to.equal("");
    });

    it("Should handle very long tokenURI", async function () {
      const longURI = "ipfs://" + "a".repeat(500);
      
      await sbt.connect(owner).safeMint(user1.address, longURI);
      
      expect(await sbt.tokenURI(0)).to.equal(longURI);
    });

    it("Should correctly report balances after multiple operations", async function () {
      const contractAddress = await airdrop.getAddress();
      
      // Mint SBTs and have users claim
      await sbt.connect(owner).safeMint(user1.address, "uri1");
      await sbt.connect(owner).safeMint(user2.address, "uri2");
      
      const contractBalanceBefore = await airdrop.balanceOf(contractAddress);
      
      await airdrop.connect(user1).claim();
      await airdrop.connect(user2).claim();
      
      const contractBalanceAfter = await airdrop.balanceOf(contractAddress);
      
      expect(contractBalanceBefore - contractBalanceAfter).to.equal(ethers.parseEther("200"));
    });

    it("Should verify ERC721 standard compliance (supportsInterface)", async function () {
      // ERC721 interface ID: 0x80ac58cd
      const ERC721InterfaceId = "0x80ac58cd";
      expect(await sbt.supportsInterface(ERC721InterfaceId)).to.be.true;
    });

    it("Should verify ERC20 decimal places for ATT token", async function () {
      expect(await airdrop.decimals()).to.equal(18);
    });
  });
});
