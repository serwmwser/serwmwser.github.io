import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import solc from "solc";
import { ethers } from "ethers";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = path.join(ROOT, "..", "HiMeetServicesEscrow.sol");
const OUT_DIR = path.join(ROOT, "build");
const NETWORKS = {
  polygon: { chainId: 137, rpcEnv: "POLYGON_RPC_URL", usdc: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359" },
  amoy: { chainId: 80002, rpcEnv: "AMOY_RPC_URL", usdc: "" }
};
const args = new Set(process.argv.slice(2));
const networkName = process.argv.includes("--network") ? process.argv[process.argv.indexOf("--network") + 1] : "polygon";
const network = NETWORKS[networkName];
if (!network) throw new Error("Укажите --network polygon или --network amoy");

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

async function assertFundOrderSelector(provider, address, iface) {
  const data = iface.encodeFunctionData("fundOrder", [0, ethers.ZeroAddress, 0, 0, "0x"]);
  try {
    await provider.call({ to: address, data });
  } catch (error) {
    const reason = error?.reason ?? error?.shortMessage ?? error?.message ?? "";
    if (String(reason).includes("ORDER_EXISTS")) {
      console.log("FUND_ORDER_SELECTOR: OK (expected read-only revert ORDER_EXISTS)");
      return;
    }
    throw new Error("fundOrder selector/dispatch check failed: " + String(reason));
  }
  throw new Error("fundOrder unexpectedly accepted invalid terms");
}

async function main() {
  const artifact = compile();
  if (args.has("--compile-only")) return;

  const rpc = process.env[network.rpcEnv];
  if (!rpc) throw new Error("Не задан " + network.rpcEnv);
  const provider = new ethers.JsonRpcProvider(rpc, network.chainId, { staticNetwork: ethers.Network.from(network.chainId) });
  const actualNetwork = await provider.getNetwork();
  if (Number(actualNetwork.chainId) !== network.chainId) throw new Error("Неверная сеть: " + actualNetwork.chainId);

  if (args.has("--check")) {
    const address = process.env.ESCROW_ADDRESS;
    if (!ethers.isAddress(address ?? "")) throw new Error("Для --check задайте ESCROW_ADDRESS");
    const code = await provider.getCode(address);
    if (code === "0x") throw new Error("По адресу нет контракта");
    const c = new ethers.Contract(address, artifact.abi, provider);
    const [admin, usdc, treasury, fee] = await Promise.all([c.admin(), c.usdc(), c.treasury(), c.FEE_BPS()]);
    await assertFundOrderSelector(provider, address, c.interface);
    console.log("CHAIN:", Number(actualNetwork.chainId));
    console.log("ADDRESS:", ethers.getAddress(address));
    console.log("RUNTIME HASH:", ethers.keccak256(code));
    console.log("ADMIN:", admin);
    console.log("USDC:", usdc);
    console.log("TREASURY:", treasury);
    console.log("FEE_BPS:", fee.toString());
    if (network.usdc && usdc.toLowerCase() !== network.usdc.toLowerCase()) throw new Error("USDC address mismatch");
    if (Number(fee) !== 1000) throw new Error("Ожидалась комиссия 1000 bps");
    console.log("CHECK OK");
    await provider.destroy();
    return;
  }

  if (!args.has("--deploy")) {
    console.log("Только компиляция выполнена. Для транзакции нужен --deploy и явное подтверждение.");
    await provider.destroy();
    return;
  }
  if (process.env.DEPLOY_CONFIRM !== "DEPLOY_TO_" + networkName.toUpperCase()) {
    throw new Error("Для подтверждения задайте DEPLOY_CONFIRM=DEPLOY_TO_" + networkName.toUpperCase());
  }
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  if (!privateKey) throw new Error("Не задан DEPLOYER_PRIVATE_KEY");
  const signer = new ethers.Wallet(privateKey, provider);
  const treasury = process.env.SERVICES_TREASURY;
  const token = process.env.SERVICES_USDC || network.usdc;
  if (!ethers.isAddress(treasury ?? "") || !ethers.isAddress(token ?? "")) throw new Error("Нужны корректные SERVICES_TREASURY и SERVICES_USDC");
  if (network.usdc && token.toLowerCase() !== network.usdc.toLowerCase()) throw new Error("Polygon mainnet допускает только официальный USDC адрес из конфигурации");
  console.log("Network:", networkName, Number(actualNetwork.chainId));
  console.log("Deployer/admin:", await signer.getAddress());
  console.log("USDC:", ethers.getAddress(token));
  console.log("Treasury:", ethers.getAddress(treasury));
  console.log("Deployment is a NEW contract; no existing order/database is read or changed.");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy(token, treasury);
  console.log("TX:", contract.deploymentTransaction()?.hash);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  const code = await provider.getCode(address);
  const instance = new ethers.Contract(address, artifact.abi, provider);
  const [admin, actualUsdc, actualTreasury, fee] = await Promise.all([instance.admin(), instance.usdc(), instance.treasury(), instance.FEE_BPS()]);
  if (admin.toLowerCase() !== (await signer.getAddress()).toLowerCase()) throw new Error("ADMIN mismatch");
  if (actualUsdc.toLowerCase() !== token.toLowerCase()) throw new Error("USDC mismatch");
  if (actualTreasury.toLowerCase() !== treasury.toLowerCase()) throw new Error("TREASURY mismatch");
  if (Number(fee) !== 1000) throw new Error("FEE_BPS mismatch");
  console.log("DEPLOY OK");
  console.log("ADDRESS:", address);
  console.log("TX:", contract.deploymentTransaction()?.hash);
  console.log("RUNTIME HASH:", ethers.keccak256(code));
  console.log("ADMIN:", admin);
  console.log("USDC:", actualUsdc);
  console.log("TREASURY:", actualTreasury);
  console.log("FEE_BPS:", fee.toString());
  console.log("IMPORTANT: backend env is NOT changed by this script.");
  await provider.destroy();
}

main().catch((error) => { console.error("ERROR:", error.shortMessage ?? error.message); process.exitCode = 1; });
