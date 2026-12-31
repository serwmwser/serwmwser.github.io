"use client";
// Звонки из профиля: соединение с сервером (/call), WebRTC (голос напрямую между пользователями) и состояние для интерфейса.
// Сервер: server/src/calls.ts. Окно звонка: components/CallWindow.tsx, кнопка: components/CallButton.tsx.
import { useSyncExternalStore } from "react";
import { API_URL, WS_URL } from "./config";
import { nativeCallAudio } from "./nativeAuth";
import { registerNativeCallPush, unregisterNativeCallPush } from "./nativeCallPush";

export const CALL_URL = WS_URL.replace(/\/ws$/, "/call");

export type CallStatus = "off" | "idle" | "calling" | "incoming" | "connecting" | "active";
export type Peer = { name: string; avatar: string };
export type CallState = {
  status: CallStatus; peer: Peer | null; id: string; secs: number; muted: boolean; cam: boolean; peerCam: boolean; videoCall: boolean; reach: string; localVideo: MediaStream | null; remoteVideo: MediaStream | null;
  volume: number;                                  // громкость собеседника 0.05…1
  speaker: boolean;                                // true — громкая связь, false — разговорный динамик
  error: string;                                   // код последней ошибки (для тоста)
  ended: { reason: string; secs: number; at: number } | null; // как закончился последний звонок
};

const INIT: CallState = { status: "off", peer: null, id: "", secs: 0, muted: false, cam: false, peerCam: false, videoCall: false, reach: "", localVideo: null, remoteVideo: null, volume: 1, speaker: true, error: "", ended: null };
let state: CallState = INIT;
const listeners = new Set<() => void>();
function set(p: Partial<CallState>) {
  state = { ...state, ...p };
  if (typeof window !== "undefined") {
    // Обновление service worker и переходы страниц проверяют этот флаг, чтобы не оборвать звонок перезагрузкой.
    (window as unknown as { __hmCallActive?: boolean }).__hmCallActive =
      state.status === "calling" || state.status === "incoming" || state.status === "connecting" || state.status === "active";
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Текущее состояние без подписки (для обработчиков событий) */
export const getCallState = (): CallState => state;

/** Состояние звонка для компонентов */
export function useCallState(): CallState {
  return useSyncExternalStore(subscribe, () => state, () => INIT);
}

let ws: WebSocket | null = null;
let lastRx = 0; // когда сервер в последний раз что-то прислал
let token = "";
let wantOn = false;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let ice: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
let pc: RTCPeerConnection | null = null;
let local: MediaStream | null = null;
let pending: RTCIceCandidateInit[] = [];
let pingTimer: ReturnType<typeof setInterval> | null = null;
let connTimer: ReturnType<typeof setTimeout> | null = null;
let iceRestartTimer: ReturnType<typeof setTimeout> | null = null;
let iceRestartAttempts = 0;
let iceRestartInProgress = false;
let audio: HTMLAudioElement | null = null;
let remoteStream: MediaStream | null = null;
let remoteSrc: MediaStreamAudioSourceNode | null = null;
let remoteGain: GainNode | null = null;
let remoteUseWebAudio = false;
let speakerOn = true;
let ringTimer: ReturnType<typeof setInterval> | null = null;
let actx: AudioContext | null = null;
let iAmCaller = false;
let resuming = false; // после перезагрузки страницы сами предложили собеседнику новое соединение и ждём его ответ
let vTx: RTCRtpTransceiver | null = null;      // видеоканал, создаётся сразу с соединением; камера включается подменой дорожки
let camTrack: MediaStreamTrack | null = null; // моя включённая камера
let invitePending = false;
let inviteTimer: ReturnType<typeof setTimeout> | null = null;
function clearInvitePending() {
  invitePending = false;
  if (inviteTimer) { clearTimeout(inviteTimer); inviteTimer = null; }
}
let startCam: MediaStreamTrack | null = null; // камера, запрошенная при видеозвонке (включится после соединения)
// После перезагрузки страницы звонок восстанавливается заново. На телефоне микрофон может быть временно недоступен
// без касания экрана: не сбрасываем такой звонок, а держим его «подключением» и повторяем попытку по касанию.
let resumePending: { id: string; video: boolean } | null = null;
let resumeBusy = false;
let resumeAttempts = 0;
let resumeTimer: ReturnType<typeof setTimeout> | null = null;
let resumeGestureArmed = false;
function clearResumePending() {
  resumePending = null;
  resumeAttempts = 0;
  if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
}

const send = (o: unknown) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o)); };

