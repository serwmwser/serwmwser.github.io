// Баллы TCH за звонки (этап 2): внутренний баланс на сайте, вывод на кошелёк появится позже (этап 3).
// Ставка за звонок: 1 TCH за час на пару, поровну, то есть по 0,5 TCH в час каждому (см. MICRO_PER_HOUR_EACH). Награды за партии и посты: ниже.
// Единица учёта: 1 микро = 0,000001 TCH (целые числа, без ошибок округления).
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import Database from "better-sqlite3";
import { ethers } from "ethers";
import type { CallInfo } from "./calls.js";
import type { FinishInfo } from "./rooms.js";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 3000");
db.exec(`
CREATE TABLE IF NOT EXISTS tch_bal(addr TEXT PRIMARY KEY, micro INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS tch_log(
  call_id TEXT NOT NULL, addr TEXT NOT NULL, peer TEXT NOT NULL, micro INTEGER NOT NULL, secs INTEGER NOT NULL, created INTEGER NOT NULL,
  PRIMARY KEY(call_id, addr));
CREATE INDEX IF NOT EXISTS tch_log_addr ON tch_log(addr, created);
CREATE INDEX IF NOT EXISTS tch_log_created ON tch_log(created);
`);
try { db.exec("ALTER TABLE tch_log ADD COLUMN kind TEXT NOT NULL DEFAULT 'call'"); } catch { /* колонка уже есть */ }
db.exec(`
CREATE TABLE IF NOT EXISTS tch_claims(
  id INTEGER PRIMARY KEY AUTOINCREMENT, addr TEXT NOT NULL, micro INTEGER NOT NULL, nonce INTEGER NOT NULL,
  deadline INTEGER NOT NULL, sig TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tch_claims_addr ON tch_claims(addr, status);
CREATE TABLE IF NOT EXISTS ref_links(invitee TEXT PRIMARY KEY, inviter TEXT NOT NULL, src TEXT NOT NULL DEFAULT 'link', created INTEGER NOT NULL);
`);

const DAY = 86400000;
/** Микро-TCH (1 TCH = 1 000 000) каждому участнику за час разговора. Старт: 1 TCH в час на пару = 0,5 TCH каждому. Повышается переменной TCH_HOUR_EACH_MICRO без правки кода */
export const MICRO_PER_HOUR_EACH = Number(process.env.TCH_HOUR_EACH_MICRO || 500_000);
const MIN_SECS = 60;                    // звонок короче минуты не считается
const MAX_CALL_SECS = 2 * 3600;         // один звонок учитывается максимум 2 часа
const USER_DAY_SECS = 3 * 3600;         // на человека не больше 3 часов в сутки
const PAIR_DAY_SECS = 3600;             // на одну пару собеседников не больше 1 часа в сутки
const MIN_AGE_MS = DAY;                 // профиль должен существовать минимум сутки
const DAY_POOL_MICRO = Number(process.env.TCH_DAY_POOL_MICRO || 5_000_000_000); // общий лимит начислений за сутки (по умолчанию 5 000 TCH)

type CallerRow = { addr: string; created: number; banned: number };
const user = (a: string) => db.prepare("SELECT addr,created,banned FROM users WHERE addr=?").get(a) as CallerRow | undefined;
const blocked = (x: string, y: string) => { try { return !!db.prepare("SELECT 1 FROM dm_blocks WHERE a=? AND b=?").get(x, y); } catch { return false; } };
const usedSecs = (addr: string, since: number) => (db.prepare("SELECT COALESCE(SUM(secs),0) s FROM tch_log WHERE addr=? AND created>=?").get(addr, since) as { s: number }).s;
const usedPair = (a: string, b: string, since: number) => (db.prepare("SELECT COALESCE(SUM(secs),0) s FROM tch_log WHERE addr=? AND peer=? AND created>=?").get(a, b, since) as { s: number }).s;
const dayEmission = (since: number) => (db.prepare("SELECT COALESCE(SUM(micro),0) m FROM tch_log WHERE created>=?").get(since) as { m: number }).m;

