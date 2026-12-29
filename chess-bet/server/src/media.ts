// Фото и голосовые: приём картинки (jpg/png/webp) и голоса (webm/ogg/m4a) до 2 МБ, хранение на диске сервера, раздача по /media/<имя> (с поддержкой Range для Safari).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type http from "node:http";

const DIR = process.env.MEDIA_DIR || "./data/media";
fs.mkdirSync(DIR, { recursive: true });
const MAX = 2 * 1024 * 1024;
const FMAX = 20 * 1024 * 1024; // вложения в чате и результатах заказа
const VMAX = 40 * 1024 * 1024; // ролик из «Блогер-студии»: mp4 или webm
const AUMAX = 32 * 1024 * 1024; // аудио из «Блогер-студии» (песня, подкаст, голосовое сообщение): webm/ogg/m4a/mp3/wav
const NAME_RE = /^[a-f0-9]{20}\.(jpg|png|webp|webm|webmv|ogg|m4a|mp3|wav|pdf|zip|mp4)$/;
// webm из голосовых и webmv из роликов — один контейнер, но расширения разные: голос отдаём как audio/webm, ролик как video/webm
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", webm: "audio/webm", webmv: "video/webm", ogg: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", pdf: "application/pdf", zip: "application/zip", mp4: "video/mp4" };

/** Тип по первым байтам файла (расширению и заголовку от клиента не верим) */
export function imageKind(b: Buffer): "jpg" | "png" | "webp" | "" {
  return kind(b);
}
function kind(b: Buffer): "jpg" | "png" | "webp" | "" {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "webp";
  return "";
}