// ---------- сигнал вызова ----------
// HiMeet ringtone: браузер не даёт играть звук, пока страница не получила нажатие, поэтому звук «разблокируем» при любом касании.
function unlockAudio() {
  try {
    actx = actx ?? new AudioContext();
    if (actx.state !== "running") void actx.resume().catch(() => {});
  } catch { /* звук необязателен */ }
  try {
    if (audio && audio.srcObject) {
      audio.muted = false;
      void audio.play().catch(() => {});
    }
  } catch { /* звук необязателен */ }
}
let unlockArmed = false;
function armAudioUnlock() {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;
  for (const ev of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(ev, unlockAudio, { passive: true });
}
function tone(freqs: number[], sec: number, vol: number, type: OscillatorType = "sine") {
  try {
    unlockAudio();
    const ctx = actx!, t0 = ctx.currentTime;
    const v = Math.min(1, vol) / Math.max(1, freqs.length); // ноты складываются: делим, чтобы не было искажений
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.03);
    g.gain.setValueAtTime(v, t0 + sec - 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + sec);
    g.connect(ctx.destination);
    for (const f of freqs) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(t0); o.stop(t0 + sec + 0.02); }
  } catch { /* звук необязателен */ }
}
// Входящий звонок: громкий сигнал на всё время вызова, как у будильника. Весь рисунок заранее
// раскладывается по часам AudioContext, поэтому свёрнутая вкладка с замороженными таймерами его не глушит.
const CALL_RING_CYCLE_SEC = 2;     // «два гудка» раз в две секунды
const CALL_RING_MAX_MS = 120_000;  // столько звонит вызов на сервере
let ringBus: GainNode | null = null;
let ringTag = "";
let ringTitle = "";
let ringOnHide: (() => void) | null = null;
function ringTone(ctx: AudioContext, bus: GainNode, freqs: number[], at: number, sec: number) {
  const g = ctx.createGain();
  const v = 0.75 / freqs.length; // ноты аккорда складываются: делим, чтобы не было искажений
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + 0.02);
  g.gain.setValueAtTime(v, at + sec - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, at + sec);
  g.connect(bus);
  for (const f of freqs) { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(f, at); o.connect(g); o.start(at); o.stop(at + sec + 0.02); }
}
function scheduleIncomingRing(ctx: AudioContext, bus: GainNode) {
  const base = ctx.currentTime + 0.03;
  for (let at = 0; at * 1000 < CALL_RING_MAX_MS; at += CALL_RING_CYCLE_SEC) {
    ringTone(ctx, bus, [880, 1109], base + at, 0.3);
    ringTone(ctx, bus, [1109, 1319], base + at + 0.4, 0.3);
    ringTone(ctx, bus, [880, 1109], base + at + 0.85, 0.3);
    ringTone(ctx, bus, [1109, 1319], base + at + 1.25, 0.3);
  }
}
async function activeSW(): Promise<ServiceWorker | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return reg.active || reg.waiting;
  } catch { return null; }
}
/** Системное уведомление входящего звонка с кнопкой «Отключить звук»: tag совпадает с push сервера, поэтому не дублируется. */
async function showCallNotification() {
  const worker = await activeSW();
  if (!worker || !ringTag) return;
  try {
    worker.postMessage({ type: "himeet-call-ring-show", tag: ringTag, title: ringTitle || "📞 HiMeet", body: "Входящий звонок / Incoming call" });
  } catch { /* SW недоступен */ }
}
function hideCallNotification(tag: string) {
  if (!tag || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void activeSW().then(worker => { try { worker?.postMessage({ type: "himeet-call-hide", tag }); } catch { /* SW недоступен */ } });
}
/** Гудок звонящему: 425 Гц, секунда звучит и три секунды пауза */
function startRingback() {
  stopRing(); tone([425], 1.0, 0.5);
  ringTimer = setInterval(() => tone([425], 1.0, 0.5), 4000);
}
let titleTimer: ReturnType<typeof setInterval> | null = null;
let baseTitle = "";
function startRing(info: { tag?: string; title?: string } = {}) {
  stopRing();
  ringTag = info.tag || "";
  ringTitle = info.title || "";
  try {
    unlockAudio();
    actx = actx ?? new AudioContext();
    const ctx = actx;
    if (ctx) {
      const bus = ctx.createGain();
      bus.gain.value = 1;
      bus.connect(ctx.destination);
      ringBus = bus;
      if (ctx.state === "running") scheduleIncomingRing(ctx, bus);
      // Звук ещё не разблокирован касанием: раскладываем рисунок сразу после resume, чтобы звонок не пропал.
      else void ctx.resume().then(() => { if (ringBus === bus && ctx.state === "running") scheduleIncomingRing(ctx, bus); }).catch(() => {});
    }
  } catch { /* звук необязателен */ }
  try {
    if (typeof document !== "undefined") {
      baseTitle = document.title;
      titleTimer = setInterval(() => { document.title = document.title === baseTitle ? "📞 Входящий звонок / Incoming call" : baseTitle; }, 800);
      ringOnHide = () => { if (document.hidden && ringTag) void showCallNotification(); };
      document.addEventListener("visibilitychange", ringOnHide);
      if (document.hidden) void showCallNotification();
    }
  } catch { /* необязательно */ }
  const buzz = () => { try { navigator.vibrate?.([500, 250, 500, 250, 500]); } catch { /* необязательно */ } };
  buzz();
  ringTimer = setInterval(buzz, 2000);
}
function stopRing() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  if (titleTimer) { clearInterval(titleTimer); titleTimer = null; try { if (baseTitle) document.title = baseTitle; } catch { /* необязательно */ } }
  if (ringBus) {
    try {
      const bus = ringBus; ringBus = null;
      const now = bus.context.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(0, now);
      bus.disconnect();
    } catch { /* уже отключено */ }
  }
  if (ringOnHide) { document.removeEventListener("visibilitychange", ringOnHide); ringOnHide = null; }
  if (ringTag) { hideCallNotification(ringTag); ringTag = ""; }
  ringTitle = "";
}

// ---------- очистка ----------
let qualTimer: ReturnType<typeof setInterval> | null = null;
let discTimer: ReturnType<typeof setTimeout> | null = null;
let lossGood = 0;
let lowQuality = false;
let lastIn = { lost: 0, recv: 0 };