const addBal = db.prepare("INSERT INTO tch_bal(addr,micro) VALUES(?,?) ON CONFLICT(addr) DO UPDATE SET micro=micro+excluded.micro");
const addLog = db.prepare("INSERT OR IGNORE INTO tch_log(call_id,addr,peer,micro,secs,created) VALUES(?,?,?,?,?,?)");

// ---------- награды за партии и посты (небольшие, с дневными лимитами) ----------
const numEnv = (k: string, d: number) => { const v = Number(process.env[k]); return process.env[k] !== undefined && process.env[k] !== "" && Number.isFinite(v) && v >= 0 ? v : d; };
const GAME_MICRO = numEnv("TCH_GAME_MICRO", 20_000);        // 0,02 TCH за партию
const GAME_DAY_MAX = numEnv("TCH_GAME_DAY_MAX", 5);         // партий в сутки на человека
const GAME_PAIR_DAY_MAX = numEnv("TCH_GAME_PAIR_DAY_MAX", 2); // партий в сутки с одним соперником
const GAME_MIN_PLIES = numEnv("TCH_GAME_MIN_PLIES", 20);    // 20 полуходов = 10 ходов каждого
const POST_MICRO = numEnv("TCH_POST_MICRO", 10_000);        // 0,01 TCH за пост
const POST_DAY_MAX = numEnv("TCH_POST_DAY_MAX", 3);         // постов в сутки
const POST_MIN_LEN = numEnv("TCH_POST_MIN_LEN", 30);        // минимум символов
const ACT_DAY_MICRO = numEnv("TCH_ACT_DAY_MICRO", 200_000); // всё за партии и посты не больше 0,2 TCH в сутки на человека

const eligible = (a: string, now: number) => { const u = user(a); return !!u && !u.banned && now - u.created >= MIN_AGE_MS; };
const countKind = (addr: string, kind: string, since: number) => (db.prepare("SELECT COUNT(*) n FROM tch_log WHERE addr=? AND kind=? AND created>=?").get(addr, kind, since) as { n: number }).n;
const actMicro = (addr: string, since: number) => (db.prepare("SELECT COALESCE(SUM(micro),0) m FROM tch_log WHERE addr=? AND kind IN ('game','post') AND created>=?").get(addr, since) as { m: number }).m;
const addAct = db.prepare("INSERT OR IGNORE INTO tch_log(call_id,addr,peer,micro,secs,created,kind) VALUES(?,?,?,?,?,?,?)");

/** Начислить за действие; false = не начислено (лимит, возраст профиля, дубликат) */
function awardAct(addr: string, kind: "game" | "post", key: string, micro: number, peer: string, dayMax: number, now: number): boolean {
  if (micro < 1 || !eligible(addr, now)) return false;
  const since = now - DAY;
  if (db.prepare("SELECT 1 FROM tch_log WHERE call_id=? AND addr=?").get(key, addr)) return false;
  if (countKind(addr, kind, since) >= dayMax) return false;
  if (actMicro(addr, since) + micro > ACT_DAY_MICRO) return false;
  if (dayEmission(since) + micro > DAY_POOL_MICRO) return false;
  db.transaction(() => { addAct.run(key, addr, peer, micro, 0, now, kind); addBal.run(addr, micro); })();
  refBonus(addr, micro, key, now);
  return true;
}

