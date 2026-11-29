import { ethers, network, run } from "hardhat";

// Публикация ArtNFT (NFT из любого файла) в Polygon: npx hardhat run scripts/deployArt.ts --network polygon
// Ключ берётся из .env (DEPLOYER_PK) и нигде не печатается. Нужен небольшой запас POL на газ.
async function main() {
  if (network.name !== "polygon") throw new Error("Используйте --network polygon");
  const [deployer] = await ethers.getSigners();
  // USDC на Polygon (нативный, тот же, что на сайте)
  const usdc = ethers.getAddress(process.env.USDC || "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359");
  const feeRecipient = ethers.getAddress(process.env.FEE_RECIPIENT || deployer.address);
  const royaltyBps = Number(process.env.ROYALTY_BPS || 500); // 5% создателю с каждой перепродажи
  const expectedOwner = process.env.EXPECTED_OWNER;
  if (expectedOwner && ethers.getAddress(expectedOwner) !== deployer.address)
    throw new Error(`Ключ деплоера даёт адрес ${deployer.address}, а ожидался ${expectedOwner}`);
  if (royaltyBps > 1000) throw new Error("ROYALTY_BPS не может быть больше 1000 (10%)");

  console.log("Владелец (deployer):", deployer.address);
  console.log("USDC:", usdc);
  console.log("Плата за создание: 1 USDC →", feeRecipient);
  console.log("Роялти создателю:", royaltyBps / 100 + "%");

  const Art = await ethers.getContractFactory("ArtNFT");
  const nft = await Art.deploy(usdc, feeRecipient, royaltyBps, deployer.address);
  await nft.waitForDeployment();
  const addr = await nft.getAddress();
  console.log("ArtNFT:", addr);

  if (process.env.POLYGONSCAN_KEY) {
    try {
      await nft.deploymentTransaction()?.wait(5);
      await run("verify:verify", { address: addr, constructorArguments: [usdc, feeRecipient, royaltyBps, deployer.address] });
      console.log("Контракт проверен на Polygonscan");
    } catch (e) {
      console.log("Проверка на Polygonscan не прошла (можно повторить позже):", (e as Error).message.slice(0, 200));
    }
  }
  console.log("Впишите адрес в web: NEXT_PUBLIC_ART_NFT=" + addr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