/** Голос важнее картинки: высокий приоритет и умеренный потолок скорости Opus */
function tuneAudioSenders() {
  if (!pc) return;
  for (const snd of pc.getSenders()) {
    if (snd.track?.kind !== "audio") continue;
    try {
      const prm = snd.getParameters();
      if (!prm.encodings || !prm.encodings.length) prm.encodings = [{}];
      prm.encodings[0].maxBitrate = 32000;
      (prm.encodings[0] as RTCRtpEncodingParameters & { networkPriority?: string }).networkPriority = "high";
      prm.encodings[0].priority = "high";
      void snd.setParameters(prm).catch(() => {});
    } catch { /* необязательно */ }
  }
}
async function setVideoQuality(low: boolean) {
  if (!vTx || lowQuality === low) return;
  lowQuality = low;
  try {
    const prm = vTx.sender.getParameters();
    if (!prm.encodings || !prm.encodings.length) prm.encodings = [{}];
    prm.encodings[0].maxBitrate = low ? 150000 : 900000;
    prm.encodings[0].scaleResolutionDownBy = low ? 2 : 1;
    await vTx.sender.setParameters(prm);
  } catch { /* необязательно */ }
}
function stopQuality() {
  if (qualTimer) { clearInterval(qualTimer); qualTimer = null; }
  if (discTimer) { clearTimeout(discTimer); discTimer = null; }
  lossGood = 0; lowQuality = false; lastIn = { lost: 0, recv: 0 };
}
/** Следим за потерями входящего голоса: при плохой сети освобождаем канал от видео */
function startQuality() {
  if (qualTimer || !pc) return;
  const cur = pc;
  qualTimer = setInterval(async () => {
    if (pc !== cur) { stopQuality(); return; }
    try {
      const stats = await cur.getStats();
      let lost = 0, recv = 0;
      stats.forEach((r) => { if (r.type === "inbound-rtp" && r.kind === "audio") { lost = r.packetsLost || 0; recv = r.packetsReceived || 0; } });
      const dl = lost - lastIn.lost, dr = recv - lastIn.recv;
      lastIn = { lost, recv };
      if (dl < 0 || dr < 0 || dl + dr < 20) return;
      const ratio = dl / (dl + dr);
      if (ratio > 0.08) { lossGood = 0; await setVideoQuality(true); }
      else if (ratio < 0.03) { lossGood += 1; if (lossGood >= 3) await setVideoQuality(false); }
    } catch { /* статистика недоступна */ }
  }, 3000);
}

function cleanup() {
  if (state.status === "calling" || state.status === "incoming" || state.status === "connecting" || state.status === "active") {
    const native = nativeCallAudio({ reset: true });
    if (native) void native.catch(() => {});
  }
  stopQuality();
  stopRing();
  clearResumePending();
  resumeBusy = false;
  if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
  if (connTimer) { clearTimeout(connTimer); connTimer = null; }
  if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = null; }
  iceRestartAttempts = 0;
  iceRestartInProgress = false;
  resuming = false;
  if (pc) { pc.ontrack = null; pc.onicecandidate = null; pc.onconnectionstatechange = null; try { pc.close(); } catch { /* уже закрыто */ } pc = null; }
  if (local) { local.getTracks().forEach((t) => t.stop()); local = null; }
  if (audio) { audio.srcObject = null; audio = null; }
  try { remoteSrc?.disconnect(); } catch { /* уже отключено */ }
  try { remoteGain?.disconnect(); } catch { /* уже отключено */ }
  remoteSrc = null; remoteGain = null; remoteUseWebAudio = false;
  speakerOn = true;
  remoteStream = null;
  if (camTrack) { camTrack.stop(); camTrack = null; }
  if (startCam) { startCam.stop(); startCam = null; }
  vTx = null;
  pending = [];
}
function finish(reason: string, secs: number) {
  if (hangupGuard) { clearTimeout(hangupGuard); hangupGuard = null; }
  clearInvitePending();
  cleanup();
  set({ status: ws && ws.readyState === WebSocket.OPEN ? "idle" : wantOn ? "idle" : "off", peer: null, id: "", secs: 0, muted: false, cam: false, peerCam: false, videoCall: false, reach: "", localVideo: null, remoteVideo: null, speaker: true, ended: { reason, secs, at: Date.now() } });
}

// ---------- WebRTC ----------
const CAM: MediaTrackConstraints = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 }, facingMode: "user" };

// При временном сбое ICE даём звонящему одну попытку переустановить ICE-маршрут.
// Сигнал проходит через существующий relay; аудио-, видео- и call-state логика не меняются.
async function requestIceRestart(id: string) {
  const current = pc;
  if (!current || id !== state.id || !iAmCaller || iceRestartInProgress || resuming || iceRestartAttempts >= 3) return;
  iceRestartInProgress = true;
  iceRestartAttempts += 1;
  try {
    const offer = await current.createOffer({ iceRestart: true });
    if (pc !== current || id !== state.id) return;
    await current.setLocalDescription(offer);
    if (pc !== current || id !== state.id) return;
    send({ t: "signal", id, data: { type: "offer", sdp: offer.sdp } });
    if (iceRestartTimer) clearTimeout(iceRestartTimer);
    iceRestartTimer = setTimeout(() => {
      if (pc === current && current.connectionState !== "connected") {
        set({ error: "network" });
        hangup();
      }
    }, 20000);
  } catch {
    if (pc === current) {
      set({ error: "network" });
      hangup();
    }
  } finally {
    iceRestartInProgress = false;
  }
}
async function mic(video = false, quiet = false): Promise<boolean> {
  try {
    local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: video ? CAM : false });
    const vt = local.getVideoTracks()[0];
    if (vt) { local.removeTrack(vt); startCam = vt; } // камеру подключим к видеоканалу после соединения
    return true;
  } catch { if (!quiet) set({ error: video ? "cam" : "mic" }); return false; }
}

