// Продажа цифровой книги и партнёрская программа (5 уровней). Здесь только данные и расчёт: таблицы, цепочка спонсоров, деление оплаты, начисление комиссий.
// Оплата, ссылки на скачивание и кабинет партнёра подключаются отдельными файлами.
// Деньги хранятся целыми числами в мелких единицах: USDC = микро-USDC (1 USDC = 1 000 000), RUB = копейки.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 3000");
db.exec(`
CREATE TABLE IF NOT EXISTS book_partners(
  addr TEXT PRIMARY KEY, sponsor TEXT NOT NULL DEFAULT '', code TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS book_orders(
  id INTEGER PRIMARY KEY AUTOINCREMENT, buyer TEXT NOT NULL, lang TEXT NOT NULL, currency TEXT NOT NULL, method TEXT NOT NULL,
  tier TEXT NOT NULL, list INTEGER NOT NULL, paid INTEGER NOT NULL, ref TEXT NOT NULL DEFAULT '', ext_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, paid_at INTEGER NOT NULL DEFAULT 0,
  token TEXT UNIQUE, downloads INTEGER NOT NULL DEFAULT 0, max_downloads INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS bo_buyer ON book_orders(buyer, status);
CREATE TABLE IF NOT EXISTS book_commissions(
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, level INTEGER NOT NULL, addr TEXT NOT NULL, currency TEXT NOT NULL,
  amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'hold', created INTEGER NOT NULL, release_at INTEGER NOT NULL,
  UNIQUE(order_id, level));
CREATE INDEX IF NOT EXISTS bc_addr ON book_commissions(addr, status);
CREATE TABLE IF NOT EXISTS book_payouts(
  id INTEGER PRIMARY KEY AUTOINCREMENT, addr TEXT NOT NULL, currency TEXT NOT NULL, amount INTEGER NOT NULL, created INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '');
`);

const numEnv = (k: string, d: number) => { const n = Number(process.env[k]); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };

export type Currency = "USDC" | "RUB";
/** Доли уровней в сотых долях процента от оплаченной цены: 30% / 10% / 5% / 3% / 2% (вместе 50%). Остальное получает организатор. */
export const LEVELS_BP = [3000, 1000, 500, 300, 200];
/** Цены: обычная и партнёрская (вдвое ниже). USDC в микро-USDC, RUB в копейках. Меняются переменными в /etc/chessbet.env. */
export const PRICES: Record<Currency, { list: number; partner: number }> = {
  USDC: { list: numEnv("BOOK_LIST_USDC_MICRO", 11_000_000), partner: numEnv("BOOK_PARTNER_USDC_MICRO", 5_500_000) },
  RUB: { list: numEnv("BOOK_LIST_RUB_KOP", 99_000), partner: numEnv("BOOK_PARTNER_RUB_KOP", 49_500) },
};
/** Комиссия считается подтверждённой после этого срока (совпадает со сроком возврата). */
export const HOLD_MS = numEnv("BOOK_HOLD_DAYS", 7) * 86400000;