/** Партия с живым соперником окончена (бесплатные комнаты): награда обоим игрокам с аккаунтами */
export function tchOnGame(i: FinishInfo) {
  try {
    const now = Date.now();
    if (!i.w || !i.b || i.w === i.b || i.plies < GAME_MIN_PLIES) return;
    if (blocked(i.w, i.b) || blocked(i.b, i.w)) return;
    if (!eligible(i.w, now) || !eligible(i.b, now)) return; // оба профиля старше суток, иначе награды нет ни у кого
    const since = now - DAY;
    const pairGames = (a: string, b: string) => (db.prepare("SELECT COUNT(*) n FROM tch_log WHERE addr=? AND kind='game' AND peer=? AND created>=?").get(a, b, since) as { n: number }).n;
    if (pairGames(i.w, i.b) >= GAME_PAIR_DAY_MAX || pairGames(i.b, i.w) >= GAME_PAIR_DAY_MAX) return;
    const key = "g:" + i.id + ":" + now;
    awardAct(i.w, "game", key, GAME_MICRO, i.b, GAME_DAY_MAX, now);
    awardAct(i.b, "game", key, GAME_MICRO, i.w, GAME_DAY_MAX, now);
  } catch (e) { console.error("tchOnGame", e); }
}

/** Новый пост: награда автору. Короткие и повторяющиеся тексты не считаются */
export function tchOnPost(addr: string, postId: number, text: string) {
  try {
    const now = Date.now();
    const t = String(text || "").trim();
    if (t.length < POST_MIN_LEN) return;
    try { if (db.prepare("SELECT 1 FROM posts WHERE addr=? AND text=? AND id<>? AND created>=?").get(addr, text, postId, now - DAY)) return; } catch { /* таблицы постов нет в тесте */ }
    awardAct(addr, "post", "p:" + postId, POST_MICRO, "", POST_DAY_MAX, now);
  } catch (e) { console.error("tchOnPost", e); }
}

export const CPOST_MICRO = numEnv("TCH_CPOST_MICRO", 2_000); // 0,002 TCH за пост в сообществе
/** Новый пост в сообществе: награда автору в TCH. Лимиты общие с постами профиля: 3 в сутки, профиль старше суток, общий пул; короткие и повторные тексты не считаются */
export function tchOnCommunityPost(addr: string, postId: number, text: string): boolean {
  try {
    const now = Date.now();
    const t = String(text || "").trim();
    if (t.length < POST_MIN_LEN) return false;
    try { if (db.prepare("SELECT 1 FROM cposts WHERE author=? AND text=? AND id<>? AND created>=?").get(addr, text, postId, now - DAY)) return false; } catch { /* таблицы постов сообществ нет в тесте */ }
    return awardAct(addr, "post", "cp:" + postId, CPOST_MICRO, "", POST_DAY_MAX, now);
  } catch (e) { console.error("tchOnCommunityPost", e); return false; }
}


// ---------- реферальный бонус (белая бумага, раздел 10): % от наград друзей, сверху, из резерва ----------
const REF_PCT = [numEnv("TCH_REF_PCT1", 10), numEnv("TCH_REF_PCT2", 20), numEnv("TCH_REF_PCT3", 30)];
const REF_T2 = numEnv("TCH_REF_T2", 21);   // от 21 учтённого друга — второй уровень
const REF_T3 = numEnv("TCH_REF_T3", 101);  // от 101 — третий
/** Друг «учтён» после первой награды TCH (звонок, партия или пост) */
const countedFriends = (inviter: string) => (db.prepare("SELECT COUNT(*) n FROM ref_links r WHERE r.inviter=? AND EXISTS (SELECT 1 FROM tch_log l WHERE l.addr=r.invitee AND l.kind IN ('call','game','post'))").get(inviter) as { n: number }).n;
const refPct = (n: number) => (n >= REF_T3 ? REF_PCT[2] : n >= REF_T2 ? REF_PCT[1] : REF_PCT[0]);