async function tryResume() {
  const pendingResume = resumePending;
  if (!pendingResume || resumeBusy || pc || !wantOn || state.id !== pendingResume.id) return;
  if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
  resumeBusy = true;
  const ok = await mic(pendingResume.video, resumeAttempts > 0);
  resumeBusy = false;
  if (!ok) {
    resumeAttempts += 1;
    if (wantOn && state.id === pendingResume.id && !pc && resumeAttempts < 30) {
      resumeTimer = setTimeout(() => { void tryResume(); }, 4000);
    }
    return;
  }
  if (!wantOn || state.id !== pendingResume.id || pc) {
    local?.getTracks().forEach((t) => t.stop());
    local = null;
    return;
  }
  const rid = pendingResume.id;
  clearResumePending();
  iAmCaller = true;
  resuming = true;
  makePc(rid);
  try {
    const off = await pc!.createOffer();
    await pc!.setLocalDescription(off);
    send({ t: "signal", id: rid, data: { type: "offer", sdp: off.sdp } });
  } catch { resuming = false; set({ error: "network" }); hangup(); }
}
function armResumeGesture() {
  if (resumeGestureArmed || typeof window === "undefined") return;
  resumeGestureArmed = true;
  const retry = () => { if (resumePending && !document.hidden) void tryResume(); };
  for (const ev of ["pointerdown", "touchstart", "keydown"]) window.addEventListener(ev, retry, { passive: true });
}

// ---------- звук собеседника: громкость и вывод (громкая связь / разговорный динамик) ----------
/** Кривая громкости: на слух плавнее линейной, максимум — 1 */
const volumeGain = (v: number) => { const x = Math.max(0.05, Math.min(1, v)); return x * x; };
function ensureAudioCtx(): AudioContext | null {
  try {
    if (!actx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      actx = new C();
    }
    if (actx.state !== "running") void actx.resume().catch(() => {});
    return actx;
  } catch { return null; }
}
type SinkTarget = { setSinkId?: (id: string) => Promise<void> };
/** Устройство, через которое сейчас звучит голос собеседника */
function sinkTarget(): SinkTarget | null {
  if (remoteUseWebAudio) return actx as unknown as SinkTarget | null;
  return audio as unknown as SinkTarget | null;
}
const EARPIECE_RE = /earpiece|receiver|handset|трубк|разговор|телефон/i;
const SPEAKER_RE = /speaker|loud|громк|динамик/i;
async function outputDevices(): Promise<MediaDeviceInfo[]> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audiooutput");
  } catch { return []; }
}
/** Переключить вывод на громкую связь (on) или разговорный динамик. false — браузер не умеет или переключение не удалось */
async function trySink(target: SinkTarget, on: boolean): Promise<boolean> {
  if (typeof target.setSinkId !== "function") return false;
  const devs = await outputDevices();
  const ids: string[] = [];
  if (on) {
    for (const d of devs) if (d.deviceId !== "default" && SPEAKER_RE.test(d.label + " " + d.deviceId)) ids.push(d.deviceId);
    ids.push(""); // вывод по умолчанию: на телефоне это громкая связь
  } else {
    for (const d of devs) if (d.deviceId !== "default" && EARPIECE_RE.test(d.label + " " + d.deviceId)) ids.push(d.deviceId);
    ids.push("communications", "earpiece", "receiver", "handset"); // типовые идентификаторы разговорного динамика в Chrome
  }
  for (const id of ids) {
    try { await target.setSinkId(id); return true; } catch { /* пробуем следующий вариант */ }
  }
  return false;
}
/** Apply the current speaker/volume through the Android plugin when it is available. */
function syncNativeAudio(options: { speaker?: boolean; volume?: number }) {
  const native = nativeCallAudio(options);
  if (native) void native.catch(() => {});
}
function applyVolume() {
  const v = Math.max(0.05, Math.min(1, state.volume));
  if (remoteGain) {
    try { remoteGain.gain.setTargetAtTime(volumeGain(v), actx ? actx.currentTime : 0, 0.02); }
    catch { try { remoteGain.gain.value = volumeGain(v); } catch { /* необязательно */ } }
  }
  if (audio) { try { audio.volume = v; } catch { /* необязательно */ } }
}

