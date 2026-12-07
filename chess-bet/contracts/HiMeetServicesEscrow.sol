// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice USDC escrow for HiMeet Services on Polygon PoS.
contract HiMeetServicesEscrow is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint16 public constant FEE_BPS = 1_000;
    uint16 private constant BPS = 10_000;
    uint64 public constant REVIEW_PERIOD = 7 days;

    IERC20 public immutable usdc;
    address public immutable treasury;

    enum Status { None, Funded, Submitted, Disputed, Resolved, Released, Refunded }

    struct Order {
        address buyer;
        address seller;
        uint128 amount;
        uint64 workDeadline;
        uint64 submittedAt;
        Status status;
        address arbitrator;
    }

    mapping(bytes32 => Order) public orders;

    event OrderFunded(bytes32 indexed orderId, address indexed buyer, address indexed seller, uint256 amount, uint64 workDeadline);
    event WorkSubmitted(bytes32 indexed orderId, uint64 submittedAt);
    event DisputeRaised(bytes32 indexed orderId, address indexed raisedBy);
    event ArbitratorAssigned(bytes32 indexed orderId, address indexed arbitrator);
    event OrderReleased(bytes32 indexed orderId, uint256 sellerAmount, uint256 feeAmount);
    event OrderResolved(bytes32 indexed orderId, uint16 sellerShareBps, uint256 buyerRefund, uint256 sellerAmount, uint256 feeAmount, address resolver);
    event OrderRefunded(bytes32 indexed orderId, uint256 amount);

    constructor(address usdc_, address treasury_) Ownable(msg.sender) {
        require(usdc_ != address(0) && treasury_ != address(0), "zero address");
        require(usdc_ != treasury_, "invalid addresses");
        usdc = IERC20(usdc_);
        treasury = treasury_;
    }

    function fundOrder(bytes32 orderId, address seller, uint128 amount, uint64 workDeadline) external nonReentrant {
        require(orderId != bytes32(0) && orders[orderId].status == Status.None, "order exists");
        require(seller != address(0) && seller != msg.sender, "invalid seller");
        require(amount > 0 && workDeadline > block.timestamp, "invalid terms");
        orders[orderId] = Order(msg.sender, seller, amount, workDeadline, 0, Status.Funded, address(0));
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        emit OrderFunded(orderId, msg.sender, seller, amount, workDeadline);
    }

    function submitWork(bytes32 orderId) external {
        Order storage o = orders[orderId];
        require(msg.sender == o.seller && o.status == Status.Funded, "not available");
        require(block.timestamp <= o.workDeadline, "deadline passed");
        o.status = Status.Submitted;
        o.submittedAt = uint64(block.timestamp);
        emit WorkSubmitted(orderId, o.submittedAt);
    }

    function confirmAndRelease(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(msg.sender == o.buyer && o.status == Status.Submitted, "not available");
        _release(orderId, o);
    }

    /// @notice Anyone can trigger payout after the seven-day review period if no dispute was raised.
    function finalizeAfterReview(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.status == Status.Submitted, "not submitted");
        require(block.timestamp >= uint256(o.submittedAt) + REVIEW_PERIOD, "review active");
        _release(orderId, o);
    }

    function raiseDispute(bytes32 orderId) external {
        Order storage o = orders[orderId];
        require(msg.sender == o.buyer || msg.sender == o.seller, "not a party");
        require(o.status == Status.Funded || o.status == Status.Submitted, "cannot dispute");
        o.status = Status.Disputed;
        emit DisputeRaised(orderId, msg.sender);
    }

    function assignArbitrator(bytes32 orderId, address arbitrator) external onlyOwner {
        Order storage o = orders[orderId];
        require(o.status == Status.Disputed, "not disputed");
        require(arbitrator != address(0) && arbitrator != o.buyer && arbitrator != o.seller, "invalid arbitrator");
        o.arbitrator = arbitrator;
        emit ArbitratorAssigned(orderId, arbitrator);
    }

    /// @notice Admin or the specifically appointed arbitrator resolves the dispute.
    /// sellerShareBps is the gross share of the original escrow allocated to the seller.
    /// The 10% platform fee is charged only on that seller share; the remainder goes to buyer.
    function resolveDispute(bytes32 orderId, uint16 sellerShareBps) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.status == Status.Disputed, "not disputed");
        require(msg.sender == owner() || (o.arbitrator != address(0) && msg.sender == o.arbitrator), "not resolver");
        require(sellerShareBps <= BPS, "invalid split");

        o.status = Status.Resolved;
        uint256 sellerGross = uint256(o.amount) * sellerShareBps / BPS;
        uint256 fee = sellerGross * FEE_BPS / BPS;
        uint256 sellerNet = sellerGross - fee;
        uint256 buyerRefund = uint256(o.amount) - sellerGross;

        if (buyerRefund > 0) usdc.safeTransfer(o.buyer, buyerRefund);
        if (sellerNet > 0) usdc.safeTransfer(o.seller, sellerNet);
        if (fee > 0) usdc.safeTransfer(treasury, fee);
        emit OrderResolved(orderId, sellerShareBps, buyerRefund, sellerNet, fee, msg.sender);
    }

    /// @notice Full buyer refund if the seller did not submit by the agreed deadline.
    function refundExpired(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.status == Status.Funded, "not funded");
        require(block.timestamp > o.workDeadline, "deadline active");
        o.status = Status.Refunded;
        usdc.safeTransfer(o.buyer, o.amount);
        emit OrderRefunded(orderId, o.amount);
    }

    function _release(bytes32 orderId, Order storage o) private {
        o.status = Status.Released;
        uint256 fee = uint256(o.amount) * FEE_BPS / BPS;
        uint256 sellerAmount = uint256(o.amount) - fee;
        usdc.safeTransfer(o.seller, sellerAmount);
        usdc.safeTransfer(treasury, fee);
        emit OrderReleased(orderId, sellerAmount, fee);
    }
}
