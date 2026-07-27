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
}