function makePc(id: string) {
  pc = new RTCPeerConnection({ iceServers: ice });
  local?.getTracks().forEach((t) => pc!.addTrack(t, local!));
  tuneAudioSenders();
  vTx = pc.addTransceiver("video", { direction: "sendrecv" });
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: "signal", id, data: { type: "candidate", candidate: e.candidate.toJSON() } }); };
  remoteStream = new MediaStream();
  pc.ontrack = (e) => {
    if (!remoteStream) remoteStream = new MediaStream();
    if (!remoteStream.getTracks().some((t) => t.id === e.track.id)) {
      remoteStream.addTrack(e.track);
    }

    if (e.track.kind === "video") {
      // Сам факт получения видеодорожки надёжнее отдельного cam-сигнала.
      // Сигнал cam может прийти позже или потеряться при переподключении.
      // пустой видеоканал есть в любом звонке: «камера собеседника включена» только когда пошёл реальный видеопоток
      set({ remoteVideo: remoteStream, peerCam: !e.track.muted });
      e.track.onunmute = () => {
        if (remoteStream) set({ remoteVideo: remoteStream, peerCam: true });
      };
      e.track.onended = () => {
        if (remoteStream) set({ remoteVideo: remoteStream, peerCam: false });
      };
      return;
    }

    // Голос идёт через Web Audio: громкость регулирует GainNode (audio.volume не действует на iPhone),
    // а вывод можно переключить между громкой связью и разговорным динамиком (setSinkId).
    const playRemoteAudio = async () => {
      if (!remoteStream || !remoteStream.getAudioTracks().length) return;

      try {
        const ctx = ensureAudioCtx();
        if (ctx) {
          if (!remoteSrc || remoteSrc.context !== ctx) {
            try { remoteSrc?.disconnect(); remoteGain?.disconnect(); } catch { /* уже отключено */ }
            remoteSrc = ctx.createMediaStreamSource(remoteStream);
            remoteGain = ctx.createGain();
            remoteGain.gain.value = volumeGain(state.volume);
            remoteSrc.connect(remoteGain);
            remoteGain.connect(ctx.destination);
          }
          remoteUseWebAudio = true;
          if (audio) { try { audio.pause(); audio.srcObject = null; } catch { /* уже остановлен */ } audio = null; }
          if (!speakerOn) await trySink(ctx as unknown as SinkTarget, false);
          return;
        }
      } catch { /* ниже запасной путь через аудиоэлемент */ }
      remoteUseWebAudio = false;

      try {
        if (!audio) {
          audio = new Audio();
          audio.autoplay = true;
          audio.volume = Math.max(0.05, Math.min(1, state.volume));
        }
        if (audio.srcObject !== remoteStream) audio.srcObject = remoteStream;
        audio.muted = false;
        await audio.play();
        if (!speakerOn) await trySink(audio as unknown as SinkTarget, false);
      } catch {
        /* повторная попытка будет при разблокировке звука или включении дорожки */
      }
    };

    void playRemoteAudio();
    e.track.onunmute = () => { void playRemoteAudio(); };
  };
  pc.onconnectionstatechange = () => {
    const s = pc?.connectionState;
    if (s === "connected") {
      if (connTimer) { clearTimeout(connTimer); connTimer = null; }
      if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = null; }
      set({ status: "active" });
      syncNativeAudio({ speaker: speakerOn, volume: state.volume });
      // The WebRTC audio route can settle slightly after the connection becomes active.
      setTimeout(() => { if (state.status === "active") syncNativeAudio({ speaker: speakerOn, volume: state.volume }); }, 350);
      iceRestartAttempts = 0;
      resuming = false;
      if (discTimer) { clearTimeout(discTimer); discTimer = null; }
      startQuality();
      void attachStartCam();
      if (!pingTimer) { send({ t: "ping", id }); pingTimer = setInterval(() => send({ t: "ping", id }), 5000); } // секунды идут, пока связь живая
    } else if (s === "disconnected" || s === "failed") {
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (s === "disconnected" && !discTimer) { // короткий обрыв: через 4 секунды сами переустанавливаем маршрут
        const cur = pc;
        discTimer = setTimeout(() => {
          discTimer = null;
          if (pc !== cur || !cur || cur.connectionState === "connected") return;
          if (iAmCaller) void requestIceRestart(id);
          else send({ t: "signal", id, data: { type: "ice-restart-request" } });
        }, 4000);
      }
      if (s === "failed") {
        if (iAmCaller) {
          void requestIceRestart(id);
        } else {
          // Принимающий просит звонящего выполнить ICE restart; не завершает звонок сразу.
          send({ t: "signal", id, data: { type: "ice-restart-request" } });
          if (iceRestartTimer) clearTimeout(iceRestartTimer);
          const current = pc;
          iceRestartTimer = setTimeout(() => {
            if (pc === current && current?.connectionState !== "connected") {
              set({ error: "network" });
              hangup();
            }
          }, 20000);
        }
      }
    }
  };
  // не соединились за 25 секунд — завершаем
  connTimer = setTimeout(() => { if (state.status === "connecting") { set({ error: "network" }); hangup(); } }, 25000);
}

async function onSignal(id: string, data: { type?: string; sdp?: string; candidate?: RTCIceCandidateInit; on?: boolean; start?: boolean }) {
  if (!pc || id !== state.id) return;
  try {
    if (data.type === "ice-restart-request") {
      if (iAmCaller) await requestIceRestart(id);
    } else if (data.type === "offer" && data.sdp) {
      await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
      // Принимающий создал свой видеоканал до прихода предложения, и браузер заводит ещё один под видеоканал звонящего.
      // Камера принимающего шла в лишний неработающий канал, поэтому звонящий его не видел. Берём тот канал, что согласован с собеседником.
      const vt = pc.getTransceivers().find((t) => t.mid !== null && t.receiver.track.kind === "video");
      if (vt) {
        if (vTx && vTx !== vt) { try { vTx.stop(); } catch { /* уже закрыт */ } }
        vTx = vt;
        try { vt.direction = "sendrecv"; } catch { /* оставляем как есть */ }
      }
      for (const c of pending) await pc.addIceCandidate(c).catch(() => {});
      pending = [];
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      send({ t: "signal", id, data: { type: "answer", sdp: ans.sdp } });
    } else if (data.type === "answer" && data.sdp) {
      await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
      for (const c of pending) await pc.addIceCandidate(c).catch(() => {});
      pending = [];
    } else if (data.type === "cam") {
      set({ peerCam: !!data.on });
      if (data.on && data.start) autoCam();
    } else if (data.type === "candidate" && data.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
      else pending.push(data.candidate);
    }
  } catch { set({ error: "network" }); hangup(); }
}

// ---------- соединение с сервером ----------
/** Служебные ответы сервера при подключении (нет профиля, вход не завершён, сбой сигнала): показывать их тостом не нужно */
const SILENT_ERRORS = new Set(["auth", "forbidden", "bad_state", "no_call", "bad_signal"]);

