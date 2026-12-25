// Скачивание книги по одноразовой ссылке и «мои покупки». Подключается из bookpay.ts.
//   GET  /api/book/get?token=T                 сведения о ссылке (ничего не расходует: безопасно для предпросмотра ссылок в мессенджерах)
//   GET  /api/book/get?token=T&go=1&lang=ru    скачать PDF (расходует одну попытку; если загрузка оборвалась, попытка возвращается)
//   GET  /api/book/mine                        мои покупки, ссылки и партнёрский код (нужен вход)
//   POST /api/book/regrant {order, add}        только администратор: добавить попытки скачивания
// Файлы лежат на сервере: BOOK_DIR (по умолчанию ./data/books), имена book_ru.pdf, book_en.pdf и book_es.pdf. В репозиторий они не попадают.
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import { bookDb as db } from "./bookshop.js";

const BOOK_DIR = process.env.BOOK_DIR || "./data/books";
const ADMINS = new Set((process.env.MOD_ADMIN || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^0x[0-9a-f]{40}$/.test(s)));
const NAMES: Record<string, string> = { ru: "Vkusno-i-sytno_Pohudey-za-30-dney_RU.pdf", en: "The-Magic-of-Healthy-Eating_30-Day-Plan_EN.pdf", es: "Sabroso-y-saciante_Adelgaza-en-30-dias_ES.pdf" };
const TOKEN = /^[0-9a-f]{48}$/;
type OrderRow = { id: number; buyer: string; lang: string; tier: string; status: string; created: number; paid_at: number; token: string | null; downloads: number; max_downloads: number };

const fileOf = (lang: string) => path.join(BOOK_DIR, "book_" + lang + ".pdf");
const available = () => Object.keys(NAMES).filter((l) => { try { return fs.statSync(fileOf(l)).isFile(); } catch { return false; } });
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

export async function bookDownloadRoutes(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  const p = url.pathname;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const bad = (e: string, code = 400) => out(code, { ok: false, error: e });

  if (req.method === "GET" && p === "/api/book/get") {
    const token = String(url.searchParams.get("token") || "").toLowerCase();
    if (!TOKEN.test(token)) return bad("bad_token");
    if (limited("bgt:" + token, 30, 3600000) || limited("bgall", 3000, 60000)) return bad("slow_down", 429);
    const o = db.prepare("SELECT * FROM book_orders WHERE token=?").get(token) as OrderRow | undefined;
    if (!o) return bad("not_found", 404);
    if (o.status !== "paid") return bad(o.status === "refunded" ? "refunded" : "not_found", o.status === "refunded" ? 410 : 404);
    const left = Math.max(0, o.max_downloads - o.downloads), langs = available();
    if (url.searchParams.get("go") !== "1") return out(200, { ok: true, left, langs, lang: o.lang });
    if (left <= 0) return bad("used", 403);
    const lang = langs.includes(String(url.searchParams.get("lang") || "")) ? String(url.searchParams.get("lang")) : (langs.includes(o.lang) ? o.lang : langs[0]);
    if (!lang) return bad("file_missing", 503);
    const file = fileOf(lang);
    const size = fs.statSync(file).size;
    // занимаем попытку одним атомарным запросом (две вкладки одновременно не скачают дважды)
    if (db.prepare("UPDATE book_orders SET downloads=downloads+1 WHERE id=? AND status='paid' AND downloads<max_downloads").run(o.id).changes !== 1) return bad("used", 403);
    res.writeHead(200, {
      "Content-Type": "application/pdf", "Content-Length": size, "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="${NAMES[lang]}"`, "X-Content-Type-Options": "nosniff",
    });
    const rs = fs.createReadStream(file);
    // если загрузка оборвалась до конца, попытка возвращается
    res.on("close", () => { if (!res.writableFinished) db.prepare("UPDATE book_orders SET downloads=MAX(downloads-1,0) WHERE id=?").run(o.id); });
    rs.on("error", () => { res.destroy(); });
    rs.pipe(res);
    return true;
  }
  if (req.method === "GET" && p === "/api/book/mine") {
    if (!viewer) return bad("auth", 401);
    const rows = db.prepare("SELECT * FROM book_orders WHERE lower(buyer)=lower(?) AND status IN ('paid','refunded') ORDER BY id DESC LIMIT 50").all(viewer) as OrderRow[];
    const pr = db.prepare("SELECT code FROM book_partners WHERE lower(addr)=lower(?)").get(viewer) as { code: string } | undefined;
    return out(200, {
      ok: true, partner: pr ? { code: pr.code } : null,
      orders: rows.map((r) => ({ id: r.id, lang: r.lang, tier: r.tier, status: r.status, created: r.created, token: r.status === "paid" ? r.token : null, left: Math.max(0, r.max_downloads - r.downloads) })),
    });
  }
  if (req.method === "POST" && p === "/api/book/regrant") {
    if (!viewer) return bad("auth", 401);
    if (!ADMINS.has(viewer.toLowerCase())) return bad("forbidden", 403);
    const m = await readBody(req);
    const add = Math.min(5, Math.max(1, Math.floor(Number(m.add) || 1)));
    const r = db.prepare("UPDATE book_orders SET max_downloads=max_downloads+? WHERE id=? AND status='paid'").run(add, Number(m.order) || 0);
    return r.changes ? out(200, { ok: true }) : bad("not_found", 404);
  }
  return false;
}