/** После награды другу начисляем пригласившему бонус. Друг ничего не теряет. Лимиты суток общие, повторов нет */
function refBonus(invitee: string, micro: number, key: string, now: number) {
  try {
    const row = db.prepare("SELECT inviter FROM ref_links WHERE invitee=?").get(invitee) as { inviter: string } | undefined;
    if (!row || row.inviter === invitee || !eligible(row.inviter, now)) return;
    const bonus = Math.floor((micro * refPct(countedFriends(row.inviter))) / 100);
    if (bonus < 1) return;
    if (dayEmission(now - DAY) + bonus > DAY_POOL_MICRO) return;
    const k = "r:" + key + ":" + invitee;
    db.transaction(() => { if (addAct.run(k, row.inviter, invitee, bonus, 0, now, "ref").changes > 0) addBal.run(row.inviter, bonus); })();
  } catch (e) { console.error("tch refBonus", e); }
}
function refStats(addr: string) {
  try {
    const counted = countedFriends(addr);
    const total = (db.prepare("SELECT COALESCE(SUM(micro),0) m FROM tch_log WHERE addr=? AND kind='ref'").get(addr) as { m: number }).m;
    return { pct: refPct(counted), counted, total, t2: REF_T2, t3: REF_T3 };
  } catch { return { pct: REF_PCT[0], counted: 0, total: 0, t2: REF_T2, t3: REF_T3 }; }
}

/** Результат начисления для тестов и журнала */
export type Award = { ok: boolean; reason?: string; secs?: number; each?: number };

/** Вызывается сервером звонков после каждого завершённого разговора */
export function tchOnCall(c: CallInfo): Award {
  const now = Date.now();
  if (c.secs < MIN_SECS) return { ok: false, reason: "short" };
  if (c.a === c.b) return { ok: false, reason: "self" };
  const ua = user(c.a), ub = user(c.b);
  if (!ua || !ub || ua.banned || ub.banned) return { ok: false, reason: "no_profile" };
  if (now - ua.created < MIN_AGE_MS || now - ub.created < MIN_AGE_MS) return { ok: false, reason: "too_new" };
  if (blocked(c.a, c.b) || blocked(c.b, c.a)) return { ok: false, reason: "blocked" };
  if (db.prepare("SELECT 1 FROM tch_log WHERE call_id=?").get(c.id)) return { ok: false, reason: "duplicate" };

  const since = now - DAY;
  const secs = Math.min(
    Math.min(c.secs, MAX_CALL_SECS),
    USER_DAY_SECS - usedSecs(c.a, since),
    USER_DAY_SECS - usedSecs(c.b, since),
    PAIR_DAY_SECS - usedPair(c.a, c.b, since),
  );
  if (secs < 1) return { ok: false, reason: "limit" };
  const each = Math.floor((secs * MICRO_PER_HOUR_EACH) / 3600);
  if (each < 1) return { ok: false, reason: "tiny" };
  if (dayEmission(since) + 2 * each > DAY_POOL_MICRO) return { ok: false, reason: "pool_day" };

  db.transaction(() => {
    addLog.run(c.id, c.a, c.b, each, secs, now);
    addLog.run(c.id, c.b, c.a, each, secs, now);
    addBal.run(c.a, each);
    addBal.run(c.b, each);
  })();
  refBonus(c.a, each, c.id, now);
  refBonus(c.b, each, c.id, now);
  return { ok: true, secs, each };
}

