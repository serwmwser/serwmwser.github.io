// Кабинет партнёра книги и ручные выплаты. Подключается из bookpay.ts.
//   GET  /api/book/partner                 мои балансы, комиссии, число партнёров по уровням, заявки на выплату (нужен вход)
//   POST /api/book/payout {currency, dest} заявка на выплату всей доступной суммы (USDC: адрес кошелька, RUB: реквизиты для СБП)
//   GET  /api/book/admin                   администратор: заявки на выплату и итоги
//   POST /api/book/admin/paid {id, note}   администратор: заявка выплачена
//   POST /api/book/admin/reject {id, note} администратор: заявка отклонена, суммы возвращаются в «доступно»
// Комиссия становится доступной через 7 дней после оплаты (проверка выполняется при каждом обращении, отдельный планировщик не нужен).
import type http from "node:http";
import { bookDb as db, releaseDue, type Currency } from "./bookshop.js";

const num = (k: string, d: number) => { const n = Number(process.env[k]); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };
const MIN: Record<Currency, number> = { USDC: num("BOOK_MIN_PAYOUT_USDC_MICRO", 10_000_000), RUB: num("BOOK_MIN_PAYOUT_RUB_KOP", 100_000) };
const ADMINS = new Set((process.env.MOD_ADMIN || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^0x[0-9a-f]{40}$/.test(s)));
const isAdm = (a: string) => !!a && ADMINS.has(a.toLowerCase());

db.exec(`
CREATE TABLE IF NOT EXISTS book_payout_requests(
  id INTEGER PRIMARY KEY AUTOINCREMENT, addr TEXT NOT NULL, currency TEXT NOT NULL, amount INTEGER NOT NULL, dest TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested', created INTEGER NOT NULL, done_at INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS bpr_addr ON book_payout_requests(addr, status);
`);
if (!(db.prepare("PRAGMA table_info(book_commissions)").all() as { name: string }[]).some((c) => c.name === "req")) {
  db.exec("ALTER TABLE book_commissions ADD COLUMN req INTEGER NOT NULL DEFAULT 0");
}

type Req = { id: number; addr: string; currency: Currency; amount: number; dest: string; status: string; created: number; done_at: number; note: string };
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
const cleanNote = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001F\u007F‪-‮]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function money(addr: string) {
  const res = { USDC: { hold: 0, available: 0, requested: 0, paid: 0 }, RUB: { hold: 0, available: 0, requested: 0, paid: 0 } } as Record<Currency, Record<string, number>>;
  const rows = db.prepare("SELECT currency, status, SUM(amount) AS s FROM book_commissions WHERE lower(addr)=lower(?) GROUP BY currency, status").all(addr) as { currency: Currency; status: string; s: number }[];
  for (const r of rows) if (res[r.currency] && r.status in res[r.currency]) res[r.currency][r.status] = r.s;
  return res;
}

