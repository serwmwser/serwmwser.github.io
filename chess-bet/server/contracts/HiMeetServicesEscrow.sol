// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title HiMeet Services Escrow
/// @notice USDC escrow for service orders. No admin withdrawal function exists.
interface IERC20Escrow {
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function transfer(address to, uint256 value) external returns (bool);
}

contract HiMeetServicesEscrow {
    uint16 public constant FEE_BPS = 1_000; // 10%
    uint16 private constant BPS = 10_000;
    uint64 public constant REVIEW_PERIOD = 7 days;

    enum State { None, Funded, Submitted, Disputed, Released, Refunded }

    struct Order {
        address buyer;
        address seller;
        uint128 amount;
        uint64 fundedAt;
        uint64 workDeadline;
        uint64 submittedAt;
        State state;
        address arbitrator;
    }

    IERC20Escrow public immutable usdc;
    address public admin;
    address public pendingAdmin;
    address public treasury;
    mapping(uint256 => Order) public orders;

    uint256 private locked = 1;

    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    event TreasuryChanged(address indexed previousTreasury, address indexed newTreasury);
    event OrderFunded(uint256 indexed orderId, address indexed buyer, address indexed seller, uint256 amount, uint64 workDeadline);
    event WorkSubmitted(uint256 indexed orderId, uint64 submittedAt);
    event DisputeRaised(uint256 indexed orderId, address indexed raisedBy);
    event ArbitratorAssigned(uint256 indexed orderId, address indexed arbitrator);
    event OrderReleased(uint256 indexed orderId, uint256 sellerAmount, uint256 platformFee);
    event OrderRefunded(uint256 indexed orderId, uint256 buyerAmount);
    event DisputeResolved(uint256 indexed orderId, uint16 buyerShareBps, uint256 buyerAmount, uint256 sellerAmount, uint256 platformFee);

    modifier onlyAdmin() {
        require(msg.sender == admin, "ADMIN_ONLY");
        _;
    }

    modifier nonReentrant() {
        require(locked == 1, "REENTRANT");
        locked = 2;
        _;
        locked = 1;
    }

    constructor(address token, address feeTreasury) {
        require(block.chainid == 137 || block.chainid == 80002, "POLYGON_ONLY");
        require(token != address(0) && feeTreasury != address(0), "ZERO_ADDRESS");
        usdc = IERC20Escrow(token);
        admin = msg.sender;
        treasury = feeTreasury;
    }

    function startAdminTransfer(address next) external onlyAdmin {
        require(next != address(0) && next != admin, "BAD_ADMIN");
        pendingAdmin = next;
        emit AdminTransferStarted(admin, next);
    }

    function acceptAdmin() external {
        require(msg.sender == pendingAdmin, "PENDING_ADMIN_ONLY");
        address previous = admin;
        admin = msg.sender;
        pendingAdmin = address(0);
        emit AdminTransferred(previous, msg.sender);
    }

    function setTreasury(address next) external onlyAdmin {
        require(next != address(0), "ZERO_TREASURY");
        address previous = treasury;
        treasury = next;
        emit TreasuryChanged(previous, next);
    }

    /// @param orderId Unique HiMeet database order ID.
    /// @param seller Wallet of the service provider.
    /// @param amount USDC base units (USDC has 6 decimals).
    /// @param workDeadline Unix timestamp after which an unsubmitted order can be refunded.
    function fundOrder(uint256 orderId, address seller, uint128 amount, uint64 workDeadline, bytes calldata authorization) external nonReentrant {
        require(orderId != 0 && orders[orderId].state == State.None, "ORDER_EXISTS");
        require(seller != address(0) && seller != msg.sender, "BAD_SELLER");
        require(amount > 0 && workDeadline > block.timestamp, "BAD_TERMS");
        // Prevent third parties from front-running or griefing predictable HiMeet order IDs.
        bytes32 digest = keccak256(abi.encode(block.chainid, address(this), orderId, msg.sender, seller, amount, workDeadline, admin));
        require(_recover(digest, authorization) == admin, "BAD_ORDER_AUTH");

        orders[orderId] = Order({
            buyer: msg.sender,
            seller: seller,
            amount: amount,
            fundedAt: uint64(block.timestamp),
            workDeadline: workDeadline,
            submittedAt: 0,
            state: State.Funded,
            arbitrator: address(0)
        });

        _safeTransferFrom(msg.sender, address(this), amount);
        emit OrderFunded(orderId, msg.sender, seller, amount, workDeadline);
    }

    function submitWork(uint256 orderId) external {
        Order storage o = orders[orderId];
        require(o.seller == msg.sender && o.state == State.Funded, "SELLER_OR_STATE");
        require(block.timestamp <= o.workDeadline, "WORK_DEADLINE_PASSED");
        o.state = State.Submitted;
        o.submittedAt = uint64(block.timestamp);
        emit WorkSubmitted(orderId, o.submittedAt);
    }

    function confirmAndRelease(uint256 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.buyer == msg.sender && o.state == State.Submitted, "BUYER_OR_STATE");
        _release(orderId, o);
    }

    /// @notice Anyone can trigger release after the 7-day review period if no dispute was raised.
    function finalizeAfterReview(uint256 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.state == State.Submitted, "NOT_SUBMITTED");
        require(block.timestamp >= uint256(o.submittedAt) + REVIEW_PERIOD, "REVIEW_PERIOD_ACTIVE");
        _release(orderId, o);
    }

    /// @notice If work was never submitted before the agreed deadline, anyone can refund the buyer.
    function refundUnsubmitted(uint256 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.state == State.Funded, "NOT_FUNDED");
        require(block.timestamp > o.workDeadline, "WORK_DEADLINE_ACTIVE");
        o.state = State.Refunded;
        _safeTransfer(o.buyer, o.amount);
        emit OrderRefunded(orderId, o.amount);
    }

    function raiseDispute(uint256 orderId) external {
        Order storage o = orders[orderId];
        require(msg.sender == o.buyer || msg.sender == o.seller, "PARTY_ONLY");
        require(o.state == State.Funded || o.state == State.Submitted, "BAD_STATE");
        o.state = State.Disputed;
        emit DisputeRaised(orderId, msg.sender);
    }

    /// @notice Admin appoints a deal-specific independent arbitrator. Admin remains fallback arbitrator.
    function assignArbitrator(uint256 orderId, address arbitrator) external onlyAdmin {
        Order storage o = orders[orderId];
        require(o.state == State.Disputed, "NOT_DISPUTED");
        require(arbitrator != address(0) && arbitrator != o.buyer && arbitrator != o.seller, "BAD_ARBITRATOR");
        o.arbitrator = arbitrator;
        emit ArbitratorAssigned(orderId, arbitrator);
    }

    /// @param buyerShareBps Share of the original escrow amount returned to buyer (0..10000).
    /// Seller receives the remaining gross share less the 10% fee on that seller share.
    function resolveDispute(uint256 orderId, uint16 buyerShareBps) external nonReentrant {
        Order storage o = orders[orderId];
        require(o.state == State.Disputed, "NOT_DISPUTED");
        require(msg.sender == admin || (o.arbitrator != address(0) && msg.sender == o.arbitrator), "ARBITRATOR_ONLY");
        require(buyerShareBps <= BPS, "BAD_SPLIT");

        o.state = buyerShareBps == BPS ? State.Refunded : State.Released;
        uint256 buyerAmount = uint256(o.amount) * buyerShareBps / BPS;
        uint256 sellerGross = uint256(o.amount) - buyerAmount;
        uint256 fee = sellerGross * FEE_BPS / BPS;
        uint256 sellerNet = sellerGross - fee;

        if (buyerAmount > 0) _safeTransfer(o.buyer, buyerAmount);
        if (sellerNet > 0) _safeTransfer(o.seller, sellerNet);
        if (fee > 0) _safeTransfer(treasury, fee);
        emit DisputeResolved(orderId, buyerShareBps, buyerAmount, sellerNet, fee);
    }

    function _release(uint256 orderId, Order storage o) private {
        o.state = State.Released;
        uint256 fee = uint256(o.amount) * FEE_BPS / BPS;
        uint256 sellerNet = uint256(o.amount) - fee;
        _safeTransfer(o.seller, sellerNet);
        _safeTransfer(treasury, fee);
        emit OrderReleased(orderId, sellerNet, fee);
    }

    function _recover(bytes32 digest, bytes calldata signature) private pure returns (address signer) {
        require(signature.length == 65, "BAD_SIGNATURE");
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        require(uint256(s) <= 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0, "HIGH_S");
        if (v < 27) v += 27;
        require(v == 27 || v == 28, "BAD_V");
        signer = ecrecover(keccak256(abi.encodePacked("\\x19Ethereum Signed Message:\\n32", digest)), v, r, s);
    }

    function _safeTransfer(address to, uint256 value) private {
        (bool ok, bytes memory data) = address(usdc).call(abi.encodeCall(IERC20Escrow.transfer, (to, value)));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDC_TRANSFER_FAILED");
    }

    function _safeTransferFrom(address from, address to, uint256 value) private {
        (bool ok, bytes memory data) = address(usdc).call(abi.encodeCall(IERC20Escrow.transferFrom, (from, to, value)));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDC_TRANSFER_FROM_FAILED");
    }
}
