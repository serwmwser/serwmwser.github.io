// Вспомогательные функции студии: длительность, форматы записи, размеры файлов. Без React.

export const fmtTime = (s: number) => {
  const v = !isFinite(s) || s < 0 ? 0 : s;
  const m = Math.floor(v / 60);
  const sec = Math.floor(v % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export const fmtSize = (bytes: number, ru = true) => {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} ${ru ? "МБ" : "MB"}`;
  return `${Math.max(1, Math.round(bytes / 1024))} ${ru ? "КБ" : "KB"}`;
};

export const isVideoFile = (f: File) => (f.type || "").startsWith("video/") || /\.(mp4|m4v|webm|mov|mkv|ogv)$/i.test(f.name);
export const isAudioFile = (f: File) => (f.type || "").startsWith("audio/") || /\.(webm|ogg|mp3|m4a|wav|aac|opus|flac)$/i.test(f.name);

export type VideoMeta = { duration: number; width: number; height: number };

/** Читает длительность и размеры видеофайла. Некоторые webm не содержат длительность в заголовке — тогда доигрываем до конца. */
export function loadVideoMeta(blob: Blob): Promise<VideoMeta> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.playsInline = true;
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      v.removeAttribute("src");
      fn();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("timeout"))), 20000);
    v.onloadedmetadata = () => {
      const w = v.videoWidth, h = v.videoHeight;
      if (isFinite(v.duration) && v.duration > 0) { finish(() => resolve({ duration: v.duration, width: w, height: h })); return; }
      v.ontimeupdate = () => { v.ontimeupdate = null; const d = v.duration; finish(() => resolve({ duration: isFinite(d) && d > 0 ? d : 0, width: w, height: h })); };
      try { v.currentTime = 1e101; } catch { finish(() => resolve({ duration: 0, width: w, height: h })); }
    };
    v.onerror = () => finish(() => reject(new Error("bad_video")));
    v.src = url;
  });
}

export type RecFormat = { mime: string; ext: "mp4" | "webm"; label: string };

/** Что умеет писать MediaRecorder в этом браузере: сначала MP4 (Chrome 126+, Safari), потом WebM (Firefox). */
export function recorderFormat(): RecFormat | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates: [string, RecFormat["ext"], string][] = [
    ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "mp4", "MP4"],
    ["video/mp4;codecs=avc1", "mp4", "MP4"],
    ["video/mp4", "mp4", "MP4"],
    ["video/webm;codecs=vp9,opus", "webm", "WebM"],
    ["video/webm;codecs=vp8,opus", "webm", "WebM"],
    ["video/webm", "webm", "WebM"],
  ];
  for (const [mime, ext, label] of candidates) {
    try { if (MediaRecorder.isTypeSupported(mime)) return { mime, ext, label }; } catch { /* пробуем следующий */ }
  }
  return null;
}

/** Формат записи голоса (озвучки) */
export function audioRecorderFormat(): { mime: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const mime of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    try { if (MediaRecorder.isTypeSupported(mime)) return { mime }; } catch { /* пробуем следующий */ }
  }
  return null;
}

export const hasMic = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** Длительность аудиофайла (сек); 0, если её не удалось узнать */
export function audioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio();
    let done = false;
    const finish = (d: number) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      a.removeAttribute("src");
      resolve(d);
    };
    const timer = setTimeout(() => finish(0), 10000);
    a.preload = "metadata";
    a.onloadedmetadata = () => {
      if (isFinite(a.duration) && a.duration > 0) { finish(a.duration); return; }
      a.ontimeupdate = () => { a.ontimeupdate = null; finish(isFinite(a.duration) && a.duration > 0 ? a.duration : 0); };
      try { a.currentTime = 1e101; } catch { finish(0); }
    };
    a.onerror = () => finish(0);
    a.src = url;
  });
}

/** Текст ошибки getUserMedia понятными словами */
export function cameraError(e: unknown, ru: boolean): string {
  const name = (e as { name?: string })?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") return ru ? "Нет доступа к камере или микрофону. Разрешите их в настройках браузера и попробуйте снова." : "No access to the camera or microphone. Allow them in the browser settings and try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return ru ? "Камера или микрофон не найдены. Загрузите готовое видео с устройства." : "No camera or microphone found. Upload a video from your device instead.";
  if (name === "NotReadableError") return ru ? "Камера занята другим приложением. Закройте его и попробуйте снова." : "The camera is busy in another app. Close it and try again.";
  return ru ? "Не удалось включить камеру. Загрузите готовое видео с устройства." : "Could not start the camera. Upload a video from your device instead.";
}
