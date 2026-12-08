# HiMeet Services Escrow deployment

This is a separate, pinned Solidity build/deployment toolchain. It does not import the marketplace SQLite database and never updates existing orders.

## Contract/source pairing

- Source: `../HiMeetServicesEscrow.sol`
- Solidity compiler: `0.8.24`
- Optimizer: enabled, 200 runs
- EVM target: `paris`
- Ethers: `6.13.5`
- Polygon PoS: chain ID `137`
- Polygon Amoy: chain ID `80002`
- Required escrow admin (current backend `ORACLE_PK` public address): `0xa980409276d25Be98860eDfd000eBE9e7aC9Bff7`

The production contract must expose `admin()`, `usdc()`, `treasury()`, `FEE_BPS()`, and `fundOrder(uint256,address,uint128,uint64,bytes)`.

## 1. Install and compile only (no transaction)

Run on the trusted Windows Git Bash worktree or another trusted machine with Node.js 20+:

```bash
cd /c/Users/Admin/escrow-deploy/chess-bet/server/contracts/deploy
npm install
npm run compile
```

This creates `build/HiMeetServicesEscrow.json` locally. Do not commit the build directory or any key file.

## 2. Prepare and deploy to Polygon Amoy first

Use a dedicated Amoy test USDC token contract and an approved treasury address. The deployer MUST be the same wallet as the backend `ORACLE_PK`. The current public admin address is fixed in the script as:

```
0xa980409276d25Be98860eDfd000eBE9e7aC9Bff7
```

Never paste private keys into chat or commit them. Set these variables in the local shell or protected environment (do not echo them):

- `AMOY_RPC_URL`: Polygon Amoy RPC
- `DEPLOYER_PRIVATE_KEY`: private key corresponding to the oracle address above
- `SERVICES_TREASURY`: intended treasury address
- `SERVICES_USDC`: Amoy test USDC contract address
- `DEPLOY_CONFIRM=DEPLOY_TO_AMOY`

Before any transaction, confirm the deployer has Amoy test MATIC and the test token address has code. The script checks the chain ID, signer/admin equality, token contract code, and constructor parameters. It then deploys a NEW contract and verifies its getters. No mainnet funds are involved.

Run only after explicit approval:

```bash
npm run deploy:amoy
```

Record the resulting contract address, transaction hash, runtime hash and printed `Source keccak256`.

Check the deployed Amoy contract read-only:

```bash
AMOY_RPC_URL=... ESCROW_ADDRESS=0x... SERVICES_USDC=0x... SERVICES_TREASURY=0x... npm run check -- --network amoy
```

The check makes view calls plus one read-only `eth_call` expected to revert with `ORDER_EXISTS`; it sends no transaction and transfers no tokens. The check also enforces the active oracle admin address and `FEE_BPS=1000`.

## 3. Polygon mainnet deployment gate

Mainnet is blocked unless the Amoy deployment details are supplied and checked first. Set:

- `AMOY_RPC_URL`
- `AMOY_VERIFIED_ADDRESS`: the deployed Amoy escrow address
- `AMOY_VERIFIED_SOURCE_HASH`: exact source hash printed by the same source/build
- `AMOY_VERIFIED_USDC`: the Amoy test token address returned by the Amoy contract's `usdc()`
- `POLYGON_RPC_URL`
- `DEPLOYER_PRIVATE_KEY`: same oracle key as Amoy
- `SERVICES_TREASURY`: same approved treasury as Amoy
- `DEPLOY_CONFIRM=DEPLOY_TO_POLYGON`

The Amoy gate checks chain RPC, deployed code, admin, test-token address and code, treasury, fee, and the `fundOrder` dispatch. The source hash is an operator-supplied value from the Amoy compile/deployment record; it is NOT independently recoverable from runtime bytecode. Separately verify the source on the relevant block explorer using the exact compiler/settings and constructor arguments before mainnet approval.

For Polygon mainnet the script hard-restricts USDC to Circle native USDC:
`0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`.

Run only after review and explicit authorization:

```bash
npm run deploy:polygon
```

The script verifies the new contract's getters and code after deployment. It does not change backend environment variables or restart the service.

## 4. Before switching the backend

Do not change `SERVICES_ESCROW_ADDRESS` until all of these are confirmed:

1. Polygon chain ID is 137.
2. Runtime code exists and matches the compiled artifact, accounting for immutable constructor values.
3. `admin()` exactly equals the current backend oracle address above.
4. `usdc()` equals native Polygon USDC above.
5. `treasury()` equals the approved project treasury.
6. `FEE_BPS()` equals 1000 (10%).
7. `fundOrder(uint256,address,uint128,uint64,bytes)` dispatches; the script tests it with a read-only call expected to revert at the first `ORDER_EXISTS` guard.
8. The event signatures match backend `OrderFunded`, `WorkSubmitted`, and `OrderReleased`.
9. The source is verified on PolygonScan using the exact compiler/settings and constructor arguments.

Only after separate approval should the single `SERVICES_ESCROW_ADDRESS` value be changed in the protected backend environment and the backend restarted. Do not alter the SQLite database or existing orders.

## Safety

- Never use the old address `0xcE1D9531B4e1E26631Bc8ECB4A321BA4eD073BE2` for the current authorization-based flow.
- Never send test or customer funds to the old contract.
- No database, order, or status mutation is part of this deployment process.
- Never print, paste, or commit private keys, RPC secrets, or `.env` files.
- Deployment is an irreversible on-chain transaction and requires explicit approval.