function connect() {
  if (!wantOn || !token || (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING))) return;
  const s = new WebSocket(CALL_URL);
  ws = s;
  s.onopen = () => { s.send(JSON.stringify({ t: "auth", token })); };
  s.onmessage = (ev) => {
    lastRx = Date.now();
    let m: { t: string; [k: string]: unknown };
    try { m = JSON.parse(String(ev.data)); } catch { return; }
    switch (m.t) {
      case "ready":
        retry = 0;
        ice = (m.ice as RTCIceServer[]) || ice;
        if (state.status === "off") set({ status: "idle" });
        break;
      case "resumed": {
        const rid = String(m.id);
        if (!pc) {
          // Страница перезагрузилась или открылась заново, а разговор ещё идёт (сервер держит его IDLE_MS):
          // заново берём микрофон, создаём соединение и шлём собеседнику новое предложение — звонок продолжается
          clearResumePending();
          resumePending = { id: rid, video: !!m.video };
          set({ id: rid, peer: m.peer as Peer, status: "connecting", videoCall: !!m.video, secs: Number(m.secs) || 0, error: "" });
          armResumeGesture();
          void tryResume();
          break;
        }
        set({
          id: rid,
          peer: m.peer as Peer,
          status: pc.connectionState === "connected" ? "active" : "connecting",
          videoCall: !!m.video,
          secs: Number(m.secs) || 0
        });
        if (pc.connectionState === "connected" && !pingTimer) {
          pingTimer = setInterval(() => send({ t: "ping", id: rid }), 5000);
        }
        break;
      }
      case "ringing": clearInvitePending(); set({ status: "calling", id: String(m.id), peer: m.peer as Peer, videoCall: !!m.video, reach: String(m.reach || ""), error: "" }); startRingback(); break;
      case "incoming": {
        const from = m.from as Peer;
        set({ status: "incoming", id: String(m.id), peer: from, videoCall: !!m.video, error: "" });
        startRing({ tag: "call-" + String(m.id), title: "📞 @" + (from?.name || "") });
        break;
      }
      case "accepted":
        stopRing();
        set({ status: "connecting" });
        if (iAmCaller) { // звонящий создаёт предложение, принявший отвечает
          makePc(state.id);
          void (async () => {
            try { const off = await pc!.createOffer(); await pc!.setLocalDescription(off); send({ t: "signal", id: state.id, data: { type: "offer", sdp: off.sdp } }); }
            catch { set({ error: "network" }); hangup(); }
          })();
        }
        break;
      case "signal": void onSignal(String(m.id), m.data as { type?: string; sdp?: string; candidate?: RTCIceCandidateInit }); break;
      case "tick": set({ secs: Number(m.secs) || 0 }); break;
      case "ended": clearInvitePending(); finish(String(m.reason), Number(m.secs) || 0); break;
      case "error": {
        clearInvitePending();
        const e = String(m.e);
        if (SILENT_ERRORS.has(e)) break;
        set({ error: e });
        if (e === "busy" || e === "offline" || e === "not_found" || e === "slow_down" || e === "busy_me" || e === "overloaded") { cleanup(); set({ status: "idle", peer: null, id: "" }); }
        break;
      }
    }
  };
  s.onclose = (ev) => {
    if (ws !== s) return;
    ws = null;

    if (ev.code === 4000) {
      wantOn = false;
      finish("disconnect", state.secs);
      set({ status: "off", error: "other_tab" });
      return;
    }
    if (ev.code === 4003) {
      wantOn = false;
      finish("disconnect", state.secs);
      set({ status: "off" });
      return;
    }

    // Не уничтожаем WebRTC и медиапотоки при кратком обрыве сигнализации.
    // После переподключения сервер восстановит состояние активного звонка.
    if (wantOn) {
      retry = Math.min(retry + 1, 5);
      retryTimer = setTimeout(connect, 1500 * retry);
    } else {
      finish("disconnect", state.secs);
    }
  };
}

/** Включает приём звонков для вошедшего пользователя (токен «адрес|токен»). Пустой токен — выключает */
export function startCalls(t: string) {
  if (!t) { stopCalls(); return; }
  armAudioUnlock();
  armWake();
  void registerNativeCallPush(t); // звонок при закрытом APK: FCM-токен этого устройства
  if (t === token && wantOn) return;
  token = t; wantOn = true; retry = 0;
  if (ws) { try { ws.close(); } catch { /* закрыто */ } ws = null; }
  connect();
}
export function stopCalls() {
  clearInvitePending();
  void unregisterNativeCallPush(token);
  wantOn = false; token = "";
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  cleanup();
  if (ws) { try { ws.close(); } catch { /* закрыто */ } ws = null; }
  set({ ...INIT, ended: state.ended });
}

// ---------- действия ----------
/** Позвонить пользователю по нику. Только после нажатия пользователя (нужен микрофон) */
/** Ждём готовности соединения для звонков (после обрыва подключаемся заново) */
async function waitReady(ms: number) {
  if (state.status !== "off" || !token) return;
  wantOn = true;
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  retry = 0;
  // A stale CLOSING/CLOSED socket must not block a fresh mobile reconnect.
  if (!ws || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
    ws = null;
    connect();
  }
  const until = Date.now() + ms;
  while (state.status === "off" && Date.now() < until) {
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      ws = null;
      connect();
    }
    await new Promise((r) => setTimeout(r, 150));
  }
}
/** На телефоне соединение с сервером часто «замирает» (погас экран, сменилась сеть), хотя выглядит живым: вызовы уходят и приходят в пустоту.
 *  Проверяем ответом сервера; если он молчит, подключаемся заново. */
