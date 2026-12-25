// Оплата книги: USDC (Polygon) для английской версии и ЮKassa (рубли) для русской. После подтверждённой оплаты создаётся заказ с одноразовой
// ссылкой, покупатель становится партнёром, спонсорам начисляются комиссии (расчёт в bookshop.ts).
//   GET  /api/book/config                 цены, адрес для оплаты USDC, включены ли способы оплаты (публично)
//   POST /api/book/usdc      {tx, ref}    проверить перевод USDC по хэшу транзакции и выдать книгу
//   POST /api/book/yk_create {tier, ref}  создать платёж ЮKassa, вернуть ссылку на оплату
//   GET  /api/book/yk_check?order=ID      проверить платёж ЮKassa (вызывает страница после возврата с оплаты)
//   POST /api/book/yk                     уведомление от ЮKassa (подтверждается повторным запросом к ЮKassa)
//   POST /api/book/refund    {order}      только администратор: отметить заказ возвращённым и отменить комиссии
import crypto from "node:crypto";
import type http from "node:http";
import { bookDb as db, PRICES, ensurePartner, accrueCommissions, voidOrder } from "./bookshop.js";
import { bookDownloadRoutes } from "./bookdl.js";
import { bookPartnerRoutes } from "./bookpartner.js";

const env = (k: string, d = "") => (process.env[k] ?? d).trim();
const PAY_WALLET = env("BOOK_PAY_WALLET").toLowerCase();
const RPC = env("POLYGON_RPC", "https://polygon-rpc.com");
// Polygon: нативный USDC и USDC.e (оба с 6 знаками)
const TOKENS = env("BOOK_USDC_TOKENS", "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359,0x2791bca1f2de4661ed88a30c99a7a9449aa84174")
  .split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^0x[0-9a-f]{40}$/.test(s));
const CONFIRMATIONS = Math.max(1, Math.floor(Number(env("BOOK_CONFIRMATIONS", "15")) || 15));
const YK_ID = env("YOOKASSA_SHOP_ID"), YK_KEY = env("YOOKASSA_SECRET_KEY"), YK_API = env("YOOKASSA_API", "https://api.yookassa.ru/v3");
const RETURN_URL = env("BOOK_RETURN_URL", "https://himeet.online/book");
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"; // Transfer(address,address,uint256)
const ADMINS = new Set(env("MOD_ADMIN").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^0x[0-9a-f]{40}$/.test(s)));
const ADDR = /^0x[0-9a-fA-F]{40}$/, TX = /^0x[0-9a-fA-F]{64}$/;
const usdcOn = () => /^0x[0-9a-f]{40}$/.test(PAY_WALLET) && TOKENS.length > 0;
const rubOn = () => !!YK_ID && !!YK_KEY;

type Order = { id: number; buyer: string; lang: string; currency: "USDC" | "RUB"; method: string; tier: string; list: number; paid: number; ref: string; ext_id: string | null; status: string; token: string | null };
const bookLang = (v: unknown, d: string) => (["ru", "en", "es"].includes(String(v)) ? String(v) : d);

const hits = new Map<string, { n: number; t: number }>();
function limited(key: string, max: number, ms: number): boolean {
  const now = Date.now(); const h = hits.get(key);
  if (!h || now - h.t > ms) { hits.set(key, { n: 1, t: now }); if (hits.size > 20000) hits.clear(); return false; }
  h.n++; return h.n > max;
}
function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0;
    req.on("data", (c: Buffer) => { size += c.length; if (size > 20000) { reject(new Error("too_big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(new Error("bad_json")); } });
    req.on("error", () => reject(new Error("bad_json")));
  });
}
const same = (a: string, b: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const cleanRef = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 10);

/** Заказ становится оплаченным: выдаётся одноразовый токен, покупатель становится партнёром, начисляются комиссии. Повторный вызов безопасен. */
export function markPaid(id: number): { token: string } | null {
  return db.transaction(() => {
    const o = db.prepare("SELECT * FROM book_orders WHERE id=?").get(id) as Order | undefined;
    if (!o) return null;
    if (o.status === "paid") return { token: o.token || "" };
    if (o.status !== "pending") return null;
    const token = crypto.randomBytes(24).toString("hex");
    db.prepare("UPDATE book_orders SET status='paid', paid_at=?, token=? WHERE id=? AND status='pending'").run(Date.now(), token, id);
    if (o.tier === "partner") ensurePartner(o.buyer, o.ref); // обычная цена: обычный покупатель без партнёрского статуса
    accrueCommissions(id);
    return { token };
  })();
}

async function rpc(method: string, params: unknown[]): Promise<any> {
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) });
  const j = (await r.json()) as { result?: unknown; error?: unknown };
  if (j.error) throw new Error("rpc_error");
  return j.result;
}

