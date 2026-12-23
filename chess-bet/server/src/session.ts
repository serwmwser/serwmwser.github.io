import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ethers } from "ethers";

const FILE = process.env.SESSIONS_FILE ?? "./data/sessions.json";
const TTL = 14 * 24 * 60 * 60_000;
const MAX = 20_000;

// ключ: sha256(токен) -> { адрес, срок }
const sessions = new Map<string, { addr: string; exp: number }>();
const h = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

try {
  const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const now = Date.now();
  for (const [k, v] of Object.entries<any>(raw)) if (v && v.exp > now) sessions.set(k, v);
} catch {}

let timer: NodeJS.Timeout | null = null;
function save() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(sessions)));
    } catch (e) { console.error("sessions save", e); }
  }, 500);
}

function prune() {
  const now = Date.now();
  for (const [k, v] of sessions) if (v.exp <= now) sessions.delete(k);
  while (sessions.size > MAX) sessions.delete(sessions.keys().next().value as string);
}

/** Одна подпись кошелька -> токен на 24 часа. Возвращает { token, exp } или код ошибки. */
export async function createSession(m: any, verify1271?: (addr: string, hash: string, sig: string) => Promise<boolean>): Promise<{ token: string; exp: number } | string> {
  const addr = String(m?.address ?? "").toLowerCase();
  if (!ethers.isAddress(addr)) return "bad_address";
  const ts = Number(m.ts);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 10 * 60_000) return "bad_time";
  const msg = `ChessBet session\nAddress: ${m.address}\nTime: ${ts}`;
  let okSig = false;
  try { okSig = ethers.verifyMessage(msg, String(m.sig ?? "")).toLowerCase() === addr; } catch { okSig = false; }
  // смарт-кошельки (Coinbase Wallet и др.) подписывают по ERC-1271: проверяет сам контракт кошелька
  if (!okSig && verify1271) { try { okSig = await verify1271(addr, ethers.hashMessage(msg), String(m.sig ?? "")); } catch { okSig = false; } }
  if (!okSig) return "bad_signature";
  prune();
  const token = crypto.randomBytes(32).toString("hex");
  const exp = Date.now() + TTL;
  sessions.set(h(token), { addr, exp });
  save();
  return { token, exp };
}

/**
 * Проверяет социальную сессию Thirdweb (Google, Telegram, email, passkey и т.д.).
 * Embedded wallet address используется как внутренний ID профиля, не как платёжный адрес.
 */
export async function createSocialSession(authToken: unknown): Promise<{ address: string; token: string; exp: number } | string> {
  const jwt = String(authToken ?? "");
  if (!jwt || jwt.length > 12_000 || /[\r\n]/.test(jwt)) return "bad_auth_token";
  const secret = process.env.THIRDWEB_SECRET_KEY;
  if (!secret) return "social_auth_unavailable";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("https://api.thirdweb.com/v1/wallets/me", {
      method: "GET",
      headers: { authorization: "Bearer " + jwt, "x-secret-key": secret },
      signal: controller.signal,
    });
    if (!response.ok) return response.status === 401 || response.status === 403 ? "bad_auth_token" : "social_auth_unavailable";
    const payload = await response.json() as { result?: { address?: string; walletAddress?: string }; address?: string; walletAddress?: string };
    const address = String(payload.result?.address || payload.result?.walletAddress || payload.address || payload.walletAddress || "").toLowerCase();
    if (!ethers.isAddress(address)) return "bad_auth_token";
    prune();
    const token = crypto.randomBytes(32).toString("hex");
    const exp = Date.now() + TTL;
    sessions.set(h(token), { addr: address, exp });
    save();
    return { address, token, exp };
  } catch {
    return "social_auth_unavailable";
  } finally {
    clearTimeout(timeout);
  }
}

/** Проверка токена для адреса (вход в игру и сохранение профиля). */
export function checkSession(address: unknown, token: unknown): boolean {
  const addr = String(address ?? "").toLowerCase();
  const s = sessions.get(h(String(token ?? "")));
  return !!s && s.addr === addr && s.exp > Date.now();
}