async function ensureAlive() {
  if (!wantOn || !token || state.status !== "idle") return;
  if (ws && ws.readyState === WebSocket.OPEN) {
    const t0 = Date.now();
    send({ t: "ping", id: "probe" });
    while (Date.now() - t0 < 1500 && lastRx < t0) await new Promise((r) => setTimeout(r, 100));
    if (lastRx >= t0) return; // сервер ответил: связь жива
  }
  if (state.status !== "idle") return;
  if (ws) { const old = ws; ws = null; try { old.close(); } catch { /* уже закрыт */ } }
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  retry = 0;
  set({ status: "off" });
  await waitReady(6000);
}
let wakeArmed = false;
/** Когда человек вернулся на вкладку или появилась сеть, сразу проверяем связь, чтобы вызовы снова доходили */
function armWake() {
  if (wakeArmed || typeof window === "undefined") return;
  wakeArmed = true;
  const wake = () => {
    if (!wantOn || !token || document.visibilityState !== "visible") return;
    if (state.status === "idle") void ensureAlive();
    else if (state.status === "off") { retry = 0; if (!ws) connect(); }
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("pageshow", wake);
  // Кнопка «Отключить звук» в системном уведомлении звонка (когда вкладка свёрнута): отключаем звонок.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (ev: MessageEvent) => {
      const d = ev.data as { type?: string } | null;
      if (d?.type !== "himeet-call-stop") return;
      if (state.status === "incoming") declineCall();
      else stopRing();
    });
  }
}
export async function callUser(name: string, video = false) {
  // "off" допустим: на мобильном WebSocket может ещё подключаться.
  // Не отбрасываем нажатие, иначе кнопка выглядит неработающей.
  if (invitePending || (state.status !== "idle" && state.status !== "off")) return;
  invitePending = true;

  try {
    // Запрашиваем микрофон сразу в обработчике нажатия, до любых сетевых ожиданий.
    // iOS/Safari и Android WebView могут потерять user activation после await.
    unlockAudio();
    if (!(await mic(video))) {
      clearInvitePending();
      return;
    }

    await waitReady(8000);
    await ensureAlive();
    if (getCallState().status === "off") {
      cleanup();
      clearInvitePending();
      set({ error: "network" });
      return;
    }
    if (state.status !== "idle") {
      cleanup();
      clearInvitePending();
      return;
    }

    iAmCaller = true;
    send({ t: "invite", to: name, video });

    inviteTimer = setTimeout(() => {
      if (!invitePending) return;
      clearInvitePending();
      if (state.status === "idle") {
        cleanup();
        set({ error: "network" });
      }
    }, 8000);
  } catch {
    clearInvitePending();
    cleanup();
    set({ error: "network" });
  }
}
export async function acceptCall() {
  if (state.status !== "incoming") return;
  unlockAudio();
  if (!(await mic(state.videoCall))) { send({ t: "decline", id: state.id }); return; }
  iAmCaller = false;
  stopRing();
  makePc(state.id);
  send({ t: "accept", id: state.id });
}
export function declineCall() { if (state.status === "incoming") send({ t: "decline", id: state.id }); }
let hangupGuard: ReturnType<typeof setTimeout> | null = null;
export function hangup() {
  if (!state.id) { finish("hangup", state.secs); return; }
  const id = state.id;
  const secs = state.secs;
  const wasOpen = !!ws && ws.readyState === WebSocket.OPEN;
  send({ t: "hangup", id });
  if (hangupGuard) { clearTimeout(hangupGuard); hangupGuard = null; }
  // Если сервер не ответил «ended» (оборвалась связь), завершаем звонок сами, иначе кнопки остаются заблокированными.
  if (!wasOpen) { finish("hangup", secs); return; }
  hangupGuard = setTimeout(() => {
    hangupGuard = null;
    if (state.id === id) finish("hangup", secs);
  }, 3000);
}
export function toggleMute() {
  const next = !state.muted;
  local?.getAudioTracks().forEach((t) => { t.enabled = !next; });
  set({ muted: next });
}
async function startCamera(track: MediaStreamTrack, first = false) {
  if (!vTx) { track.stop(); return; }
  try {
    try { // потолок скорости видео: бережём канал сервера, если разговор идёт через резервный маршрут
      const p = vTx.sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = 900000;
      await vTx.sender.setParameters(p);
    } catch { /* необязательно */ }
    await vTx.sender.replaceTrack(track);
    camTrack = track;
    set({ cam: true, localVideo: new MediaStream([track]) });
    send({ t: "signal", id: state.id, data: { type: "cam", on: true, start: first } });
  } catch { track.stop(); set({ error: "cam" }); }
}
async function attachStartCam() {
  const t = startCam; startCam = null;
  if (!t) return;
  if (state.status === "active") await startCamera(t, true); else t.stop();
}
/** Собеседник начал видеозвонок: включаем свою камеру, чтобы он нас тоже видел (браузер сам спросит разрешение) */
function autoCam(tries = 0) {
  if (camTrack || startCam) return;
  if (state.status !== "active") { if (tries < 20 && state.status !== "idle" && state.status !== "off") setTimeout(() => autoCam(tries + 1), 300); return; }
  void toggleCam();
}
/** Включить или выключить камеру во время разговора */
export async function toggleCam() {
  if (state.status !== "active" || !vTx) return;
  if (camTrack) {
    try { await vTx.sender.replaceTrack(null); } catch { /* уже закрыто */ }
    camTrack.stop(); camTrack = null;
    set({ cam: false, localVideo: null });
    send({ t: "signal", id: state.id, data: { type: "cam", on: false } });
    return;
  }
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: CAM, audio: false });
    await startCamera(st.getVideoTracks()[0]);
  } catch { set({ error: "cam" }); }
}
export function setCallVolume(value: number) {
  const volume = Math.max(0.05, Math.min(1, Number(value) || 0.05));
  set({ volume });
  applyVolume();
  if (state.status === "active" || state.status === "connecting") syncNativeAudio({ volume });
}

