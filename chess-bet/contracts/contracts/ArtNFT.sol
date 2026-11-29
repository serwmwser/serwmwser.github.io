// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title HiMeet Art NFT
/// @notice NFT из любой картинки или файла. Файл и описание (JSON метаданных) человек сам загружает в IPFS,
///         контракт хранит только ссылку ipfs://... и создателя. Никакого сервера в цепочке нет: картинка не
///         пропадёт, даже если сайт HiMeet недоступен.
///         За создание человек платит mintFee (по умолчанию 1 USDC) на баланс проекта (нужен approve USDC на этот
///         контракт). Роялти ERC-2981 с каждой перепродажи получает создатель NFT (по умолчанию 5%).
///         Владелец проекта может поставить создание на паузу, но не может забрать, изменить или сжечь чужие NFT.
contract ArtNFT is ERC721, ERC2981, Ownable, Pausable {
    using SafeERC20 for IERC20;

    uint96 public constant MAX_ROYALTY_BPS = 1000;      // потолок роялти: 10%
    uint256 public constant MAX_MINT_FEE = 10_000_000;  // потолок платы за создание: 10 USDC
    uint256 private constant MAX_URI = 200;

    IERC20 public immutable usdc;
    uint256 public mintFee = 1_000_000; // 1 USDC
    address public feeRecipient;
    uint96 public royaltyBps;           // роялти для новых NFT
    uint256 public totalSupply;
    string public contractMetadata;     // ссылка на описание коллекции для OpenSea (необязательно)

    mapping(uint256 => string) private uris;
    mapping(uint256 => address) public creatorOf;

    event Minted(uint256 indexed tokenId, address indexed creator, string uri);
    event MintFeeChanged(uint256 fee, address recipient);
    event RoyaltyChanged(uint96 bps);
    event ContractMetadataChanged(string uri);

    constructor(address usdc_, address feeRecipient_, uint96 royaltyBps_, address owner_)
        ERC721("HiMeet Art", "HMART")
        Ownable(owner_)
    {
        require(usdc_ != address(0) && feeRecipient_ != address(0), "zero");
        require(royaltyBps_ <= MAX_ROYALTY_BPS, "royalty");
        usdc = IERC20(usdc_);
        feeRecipient = feeRecipient_;
        royaltyBps = royaltyBps_;
    }

    // ------------------------------------------------------------------ создание
    /// @notice Создать NFT. uri: ссылка на JSON метаданных в IPFS (ipfs://...). Вызывает сам создатель.
    function mint(string calldata uri) external whenNotPaused returns (uint256 tokenId) {
        bytes calldata b = bytes(uri);
        require(b.length > 7 && b.length <= MAX_URI, "uri");
        require(_isIpfs(b), "ipfs");
        if (mintFee > 0) usdc.safeTransferFrom(msg.sender, feeRecipient, mintFee);
        tokenId = ++totalSupply;
        uris[tokenId] = uri;
        creatorOf[tokenId] = msg.sender;
        _mint(msg.sender, tokenId);
        if (royaltyBps > 0) _setTokenRoyalty(tokenId, msg.sender, royaltyBps);
        emit Minted(tokenId, msg.sender, uri);
    }

    function _isIpfs(bytes calldata b) private pure returns (bool) {
        return b[0] == "i" && b[1] == "p" && b[2] == "f" && b[3] == "s" && b[4] == ":" && b[5] == "/" && b[6] == "/";
    }

    // ------------------------------------------------------------- метаданные
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return uris[tokenId];
    }

    function contractURI() external view returns (string memory) {
        return contractMetadata;
    }

    // ------------------------------------------------------------ управление
    function setMintFee(uint256 fee, address recipient) external onlyOwner {
        require(fee <= MAX_MINT_FEE && recipient != address(0), "fee");
        mintFee = fee;
        feeRecipient = recipient;
        emit MintFeeChanged(fee, recipient);
    }

    /// @notice Роялти для NFT, созданных после изменения (уже созданные не меняются)
    function setRoyaltyBps(uint96 bps) external onlyOwner {
        require(bps <= MAX_ROYALTY_BPS, "royalty");
        royaltyBps = bps;
        emit RoyaltyChanged(bps);
    }

    function setContractMetadata(string calldata uri) external onlyOwner {
        contractMetadata = uri;
        emit ContractMetadataChanged(uri);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function supportsInterface(bytes4 id) public view override(ERC721, ERC2981) returns (bool) {
        return super.supportsInterface(id);
    }
}
