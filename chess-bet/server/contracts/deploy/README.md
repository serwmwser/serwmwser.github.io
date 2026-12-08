# HiMeet Services Escrow — Polygon Mainnet deployment

This isolated deployment toolchain deploys a NEW contract only. It does not import, read, or modify the marketplace SQLite database, existing orders, statuses, or the live backend configuration.

## Fixed production parameters

- Network: Polygon PoS, chain ID 137
- Admin: current backend `ORACLE_PK` wallet `0xa980409276d25Be98860eDfd000eBE9e7aC9Bff7`
- Native USDC: `0x3c499c542cef5e3811e1192ce70d8cc03d5c3359`
- Treasury: `0x6404abdeb8a95817282b5f171d046211db549bd6`
- Fee: 1000 bps (10%)
- Compiler: solc 0.8.24, optimizer enabled (200 runs), EVM paris
- Ethers: 6.13.5

The user explicitly elected to skip Amoy deployment and test payment. The script therefore supports direct Polygon Mainnet deployment, while retaining strict chain, signer, token, treasury, fee, gas and post-deployment checks. No test payment is performed.

## 1. Prepare an isolated worktree on the VPS

Do not pull this branch into the live `/opt/chessbet` checkout and do not restart `chessbet.service`. Use a separate worktree:

```bash
sudo -u chess git -C /opt/chessbet fetch origin prepare-services-escrow-deployment
sudo -u chess git -C /opt/chessbet worktree add /opt/chessbet-escrow prepare-services-escrow-deployment
cd /opt/chessbet-escrow/chess-bet/server/contracts/deploy
npm install
npm run compile
```

The deployment script reads the existing `ORACLE_PK` from `/etc/chessbet.env` by default. It does not print the key, copy it into the repository, or change the live environment file. Do not paste the key into chat or put it in a command-line argument.

## 2. Read-only preflight (no transaction)

Run as a user permitted to read `/etc/chessbet.env`:

```bash
SERVICES_TREASURY=0x6404abdeb8a95817282b5f171d046211db549bd6 \
DEPLOY_CONFIRM=DEPLOY_TO_POLYGON_WITHOUT_AMOY \
npm run deploy:polygon -- --preflight
```

This checks chain ID, the ORACLE_PK address, official USDC code, treasury, deploy gas estimate, fee data, and sufficient POL with a 0.05 POL reserve. It sends no transaction. If the check fails, STOP and resolve the exact reported issue; do not lower or remove checks.

## 3. Deploy the new Mainnet contract

Only after the read-only preflight reports `PREFLIGHT OK — NO TRANSACTION SENT`, and the user explicitly authorizes the transaction, run:

```bash
SERVICES_TREASURY=0x6404abdeb8a95817282b5f171d046211db549bd6 \
DEPLOY_CONFIRM=DEPLOY_TO_POLYGON_WITHOUT_AMOY \
npm run deploy:polygon -- --deploy
```

The transaction is irreversible and spends real POL. The script deploys with the oracle as constructor caller/admin, official Polygon USDC, and the fixed treasury. It waits for two confirmations and verifies code, admin, USDC, treasury, fee, and the read-only `fundOrder` selector check. It saves `build/polygon-deployment.json` with address, transaction, block, compiler settings, source hash, runtime hash and gas used.

## 4. After deployment

Do NOT change `SERVICES_ESCROW_ADDRESS`, restart the live service, or use the new contract for customer payments automatically. First inspect the manifest and independently verify the source on PolygonScan using the exact compiler/settings and constructor arguments. Then separately review backend ABI/event compatibility and authorize the single environment-address change.

## Safety

- The old address `0xcE1D9531B4e1E26631Bc8ECB4A321BA4eD073BE2` is not compatible with the current authorization-based backend flow; do not use it.
- No existing orders or database rows are changed.
- No live backend environment values are changed by this script.
- Never print, paste, commit, or expose private keys, RPC secrets, or `.env` files.
