// Рисование кадра (превью и экспорт используют одну функцию) и экспорт ролика:
// холст + звук → MediaRecorder → MP4/WebM. Ролик собирается из отрезков исходника + наложенных звуковых дорожек.
import { ASPECTS, audioSpan, limitOf, locate, timelineOf, trackAt, type Aspect, type AudioTrack, type ImageOverlay, type LinkOverlay, type TextOverlay, type VideoProject } from "./types";
import { audioRecorderFormat, recorderFormat } from "./meta";

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const FPS = 30;

export type BitmapOverlay = { bitmap: ImageBitmap; o: ImageOverlay };

/** Рисует видео в кадр: cover — заполнить кадр с обрезкой краёв, contain — вписать целиком. */
export function drawFit(ctx: CanvasRenderingContext2D, W: number, H: number, src: CanvasImageSource, sw: number, sh: number, fit: "cover" | "contain") {
  if (!sw || !sh) return;
  const s = sw / sh, d = W / H;
  let dw: number, dh: number;
  if (fit === "cover" ? s > d : s < d) { dh = H; dw = H * s; } else { dw = W; dh = W / s; }
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(""); continue; }
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width <= maxW) { line = test; continue; }
      if (line) out.push(line);
      line = "";
      if (ctx.measureText(w).width <= maxW) { line = w; continue; }
      let part = ""; // одно слово длиннее строки — режем по символам
      for (const ch of Array.from(w)) {
        if (ctx.measureText(part + ch).width > maxW && part) { out.push(part); part = ""; }
        part += ch;
      }
      line = part;
    }
    if (line) out.push(line);
  }
  return out.slice(0, 12);
}

