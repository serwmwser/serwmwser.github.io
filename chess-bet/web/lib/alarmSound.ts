// Громкая длинная мелодия будильника/таймера: один AudioContext на вкладку, звук не пропадает при переходах по разделам.
export const MELODY_STORAGE_KEY = "himeet-diary-melody";
export const TOOL_MELODY_STORAGE_KEY = "himeet-diary-tool-melodies";
export const SOUND_STORAGE_KEY = "himeet-diary-sound-enabled";
export const ALARM_RING_DURATION_MS = 180_000;

export const MELODY_OPTIONS = [
  { id: "classic", ru: "Классика", en: "Classic" },
  { id: "dawn", ru: "Рассвет", en: "Dawn" },
  { id: "soft", ru: "Мягкая", en: "Soft" },
  { id: "bell", ru: "Колокольчик", en: "Bell" },
  { id: "pulse", ru: "Импульс", en: "Pulse" },
  { id: "signal", ru: "Громкий сигнал", en: "Loud signal" },
] as const;
export type MelodyId = (typeof MELODY_OPTIONS)[number]["id"];

const MELODY_PATTERNS: Record<MelodyId, { wave: OscillatorType; gain: number; notes: [number, number, number][] }> = {
  classic: { wave: "sine", gain: 0.8, notes: [[880, 0, 0.16], [660, 0.21, 0.16], [880, 0.42, 0.16], [660, 0.63, 0.3]] },
  dawn: { wave: "sine", gain: 0.75, notes: [[523.25, 0, 0.2], [659.25, 0.22, 0.2], [783.99, 0.44, 0.2], [1046.5, 0.66, 0.38], [1318.51, 0.93, 0.42]] },
  soft: { wave: "triangle", gain: 0.72, notes: [[392, 0, 0.3], [493.88, 0.28, 0.3], [587.33, 0.56, 0.3], [783.99, 0.84, 0.44]] },
  bell: { wave: "sine", gain: 0.78, notes: [[1046.5, 0, 0.48], [1318.51, 0.24, 0.48], [1567.98, 0.48, 0.58], [1046.5, 0.88, 0.9]] },
  pulse: { wave: "square", gain: 0.55, notes: [[740, 0, 0.11], [740, 0.17, 0.11], [880, 0.34, 0.11], [988, 0.51, 0.11], [1175, 0.68, 0.26]] },
  signal: { wave: "sawtooth", gain: 0.5, notes: [[660, 0, 0.18], [880, 0.2, 0.18], [660, 0.4, 0.18], [880, 0.6, 0.34]] },
};

export function isMelodyId(value: unknown): value is MelodyId {
  return typeof value === "string" && MELODY_OPTIONS.some(option => option.id === value);
}

export function melodyLabel(id: MelodyId, isRu: boolean) {
  const option = MELODY_OPTIONS.find(item => item.id === id) || MELODY_OPTIONS[0];
  return isRu ? option.ru : option.en;
}

function melodyCycleMs(id: MelodyId) {
  const pattern = MELODY_PATTERNS[id] || MELODY_PATTERNS.classic;
  const length = Math.max(...pattern.notes.map(([, offset, duration]) => offset + duration));
  return Math.max(1000, Math.round((length + 0.3) * 1000));
}

function playMelody(context: AudioContext, melodyId: MelodyId, destination: AudioNode = context.destination) {
  const pattern = MELODY_PATTERNS[melodyId] || MELODY_PATTERNS.classic;
  const base = context.currentTime + 0.02;
  for (const [frequency, offset, duration] of pattern.notes) {
    const start = base + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = pattern.wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(pattern.gain, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.04);
  }
}

let context: AudioContext | null = null;
let session: { timerId: number; autoStopId: number; bus: GainNode; tag: string; title: string; body: string; note: string; melody: MelodyId } | null = null;
let unlockInstalled = false;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) return null;
  if (!context) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  return context;
}

function emitState() {
  if (typeof window === "undefined") return;
  const detail = session
    ? { ringing: true, tag: session.tag, title: session.title, body: session.body, note: session.note, melody: session.melody }
    : { ringing: false, tag: "", title: "", body: "", note: "", melody: "" };
  window.dispatchEvent(new CustomEvent("himeet-alarm-state", { detail }));
}

export async function unlockAlarmAudio(): Promise<boolean> {
  const ctx = audioContext();
  if (!ctx) return false;
  try {
    if (ctx.state !== "running") await ctx.resume();
    if (ctx.state === "running") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.01);
    }
    return ctx.state === "running";
  } catch { return false; }
}