/** Проверяет перевод USDC: транзакция успешна, подтверждена, переведено на наш адрес с кошелька покупателя; сумма определяет цену. */
async function verifyUsdc(tx: string, buyer: string): Promise<{ ok: true; paid: number; tier: "full" | "partner" } | { ok: false; error: string }> {
  const rc = await rpc("eth_getTransactionReceipt", [tx]);
  if (!rc) return { ok: false, error: "tx_pending" };
  if (rc.status !== "0x1") return { ok: false, error: "tx_failed" };
  const latest = parseInt(String(await rpc("eth_blockNumber", [])), 16);
  if (!(latest - parseInt(rc.blockNumber, 16) + 1 >= CONFIRMATIONS)) return { ok: false, error: "tx_confirming" };
  const pad = (a: string) => "0x" + a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  let sum = 0n;
  for (const l of (rc.logs || []) as { address: string; topics: string[]; data: string }[]) {
    if (!TOKENS.includes(String(l.address).toLowerCase()) || l.topics?.[0]?.toLowerCase() !== TRANSFER || l.topics.length < 3) continue;
    if (l.topics[1].toLowerCase() !== pad(buyer) || l.topics[2].toLowerCase() !== pad(PAY_WALLET)) continue;
    sum += BigInt(l.data);
  }
  if (sum <= 0n) return { ok: false, error: "no_transfer" };
  const v = Number(sum);
  if (v >= PRICES.USDC.list) return { ok: true, paid: PRICES.USDC.list, tier: "full" };
  if (v >= PRICES.USDC.partner) return { ok: true, paid: PRICES.USDC.partner, tier: "partner" };
  return { ok: false, error: "amount_too_low" };
}