export function drawTextOverlay(ctx: CanvasRenderingContext2D, W: number, H: number, o: TextOverlay) {
  if (!o.text.trim()) return;
  const px = Math.max(12, o.size * H);
  ctx.font = `800 ${px}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxW = W * 0.86;
  const lines = wrapText(ctx, o.text.trim(), maxW);
  const lh = px * 1.2;
  const blockH = lines.length * lh;
  const cx = o.x * W, cy = o.y * H;
  if (o.bg && o.bg !== "none") {
    let bw = 0;
    for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
    bw = Math.min(maxW + px * 0.7, bw + px * 0.8);
    ctx.fillStyle = o.bg;
    roundRect(ctx, cx - bw / 2, cy - blockH / 2 - px * 0.26, bw, blockH + px * 0.52, px * 0.32);
    ctx.fill();
  }
  ctx.fillStyle = o.color;
  lines.forEach((l, i) => { if (l) ctx.fillText(l, cx, cy - blockH / 2 + lh * (i + 0.5)); });
}

/** Плашка-ссылка: текст на тёмной капсуле. В готовом видео ссылка не кликабельна — она дублируется в описании поста. */
export function drawLinkOverlay(ctx: CanvasRenderingContext2D, W: number, H: number, o: LinkOverlay) {
  const text = (o.label.trim() || o.url.replace(/^https?:\/\//, "")).trim();
  if (!text) return;
  const px = Math.max(11, o.size * H);
  ctx.font = `700 ${px}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxW = W * 0.8;
  const lines = wrapText(ctx, text, maxW).slice(0, 2);
  const lh = px * 1.25;
  const blockH = lines.length * lh;
  let bw = 0;
  for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
  bw = Math.min(maxW + px * 1.4, bw + px * 1.3);
  const cx = o.x * W, cy = o.y * H;
  const h = blockH + px * 0.6;
  ctx.fillStyle = "rgba(10,14,28,0.82)";
  roundRect(ctx, cx - bw / 2, cy - h / 2, bw, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(1, px * 0.06);
  ctx.stroke();
  ctx.fillStyle = o.color;
  lines.forEach((l, i) => { if (l) ctx.fillText(l, cx, cy - blockH / 2 + lh * (i + 0.5)); });
}

/** Наклейки-картинки: размер, поворот, прозрачность и скругление углов */
function drawImages(ctx: CanvasRenderingContext2D, W: number, H: number, bitmaps: BitmapOverlay[], t: number) {
  for (const b of bitmaps) {
    const o = b.o;
    if (t < o.start || t > o.end) continue;
    const w = o.width * W;
    const h = w * (b.bitmap.height / b.bitmap.width);
    ctx.save();
    ctx.globalAlpha = Math.max(0.05, Math.min(1, o.opacity));
    ctx.translate(o.x * W, o.y * H);
    if (o.rotation) ctx.rotate((o.rotation * Math.PI) / 180);
    if (o.radius > 0) { roundRect(ctx, -w / 2, -h / 2, w, h, o.radius * w); ctx.clip(); }
    ctx.drawImage(b.bitmap, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

/** Один кадр ролика на момент t (секунды готового ролика): видео уже стоит на нужном кадре, рисуем наклейки, ссылки и титры */
export function drawTimeline(ctx: CanvasRenderingContext2D, W: number, H: number, video: HTMLVideoElement, project: VideoProject, t: number, bitmaps: BitmapOverlay[]) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  drawFit(ctx, W, H, video, video.videoWidth, video.videoHeight, project.fit);
  drawImages(ctx, W, H, bitmaps, t);
  for (const o of project.links) if (t >= o.start && t <= o.end) drawLinkOverlay(ctx, W, H, o);
  for (const o of project.texts) if (t >= o.start && t <= o.end) drawTextOverlay(ctx, W, H, o);
}

export const aspectSize = (project: VideoProject) => {
  const a = ASPECTS.find((x) => x.id === project.aspect) ?? ASPECTS[0];
  return { W: a.w, H: a.h };
};

/** Создаёт ImageBitmap для картинок-наклеек (для экспорта и превью) */
export async function loadBitmaps(images: ImageOverlay[]): Promise<BitmapOverlay[]> {
  const out: BitmapOverlay[] = [];
  for (const o of images) {
    try { out.push({ bitmap: await createImageBitmap(o.blob), o }); } catch { /* битая картинка — пропускаем */ }
  }
  return out;
}

/** Обложка: кадр начала ролика (первый отрезок, либо time) с титрами, ссылками и наклейками */
export async function captureCover(project: VideoProject, time?: number): Promise<Blob | null> {
  const src = project.source;
  const segs = timelineOf(project);
  if (!src || !segs.length) return null;
  const { W, H } = aspectSize(project);
  const url = URL.createObjectURL(src.blob);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error("bad_video")); v.src = url; });
    const at = time === undefined
      ? segs[0].clip.start
      : Math.min(Math.max(0, time), Math.max(0, (src.duration || 0) - 0.05));
    await new Promise<void>((res) => {
      let done = false;
      const f = () => { if (done) return; done = true; v.onseeked = null; res(); };
      v.onseeked = f;
      try { v.currentTime = at; } catch { f(); }
      setTimeout(f, 2000);
    });
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    if (!g) return null;
    const t = time === undefined ? 0 : time;
    const bitmaps = await loadBitmaps(project.images);
    try {
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      drawFit(g, W, H, v, v.videoWidth, v.videoHeight, project.fit);
      drawImages(g, W, H, bitmaps, t);
      for (const o of project.links) if (t >= o.start && t <= o.end) drawLinkOverlay(g, W, H, o);
      for (const o of project.texts) if (t >= o.start && t <= o.end) drawTextOverlay(g, W, H, o);
      return await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.84));
    } finally { for (const b of bitmaps) b.bitmap.close(); }
  } catch { return null; } finally { URL.revokeObjectURL(url); v.removeAttribute("src"); }
}

export type AudioExt = "m4a" | "ogg" | "mp3" | "wav";
export type ExportResult = { blob: Blob; mime: string; ext: "mp4" | "webm" | AudioExt; duration: number };

/** Собирает ролик: отрезки исходника идут друг за другом (до limit проекта секунд), поверх — наложенные звуковые дорожки.
 *  Проигрывание идёт в реальном времени, поэтому во время экспорта вкладку лучше не сворачивать. */
