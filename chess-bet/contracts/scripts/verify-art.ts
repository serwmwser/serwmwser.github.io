// Публикация исходного кода ArtNFT на Polygonscan (Etherscan API V2).
// Аргументы конструктора берутся из самой транзакции создания контракта, поэтому угадывать их не нужно.
// Нужен POLYGONSCAN_KEY (ключ с etherscan.io/apis) в .env или в окружении.
// Запуск (из папки contracts): npx hardhat run scripts/verify-art.ts --network polygon
import hre, { ethers } from "hardhat";

const ART = process.env.ART_NFT || "0x30dC65Dbc0E299EdbF1D58A30C76e73675006DBf";

async function main() {
  const key = process.env.POLYGONSCAN_KEY;
  if (!key) throw new Error("Нужен POLYGONSCAN_KEY");
  const addr = ethers.getAddress(ART);

  // 1) Находим транзакцию создания контракта
  const url = `https://api.etherscan.io/v2/api?chainid=137&module=contract&action=getcontractcreation&contractaddresses=${addr}&apikey=${key}`;
  const j: any = await (await fetch(url)).json();
  const txHash = j?.result?.[0]?.txHash;
  if (!txHash) throw new Error("Не нашёл транзакцию создания: " + JSON.stringify(j).replace(key, "***").slice(0, 200));
  console.log("Транзакция создания:", txHash);

  // 2) Аргументы конструктора = последние 4 слова (usdc, feeRecipient, royaltyBps, owner) по 32 байта
  const tx = await ethers.provider.getTransaction(txHash);
  if (!tx) throw new Error("RPC не вернул транзакцию " + txHash);
  const args = "0x" + tx.data.slice(-256);
  const [usdc, feeRecipient, royaltyBps, owner] = ethers.AbiCoder.defaultAbiCoder().decode(
    ["address", "address", "uint96", "address"], args);
  console.log("USDC:", usdc, "\nfeeRecipient:", feeRecipient, "\nroyaltyBps:", royaltyBps.toString(), "\nowner:", owner);

  // 3) Публикуем исходный код
  try {
    await hre.run("verify:verify", { address: addr, constructorArguments: [usdc, feeRecipient, royaltyBps, owner] });
    console.log("OK: ArtNFT опубликован", addr);
  } catch (e: any) {
    const m = String(e?.message || e);
    if (/already verified/i.test(m)) console.log("Уже опубликован:", addr);
    else console.log("ОШИБКА:", m.split("\n").slice(0, 3).join(" | "));
  }
  console.log("Смотрите: https://polygonscan.com/address/" + addr + "#code");
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