/** Идёт ли сейчас звонок или входящий вызов: перезагрузка страницы оборвёт связь */
export function callsInProgress(): boolean {
  return state.status === "calling" || state.status === "incoming" || state.status === "connecting" || state.status === "active";
}

/** Умеет ли этот браузер переключать звук звонка между громкой связью и разговорным динамиком (телефоны с setSinkId) */
export function canSwitchCallSpeaker(): boolean {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const actxProto = (w.AudioContext || w.webkitAudioContext)?.prototype as unknown as SinkTarget | undefined;
  const audioProto = typeof HTMLAudioElement !== "undefined" ? (HTMLAudioElement.prototype as unknown as SinkTarget) : undefined;
  const hasApi = typeof actxProto?.setSinkId === "function" || typeof audioProto?.setSinkId === "function";
  // на компьютере разговорного динамика нет, поэтому кнопка нужна только на телефонах
  return hasApi && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

/** Громкая связь (on = true) или разговорный динамик. false — браузер не умеет переключать вывод или переключение не удалось */
export async function setCallSpeaker(on: boolean): Promise<boolean> {
  if (on === speakerOn) return true;
  const native = nativeCallAudio({ speaker: on });
  if (native) {
    try {
      await native;
      speakerOn = on;
      set({ speaker: on });
      return true;
    } catch { /* old APK without the plugin method: try the browser route below */ }
  }
  const target = sinkTarget();
  if (target && typeof target.setSinkId === "function") {
    if (!(await trySink(target, on))) return false;
  } else if (target) {
    return false; // звук есть, но выбирать устройство вывода браузер не умеет
  }
  speakerOn = on;
  set({ speaker: on });
  return true;
}

/** Повторно применяет звук и связь после перехода между разделами: звонок не должен замирать и терять громкость. */
export function keepCallAlive() {
  if (!callsInProgress()) return;
  if (!ws && wantOn && token) connect();
  if (actx && actx.state === "suspended") void actx.resume().catch(() => {});
  if (state.status === "active") {
    applyVolume();
    syncNativeAudio({ speaker: speakerOn, volume: state.volume });
    if (audio && audio.srcObject && audio.paused) void audio.play().catch(() => {});
  }
}

export function clearCallError() { set({ error: "" }); }

/** Можно ли сейчас позвонить пользователю (в сети, не занят) */
export async function callOnline(tok: string, name: string): Promise<{ online: boolean; busy: boolean; site: boolean }> {
  const [wallet, t] = tok.split("|");
  try {
    const r = await fetch(`${API_URL}/api/calls/online?name=${encodeURIComponent(name)}`, { cache: "no-store", headers: t ? { authorization: `Bearer ${t}`, "x-wallet": wallet } : {} });
    const j = (await r.json()) as { ok: boolean; online?: boolean; busy?: boolean; site?: boolean };
    return { online: !!j.online, busy: !!j.busy, site: !!j.site };
  } catch { return { online: false, busy: false, site: false }; }
}

export type MissedCall = {
  id: string;
  name: string;
  created: number;
  seen: boolean;
};

function callAuthHeaders(tok: string): Record<string, string> {
  const [wallet, t] = tok.split("|");
  return t ? { authorization: `Bearer ${t}`, "x-wallet": wallet } : {};
}

export async function getMissedCalls(tok: string): Promise<MissedCall[]> {
  try {
    const r = await fetch(`${API_URL}/api/calls/missed`, {
      cache: "no-store",
      headers: callAuthHeaders(tok)
    });
    if (!r.ok) return [];
    const j = await r.json() as { ok?: boolean; items?: MissedCall[] };
    return j.ok && Array.isArray(j.items) ? j.items : [];
  } catch {
    return [];
  }
}

export async function markMissedCallSeen(tok: string, id: string): Promise<void> {
  try {
    await fetch(`${API_URL}/api/calls/missed_seen?id=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: callAuthHeaders(tok)
    });
  } catch { /* список останется доступен при следующей загрузке */ }
}

/** Понятный текст ошибки или причины завершения (ru/en) */
export function callError(code: string, ru: boolean): string {
  const m: Record<string, [string, string]> = {
    mic: ["Нет доступа к микрофону. Разрешите его в настройках браузера", "No microphone access. Allow it in your browser settings"],
    offline: ["Пользователь сейчас не в сети", "The user is offline"],
    busy: ["Пользователь сейчас разговаривает", "The user is on another call"],
    busy_me: ["Вы уже в разговоре", "You are already on a call"],
    not_found: ["Звонок этому пользователю недоступен", "This user cannot be called"],
    slow_down: ["Слишком много звонков, попробуйте позже", "Too many calls, try again later"],
    overloaded: ["Сервис звонков перегружен, попробуйте позже", "Calls are busy, try again later"],
    cam: ["Нет доступа к камере. Разрешите её в настройках браузера", "No camera access. Allow it in your browser settings"],
    network: ["Не удалось соединиться. Проверьте сеть", "Could not connect. Check your network"],
    other_tab: ["Звонки открыты в другой вкладке", "Calls are open in another tab"],
    auth: ["Войдите на сайт", "Please sign in"],
    declined: ["Звонок отклонён", "Call declined"],
    no_answer: ["Не ответили", "No answer"],
    cancelled: ["Звонок отменён", "Call cancelled"],
    hangup: ["Звонок завершён", "Call ended"],
    disconnect: ["Связь потеряна", "Connection lost"],
    limit: ["Достигнут лимит длительности звонка", "Call length limit reached"],
    reconnect: ["Звонок прерван: страница обновлена", "Call interrupted: page reloaded"],
  };
  const x = m[code];
  return x ? (ru ? x[0] : x[1]) : ru ? "Ошибка звонка" : "Call error";
}

export const fmtSecs = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