// ---------- вывод баллов на кошелёк: сервер подписывает заявку, пользователь забирает TCH из RewardPool ----------
// Нужны переменные: TCH_SIGNER_PK (ключ кошелька-подписанта, только на сервере), RPC_URL (уже есть). Без ключа вывод выключен.
const POOL = process.env.TCH_POOL || "0xE0A3309E1e36fEfEadF87c25767Ff5380afe35f5";
const CHAIN_ID = Number(process.env.CHAIN_ID ?? "137");
const MIN_CLAIM_MICRO = numEnv("TCH_MIN_CLAIM_MICRO", 1_000_000); // минимум 1 TCH
const CLAIM_TTL_S = 3600;                                          // подпись действует час
const POOL_ABI = ["function nonces(address) view returns (uint256)", "function signer() view returns (address)"];
let signerWallet: ethers.Wallet | null = null;
try { if (process.env.TCH_SIGNER_PK) signerWallet = new ethers.Wallet(process.env.TCH_SIGNER_PK); } catch { console.error("tch: TCH_SIGNER_PK некорректен, вывод выключен"); }
let pool: ethers.Contract | null = null;
const getPool = () => {
  if (pool) return pool;
  const rpc = (process.env.RPC_URL || "").split(",")[0].trim();
  const net = ethers.Network.from(CHAIN_ID);
  pool = new ethers.Contract(POOL, POOL_ABI, new ethers.JsonRpcProvider(rpc, net, { staticNetwork: net, batchMaxCount: 1 }));
  return pool;
};
let signerChecked: boolean | null = null;
async function signerOk(): Promise<boolean> {
  if (!signerWallet) return false;
  if (signerChecked !== null) return signerChecked;
  try { signerChecked = String(await getPool().signer()).toLowerCase() === signerWallet.address.toLowerCase(); if (!signerChecked) console.error("tch: ключ TCH_SIGNER_PK не совпадает с подписантом контракта, вывод выключен"); }
  catch { return false; } // сеть недоступна: проверим в следующий раз
  return signerChecked;
}
console.log("tch: вывод баллов " + (signerWallet ? "включён, подписант " + signerWallet.address : "выключен (нет TCH_SIGNER_PK)"));

type ClaimRow = { id: number; micro: number; nonce: number; deadline: number; sig: string; status: string };
const pendingClaim = (addr: string) => db.prepare("SELECT id,micro,nonce,deadline,sig,status FROM tch_claims WHERE addr=? AND status='pending' ORDER BY id DESC LIMIT 1").get(addr) as ClaimRow | undefined;

/** Сверка с блокчейном: забрал — закрываем заявку; подпись истекла и не использована — возвращаем баллы на баланс */
async function reconcile(addr: string) {
  const c = pendingClaim(addr);
  if (!c) return;
  let chainNonce: number;
  try { chainNonce = Number(await getPool().nonces(addr)); } catch { return; }
  if (chainNonce > c.nonce) { db.prepare("UPDATE tch_claims SET status='paid' WHERE id=?").run(c.id); return; }
  if (Date.now() / 1000 > c.deadline + 300) {
    db.transaction(() => { db.prepare("UPDATE tch_claims SET status='expired' WHERE id=? AND status='pending'").run(c.id); addBal.run(addr, c.micro); })();
  }
}
const claimOut = (c: ClaimRow) => ({
  ok: true, micro: c.micro, amount: (BigInt(c.micro) * 10n ** 12n).toString(), deadline: c.deadline, signature: c.sig, pool: POOL, chainId: CHAIN_ID,
});
const lastClaimAt = new Map<string, number>();

