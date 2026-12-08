import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import solc from "solc";
import { ethers } from "ethers";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = path.join(ROOT, "..", "HiMeetServicesEscrow.sol");
const OUT_DIR = path.join(ROOT, "build");
const EXPECTED_ORACLE_ADMIN = "0xa980409276d25Be98860eDfd000eBE9e7aC9Bff7";
const EXPECTED_TREASURY = "0x6404abdeb8a95817282b5f171d046211db549bd6";
const POLYGON_USDC = "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359";
const args = new Set(process.argv.slice(2));
const networkName = process.argv.includes("--network") ? process.argv[process.argv.indexOf("--network") + 1] : "polygon";
if (networkName !== "polygon") throw new Error("Эта процедура предназначена только для Polygon Mainnet (--network polygon).");
const CHAIN_ID = 137;

function compile() {
  const source = fs.readFileSync(SOURCE_PATH, "utf8");
  const input = {
    language: "Solidity",
    sources: { "HiMeetServicesEscrow.sol": { content: source } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } }
    }
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors ?? []).filter((e) => e.severity === "error");
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join("\n"));
  const c = output.contracts?.["HiMeetServicesEscrow.sol"]?.HiMeetServicesEscrow;
  if (!c?.evm?.bytecode?.object) throw new Error("Компилятор не вернул bytecode");
  const artifact = {
    contractName: "HiMeetServicesEscrow",
    compiler: solc.version(),
    settings: input.settings,
    sourceHash: ethers.keccak256(ethers.toUtf8Bytes(source)),
    abi: c.abi,
    bytecode: "0x" + c.evm.bytecode.object,
    deployedBytecode: "0x" + c.evm.deployedBytecode.object
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "HiMeetServicesEscrow.json"), JSON.stringify(artifact, null, 2) + "\n");
  console.log("COMPILE OK");
  console.log("Compiler:", artifact.compiler);
  console.log("Source keccak256:", artifact.sourceHash);
  console.log("Creation bytecode bytes:", (artifact.bytecode.length - 2) / 2);
  console.log("Runtime bytecode bytes:", (artifact.deployedBytecode.length - 2) / 2);
  console.log("Artifact:", path.join(OUT_DIR, "HiMeetServicesEscrow.json"));
  return artifact;
}

function readOracleKey() {
  if (process.env.DEPLOYER_PRIVATE_KEY) return process.env.DEPLOYER_PRIVATE_KEY.trim();
  const envFile = process.env.ORACLE_ENV_FILE || "/etc/chessbet.env";
  if (!fs.existsSync(envFile)) throw new Error("Нет DEPLOYER_PRIVATE_KEY и недоступен файл " + envFile);
  const line = fs.readFileSync(envFile, "utf8").split(/\r?\n/).find((x) => /^\s*ORACLE_PK\s*=/.test(x));
  if (!line) throw new Error("ORACLE_PK не найден в " + envFile);
  return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
}

async function assertFundOrderSelector(provider, address, iface) {
  const data = iface.encodeFunctionData("fundOrder", [0, ethers.ZeroAddress, 0, 0, "0x"]);
  try {
    await provider.call({ to: address, data });
  } catch (error) {
    const reason = error?.reason ?? error?.shortMessage ?? error?.message ?? "";
    if (String(reason).includes("ORDER_EXISTS")) {
      console.log("FUND_ORDER_SELECTOR: OK (read-only eth_call reverted at ORDER_EXISTS)");
      return;
    }
    throw new Error("fundOrder dispatch check failed: " + String(reason));
  }
  throw new Error("fundOrder unexpectedly accepted invalid terms");
}