export async function exportProject(project: VideoProject, opts: { onProgress?: (p: number) => void; signal?: AbortSignal; monitor?: boolean; aspect?: Aspect } = {}): Promise<ExportResult> {
  // aspect — собрать ролик в другом формате (9:16 для Shorts/Reels/TikTok, 16:9 для YouTube), не меняя проект
  if (opts.aspect && opts.aspect !== project.aspect) project = { ...project, aspect: opts.aspect };
  const src = project.source;
  if (!src) throw new Error("no_source");
  const segs = timelineOf(project);
  if (!segs.length) throw new Error("no_source");
  const fmt = recorderFormat();
  if (!fmt) throw new Error("no_recorder");
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) throw new Error("no_recorder");

  const { W, H } = aspectSize(project);
  const total = Math.max(0.2, Math.min(limitOf(project), segs[segs.length - 1].tlEnd));
  const vUrl = URL.createObjectURL(src.blob);
  const tracks: { tr: AudioTrack; url: string; el: HTMLAudioElement; gain: GainNode; playing: boolean }[] = [];
  const bitmaps = await loadBitmaps(project.images);

  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  video.muted = false;
  video.volume = 1;
  video.src = vUrl;

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas");

  const ac = new AC();
  const cleanup = () => {
    for (const t of tracks) { try { t.el.pause(); } catch { /* уже остановлен */ } URL.revokeObjectURL(t.url); }
    try { video.pause(); } catch { /* уже остановлен */ }
    URL.revokeObjectURL(vUrl);
    for (const b of bitmaps) b.bitmap.close();
    void ac.close().catch(() => undefined);
  };

  try {
    // Если браузер не дал запустить звук (autoplay-политика), не ждём вечно — ролик соберётся с тишиной
    await Promise.race([ac.resume().catch(() => undefined), new Promise<void>((r) => setTimeout(r, 2000))]);
    const dest = ac.createMediaStreamDestination();
    const vGain = ac.createGain();
    vGain.gain.value = project.videoVolume;
    ac.createMediaElementSource(video).connect(vGain);
    vGain.connect(dest); // в запись
    if (opts.monitor !== false) vGain.connect(ac.destination); // и в наушники, чтобы автор слышал, что пишется

    for (const tr of project.audios) {
      const url = URL.createObjectURL(tr.blob);
      const el = new Audio();
      el.preload = "auto";
      el.src = url;
      const gain = ac.createGain();
      gain.gain.value = Math.max(0, Math.min(1, tr.volume));
      try {
        ac.createMediaElementSource(el).connect(gain);
        gain.connect(dest);
        if (opts.monitor !== false) gain.connect(ac.destination);
        tracks.push({ tr, url, el, gain, playing: false });
      } catch { URL.revokeObjectURL(url); }
    }

    // ждём готовности исходника и встаём на начало первого отрезка
    await new Promise<void>((res, rej) => {
      const ok = () => res();
      video.onloadeddata = ok;
      video.onerror = () => rej(new Error("bad_video"));
      setTimeout(ok, 8000);
    });
    const seek = (at: number) => new Promise<void>((res) => {
      let done = false;
      const f = () => { if (done) return; done = true; video.removeEventListener("seeked", f); res(); };
      video.addEventListener("seeked", f);
      try { video.currentTime = at; } catch { f(); }
      setTimeout(f, 2500);
    });
    await seek(segs[0].clip.start);
    drawTimeline(ctx, W, H, video, project, 0, bitmaps);

    const stream = canvas.captureStream(FPS);
    for (const tr of dest.stream.getAudioTracks()) stream.addTrack(tr);

    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 128_000 });
    } catch {
      rec = new MediaRecorder(stream, { mimeType: fmt.mime });
    }
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const recDone = new Promise<void>((res, rej) => { rec.onstop = () => res(); rec.onerror = () => rej(new Error("recorder_error")); });

    rec.start(1000);
    const t0 = performance.now();
    void video.play().catch(() => undefined);
    let curSeg = segs[0];
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      try { if (rec.state !== "inactive") rec.stop(); } catch { /* уже остановлен */ }
      try { video.pause(); } catch { /* уже остановлен */ }
      for (const t of tracks) { try { t.el.pause(); } catch { /* уже остановлен */ } }
    };
    const onAbort = () => stop();
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (stopped) { resolve(); return; }
        const t = (performance.now() - t0) / 1000;
        const tt = Math.min(t, total);
        const at = locate(project, tt);
        if (at && at.seg !== curSeg) {
          // перешли к следующему отрезку: перематываем исходник на его начало
          curSeg = at.seg;
          try { video.currentTime = at.src; } catch { /* попробуем на следующем кадре */ }
        }
        drawTimeline(ctx, W, H, video, project, tt, bitmaps);
        opts.onProgress?.(Math.min(1, t / total));
        for (const tr of tracks) {
          const w = trackAt(tr.tr, tt);
          if (w.active) {
            if (!tr.playing) {
              tr.playing = true;
              try { tr.el.currentTime = w.at; void tr.el.play().catch(() => undefined); } catch { /* не смогли запустить */ }
            } else if (Math.abs(tr.el.currentTime - w.at) > 0.18) {
              try { tr.el.currentTime = w.at; } catch { /* не смогли перемотать */ }
            }
          } else if (tr.playing) {
            tr.playing = false;
            try { tr.el.pause(); } catch { /* уже остановлен */ }
          }
        }
        if (t >= total) { stop(); resolve(); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    opts.signal?.removeEventListener("abort", onAbort);
    await recDone;
    stream.getTracks().forEach((tr) => tr.stop());
    if (opts.signal?.aborted) throw new Error("aborted");
    const type = rec.mimeType || fmt.mime;
    const blob = new Blob(chunks, { type });
    if (!blob.size) throw new Error("empty_recording");
    const ext: "mp4" | "webm" = /mp4/i.test(type) ? "mp4" : "webm";
    return { blob, mime: type, ext, duration: total };
  } finally {
    cleanup();
  }
}