async function makeClaim(viewer: string, out: (code: number, o: unknown) => boolean) {
  if (!signerWallet) return out(503, { ok: false, error: "disabled" });
  const now = Date.now();
  if ((lastClaimAt.get(viewer) ?? 0) > now - 4000) return out(429, { ok: false, error: "slow_down" });
  lastClaimAt.set(viewer, now);
  if (!eligible(viewer, now)) return out(403, { ok: false, error: "too_new" });
  if (!(await signerOk())) return out(503, { ok: false, error: "disabled" });
  await reconcile(viewer);
  const old = pendingClaim(viewer);
  if (old && old.deadline > now / 1000 + 120) return out(200, claimOut(old)); // уже есть действующая подпись: отдаём её же
  const bal = (db.prepare("SELECT micro FROM tch_bal WHERE addr=?").get(viewer) as { micro: number } | undefined)?.micro ?? 0;
  if (bal < MIN_CLAIM_MICRO) return out(400, { ok: false, error: "min", min: MIN_CLAIM_MICRO, balance: bal });
  let nonce: number;
  try { nonce = Number(await getPool().nonces(viewer)); } catch { return out(502, { ok: false, error: "chain" }); }
  const deadline = Math.floor(now / 1000) + CLAIM_TTL_S;
  const amount = BigInt(bal) * 10n ** 12n; // у TCH 18 знаков, баланс хранится в микро (6 знаков)
  const sig = await signerWallet.signTypedData(
    { name: "TCHRewardPool", version: "1", chainId: CHAIN_ID, verifyingContract: POOL },
    { Claim: [{ name: "user", type: "address" }, { name: "amount", type: "uint256" }, { name: "nonce", type: "uint256" }, { name: "deadline", type: "uint256" }] },
    { user: ethers.getAddress(viewer), amount, nonce, deadline },
  );
  let row: ClaimRow | undefined;
  db.transaction(() => {
    const r = db.prepare("UPDATE tch_bal SET micro=micro-? WHERE addr=? AND micro>=?").run(bal, viewer, bal);
    if (r.changes !== 1) return;
    const ins = db.prepare("INSERT INTO tch_claims(addr,micro,nonce,deadline,sig,status,created) VALUES(?,?,?,?,?,'pending',?)").run(viewer, bal, nonce, deadline, sig, now);
    row = { id: Number(ins.lastInsertRowid), micro: bal, nonce, deadline, sig, status: "pending" };
  })();
  if (!row) return out(409, { ok: false, error: "busy" });
  return out(200, claimOut(row));
}

/** Маршруты /api/tch/*. viewer = кошелёк из токена входа или "" */
export async function handleTch(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  if (!url.pathname.startsWith("/api/tch/")) return false;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  if (url.pathname === "/api/tch/claim") {
    if (req.method !== "POST") return out(405, { ok: false, error: "method" });
    if (!viewer) return out(401, { ok: false, error: "auth" });
    try { return await makeClaim(viewer, out); } catch (e) { console.error("tch claim", e); return out(500, { ok: false, error: "server" }); }
  }
  if (req.method !== "GET") return out(405, { ok: false, error: "method" });
  if (!viewer) return out(401, { ok: false, error: "auth" });
  if (url.pathname !== "/api/tch/me") return out(404, { ok: false, error: "not_found" });
  try {
    if (signerWallet) { try { await reconcile(viewer); } catch { /* сеть недоступна: сверим позже */ } }
    const bal = (db.prepare("SELECT micro FROM tch_bal WHERE addr=?").get(viewer) as { micro: number } | undefined)?.micro ?? 0;
    const since = Date.now() - DAY;
    const today = db.prepare("SELECT COALESCE(SUM(secs),0) secs, COALESCE(SUM(micro),0) micro FROM tch_log WHERE addr=? AND created>=?").get(viewer, since) as { secs: number; micro: number };
    const log = db.prepare("SELECT l.call_id id, l.kind, l.micro, l.secs, l.created, COALESCE(u.name,'') peer FROM tch_log l LEFT JOIN users u ON u.addr=l.peer WHERE l.addr=? ORDER BY l.created DESC LIMIT 20").all(viewer);
    return out(200, {
      ok: true, balance: bal, today, wallet: viewer, // кошелёк основного профиля: вывод идёт только на него
      ref: refStats(viewer),
      claim: { enabled: !!signerWallet, min: MIN_CLAIM_MICRO, pending: (() => { const p = pendingClaim(viewer); return p ? claimOut(p) : null; })() },
      rules: { perHourEach: MICRO_PER_HOUR_EACH, minSecs: MIN_SECS, userDaySecs: USER_DAY_SECS, pairDaySecs: PAIR_DAY_SECS, game: GAME_MICRO, gameDayMax: GAME_DAY_MAX, post: POST_MICRO, postDayMax: POST_DAY_MAX },
      log,
    });
  } catch (e) { console.error("tch", e); return out(500, { ok: false, error: "server" }); }
}