async function ykCall(method: "GET" | "POST", path: string, body?: unknown, idem?: string): Promise<any> {
  const headers: Record<string, string> = { Authorization: "Basic " + Buffer.from(YK_ID + ":" + YK_KEY).toString("base64"), "content-type": "application/json" };
  if (idem) headers["Idempotence-Key"] = idem;
  const r = await fetch(YK_API + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (!r.ok) throw new Error("yk_" + r.status);
  return j;
}
const rubValue = (kop: number) => (kop / 100).toFixed(2);

/** Сверяет платёж в ЮKassa и, если он оплачен на ту же сумму и относится к этому заказу, помечает заказ оплаченным. */
async function ykConfirm(o: Order): Promise<boolean> {
  if (o.status === "paid") return true;
  if (o.status !== "pending" || !o.ext_id) return false;
  const p = await ykCall("GET", "/payments/" + encodeURIComponent(o.ext_id));
  const ok = p?.status === "succeeded" && p?.paid === true && p?.amount?.currency === "RUB"
    && Math.round(parseFloat(p?.amount?.value) * 100) === o.paid && String(p?.metadata?.order) === String(o.id);
  return ok ? !!markPaid(o.id) : false;
}

export async function handleBook(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  const p = url.pathname;
  if (!p.startsWith("/api/book/")) return false;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const bad = (e: string, code = 400) => out(code, { ok: false, error: e });
  try {
    if (req.method === "GET" && p === "/api/book/config") {
      return out(200, { ok: true, prices: PRICES, usdc: { enabled: usdcOn(), wallet: usdcOn() ? PAY_WALLET : "", chainId: 137, tokens: TOKENS, confirmations: CONFIRMATIONS }, rub: { enabled: rubOn() } });
    }
    if (req.method === "POST" && p === "/api/book/usdc") {
      if (!viewer) return bad("auth", 401);
      if (!usdcOn()) return bad("usdc_disabled", 503);
      if (limited("bu:" + viewer, 30, 3600000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const tx = String(m.tx ?? "").trim().toLowerCase();
      if (!TX.test(tx)) return bad("bad_tx");
      const had = db.prepare("SELECT * FROM book_orders WHERE ext_id=?").get(tx) as Order | undefined;
      if (had) return same(had.buyer, viewer) && had.status === "paid" ? out(200, { ok: true, token: had.token, tier: had.tier }) : bad("tx_used", 409);
      const v = await verifyUsdc(tx, viewer);
      if (!v.ok) return bad(v.error, v.error === "tx_pending" || v.error === "tx_confirming" ? 202 : 400);
      const r = db.prepare("INSERT INTO book_orders(buyer,lang,currency,method,tier,list,paid,ref,ext_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,'pending',?)")
        .run(viewer, bookLang(m.lang, "en"), "USDC", "usdc", v.tier, PRICES.USDC.list, v.paid, cleanRef(m.ref), tx, Date.now());
      const done = markPaid(Number(r.lastInsertRowid));
      return done ? out(200, { ok: true, token: done.token, tier: v.tier }) : bad("error");
    }
    if (req.method === "POST" && p === "/api/book/yk_create") {
      if (!viewer) return bad("auth", 401);
      if (!rubOn()) return bad("rub_disabled", 503);
      if (limited("bk:" + viewer, 20, 3600000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const tier = m.tier === "full" ? "full" : "partner";
      const paid = tier === "full" ? PRICES.RUB.list : PRICES.RUB.partner;
      const r = db.prepare("INSERT INTO book_orders(buyer,lang,currency,method,tier,list,paid,ref,status,created) VALUES(?,?,?,?,?,?,?,?,'pending',?)")
        .run(viewer, bookLang(m.lang, "ru"), "RUB", "yookassa", tier, PRICES.RUB.list, paid, cleanRef(m.ref), Date.now());
      const id = Number(r.lastInsertRowid);
      const pay = await ykCall("POST", "/payments", {
        amount: { value: rubValue(paid), currency: "RUB" }, capture: true,
        confirmation: { type: "redirect", return_url: RETURN_URL + (RETURN_URL.includes("?") ? "&" : "?") + "order=" + id },
        description: "Цифровая книга «Вкусно и сытно. Похудей за 30 дней»", metadata: { order: String(id) },
      }, "book-" + id);
      db.prepare("UPDATE book_orders SET ext_id=? WHERE id=?").run(String(pay.id), id);
      return out(200, { ok: true, order: id, url: pay?.confirmation?.confirmation_url || "" });
    }
    if (req.method === "GET" && p === "/api/book/yk_check") {
      if (!viewer) return bad("auth", 401);
      if (limited("bc:" + viewer, 120, 3600000)) return bad("slow_down", 429);
      const o = db.prepare("SELECT * FROM book_orders WHERE id=?").get(Number(url.searchParams.get("order")) || 0) as Order | undefined;
      if (!o || !same(o.buyer, viewer) || o.method !== "yookassa") return bad("not_found", 404);
      const paid = await ykConfirm(o);
      const now = db.prepare("SELECT status, token, tier FROM book_orders WHERE id=?").get(o.id) as { status: string; token: string | null; tier: string };
      return out(200, { ok: true, status: now.status, paid, token: paid ? now.token : null, tier: now.tier });
    }
    if (req.method === "POST" && p === "/api/book/yk") {
      if (!rubOn()) return bad("rub_disabled", 503);
      if (limited("byk", 600, 60000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const id = String((m.object as { id?: unknown } | undefined)?.id ?? "");
      if (m.event === "payment.succeeded" && id) {
        const o = db.prepare("SELECT * FROM book_orders WHERE ext_id=? AND method='yookassa'").get(id) as Order | undefined;
        if (o) await ykConfirm(o);
      }
      return out(200, { ok: true }); // ЮKassa ждёт 200 на любое корректное уведомление
    }
    if (req.method === "POST" && p === "/api/book/refund") {
      if (!viewer) return bad("auth", 401);
      if (!ADMINS.has(viewer.toLowerCase())) return bad("forbidden", 403);
      const m = await readBody(req);
      const o = db.prepare("SELECT * FROM book_orders WHERE id=?").get(Number(m.order) || 0) as Order | undefined;
      if (!o || o.status !== "paid") return bad("not_found", 404);
      db.prepare("UPDATE book_orders SET status='refunded', max_downloads=0 WHERE id=?").run(o.id);
      return out(200, { ok: true, voided: voidOrder(o.id) });
    }
    if (await bookDownloadRoutes(req, res, url, viewer)) return true;
    if (await bookPartnerRoutes(req, res, url, viewer)) return true;
    return bad("not_found", 404);
  } catch (e) {
    const msg = (e as Error)?.message;
    return bad(msg === "too_big" || msg === "bad_json" ? msg : msg === "rpc_error" || /^yk_/.test(msg || "") ? "provider_error" : "error", msg === "too_big" ? 413 : msg === "rpc_error" || /^yk_/.test(msg || "") ? 502 : 400);
  }
}
