// Рисование кадра (превью и экспорт используют одну функцию) и экспорт ролика: холст + звук → MediaRecorder → MP4/WebM.
import { ASPECTS, type ImageOverlay, type TextOverlay, type VideoProject } from "./types";
import { recorderFormat } from "./meta";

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
  const rr = Math.min(r, w / 2, h / 2);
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

/** Один кадр ролика на момент t (секунды от начала обрезанного клипа) */
export function drawTimeline(ctx: CanvasRenderingContext2D, W: number, H: number, video: HTMLVideoElement, project: VideoProject, t: number, bitmaps: BitmapOverlay[]) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  drawFit(ctx, W, H, video, video.videoWidth, video.videoHeight, project.fit);
  for (const b of bitmaps) {
    const o = b.o;
    if (t < o.start || t > o.end) continue;
    const w = o.width * W;
    const h = w * (b.bitmap.height / b.bitmap.width);
    ctx.drawImage(b.bitmap, o.x * W - w / 2, o.y * H - h / 2, w, h);
  }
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

/** Обложка: кадр исходника в выбранном формате с титрами (без наклеек) */
export async function captureCover(project: VideoProject, time?: number): Promise<Blob | null> {
  const src = project.source;
  if (!src) return null;
  const { W, H } = aspectSize(project);
  const url = URL.createObjectURL(src.blob);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error("bad_video")); v.src = url; });
    const at = Math.min(Math.max(0, time ?? project.trimStart), Math.max(0, (src.duration || 0) - 0.05));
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
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    drawFit(g, W, H, v, v.videoWidth, v.videoHeight, project.fit);
    for (const o of project.texts) drawTextOverlay(g, W, H, o);
    return await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.84));
  } catch { return null; } finally { URL.revokeObjectURL(url); v.removeAttribute("src"); }
}

export type ExportResult = { blob: Blob; mime: string; ext: "mp4" | "webm"; duration: number };

/** Собирает ролик: проигрывает обрезанный клип в реальном времени, рисует кадр на холсте и пишет его вместе со звуком (голос исходника + озвучка).
 *  Длительность = trimEnd - trimStart (не больше 60 с). Во время экспорта вкладку лучше не сворачивать: браузер замедляет рисование в фоне. */
export async function exportProject(project: VideoProject, opts: { onProgress?: (p: number) => void; signal?: AbortSignal; monitor?: boolean } = {}): Promise<ExportResult> {
  const src = project.source;
  if (!src) throw new Error("no_source");
  const fmt = recorderFormat();
  if (!fmt) throw new Error("no_recorder");
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) throw new Error("no_recorder");

  const { W, H } = aspectSize(project);
  const trimEnd = Math.min(project.trimEnd, src.duration);
  const total = Math.max(0.2, Math.min(60, trimEnd - project.trimStart));
  const vUrl = URL.createObjectURL(src.blob);
  const voiceUrl = project.voice ? URL.createObjectURL(project.voice.blob) : "";
  const bitmaps = await loadBitmaps(project.images);

  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  video.muted = false;
  video.volume = 1;
  video.src = vUrl;

  let voiceEl: HTMLAudioElement | null = null;
  if (project.voice && voiceUrl) { voiceEl = new Audio(); voiceEl.preload = "auto"; voiceEl.src = voiceUrl; }

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas");

  const ac = new AC();
  const cleanup = () => {
    try { voiceEl?.pause(); } catch { /* уже остановлен */ }
    try { video.pause(); } catch { /* уже остановлен */ }
    URL.revokeObjectURL(vUrl);
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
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

    if (voiceEl && project.voice) {
      const vg = ac.createGain();
      vg.gain.value = project.voice.volume;
      ac.createMediaElementSource(voiceEl).connect(vg);
      vg.connect(dest);
      if (opts.monitor !== false) vg.connect(ac.destination);
    }

    // ждём, пока видео будет готово к проигрыванию с trimStart
    await new Promise<void>((res, rej) => {
      const ok = () => res();
      video.onloadeddata = ok;
      video.onerror = () => rej(new Error("bad_video"));
      setTimeout(ok, 8000);
    });
    await new Promise<void>((res) => {
      let done = false;
      const f = () => { if (done) return; done = true; video.removeEventListener("seeked", f); res(); };
      video.addEventListener("seeked", f);
      try { video.currentTime = project.trimStart; } catch { f(); }
      setTimeout(f, 2500);
    });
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
    let voiceOn = false, voiceOff = false, stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      try { if (rec.state !== "inactive") rec.stop(); } catch { /* уже остановлен */ }
      try { video.pause(); } catch { /* уже остановлен */ }
      try { voiceEl?.pause(); } catch { /* уже остановлен */ }
    };
    const onAbort = () => stop();
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (stopped) { resolve(); return; }
        const t = (performance.now() - t0) / 1000;
        const tt = Math.min(t, total);
        drawTimeline(ctx, W, H, video, project, tt, bitmaps);
        opts.onProgress?.(Math.min(1, t / total));
        if (project.voice && voiceEl) {
          const vs = project.voice.start;
          const vd = Math.min(project.voice.duration || total, total - vs);
          if (!voiceOn && t >= vs) { voiceOn = true; try { voiceEl.currentTime = 0; void voiceEl.play().catch(() => undefined); } catch { /* не смогли запустить */ } }
          if (voiceOn && !voiceOff && t >= vs + vd) { voiceOff = true; try { voiceEl.pause(); } catch { /* уже остановлен */ } }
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

/** Ошибка экспорта понятными словами */
export function exportError(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message || "";
  if (m === "no_recorder" || m === "no_canvas") return ru ? "Этот браузер не умеет записывать видео. Откройте страницу в свежем Chrome, Edge, Firefox или Safari." : "This browser cannot record video. Open the page in a recent Chrome, Edge, Firefox or Safari.";
  if (m === "no_source") return ru ? "Сначала запишите или загрузите видео." : "Record or upload a video first.";
  if (m === "aborted") return ru ? "Экспорт отменён." : "Export cancelled.";
  if (m === "bad_video") return ru ? "Браузер не смог прочитать исходное видео. Загрузите MP4 или WebM." : "The browser could not read the source video. Upload an MP4 or WebM.";
  return ru ? "Не удалось собрать ролик. Попробуйте ещё раз или загрузите другое видео." : "Could not render the video. Try again or upload another file.";
}