export function installAlarmAudioUnlock(): () => void {
  if (typeof window === "undefined" || unlockInstalled) return () => undefined;
  unlockInstalled = true;
  const unlock = () => { void unlockAlarmAudio(); };
  const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart"];
  events.forEach((name) => window.addEventListener(name, unlock, { passive: true, capture: true }));
  return () => {
    unlockInstalled = false;
    events.forEach((name) => window.removeEventListener(name, unlock, true));
  };
}

export function melodyForAlertTag(tag: string): MelodyId {
  let own: unknown;
  try {
    const raw = window.localStorage.getItem(TOOL_MELODY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const match = /^diary-(?:alarm|timer)-(.+)-\d+$/.exec(tag);
      if (match) own = parsed?.[match[1]];
    }
    if (!isMelodyId(own)) own = window.localStorage.getItem(MELODY_STORAGE_KEY);
  } catch { /* storage may be disabled */ }
  return isMelodyId(own) ? own : "classic";
}

export function isAlarmRinging(): boolean {
  return Boolean(session);
}

function clearActiveSession(): typeof session {
  const active = session;
  if (!active) return null;
  window.clearInterval(active.timerId);
  window.clearTimeout(active.autoStopId);
  try {
    const now = active.bus.context.currentTime;
    active.bus.gain.cancelScheduledValues(now);
    active.bus.gain.setValueAtTime(0, now);
    active.bus.disconnect();
  } catch { /* audio context may already be closed */ }
  session = null;
  return active;
}

export function stopAlarmRing(silent = false): void {
  const active = clearActiveSession();
  if (!active) return;
  emitState();
  if (!silent && typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
    try { navigator.serviceWorker.controller.postMessage({ type: "himeet-alarm-stop", tag: active.tag }); } catch { /* SW unavailable */ }
  }
}

export async function startAlarmRing(melodyId: MelodyId = "classic", info: { tag?: string; title?: string; body?: string; note?: string } = {}): Promise<boolean> {
  const tag = info.tag || "diary-alert";
  if (session?.tag === tag && session.melody === melodyId) return true;
  const ctx = audioContext();
  if (!ctx) return false;
  try {
    if (ctx.state !== "running") await ctx.resume();
  } catch { /* blocked until the next gesture */ }
  if (ctx.state !== "running") return false;
  // Replacing an active melody must not emit ringing=false, otherwise the overlay would close for a moment.
  clearActiveSession();
  const bus = ctx.createGain();
  bus.gain.value = 1;
  bus.connect(ctx.destination);
  const play = () => {
    if (ctx.state === "running") playMelody(ctx, melodyId, bus);
  };
  play();
  const timerId = window.setInterval(play, melodyCycleMs(melodyId));
  const autoStopId = window.setTimeout(() => {
    if (session?.bus === bus) stopAlarmRing();
  }, ALARM_RING_DURATION_MS);
  session = {
    timerId, autoStopId, bus, tag,
    title: info.title || (navigator.language?.startsWith("ru") ? "Будильник HiMeet" : "HiMeet alarm"),
    body: info.body || "",
    note: info.note || "",
    melody: melodyId,
  };
  emitState();
  return true;
}

const LOCAL_ALARM_TAG_PREFIX = "himeet-local-";

async function activeServiceWorker(): Promise<ServiceWorker | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return registration.active || registration.waiting;
  } catch {
    return null;
  }
}

/**
 * Системное уведомление будильника с кнопкой «Отключить звук» для случая, когда вкладка свёрнута.
 * Звук при этом издаёт сама вкладка, поэтому уведомление показывается без системного звука.
 */
export async function showLocalAlarmNotification(tag: string, title: string, body: string): Promise<void> {
  if (typeof window === "undefined") return;
  const worker = await activeServiceWorker();
  if (worker) {
    try {
      worker.postMessage({ type: "himeet-local-alarm-show", tag: LOCAL_ALARM_TAG_PREFIX + tag, alarmTag: tag, title, body });
      return;
    } catch { /* fall through to a plain notification */ }
  }
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, { body, tag: LOCAL_ALARM_TAG_PREFIX + tag, requireInteraction: true });
    } catch { /* browser notification unavailable */ }
  }
}

export function hideLocalAlarmNotification(tag: string): void {
  const message = { type: "himeet-local-alarm-hide", tag: LOCAL_ALARM_TAG_PREFIX + tag };
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void activeServiceWorker().then(worker => {
    try { worker?.postMessage(message); } catch { /* SW unavailable */ }
  });
}

export async function playPreviewMelody(melodyId: MelodyId = "classic"): Promise<boolean> {
  const ctx = audioContext();
  if (!ctx) return false;
  try {
    if (ctx.state !== "running") await ctx.resume();
    if (ctx.state !== "running") return false;
    playMelody(ctx, melodyId);
    return true;
  } catch { return false; }
}
