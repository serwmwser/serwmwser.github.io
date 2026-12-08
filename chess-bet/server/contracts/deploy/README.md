# HiMeet Services Escrow deployment

This folder contains a separate, pinned Solidity build/deployment toolchain. It does not import the marketplace SQLite database and never updates existing orders.

## Contract/source pairing

- Source: `../HiMeetServicesEscrow.sol`
- Solidity compiler: `0.8.24`
- Optimizer: enabled, 200 runs
- EVM target: `paris`
- Ethers: `6.13.5`
- Polygon PoS: chain ID `137`
- Polygon Amoy: chain ID `80002`

The production contract must expose `admin()`, `usdc()`, `treasury()`, `FEE_BPS()`, and `fundOrder(uint256,address,uint128,uint64,bytes)`.

## 1. Install and compile only (no transaction)

Run on a trusted machine with Node.js 20+:

```bash
cd /opt/chessbet/chess-bet/server/contracts/deploy
npm install
npm run compile
```

This creates `build/HiMeetServicesEscrow.json` locally. Do not commit the build directory or any key file.

## 2. Deploy to Polygon Amoy first

Use a dedicated Amoy test USDC token address and a treasury address. The deployer must be the same wallet as the backend `ORACLE_PK`, because the backend checks `admin()` against its oracle signer. Do not paste private keys into chat or commit them.

Set these variables in the shell or a protected environment (never echo them):

- `AMOY_RPC_URL`: Polygon Amoy RPC
- `DEPLOYER_PRIVATE_KEY`: dedicated deployment/oracle key
- `EXPECTED_ADMIN`: public address derived from that key
- `SERVICES_TREASURY`: intended treasury address
- `SERVICES_USDC`: test USDC contract address
- `DEPLOY_CONFIRM=DEPLOY_TO_AMOY`

Then run:

```bash
npm run deploy:amoy
```

Record the resulting contract address and printed `Source keccak256`. Check the deployed contract again:

```bash
AMOY_RPC_URL=... ESCROW_ADDRESS=0x... npm run check -- --network amoy
```

The check makes only view calls plus one `eth_call` that must revert with `ORDER_EXISTS`; it sends no transaction and transfers no tokens.

## 3. Polygon mainnet deployment gate

Mainnet deployment is deliberately blocked unless the Amoy address and exact source hash are supplied:

- `AMOY_VERIFIED_ADDRESS`: successfully deployed Amoy address
- `AMOY_VERIFIED_SOURCE_HASH`: exact `Source keccak256` from the same source/build

Also set `POLYGON_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `EXPECTED_ADMIN`, `SERVICES_TREASURY`, and `DEPLOY_CONFIRM=DEPLOY_TO_POLYGON`.

For Polygon mainnet the script hard-restricts USDC to Circle native USDC:
`0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`.

Run only after review and explicit authorization:

```bash
npm run deploy:polygon
```

The script verifies the newly deployed address on-chain and prints its address, transaction hash, runtime code hash, admin, USDC, treasury, and fee. It does not change the backend environment or restart the service.

## 4. Before switching the backend

Do not change `SERVICES_ESCROW_ADDRESS` until all of these are confirmed:

1. Polygon chain ID is 137.
2. Runtime code exists and matches the compiled artifact (account for immutable constructor values when comparing runtime bytecode).
3. `admin()` exactly equals the backend oracle wallet address derived locally from `ORACLE_PK`.
4. `usdc()` equals native Polygon USDC above.
5. `treasury()` equals the approved project treasury.
6. `FEE_BPS()` equals 1000.
7. The `fundOrder(uint256,address,uint128,uint64,bytes)` selector is present and dispatches (the script checks it using a read-only call expected to revert at the first `ORDER_EXISTS` guard).
8. The event signatures match backend `OrderFunded`, `WorkSubmitted`, and `OrderReleased`.
9. The source is verified on PolygonScan using the exact compiler/settings and constructor arguments.

Only then update the single `SERVICES_ESCROW_ADDRESS` value in the protected backend environment and restart the backend. Do not alter the SQLite database or existing orders.

## Safety

- Never use the old address `0xcE1D9531B4e1E26631Bc8ECB4A321BA4eD073BE2` for the current authorization-based flow.
- Never send test or customer funds to the old contract.
- No database, order, or status mutation is part of this deployment process.
- Never print, paste, or commit private keys, RPC secrets, or `.env` files.
- Deployment is an irreversible on-chain transaction and requires explicit approval.