async function main() {
  const artifact = compile();
  if (args.has("--compile-only")) return;

  const rpcUrl = process.env.POLYGON_RPC_URL || "https://polygon.drpc.org";
  const provider = new ethers.JsonRpcProvider(rpcUrl, CHAIN_ID, { staticNetwork: ethers.Network.from(CHAIN_ID) });
  try {
    const net = await provider.getNetwork();
    if (Number(net.chainId) !== CHAIN_ID) throw new Error("RPC вернул неверную сеть: " + net.chainId);

    if (args.has("--check")) {
      const address = process.env.ESCROW_ADDRESS;
      if (!ethers.isAddress(address ?? "")) throw new Error("Для --check задайте ESCROW_ADDRESS");
      const code = await provider.getCode(address);
      if (code === "0x") throw new Error("По адресу нет контракта");
      const c = new ethers.Contract(address, artifact.abi, provider);
      const [admin, usdc, treasury, fee] = await Promise.all([c.admin(), c.usdc(), c.treasury(), c.FEE_BPS()]);
      if (admin.toLowerCase() !== EXPECTED_ORACLE_ADMIN.toLowerCase()) throw new Error("ADMIN mismatch: " + admin);
      if (usdc.toLowerCase() !== POLYGON_USDC.toLowerCase()) throw new Error("USDC mismatch: " + usdc);
      if (treasury.toLowerCase() !== EXPECTED_TREASURY.toLowerCase()) throw new Error("TREASURY mismatch: " + treasury);
      if (Number(fee) !== 1000) throw new Error("FEE_BPS mismatch: " + fee);
      await assertFundOrderSelector(provider, address, c.interface);
      console.log("CHAIN:", CHAIN_ID);
      console.log("ADDRESS:", ethers.getAddress(address));
      console.log("RUNTIME HASH:", ethers.keccak256(code));
      console.log("ADMIN:", admin);
      console.log("USDC:", usdc);
      console.log("TREASURY:", treasury);
      console.log("FEE_BPS:", fee.toString());
      console.log("CHECK OK");
      return;
    }

    if (!args.has("--deploy") && !args.has("--preflight")) {
      console.log("Компиляция выполнена. Для проверки газа используйте --preflight; для транзакции — --deploy.");
      return;
    }
    if (process.env.DEPLOY_CONFIRM !== "DEPLOY_TO_POLYGON_WITHOUT_AMOY") {
      throw new Error("Для осознанного mainnet deploy без Amoy задайте DEPLOY_CONFIRM=DEPLOY_TO_POLYGON_WITHOUT_AMOY");
    }
    if (process.env.SERVICES_TREASURY?.toLowerCase() !== EXPECTED_TREASURY.toLowerCase()) {
      throw new Error("SERVICES_TREASURY должен точно совпадать с утверждённым treasury " + EXPECTED_TREASURY);
    }

    const privateKey = readOracleKey();
    if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey)) throw new Error("ORACLE_PK имеет неверный формат");
    const signer = new ethers.Wallet(privateKey, provider);
    const signerAddress = await signer.getAddress();
    if (signerAddress.toLowerCase() !== EXPECTED_ORACLE_ADMIN.toLowerCase()) {
      throw new Error("Ключ ORACLE_PK не соответствует ожидаемому admin: " + signerAddress);
    }

    const tokenCode = await provider.getCode(POLYGON_USDC);
    if (tokenCode === "0x") throw new Error("Официальный Polygon USDC contract code отсутствует");
    const balance = await provider.getBalance(signerAddress);
    const feeData = await provider.getFeeData();
    const feePerGas = feeData.maxFeePerGas ?? feeData.gasPrice;
    if (!feePerGas) throw new Error("RPC не вернул gas price");
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
    const deployTx = await factory.getDeployTransaction(POLYGON_USDC, EXPECTED_TREASURY);
    const estimatedGas = await provider.estimateGas({ ...deployTx, from: signerAddress });
    const gasLimit = (estimatedGas * 120n + 99n) / 100n;
    const maxCost = gasLimit * feePerGas;
    const reserve = ethers.parseEther("0.05");
    console.log("MAINNET PREFLIGHT");
    console.log("CHAIN ID:", CHAIN_ID);
    console.log("DEPLOYER / ADMIN:", signerAddress);
    console.log("POL BALANCE:", ethers.formatEther(balance));
    console.log("ESTIMATED GAS:", estimatedGas.toString());
    console.log("GAS LIMIT WITH 20% MARGIN:", gasLimit.toString());
    console.log("MAX ESTIMATED GAS COST:", ethers.formatEther(maxCost), "POL");
    console.log("REQUIRED INCLUDING 0.05 POL RESERVE:", ethers.formatEther(maxCost + reserve), "POL");
    console.log("USDC:", POLYGON_USDC);
    console.log("TREASURY:", EXPECTED_TREASURY);
    console.log("SOURCE HASH:", artifact.sourceHash);
    if (balance < maxCost + reserve) throw new Error("Недостаточно POL с учётом резерва. Транзакция НЕ отправлена.");
    console.log("AMOY TEST GATE: explicitly skipped by user; no test payment or Amoy deployment is performed.");
    if (args.has("--preflight")) {
      console.log("PREFLIGHT OK — NO TRANSACTION SENT.");
      return;
    }

    const contract = await factory.deploy(POLYGON_USDC, EXPECTED_TREASURY, { gasLimit });
    const tx = contract.deploymentTransaction();
    console.log("DEPLOY TX:", tx?.hash);
    const receipt = await tx.wait(2);
    if (!receipt || receipt.status !== 1) throw new Error("Deployment transaction failed or receipt status != 1");
    const address = await contract.getAddress();
    const code = await provider.getCode(address);
    if (code === "0x") throw new Error("После подтверждения по адресу отсутствует runtime code");
    const instance = new ethers.Contract(address, artifact.abi, provider);
    const [admin, usdc, treasury, fee] = await Promise.all([instance.admin(), instance.usdc(), instance.treasury(), instance.FEE_BPS()]);
    if (admin.toLowerCase() !== EXPECTED_ORACLE_ADMIN.toLowerCase()) throw new Error("Post-deploy ADMIN mismatch");
    if (usdc.toLowerCase() !== POLYGON_USDC.toLowerCase()) throw new Error("Post-deploy USDC mismatch");
    if (treasury.toLowerCase() !== EXPECTED_TREASURY.toLowerCase()) throw new Error("Post-deploy TREASURY mismatch");
    if (Number(fee) !== 1000) throw new Error("Post-deploy FEE_BPS mismatch");
    await assertFundOrderSelector(provider, address, instance.interface);

    const manifest = {
      network: "polygon",
      chainId: CHAIN_ID,
      address,
      transactionHash: tx.hash,
      blockNumber: receipt.blockNumber,
      deployerAdmin: admin,
      usdc,
      treasury,
      feeBps: fee.toString(),
      compiler: artifact.compiler,
      settings: artifact.settings,
      sourceHash: artifact.sourceHash,
      runtimeCodeHash: ethers.keccak256(code),
      gasUsed: receipt.gasUsed.toString()
    };
    fs.writeFileSync(path.join(OUT_DIR, "polygon-deployment.json"), JSON.stringify(manifest, null, 2) + "\n");
    console.log("DEPLOY OK — NEW CONTRACT ONLY");
    console.log("ADDRESS:", address);
    console.log("TX:", tx.hash);
    console.log("BLOCK:", receipt.blockNumber);
    console.log("RUNTIME HASH:", manifest.runtimeCodeHash);
    console.log("ADMIN:", admin);
    console.log("USDC:", usdc);
    console.log("TREASURY:", treasury);
    console.log("FEE_BPS:", fee.toString());
    console.log("GAS USED:", receipt.gasUsed.toString());
    console.log("MANIFEST:", path.join(OUT_DIR, "polygon-deployment.json"));
    console.log("BACKEND CONFIG AND DATABASE WERE NOT CHANGED.");
  } finally {
    await provider.destroy();
  }
}

main().catch((error) => {
  console.error("ERROR:", error.shortMessage ?? error.message);
  process.exitCode = 1;
});
