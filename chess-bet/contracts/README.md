# HiMeet Services Escrow

USDC escrow contract for Polygon PoS.

- USDC: `0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`
- Treasury (10% fee recipient): `0x6404abDeb8a95817282B5f171D046211Db549Bd6`
- Expected deployer / initial owner: `0x50C7bBb744c9453b2983670E280efF3fF2e2C24A`
- Seller receives 90% on normal completion; treasury receives 10%.
- Disputes can be resolved by the owner or the per-order arbitrator. Split resolution charges the 10% fee only on the seller's allocated share.
- Full buyer refund is available after the seller's work deadline if work has not been submitted.
- Anyone can trigger seller payout after the 7-day review period if no dispute was raised.

## Critical status

The contract is not yet integrated with the HiMeet marketplace backend/frontend. Do not accept real orders until integration, event verification, testing and an independent security review are complete. There is no admin withdrawal function.

## Install

From `chess-bet`:

```bash
npm --prefix contracts install
```

## Deploy from Git Bash

The private key is read without echo and checked against the exact deployer address. Never paste it into chat, GitHub, a source file, or command-line arguments. The deployer wallet needs POL for gas.

```bash
read -s -p "Private key for 0x50C7bBb744c9453b2983670E280efF3fF2e2C24A: " PRIVATE_KEY
echo
export PRIVATE_KEY
read -p "Polygon mainnet RPC URL: " POLYGON_RPC_URL
export POLYGON_RPC_URL
npm --prefix contracts run deploy:polygon
unset PRIVATE_KEY POLYGON_RPC_URL
```

The script refuses a non-Polygon-mainnet RPC, a mismatched private key, or a balance below 0.05 POL. Review the printed deployment transaction and address.

After deployment, the backend must be configured with the deployed address and updated to verify escrow contract events and drive order state transitions before payment buttons are enabled.