export async function bookPartnerRoutes(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  const p = url.pathname;
  if (!(p === "/api/book/partner" || p === "/api/book/payout" || p === "/api/book/admin" || p.startsWith("/api/book/admin/"))) return false;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const bad = (e: string, code = 400) => out(code, { ok: false, error: e });
  if (!viewer) return bad("auth", 401);
  try {
    releaseDue();
    if (req.method === "GET" && p === "/api/book/partner") {
      const me = db.prepare("SELECT code FROM book_partners WHERE lower(addr)=lower(?)").get(viewer) as { code: string } | undefined;
      const admin = isAdm(viewer);
      if (!me) return out(200, { ok: true, partner: null, admin, min: MIN });
      const team = db.prepare(`WITH RECURSIVE t(addr, lvl) AS (
          SELECT addr, 1 FROM book_partners WHERE lower(sponsor)=lower(?)
          UNION ALL SELECT p.addr, t.lvl+1 FROM book_partners p JOIN t ON lower(p.sponsor)=lower(t.addr) WHERE t.lvl<5)
        SELECT lvl, COUNT(*) AS n FROM t GROUP BY lvl`).all(viewer) as { lvl: number; n: number }[];
      const levels = [0, 0, 0, 0, 0]; for (const r of team) levels[r.lvl - 1] = r.n;
      const commissions = db.prepare("SELECT id, order_id AS orderId, level, amount, currency, status, created, release_at AS releaseAt FROM book_commissions WHERE lower(addr)=lower(?) ORDER BY id DESC LIMIT 50").all(viewer);
      const requests = db.prepare("SELECT id, currency, amount, dest, status, created, done_at AS doneAt, note FROM book_payout_requests WHERE lower(addr)=lower(?) ORDER BY id DESC LIMIT 20").all(viewer);
      return out(200, { ok: true, partner: { code: me.code }, admin, min: MIN, balances: money(viewer), team: levels, commissions, requests });
    }
    if (req.method === "POST" && p === "/api/book/payout") {
      if (limited("bp:" + viewer, 10, 3600000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const cur: Currency | "" = m.currency === "USDC" ? "USDC" : m.currency === "RUB" ? "RUB" : "";
      if (!cur) return bad("bad_currency");
      let dest = cleanNote(m.dest, 120);
      if (cur === "USDC") { if (!dest) dest = viewer; if (!/^0x[0-9a-fA-F]{40}$/.test(dest)) return bad("bad_dest"); }
      else if (dest.length < 6) return bad("bad_dest");
      const r = db.transaction(() => {
        if (db.prepare("SELECT 1 FROM book_payout_requests WHERE lower(addr)=lower(?) AND currency=? AND status='requested'").get(viewer, cur)) return "already_requested";
        const rows = db.prepare("SELECT id, amount FROM book_commissions WHERE lower(addr)=lower(?) AND currency=? AND status='available'").all(viewer, cur) as { id: number; amount: number }[];
        const sum = rows.reduce((s, x) => s + x.amount, 0);
        if (sum < MIN[cur]) return "below_min";
        const id = Number(db.prepare("INSERT INTO book_payout_requests(addr,currency,amount,dest,created) VALUES(?,?,?,?,?)").run(viewer, cur, sum, dest, Date.now()).lastInsertRowid);
        db.prepare("UPDATE book_commissions SET status='requested', req=? WHERE lower(addr)=lower(?) AND currency=? AND status='available'").run(id, viewer, cur);
        return id;
      })();
      return typeof r === "string" ? bad(r, r === "already_requested" ? 409 : 400) : out(200, { ok: true, id: r });
    }
    // ---- администратор
    if (!isAdm(viewer)) return bad("forbidden", 403);
    if (req.method === "GET" && p === "/api/book/admin") {
      const reqs = db.prepare(`SELECT r.id, r.addr, u.name, r.currency, r.amount, r.dest, r.created FROM book_payout_requests r LEFT JOIN users u ON lower(u.addr)=lower(r.addr)
        WHERE r.status='requested' ORDER BY r.id`).all();
      const sales = db.prepare("SELECT currency, tier, COUNT(*) AS n, SUM(paid) AS sum FROM book_orders WHERE status='paid' GROUP BY currency, tier").all();
      const liab = db.prepare("SELECT currency, status, SUM(amount) AS sum FROM book_commissions WHERE status IN ('hold','available','requested') GROUP BY currency, status").all();
      const paid = db.prepare("SELECT currency, SUM(amount) AS sum FROM book_payouts GROUP BY currency").all();
      return out(200, { ok: true, requests: reqs, sales, liabilities: liab, paidOut: paid });
    }
    if (req.method === "POST" && (p === "/api/book/admin/paid" || p === "/api/book/admin/reject")) {
      const m = await readBody(req);
      const note = cleanNote(m.note, 200);
      const ok = db.transaction(() => {
        const r = db.prepare("SELECT * FROM book_payout_requests WHERE id=? AND status='requested'").get(Number(m.id) || 0) as Req | undefined;
        if (!r) return false;
        if (p.endsWith("/paid")) {
          db.prepare("UPDATE book_payout_requests SET status='paid', done_at=?, note=? WHERE id=?").run(Date.now(), note, r.id);
          db.prepare("UPDATE book_commissions SET status='paid' WHERE req=? AND status='requested'").run(r.id);
          db.prepare("INSERT INTO book_payouts(addr,currency,amount,created,note) VALUES(?,?,?,?,?)").run(r.addr, r.currency, r.amount, Date.now(), "req " + r.id + (note ? ": " + note : ""));
        } else {
          db.prepare("UPDATE book_payout_requests SET status='rejected', done_at=?, note=? WHERE id=?").run(Date.now(), note, r.id);
          db.prepare("UPDATE book_commissions SET status='available', req=0 WHERE req=? AND status='requested'").run(r.id);
        }
        return true;
      })();
      return ok ? out(200, { ok: true }) : bad("not_found", 404);
    }
    return bad("not_found", 404);
  } catch (e) {
    const m = (e as Error)?.message;
    return bad(m === "too_big" || m === "bad_json" ? m : "error", m === "too_big" ? 413 : 400);
  }
}