const same = (a: string, b: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Делит оплату: chain[0] = прямой спонсор покупателя (уровень 1), chain[1] = его спонсор (уровень 2) и так далее.
 *  Если на уровне нет партнёра, эта доля остаётся организатору. Каждая доля округляется вниз, остаток тоже у организатора. */
export function splitSale(paid: number, chain: string[]): { levels: { level: number; addr: string; amount: number }[]; organizer: number } {
  const levels: { level: number; addr: string; amount: number }[] = [];
  let sum = 0;
  for (let i = 0; i < LEVELS_BP.length; i++) {
    const addr = chain[i];
    if (!addr) break;
    const amount = Math.floor((paid * LEVELS_BP[i]) / 10000);
    if (amount <= 0) continue;
    levels.push({ level: i + 1, addr, amount });
    sum += amount;
  }
  return { levels, organizer: paid - sum };
}

/** Цепочка спонсоров покупателя, до 5 уровней; без повторов (защита от петель). */
export function sponsorChain(addr: string): string[] {
  const out: string[] = [], seen = new Set<string>([addr.toLowerCase()]);
  let cur = addr;
  for (let i = 0; i < LEVELS_BP.length; i++) {
    const r = db.prepare("SELECT sponsor FROM book_partners WHERE lower(addr)=lower(?)").get(cur) as { sponsor: string } | undefined;
    const s = r?.sponsor || "";
    if (!s || seen.has(s.toLowerCase())) break;
    seen.add(s.toLowerCase()); out.push(s); cur = s;
  }
  return out;
}

const newCode = () => crypto.randomBytes(5).toString("hex"); // 10 знаков a-f0-9

/** Регистрирует партнёра при первой оплаченной покупке. Спонсор берётся по реферальному коду и фиксируется навсегда.
 *  Нельзя быть своим спонсором; спонсором может быть только уже действующий партнёр. */
export function ensurePartner(addr: string, refCode: string): { code: string; sponsor: string; isNew: boolean } {
  const have = db.prepare("SELECT code, sponsor FROM book_partners WHERE lower(addr)=lower(?)").get(addr) as { code: string; sponsor: string } | undefined;
  if (have) return { ...have, isNew: false };
  let sponsor = "";
  const code = String(refCode || "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 10);
  if (code) {
    const sp = db.prepare("SELECT addr FROM book_partners WHERE code=?").get(code) as { addr: string } | undefined;
    if (sp && !same(sp.addr, addr)) sponsor = sp.addr;
  }
  for (let i = 0; i < 5; i++) {
    const c = newCode();
    try { db.prepare("INSERT INTO book_partners(addr,sponsor,code,created) VALUES(?,?,?,?)").run(addr, sponsor, c, Date.now()); return { code: c, sponsor, isNew: true }; }
    catch (e) { if (!/UNIQUE/i.test(String((e as Error).message))) throw e; }
  }
  throw new Error("code_collision");
}

/** Цепочка для комиссий по заказу. Партнёр: его сторонний спонсор и выше. Обычный покупатель (не партнёр): партнёр по реферальному коду заказа и его спонсоры. */
function chainFor(orderId: number, buyer: string): string[] {
  if (db.prepare("SELECT 1 FROM book_partners WHERE lower(addr)=lower(?)").get(buyer)) return sponsorChain(buyer);
  const o = db.prepare("SELECT ref FROM book_orders WHERE id=?").get(orderId) as { ref: string } | undefined;
  const code = String(o?.ref || "").toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 10);
  const sp = code ? (db.prepare("SELECT addr FROM book_partners WHERE code=?").get(code) as { addr: string } | undefined) : undefined;
  if (!sp || same(sp.addr, buyer)) return [];
  return [sp.addr, ...sponsorChain(sp.addr)].slice(0, LEVELS_BP.length);
}

/** Начисляет комиссии по оплаченному заказу (один раз: повторный вызов ничего не меняет). Возвращает долю организатора. */
export function accrueCommissions(orderId: number): { levels: { level: number; addr: string; amount: number }[]; organizer: number } | null {
  const o = db.prepare("SELECT * FROM book_orders WHERE id=? AND status='paid'").get(orderId) as
    { id: number; buyer: string; currency: Currency; paid: number; paid_at: number } | undefined;
  if (!o) return null;
  const sp = splitSale(o.paid, chainFor(o.id, o.buyer));
  const ins = db.prepare("INSERT OR IGNORE INTO book_commissions(order_id,level,addr,currency,amount,status,created,release_at) VALUES(?,?,?,?,?,'hold',?,?)");
  db.transaction(() => { for (const l of sp.levels) ins.run(o.id, l.level, l.addr, o.currency, l.amount, Date.now(), (o.paid_at || Date.now()) + HOLD_MS); })();
  return sp;
}

/** Переводит комиссии, у которых прошёл срок возврата, в «доступно к выплате». Вернувшиеся заказы не трогает. */
export function releaseDue(now = Date.now()): number {
  return db.prepare(`UPDATE book_commissions SET status='available' WHERE status='hold' AND release_at<=?
    AND order_id IN (SELECT id FROM book_orders WHERE status='paid')`).run(now).changes;
}

/** При возврате оплаты комиссии по заказу аннулируются, если ещё не выплачены. */
export function voidOrder(orderId: number): number {
  return db.prepare("UPDATE book_commissions SET status='void' WHERE order_id=? AND status IN ('hold','available')").run(orderId).changes;
}

/** Баланс партнёра по валютам: ожидает / доступно / выплачено. */
export function balances(addr: string): Record<Currency, { hold: number; available: number; paid: number }> {
  const res = { USDC: { hold: 0, available: 0, paid: 0 }, RUB: { hold: 0, available: 0, paid: 0 } } as Record<Currency, { hold: number; available: number; paid: number }>;
  const rows = db.prepare("SELECT currency, status, SUM(amount) AS s FROM book_commissions WHERE lower(addr)=lower(?) GROUP BY currency, status").all(addr) as { currency: Currency; status: string; s: number }[];
  for (const r of rows) if (res[r.currency] && (r.status === "hold" || r.status === "available" || r.status === "paid")) res[r.currency][r.status] = r.s;
  return res;
}

export { db as bookDb };
