"use client";
// Студия NFT: NFT из любой картинки или GIF. Файл и описание загружаются в IPFS (через thirdweb),
// в блокчейн записывается только ссылка ipfs://… и создатель. Плата за создание — 1 USDC (контракт ArtNFT).
import { getContract, prepareContractCall, readContract, waitForReceipt } from "thirdweb";
import { upload, resolveScheme } from "thirdweb/storage";
import { toEventSelector } from "thirdweb/utils";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { chain, client, usdcContract } from "./config";

/** Адрес контракта ArtNFT. Пусто = студия выключена (контракт ещё не опубликован) */
export const ART_ADDRESS = process.env.NEXT_PUBLIC_ART_NFT || "0x30dC65Dbc0E299EdbF1D58A30C76e73675006DBf";
export const artEnabled = ART_ADDRESS !== "";
const artContract = getContract({ client, chain, address: ART_ADDRESS || "0x0000000000000000000000000000000000000000" });

export const ART_MAX_BYTES = 10 * 1024 * 1024; // 10 МБ
export const ART_NAME_MAX = 60;
export const ART_DESCR_MAX = 500;
export type ArtStep = "idle" | "upload" | "approve" | "confirm";

const MINTED = toEventSelector("event Minted(uint256 indexed tokenId, address indexed creator, string uri)");

/** Страница NFT на OpenSea (сеть Polygon) */
export const artOpenSea = (id: number | string) => `https://opensea.io/assets/matic/${ART_ADDRESS}/${id}`;

/** Определяем настоящий тип по первым байтам файла (расширению и заголовку браузера не доверяем) */
async function sniff(file: File): Promise<"png" | "jpg" | "gif" | "webp" | ""> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const at = (i: number, s: string) => s.split("").every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0x89 && at(1, "PNG")) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (at(0, "GIF8")) return "gif";
  if (at(0, "RIFF") && at(8, "WEBP")) return "webp";
  return "";
}

/** Проверка файла перед загрузкой. Возвращает код ошибки или "" (всё хорошо) */
export async function checkArtFile(file: File): Promise<"" | "empty" | "size" | "type"> {
  if (!file.size) return "empty";
  if (file.size > ART_MAX_BYTES) return "size";
  return (await sniff(file)) ? "" : "type";
}

/** Плата за создание в USDC (минимальные единицы), по умолчанию 1 USDC */
export async function readArtFee(): Promise<bigint> {
  if (!artEnabled) return 1_000_000n;
  try { return await readContract({ contract: artContract, method: "function mintFee() view returns (uint256)", params: [] }); }
  catch { return 1_000_000n; }
}

export type MyArt = { id: number; name: string; image: string; uri: string };

/** NFT студии, которыми кошелёк владеет сейчас (перебираем последние токены) */
export async function listMyArt(owner: string): Promise<MyArt[]> {
  if (!artEnabled) return [];
  const supply = Number(await readContract({ contract: artContract, method: "function totalSupply() view returns (uint256)", params: [] }));
  const ids = Array.from({ length: Math.min(supply, 300) }, (_, i) => supply - i);
  const mine: number[] = [];
  await Promise.all(ids.map(async (id) => {
    try {
      const o = await readContract({ contract: artContract, method: "function ownerOf(uint256) view returns (address)", params: [BigInt(id)] });
      if (o.toLowerCase() === owner.toLowerCase()) mine.push(id);
    } catch { /* токена нет */ }
  }));
  mine.sort((a, b) => b - a);
  return Promise.all(mine.map(async (id) => {
    let uri = "", name = "NFT #" + id, image = "";
    try {
      uri = await readContract({ contract: artContract, method: "function tokenURI(uint256) view returns (string)", params: [BigInt(id)] });
      const r = await fetch(resolveScheme({ client, uri }));
      const j = (await r.json()) as { name?: unknown; image?: unknown };
      if (typeof j.name === "string") name = j.name.slice(0, ART_NAME_MAX);
      if (typeof j.image === "string") image = resolveScheme({ client, uri: j.image });
    } catch { /* без картинки: покажем номер */ }
    return { id, name, image, uri };
  }));
}

export function useArt() {
  const account = useActiveAccount();
  const { mutateAsync: send } = useSendTransaction();

  /** Создать NFT: файл и описание → IPFS, разрешение на 1 USDC (если нужно), создание. Возвращает номер токена */
  async function mintArt(file: File, name: string, descr: string, onStep?: (s: ArtStep) => void): Promise<number | null> {
    if (!account) throw new Error("no wallet");
    if (!artEnabled) throw new Error("art_off");
    const bad = await checkArtFile(file);
    if (bad) throw new Error(bad);
    const title = name.trim().slice(0, ART_NAME_MAX);
    if (!title) throw new Error("name");

    onStep?.("upload");
    const image = await upload({ client, files: [file] });
    const meta = await upload({ client, files: [{
      name: title,
      description: descr.trim().slice(0, ART_DESCR_MAX),
      image: Array.isArray(image) ? image[0] : image,
      creator: account.address,
      created_with: "HiMeet NFT Studio",
    }] });
    const uri = Array.isArray(meta) ? meta[0] : meta;
    if (!uri.startsWith("ipfs://") || uri.length > 200) throw new Error("upload");

    const fee = await readArtFee();
    if (fee > 0n) {
      const allowance = await readContract({
        contract: usdcContract,
        method: "function allowance(address owner, address spender) view returns (uint256)",
        params: [account.address, ART_ADDRESS],
      });
      if (allowance < fee) {
        onStep?.("approve");
        const r = await send(prepareContractCall({
          contract: usdcContract,
          method: "function approve(address spender, uint256 amount) returns (bool)",
          params: [ART_ADDRESS, fee * 10n], // сразу на 10 NFT вперёд
        }));
        await waitForReceipt(r);
      }
    }
    onStep?.("confirm");
    const r = await send(prepareContractCall({
      contract: artContract,
      method: "function mint(string uri) returns (uint256)",
      params: [uri],
    }));
    const rc = await waitForReceipt(r);
    const log = rc.logs.find((l) => l.address.toLowerCase() === ART_ADDRESS.toLowerCase() && l.topics[0] === MINTED);
    return log && log.topics[1] ? Number(BigInt(log.topics[1])) : null;
  }
  return { account, mintArt };
}
