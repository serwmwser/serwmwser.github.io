import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const CONTRACT_DIR = path.dirname(fileURLToPath(import.meta.url));
import solc from "solc";
import { ethers } from "ethers";

const DEPLOYER = "0x50C7bBb744c9453b2983670E280efF3fF2e2C24A";
const TREASURY = "0x6404abDeb8a95817282B5f171D046211Db549Bd6";
const USDC = "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359";
const CHAIN_ID = 137n;

function findImports(name) {
  try { return { contents: fs.readFileSync(path.resolve("node_modules", name), "utf8") }; }
  catch { return { error: "Import not found: " + name }; }
}

async function main() {
  const key = process.env.PRIVATE_KEY;
  const rpc = process.env.POLYGON_RPC_URL;
  if (!key || !rpc) throw new Error("PRIVATE_KEY and POLYGON_RPC_URL are required.");
  const provider = new ethers.JsonRpcProvider(rpc, 137);
  const wallet = new ethers.Wallet(key, provider);
  if (wallet.address.toLowerCase() !== DEPLOYER.toLowerCase()) throw new Error("Private key does not match deployer " + DEPLOYER);
  if ((await provider.getNetwork()).chainId !== CHAIN_ID) throw new Error("RPC is not Polygon mainnet (chainId 137).");
  const balance = await provider.getBalance(wallet.address);
  console.log("Deployer:", wallet.address, "POL:", ethers.formatEther(balance));
  if (balance < ethers.parseEther("0.05")) throw new Error("Fund deployer with at least 0.05 POL before deployment.");

  const source = fs.readFileSync(path.join(CONTRACT_DIR, "..", "HiMeetServicesEscrow.sol"), "utf8");
  const input = { language:"Solidity", sources:{"HiMeetServicesEscrow.sol":{content:source}},
    settings:{optimizer:{enabled:true,runs:200},outputSelection:{"*":{"*":["abi","evm.bytecode.object"]}}} };
  const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
  const errors = (output.errors ?? []).filter(e => e.severity === "error");
  if (errors.length) throw new Error(errors.map(e => e.formattedMessage).join("\n"));
  const artifact = output.contracts["HiMeetServicesEscrow.sol"].HiMeetServicesEscrow;
  const factory = new ethers.ContractFactory(artifact.abi, "0x" + artifact.evm.bytecode.object, wallet);
  const contract = await factory.deploy(USDC, TREASURY);
  const tx = contract.deploymentTransaction();
  console.log("Deployment transaction:", tx.hash);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  if (await provider.getCode(address) === "0x") throw new Error("Deployment bytecode not found.");
  const result = { network:"Polygon PoS", chainId:137, address, deployer:wallet.address, usdc:USDC, treasury:TREASURY, feeBps:1000, deploymentTx:tx.hash, deployedAt:new Date().toISOString() };
  fs.mkdirSync("deployments",{recursive:true});
  fs.writeFileSync("deployments/polygon-mainnet.json",JSON.stringify(result,null,2)+"\n",{flag:"wx"});
  console.log("DEPLOYMENT SUCCESS\n"+JSON.stringify(result,null,2));
  console.log("https://polygonscan.com/address/"+address);
}
main().catch(e=>{ console.error("DEPLOYMENT FAILED:",e.shortMessage??e.message??e); process.exitCode=1; });
