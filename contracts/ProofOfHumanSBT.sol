// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract ProofOfHumanSBT is ERC721, ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;

    event SBTMinted(address indexed recipient, uint256 indexed tokenId, string metadataURI);

    constructor() ERC721("ProofOfHuman", "POH") Ownable(msg.sender) {}

    // Task 2.3: Implement minting functionality with metadata support
    function safeMint(address to, string memory uri) public onlyOwner {
        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        emit SBTMinted(to, tokenId, uri);
    }

    // Task 2.2: Override _update() function to prevent all transfers after initial minting
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal virtual override returns (address) {
        address from = _ownerOf(tokenId);
        // Allow minting (from == address(0)) and burning (to == address(0))
        // Revert when both from and to addresses are non-zero (transfer attempt)
        if (from != address(0) && to != address(0)) {
            revert("SBT: Soulbound tokens cannot be transferred");
        }
        return super._update(to, tokenId, auth);
    }

    // Task 2.2: Override approve() function to revert all approval attempts
    function approve(address, uint256) public virtual override(ERC721, IERC721) {
        revert("SBT: Soulbound tokens cannot be approved");
    }

    // Task 2.2: Override setApprovalForAll() function to revert all operator approvals
    function setApprovalForAll(address, bool) public virtual override(ERC721, IERC721) {
        revert("SBT: Soulbound tokens cannot be approved");
    }

    // Task 2.4: Override tokenURI() to resolve ERC721 and ERC721URIStorage conflict
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    // Task 2.4: Override supportsInterface() to resolve ERC721 and ERC721URIStorage conflict
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
