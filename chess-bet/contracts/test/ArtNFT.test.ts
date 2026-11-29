import { expect } from "chai";
import { ethers } from "hardhat";

const U = (n: number) => BigInt(Math.round(n * 1e6));
const CID = "ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/0";

describe("ArtNFT (NFT из любого файла)", () => {
  async function setup() {
    const [owner, fee, a, b] = await ethers.getSigners();
    const usdc = await (await ethers.getContractFactory("MockUSDC")).deploy();
    const nft = await (await ethers.getContractFactory("ArtNFT")).deploy(await usdc.getAddress(), fee.address, 500, owner.address);
    for (const s of [a, b]) { await usdc.mint(s.address, U(100)); await usdc.connect(s).approve(await nft.getAddress(), U(100)); }
    return { owner, fee, a, b, usdc, nft };
  }

  it("создаёт NFT: ссылка, создатель, плата 1 USDC, роялти 5% создателю", async () => {
    const { a, fee, usdc, nft } = await setup();
    await expect(nft.connect(a).mint(CID)).to.emit(nft, "Minted").withArgs(1, a.address, CID);
    expect(await nft.ownerOf(1)).to.equal(a.address);
    expect(await nft.tokenURI(1)).to.equal(CID);
    expect(await nft.creatorOf(1)).to.equal(a.address);
    expect(await nft.totalSupply()).to.equal(1);
    expect(await usdc.balanceOf(fee.address)).to.equal(U(1));
    expect(await usdc.balanceOf(a.address)).to.equal(U(99));
    const [rcv, amt] = await nft.royaltyInfo(1, 10_000);
    expect(rcv).to.equal(a.address);
    expect(amt).to.equal(500);
  });

  it("принимает только ссылки ipfs:// нормальной длины", async () => {
    const { a, nft } = await setup();
    await expect(nft.connect(a).mint("https://evil.example/x.json")).to.be.revertedWith("ipfs");
    await expect(nft.connect(a).mint("ipfs://")).to.be.revertedWith("uri");
    await expect(nft.connect(a).mint("")).to.be.revertedWith("uri");
    await expect(nft.connect(a).mint("ipfs://" + "a".repeat(200))).to.be.revertedWith("uri");
  });

  it("без разрешения на USDC создать нельзя", async () => {
    const { owner, nft } = await setup();
    await expect(nft.connect(owner).mint(CID)).to.be.reverted;
  });

  it("владелец проекта: плата, роялти, пауза; чужие NFT трогать не может", async () => {
    const { owner, a, b, fee, usdc, nft } = await setup();
    await expect(nft.connect(a).setMintFee(0, fee.address)).to.be.reverted;
    await expect(nft.setMintFee(U(11), fee.address)).to.be.revertedWith("fee");
    await nft.setMintFee(0, fee.address);
    await nft.connect(a).mint(CID); // бесплатно
    expect(await usdc.balanceOf(fee.address)).to.equal(0);
    await expect(nft.setRoyaltyBps(1001)).to.be.revertedWith("royalty");
    await nft.setRoyaltyBps(0);
    await nft.connect(b).mint(CID + "1");
    expect((await nft.royaltyInfo(1, 10_000))[1]).to.equal(500); // уже созданные не меняются
    expect((await nft.royaltyInfo(2, 10_000))[1]).to.equal(0);
    await nft.pause();
    await expect(nft.connect(a).mint(CID + "2")).to.be.reverted;
    await nft.unpause();
    await nft.connect(a).mint(CID + "2");
    expect(await nft.ownerOf(1)).to.equal(a.address); // владелец проекта не может ничего забрать: функций для этого нет
    expect(owner.address).to.not.equal(a.address);
  });

  it("можно передать и продать: NFT принадлежит владельцу, создатель остаётся записан", async () => {
    const { a, b, nft } = await setup();
    await nft.connect(a).mint(CID);
    await nft.connect(a).transferFrom(a.address, b.address, 1);
    expect(await nft.ownerOf(1)).to.equal(b.address);
    expect(await nft.creatorOf(1)).to.equal(a.address);
    expect(await nft.supportsInterface("0x2a55205a")).to.equal(true); // ERC-2981
    expect(await nft.supportsInterface("0x80ac58cd")).to.equal(true); // ERC-721
  });
});
