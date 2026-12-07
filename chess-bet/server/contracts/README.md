# HiMeet Services Escrow (Polygon)

This directory contains the first contract implementation for the services marketplace. It is intentionally separate from the existing direct-payment flows used by ads, books, memberships, and other HiMeet features.

## Contract behavior

- Polygon PoS mainnet (chain ID 137) or Polygon Amoy (chain ID 80002).
- The constructor receives the USDC token address and HiMeet fee treasury address.
- Buyer approves USDC, then calls `fundOrder(orderId, seller, amount, workDeadline)`.
- `amount` is USDC base units (6 decimals). `orderId` is the unique numeric HiMeet service order ID.
- Seller can call `submitWork` only after funding.
- Buyer can call `confirmAndRelease`: seller receives 90%, treasury receives 10%.
- If buyer does not act, anyone can call `finalizeAfterReview` after the 7-day review window, unless a dispute has been raised.
- If seller never submits before the order deadline, anyone can call `refundUnsubmitted`.
- Buyer or seller can raise a dispute. HiMeet admin can resolve it or assign an independent arbitrator for that order.
- A dispute resolution sets the buyer's share in basis points. The seller receives the remaining share less a 10% fee calculated only on that seller share.
- There is no owner/admin withdrawal function and no arbitrary payout recipient.

## Deployment safety

Do not deploy to Polygon mainnet or accept real customer funds until:
1. The contract has been compiled with a pinned Solidity compiler and reviewed.
2. Unit tests cover funding, wrong parties, duplicate order IDs, fee math, timeout refund, review timeout, dispute, and arbitrator authorization.
3. It has been deployed and verified on Polygon Amoy using a test USDC token first.
4. The frontend wallet flow and backend event/indexer are connected and tested end-to-end.
5. The production USDC address, treasury, and admin custody (preferably a multisig) are independently confirmed.

The production Polygon USDC token address currently intended by the project is `0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`. On Amoy, deploy/use a test token instead. Never use a private key committed to this repository.

## Important implementation note

This contract source alone does not activate escrow in the website. The old direct-transfer hash-verification endpoint must not be used as evidence of escrow funding. Backend status must be derived from the contract's `OrderFunded` event and checked against order ID, buyer, seller, amount, token contract, chain ID, and successful receipt.