/** Тип голоса по первым байтам: webm (Chrome, Firefox, Android), ogg (Firefox), mp4/m4a (Safari, iPhone) */
function voiceKind(b: Buffer): "webm" | "ogg" | "m4a" | "" {
  if (b.length > 64 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
  if (b.length > 64 && b.toString("ascii", 0, 4) === "OggS") return "ogg";
  if (b.length > 64 && b.toString("ascii", 4, 8) === "ftyp") return "m4a";
  return "";
}

/** Ролик по первым байтам: mp4 (Chrome, Safari) или webm (Firefox). Голый m4a из диктофона не принимаем. */
export function videoKind(b: Buffer): "mp4" | "webmv" | "" {
  if (b.length > 64 && b.toString("ascii", 4, 8) === "ftyp" && b.toString("ascii", 8, 12) !== "M4A ") return "mp4";
  if (b.length > 64 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webmv";
  return "";
}

/** Аудио из «Блогер-студии» по первым байтам: webm, ogg, m4a, mp3, wav */
export function audioKind(b: Buffer): "webm" | "ogg" | "m4a" | "mp3" | "wav" | "" {
  const v = voiceKind(b);
  if (v) return v;
  if (b.length > 64 && (b.toString("ascii", 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0))) return "mp3";
  if (b.length > 64 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WAVE") return "wav";
  return "";
}

/** Вложение: фото (jpg/png/webp) или PDF, тип по первым байтам */
function fileKind(b: Buffer): "jpg" | "png" | "webp" | "pdf" | "zip" | "" {
  const k = kind(b);
  if (k) return k;
  if (b.length > 8 && b.toString("ascii", 0, 5) === "%PDF-") return "pdf";
  if (b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && [0x03,0x05,0x07].includes(b[2]) && [0x04,0x06,0x08].includes(b[3])) return "zip";
  return "";
}

/** Сохраняет готовый буфер в MEDIA_DIR и возвращает путь /media/<sha>.<ext> */
export function saveMediaBuffer(buf: Buffer, ext: string): string {
  const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
  const file = path.join(DIR, name);
  if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
  return "/media/" + name;
}

const hits = new Map<string, number[]>();
function limited(key: string, max: number, ms: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < ms);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 20000) hits.clear();
  return false;
}

function readRaw(req: http.IncomingMessage, max = MAX): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"] || 0) > max) { reject(new Error("too_big")); return; }
    let n = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { n += c.length; if (n > max) { reject(new Error("too_big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const G_RE = /^[A-Za-z0-9_-]{8,64}$/;
const GVMAX = 1024 * 1024; // голос гостя до 1 МБ (около 30 секунд)
const GFMAX = 2 * 1024 * 1024; // фото гостя до 2 МБ
const ipOf = (req: http.IncomingMessage) => String(req.headers["x-forwarded-for"] ?? "").split(",").pop()?.trim() || req.socket.remoteAddress || "?";

/** Маршруты: POST /api/upload (картинка), POST /api/upload-voice (голос), POST /api/upload-audio (аудио студии), POST /api/upload-file (фото или PDF), GET /media/<имя>.
 *  Для загрузки нужен вход, тело = сам файл. viewer = кошелёк из токена или "".
 *  Гости без регистрации: POST /api/guest/upload-voice и /api/guest/upload-file с заголовком x-guest (id гостя), жёсткие лимиты, только фото (без PDF). */
export async function handleMedia(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<void> {
  const json = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); };

  if (req.method === "GET" && url.pathname.startsWith("/media/")) {
    const name = url.pathname.slice(7);
    if (!NAME_RE.test(name)) return json(404, { ok: false, error: "not_found" });
    const file = path.join(DIR, name);
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return json(404, { ok: false, error: "not_found" });
      const head: Record<string, string | number> = {
        "Content-Type": MIME[name.split(".")[1]], "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "cross-origin",
      };
      if (name.endsWith(".pdf")) { head["Content-Disposition"] = 'attachment; filename="document.pdf"'; head["Content-Security-Policy"] = "sandbox"; }
      const rg = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
      if (rg && (rg[1] || rg[2])) { // частичная отдача: нужна Safari и перемотке аудио
        const start = rg[1] ? Number(rg[1]) : Math.max(0, st.size - Number(rg[2]));
        let end = rg[1] && rg[2] ? Number(rg[2]) : st.size - 1;
        if (end >= st.size) end = st.size - 1;
        if (start > end || start >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); res.end(); return; }
        res.writeHead(206, { ...head, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": end - start + 1 });
        fs.createReadStream(file, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, { ...head, "Content-Length": st.size });
      fs.createReadStream(file).pipe(res);
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/upload") {
    if (!viewer) return json(401, { ok: false, error: "auth" });
    if (limited("up:" + viewer, 20, 3600000) || limited("upday:" + viewer, 60, 86400000)) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = kind(buf);
    if (!ext) return json(400, { ok: false, error: "bad_image" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  if (req.method === "POST" && url.pathname === "/api/upload-voice") {
    if (!viewer) return json(401, { ok: false, error: "auth" });
    if (limited("vo:" + viewer, 30, 3600000) || limited("voday:" + viewer, 200, 86400000)) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = voiceKind(buf);
    if (!ext) return json(400, { ok: false, error: "bad_audio" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  if (req.method === "POST" && url.pathname === "/api/upload-video") {
    if (!viewer) return json(401, { ok: false, error: "auth" });
    if (limited("vd:" + viewer, 10, 3600000) || limited("vdday:" + viewer, 30, 86400000)) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req, VMAX); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = videoKind(buf);
    if (!ext) return json(400, { ok: false, error: "bad_video" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  if (req.method === "POST" && url.pathname === "/api/upload-audio") {
    if (!viewer) return json(401, { ok: false, error: "auth" });
    if (limited("au:" + viewer, 12, 3600000) || limited("auday:" + viewer, 40, 86400000)) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req, AUMAX); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = audioKind(buf);
    if (!ext) return json(400, { ok: false, error: "bad_audio" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  if (req.method === "POST" && url.pathname === "/api/upload-file") {
    if (!viewer) return json(401, { ok: false, error: "auth" });
    if (limited("fl:" + viewer, 30, 3600000) || limited("flday:" + viewer, 100, 86400000)) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req, FMAX); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = fileKind(buf);
    if (!ext) return json(400, { ok: false, error: "bad_file" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  if (req.method === "POST" && (url.pathname === "/api/guest/upload-voice" || url.pathname === "/api/guest/upload-file")) {
    const g = String(req.headers["x-guest"] ?? "");
    if (!G_RE.test(g)) return json(400, { ok: false, error: "guest" });
    const voice = url.pathname.endsWith("voice");
    const ip = ipOf(req);
    const slow = voice
      ? limited("gvo:" + g, 3, 3600000) || limited("gvod:" + g, 5, 86400000) || limited("gvoip:" + ip, 20, 86400000)
      : limited("gfl:" + g, 3, 3600000) || limited("gfld:" + g, 3, 86400000) || limited("gflip:" + ip, 10, 86400000);
    if (slow) return json(429, { ok: false, error: "slow_down" });
    let buf: Buffer;
    try { buf = await readRaw(req, voice ? GVMAX : GFMAX); } catch { return json(413, { ok: false, error: "too_big" }); }
    const ext = voice ? voiceKind(buf) : kind(buf);
    if (!ext) return json(400, { ok: false, error: voice ? "bad_audio" : "bad_file" });
    const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + ext;
    const file = path.join(DIR, name);
    if (!fs.existsSync(file)) { fs.writeFileSync(file + ".tmp", buf); fs.renameSync(file + ".tmp", file); }
    return json(200, { ok: true, path: "/media/" + name });
  }

  json(404, { ok: false, error: "not_found" });
}