function audioExt(mime: string): { ext: ExportResult["ext"]; mime: string } {
  if (/webm/i.test(mime)) return { ext: "webm", mime: "audio/webm" };
  if (/mp4|m4a|aac/i.test(mime)) return { ext: "m4a", mime: "audio/mp4" };
  if (/ogg/i.test(mime)) return { ext: "ogg", mime: "audio/ogg" };
  if (/mpeg|mp3/i.test(mime)) return { ext: "mp3", mime: "audio/mpeg" };
  if (/wav/i.test(mime)) return { ext: "wav", mime: "audio/wav" };
  return { ext: "webm", mime: "audio/webm" };
}

/** Собирает аудио-проект (песню, подкаст, голосовое сообщение) в один файл: дорожки сводятся на таймлайне.
 *  Одна нетронутая дорожка отдаётся как есть, без перекодирования; всё остальное сводится в реальном времени. */
export async function exportAudio(project: VideoProject, opts: { onProgress?: (p: number) => void; signal?: AbortSignal; monitor?: boolean } = {}): Promise<ExportResult> {
  const total = Math.min(limitOf(project), audioSpan(project));
  if (!project.audios.length || total < 0.2) throw new Error("no_audio");
  const only = project.audios.length === 1 ? project.audios[0] : null;
  if (only && !only.loop && only.start <= 0.001 && only.trimStart <= 0.001 && only.trimEnd >= only.duration - 0.001 && only.volume >= 0.999) {
    const { ext, mime } = audioExt(only.mime || only.blob.type || "");
    opts.onProgress?.(1);
    return { blob: only.blob.type ? only.blob : new Blob([only.blob], { type: mime }), mime, ext, duration: total };
  }
  const fmt = audioRecorderFormat();
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!fmt || !AC) throw new Error("no_recorder");

  const ac = new AC();
  const tracks: { tr: AudioTrack; url: string; el: HTMLAudioElement; playing: boolean }[] = [];
  const cleanup = () => {
    for (const t of tracks) { try { t.el.pause(); } catch { /* уже остановлен */ } URL.revokeObjectURL(t.url); }
    void ac.close().catch(() => undefined);
  };
  try {
    await Promise.race([ac.resume().catch(() => undefined), new Promise<void>((r) => setTimeout(r, 2000))]);
    const dest = ac.createMediaStreamDestination();
    const stream = dest.stream;
    for (const tr of project.audios) {
      const url = URL.createObjectURL(tr.blob);
      const el = new Audio();
      el.preload = "auto";
      el.src = url;
      const gain = ac.createGain();
      gain.gain.value = Math.max(0, Math.min(1, tr.volume));
      try {
        ac.createMediaElementSource(el).connect(gain);
        gain.connect(dest);
        if (opts.monitor !== false) gain.connect(ac.destination);
        tracks.push({ tr, url, el, playing: false });
      } catch { URL.revokeObjectURL(url); }
    }
    if (!tracks.length) throw new Error("no_audio");

    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { mimeType: fmt.mime, audioBitsPerSecond: 128_000 });
    } catch {
      rec = new MediaRecorder(stream, { mimeType: fmt.mime });
    }
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const recDone = new Promise<void>((res, rej) => { rec.onstop = () => res(); rec.onerror = () => rej(new Error("recorder_error")); });

    rec.start(1000);
    const t0 = performance.now();
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      try { if (rec.state !== "inactive") rec.stop(); } catch { /* уже остановлен */ }
      for (const t of tracks) { try { t.el.pause(); } catch { /* уже остановлен */ } }
    };
    const onAbort = () => stop();
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (stopped) { resolve(); return; }
        const t = (performance.now() - t0) / 1000;
        const tt = Math.min(t, total);
        opts.onProgress?.(Math.min(1, t / total));
        for (const tr of tracks) {
          const w = trackAt(tr.tr, tt);
          if (w.active) {
            if (!tr.playing) {
              tr.playing = true;
              try { tr.el.currentTime = w.at; void tr.el.play().catch(() => undefined); } catch { /* не смогли запустить */ }
            } else if (Math.abs(tr.el.currentTime - w.at) > 0.18) {
              try { tr.el.currentTime = w.at; } catch { /* не смогли перемотать */ }
            }
          } else if (tr.playing) {
            tr.playing = false;
            try { tr.el.pause(); } catch { /* уже остановлен */ }
          }
        }
        if (t >= total) { stop(); resolve(); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    opts.signal?.removeEventListener("abort", onAbort);
    await recDone;
    stream.getTracks().forEach((tr) => tr.stop());
    if (opts.signal?.aborted) throw new Error("aborted");
    const { ext, mime } = audioExt(rec.mimeType || fmt.mime);
    const blob = new Blob(chunks, { type: mime });
    if (!blob.size) throw new Error("empty_recording");
    return { blob, mime, ext, duration: total };
  } finally {
    cleanup();
  }
}

/** Ошибка экспорта понятными словами */
export function exportError(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message || "";
  if (m === "no_audio") return ru ? "Сначала запишите или загрузите звук." : "Record or upload audio first.";
  if (m === "no_recorder" || m === "no_canvas") return ru ? "Этот браузер не умеет записывать видео и звук. Откройте страницу в свежем Chrome, Edge, Firefox или Safari." : "This browser cannot record video or audio. Open the page in a recent Chrome, Edge, Firefox or Safari.";
  if (m === "no_source") return ru ? "Сначала запишите или загрузите видео." : "Record or upload a video first.";
  if (m === "aborted") return ru ? "Экспорт отменён." : "Export cancelled.";
  if (m === "bad_video") return ru ? "Браузер не смог прочитать исходное видео. Загрузите MP4 или WebM." : "The browser could not read the source video. Upload an MP4 or WebM.";
  return ru ? "Не удалось собрать файл. Попробуйте ещё раз или загрузите другое видео." : "Could not render the file. Try again or upload another file.";
}
