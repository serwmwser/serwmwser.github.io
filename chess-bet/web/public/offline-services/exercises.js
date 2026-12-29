// Зарядка для глаз (режимы, темп и разные траектории точки) и упражнения для спины
// (анимированные схемы, фоновая музыка или звуки природы, свои аудио и видео из памяти устройства).
import { ensureAudio, playChime } from "./audio.js";
import { saveMedia, loadMedia, removeMedia } from "./media.js";

const ROUTINES = {
  eyes: { titleKey: "eyeTitle", hintKey: "eyeHint", safetyKey: "eyeSafety", listKey: "eyeRoutine" },
  back: { titleKey: "backTitle", hintKey: "backHint", safetyKey: "backSafety", listKey: "backRoutine" },
};
const EYE_MODES = ["warmup", "full"];
const EYE_SPEEDS = { calm: { cycle: 1.15, delay: 1.1, duration: 1.25 }, normal: { cycle: 0.68, delay: 0.9, duration: 0.9 }, fast: { cycle: 0.4, delay: 0.6, duration: 0.62 } };
const BACK_BACKGROUNDS = ["none", "chimes", "music", "ocean", "forest", "rain", "custom"];
const AUDIO_KEY = "himeet.wellbeing.audio";
const VIDEO_KEY = "himeet.wellbeing.video";
const MAX_MEDIA_BYTES = 150 * 1024 * 1024;
const PLAYBACK_KEY = "himeet.wellbeing.mediaPlayback.v1";
function readPlayback() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYBACK_KEY) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function writePlayback(store) {
  try { localStorage.setItem(PLAYBACK_KEY, JSON.stringify(store)); } catch { /* нет хранилища */ }
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const prefersReducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function figure(kind) {
  const base = '<line class="floor" x1="22" y1="146" x2="238" y2="146"/>';
  const figures = {
    breath: `<circle class="body" cx="58" cy="116" r="12"/><path class="body" d="M70 120 L150 136"/><path class="limb" d="M150 136 L178 104 L198 138"/><path class="limb" d="M150 136 L184 132 L202 138"/><circle class="highlight hm-pulse" cx="116" cy="124" r="10"/><path class="arrow" d="M224 126 V92 M216 102 L224 92 L232 102"/>`,
    pelvic: `<circle class="body" cx="58" cy="116" r="12"/><path class="body" d="M70 120 L148 136"/><path class="limb" d="M148 136 L178 108 L198 138"/><path class="limb" d="M148 136 L184 132 L202 138"/><circle class="highlight hm-tilt" cx="148" cy="136" r="10"/><path class="arrow hm-arrow-up" d="M224 120 V86 M216 96 L224 86 L232 96"/>`,
    heel: `<circle class="body" cx="56" cy="116" r="12"/><path class="body" d="M68 120 L146 136"/><path class="limb" d="M146 136 L180 108 L198 138"/><path class="limb hm-slide" d="M146 136 L206 136"/><path class="arrow hm-arrow-side" d="M168 152 H210 M202 146 L210 152 L202 158"/>`,
    catcow: `<circle class="body" cx="66" cy="78" r="11"/><path class="body hm-arch" d="M78 84 Q118 58 156 86"/><path class="limb" d="M86 94 L94 140 M94 140 L106 146"/><path class="limb" d="M156 86 L188 128 L202 136"/><path class="arrow hm-arrow-arch" d="M90 52 Q118 34 148 50"/><line class="floor" x1="22" y1="146" x2="238" y2="146"/>`,
    birddog: `<circle class="body" cx="70" cy="80" r="11"/><path class="body" d="M82 86 L154 96"/><path class="limb" d="M92 96 L98 140"/><path class="limb hm-reach-arm" d="M84 90 L46 62"/><path class="limb" d="M154 96 L184 132 L200 140"/><path class="limb hm-reach-leg" d="M154 96 L212 78"/><path class="arrow hm-arrow-side" d="M40 86 L20 70 M30 72 L20 70 L24 80"/>`,
    relax: `<circle class="body" cx="58" cy="116" r="12"/><path class="body" d="M70 120 L150 136"/><path class="limb" d="M150 136 L184 134 L210 136"/><path class="limb" d="M88 122 L122 134"/><circle class="highlight hm-pulse" cx="118" cy="126" r="10"/>`,
  };
  return `${base}${figures[kind] || figures.breath}`;
}

function eyeFrames(motion, item, reduce, multiplier) {
  const center = { x: 50, y: 50 };
  let points = [center];
  let duration = 6 * multiplier;
  if (motion === "vertical") { points = [{ x: 50, y: 24 }, { x: 50, y: 76 }]; duration = 3 * multiplier; }
  else if (motion === "horizontal") { points = [{ x: 16, y: 50 }, { x: 84, y: 50 }]; duration = 3 * multiplier; }
  else if (motion === "diagonal") { points = [{ x: 22, y: 26 }, { x: 78, y: 74 }, { x: 78, y: 26 }, { x: 22, y: 74 }]; duration = 4 * multiplier; }
  else if (motion === "corners") { points = [{ x: 80, y: 24 }, { x: 80, y: 76 }, { x: 20, y: 76 }, { x: 20, y: 24 }]; duration = 4 * multiplier; }
  else if (motion === "circle" || motion === "figure8") {
    const n = reduce ? 4 : 20;
    const dn = reduce ? 2 : 8;
    points = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return motion === "circle"
        ? { x: 50 + 30 * Math.sin(a), y: 50 - 25 * Math.cos(a) }
        : { x: 50 + 30 * Math.sin(a), y: 50 + 20 * Math.sin(a * dn) };
    });
    duration = 8 * multiplier;
  } else if (motion === "blink") { duration = 2.2 * multiplier; }
  else if (motion === "focus") { duration = 4 * multiplier; }
  else if (motion === "squeeze") { duration = 2.4 * multiplier; }
  else if (motion === "rest") { duration = 1; }
  return { motion, points, duration, reduce, center, item };
}

function buildEyeAnimation(item, speed, reduce) {
  if (reduce) return { frames: [{ ...centerFrame(50, 50, 1) }], options: { duration: 1000, iterations: 1 } };
  const { motion } = item;
  const factor = (speed?.duration || 0.9) / 0.9;
  if (motion === "blink") {
    return { frames: [{ opacity: 1, transform: "scale(1)" }, { opacity: 0.12, transform: "scale(0.9)" }, { opacity: 1, transform: "scale(1)" }, { opacity: 0.12, transform: "scale(0.9)" }, { opacity: 1, transform: "scale(1)" }], options: { duration: 2600 * factor, iterations: Infinity } };
  }
  if (motion === "focus") {
    return { frames: [{ transform: "scale(0.7)", opacity: 1 }, { transform: "scale(1.5)", opacity: 1 }, { transform: "scale(1.15)", opacity: 1 }, { transform: "scale(0.7)", opacity: 1 }], options: { duration: 4200 * factor, iterations: Infinity, easing: "ease-in-out" } };
  }
  if (motion === "squeeze") {
    return { frames: [{ transform: "scale(0.55)", opacity: 0.55 }, { transform: "scale(1.45)", opacity: 1 }, { transform: "scale(0.55)", opacity: 0.55 }], options: { duration: 2600 * factor, iterations: Infinity, easing: "ease-in-out" } };
  }
  if (motion === "rest") return { frames: [{ transform: "scale(1)", opacity: 0.3 }], options: { duration: 1000, iterations: 1 } };
  const multiplier = speed?.cycle || 1;
  const { points, duration } = eyeFrames(motion, item, reduce, multiplier);
  const frames = points.map((point) => ({ left: `${point.x}%`, top: `${point.y}%`, transform: "translate(-50%, -50%) scale(1)" }));
  return { frames, options: { duration: duration * 1000, iterations: Infinity, direction: points.length === 2 ? "alternate" : "normal", easing: motion === "circle" || motion === "figure8" ? "linear" : "ease-in-out" } };
}
function centerFrame(x, y, scale) { return { left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) scale(${scale})` }; }

function modeItems(all, mode) {
  if (!Array.isArray(all)) return [];
  if (mode === "warmup") return all.filter((item) => item.warmup);
  return all;
}

/** Монтирует тренажёр для глаз или спины. Возвращает API с destroy() для очистки таймеров и объектов. */
export function mountExercises(root, { t, kind, settings, onSettings, onSave, player }) {
  const def = ROUTINES[kind];
  const isEyes = kind === "eyes";
  const all = Array.isArray(t[def.listKey]) ? t[def.listKey] : [];
  const MEDIA_SLOTS = 3;
  const AUDIO_URL_RE = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|webm|aiff?)$/i;
  const VIDEO_URL_RE = /\.(mp4|webm|ogv|mov|m4v|mkv)$/i;
  let current = { ...settings };
  let selectedMode = EYE_MODES.includes(current.eyeMode) ? current.eyeMode : "full";
  let selectedSpeed = Object.prototype.hasOwnProperty.call(EYE_SPEEDS, current.eyeSpeed) ? current.eyeSpeed : "normal";
  let background = BACK_BACKGROUNDS.includes(current.backBackground) ? current.backBackground : "chimes";
  let customEnabled = Boolean(current.backCustomMode);
  let customPlan = normalizeCustomPlan(current.backCustomRoutine, all);
  let selectedAudioSlot = normalizeSlot(current.backCustomAudio);
  let selectedVideoSlot = normalizeSlot(current.backCustomVideo);
  let items = isEyes ? modeItems(all, selectedMode) : buildBackItems();
  let index = 0;
  let running = false;
  let paused = false;
  let remaining = 0;
  let stepTotal = 0;
  let startedAt = 0;
  let elapsedBefore = 0;
  let intervalId = 0;
  let destroyed = false;
  let animation = null;
  let dotEl = null;
  let rootEl = root;
  let onKeyDown = null;
  let playingBackgroundSlot = -1;
  const audio = Array.from({ length: MEDIA_SLOTS }, () => null);
  const video = Array.from({ length: MEDIA_SLOTS }, () => null);
  const audioState = Array.from({ length: MEDIA_SLOTS }, () => ({ volume: 1, muted: false }));
  const videoState = Array.from({ length: MEDIA_SLOTS }, () => ({ volume: 1, muted: false }));
  const playback = readPlayback();
  const playbackClock = new Map();
  const playbackKey = (which, slot) => `${kind}:${which}:${slot}`;
  function savePlayback(which, slot, el) {
    if (!el) return;
    const time = Number(el.currentTime);
    if (!Number.isFinite(time)) return;
    playback[playbackKey(which, slot)] = {
      time: el.ended ? 0 : Math.max(0, time),
      paused: !!el.paused,
      updated: Date.now(),
    };
    writePlayback(playback);
  }
  function savePlaybackThrottled(which, slot, el) {
    const now = Date.now();
    const key = playbackKey(which, slot);
    if (now - (playbackClock.get(key) || 0) < 900) return;
    playbackClock.set(key, now);
    savePlayback(which, slot, el);
  }
  function persistAllPlayers() {
    for (let i = 0; i < MEDIA_SLOTS; i += 1) {
      const a = mediaEl("audio", i);
      if (a) savePlayback("audio", i, a);
      const v = mediaEl("video", i);
      if (v) savePlayback("video", i, v);
    }
  }
  function restorePlayback(which, slot) {
    const el = mediaEl(which, slot);
    const saved = el ? playback[playbackKey(which, slot)] : null;
    if (!el || !saved) return;
    const savedTime = Math.max(0, Number(saved.time) || 0);
    if (!(savedTime > 0) && !saved.paused) return;
    const apply = () => {
      try {
        const d = Number(el.duration);
        const max = Number.isFinite(d) && d > 0 ? Math.max(0, d - 0.25) : savedTime;
        el.currentTime = Math.min(savedTime, max);
      } catch { /* метаданные ещё не готовы */ }
      if (saved.paused) { try { el.pause(); } catch { /* noop */ } }
    };
    if (el.readyState >= 1) apply();
    else el.addEventListener("loadedmetadata", apply, { once: true });
  }
  function seekMedia(which, slot, delta) {
    const el = mediaEl(which, slot);
    if (!el) return;
    const d = Number(el.duration);
    let target = Math.max(0, (Number(el.currentTime) || 0) + Number(delta || 0));
    if (Number.isFinite(d) && d > 0) target = Math.min(target, Math.max(0, d - 0.05));
    try { el.currentTime = target; } catch { /* noop */ }
    savePlayback(which, slot, el);
  }

  function normalizeSlot(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n < MEDIA_SLOTS ? n : 0;
  }
  function clampSec(value, fallback) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(10, Math.min(900, n));
  }
  function normalizeCustomPlan(raw, base) {
    const byIndex = new Map();
    if (Array.isArray(raw)) {
      raw.forEach((row) => {
        if (!row || typeof row !== "object") return;
        const idx = Number(row.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= base.length) return;
        byIndex.set(idx, { index: idx, enabled: row.enabled !== false, sec: clampSec(row.sec, base[idx].sec) });
      });
    }
    return base.map((entry, i) => byIndex.get(i) || { index: i, enabled: true, sec: Number(entry.sec) || 45 });
  }
  function buildBackItems() {
    if (!customEnabled) return all.slice();
    const chosen = customPlan
      .filter((row) => row.enabled && all[row.index])
      .map((row) => ({ ...all[row.index], sec: clampSec(row.sec, all[row.index].sec) }));
    return chosen.length ? chosen : all.slice();
  }
  function saveCustomPlan() {
    applySettings({
      backCustomMode: customEnabled,
      backCustomRoutine: customPlan.map((row) => ({ index: row.index, enabled: row.enabled, sec: row.sec })),
    });
  }
  function applySettings(patch) {
    current = { ...current, ...patch };
    try { onSettings?.(patch); } catch { /* настройки уже сохранены */ }
  }

  function stopEyeAnimation() {
    if (animation && dotEl) { try { dotEl.getAnimations?.().forEach((a) => a.cancel()); } catch { /* noop */ } }
    animation = null;
  }
  function startEyeAnimation() {
    if (!isEyes) return;
    stopEyeAnimation();
    const item = items[index];
    if (!item || !dotEl) return;
    const speed = EYE_SPEEDS[selectedSpeed] || EYE_SPEEDS.normal;
    const built = buildEyeAnimation(item, speed, prefersReducedMotion());
    animation = typeof dotEl.animate === "function" ? dotEl.animate(built.frames, { ...built.options, fill: "both" }) : null;
    if (animation && paused) animation.pause();
  }
  function pauseEyeAnimation() { try { animation?.pause(); } catch { /* noop */ } }
  function resumeEyeAnimation() { try { animation?.play(); } catch { /* noop */ } }

  function mediaKey(which, slot) {
    return `${which === "audio" ? AUDIO_KEY : VIDEO_KEY}.${slot + 1}`;
  }
  function legacyKey(which) { return which === "audio" ? AUDIO_KEY : VIDEO_KEY; }
  function mediaEl(which, slot) {
    const attr = which === "audio" ? "data-wb-audio-el" : "data-wb-video-el";
    return rootEl?.querySelector(`[${attr}="${slot}"]`) || null;
  }
  function audioEl(slot) { return mediaEl("audio", slot); }
  function videoEl() { return rootEl?.querySelector("video[data-wb-ex-video]") || null; }
  function activeAudioRecord() { return audio[selectedAudioSlot]?.record || null; }
  function activeVideoEntry() { return video[selectedVideoSlot]?.record ? video[selectedVideoSlot] : null; }
  function mediaState(which, slot) { return which === "audio" ? audioState[slot] : videoState[slot]; }

  function applyMediaState(which, slot) {
    const card = rootEl?.querySelector(`[data-wb-media-card="${which}-${slot}"]`);
    if (!card) return;
    const el = mediaEl(which, slot);
    const st = mediaState(which, slot);
    if (el) { el.volume = st.volume; el.muted = st.muted; }
    const muteBtn = card.querySelector("[data-wb-media-mute]");
    if (muteBtn) {
      muteBtn.setAttribute("aria-pressed", st.muted ? "true" : "false");
      muteBtn.textContent = st.muted ? t.mediaUnmute : t.mediaMute;
    }
    const label = card.querySelector(`[data-wb-media-volume-label="${which}-${slot}"]`);
    if (label) label.textContent = `${Math.round(st.volume * 100)}%`;
  }

  function syncCustomAudio() {
    const shouldPlay = background === "custom" && running && !paused && !!activeAudioRecord();
    if (playingBackgroundSlot >= 0 && (playingBackgroundSlot !== selectedAudioSlot || !shouldPlay)) {
      const prev = audioEl(playingBackgroundSlot);
      if (prev) { prev.pause(); prev.loop = false; }
      playingBackgroundSlot = -1;
    }
    if (!shouldPlay) return;
    const el = audioEl(selectedAudioSlot);
    if (!el) return;
    el.loop = true;
    playingBackgroundSlot = selectedAudioSlot;
    if (player) player.stop();
    el.play().catch(() => {});
  }
  function syncBackground() {
    if (!player) { syncCustomAudio(); syncVideoSound(); return; }
    if (!running || paused) player.stop();
    else if (["music", "ocean", "forest", "rain"].includes(background)) player.play(background).catch?.(() => {});
    else player.stop();
    syncCustomAudio();
    syncVideoSound();
  }
  function cueIfNeeded() {
    if (isEyes || background !== "chimes") return;
    try { playChime("phase"); } catch { /* noop */ }
  }
  function syncVideoSound() {
    const el = videoEl();
    if (!el) return;
    const external = background === "music" || ["ocean", "forest", "rain"].includes(background) || (background === "custom" && !!activeAudioRecord());
    el.muted = !!external;
  }

  function announce(message) {
    const box = rootEl?.querySelector("[data-wb-ex-status]");
    if (box) { box.textContent = message || ""; box.hidden = !message; }
  }

  function currentLeftMs() {
    if (!running) return remaining;
    if (paused) return Math.max(0, remaining);
    return Math.max(0, remaining - (Date.now() - startedAt));
  }
  function spentMs(completed = false) {
    if (completed) return elapsedBefore;
    return elapsedBefore + Math.max(0, stepTotal - currentLeftMs());
  }
  function formatSeconds(sec) { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
  function resetSessionPosition() {
    index = 0; elapsedBefore = 0;
    stepTotal = (Number(items[0]?.sec) || 0) * 1000;
    remaining = stepTotal;
    startedAt = Date.now();
  }
  function clearTimer() { if (intervalId) { clearInterval(intervalId); intervalId = 0; } }

  function nextItem() {
    if (!running || !items.length) return;
    if (index + 1 >= items.length) { finishSession(false); return; }
    elapsedBefore += Math.max(0, stepTotal - currentLeftMs());
    index += 1;
    stepTotal = (Number(items[index].sec) || 0) * 1000;
    remaining = stepTotal;
    startedAt = Date.now();
    renderSession();
    cueIfNeeded();
    if (running && !paused) startTimer(false);
  }
  function startTimer(reset = true) {
    clearTimer();
    if (destroyed || !items[index] || paused || !running) return;
    if (reset) {
      stepTotal = (Number(items[index].sec) || 0) * 1000;
      remaining = stepTotal;
    }
    startedAt = Date.now();
    const update = () => {
      if (destroyed || !running) return;
      const left = Math.max(0, remaining - (Date.now() - startedAt));
      const node = rootEl?.querySelector("[data-wb-ex-now]");
      if (node) node.textContent = formatSeconds(Math.ceil(left / 1000));
      if (left <= 0) {
        clearTimer();
        elapsedBefore += stepTotal;
        if (index + 1 >= items.length) { finishSession(true); return; }
        index += 1;
        stepTotal = (Number(items[index].sec) || 0) * 1000;
        remaining = stepTotal;
        startedAt = Date.now();
        renderSession();
        cueIfNeeded();
        if (running && !paused) startTimer(false);
      }
    };
    update();
    if (running && !paused && !destroyed) intervalId = setInterval(update, 250);
  }
  function startSession() {
    if (!items.length || running || destroyed) return;
    running = true; paused = false; resetSessionPosition();
    try { ensureAudio?.(); } catch { /* noop */ }
    renderSession();
    if (!isEyes) { syncBackground(); syncVideoSound(); }
    cueIfNeeded();
    if (isEyes) startEyeAnimation();
    startTimer(false);
  }
  function togglePause() {
    if (!running) return;
    if (!paused) {
      const left = Math.max(0, remaining - (Date.now() - startedAt));
      paused = true;
      clearTimer();
      remaining = left;
      pauseEyeAnimation();
      if (player) player.stop();
      syncCustomAudio();
      videoEl()?.pause();
      renderSession();
    } else {
      paused = false;
      startedAt = Date.now();
      if (!isEyes) syncBackground();
      renderSession();
      if (!isEyes && !activeVideoEntry()) videoEl()?.pause();
      startTimer(false);
    }
  }
  function finishSession(completed) {
    if (!running) return;
    const spent = spentMs(completed);
    clearTimer();
    running = false; paused = false;
    stopEyeAnimation();
    if (player) player.stop();
    syncCustomAudio();
    videoEl()?.pause();
    resetSessionPosition();
    onSave?.({ kind, seconds: Math.round(spent), completed: !!completed });
    renderSession();
  }


  function renderControls() {
    const host = rootEl?.querySelector("[data-wb-ex-controls]");
    if (!host) return;
    if (isEyes) {
      host.innerHTML = `
        <div class="hm-wb-ex-controls">
          <label class="hm-wb-field"><span>${esc(t.eyeModeLabel)}</span>
            <select data-wb-ex-mode>${EYE_MODES.map((id) => `<option value="${id}" ${id === selectedMode ? "selected" : ""}>${esc(t.eyeModes?.[id] || id)}</option>`).join("")}</select>
          </label>
          <label class="hm-wb-field"><span>${esc(t.eyeSpeedLabel)}</span>
            <select data-wb-ex-speed>${Object.keys(EYE_SPEEDS).map((id) => `<option value="${id}" ${id === selectedSpeed ? "selected" : ""}>${esc(t.eyeSpeeds?.[id] || id)}</option>`).join("")}</select>
          </label>
        </div>`;
      host.querySelector("[data-wb-ex-mode]")?.addEventListener("change", (e) => {
        if (running) finishSession(false);
        selectedMode = e.target.value;
        items = modeItems(all, selectedMode);
        resetSessionPosition();
        applySettings({ eyeMode: selectedMode });
        renderSession();
      });
      host.querySelector("[data-wb-ex-speed]")?.addEventListener("change", (e) => {
        selectedSpeed = e.target.value;
        applySettings({ eyeSpeed: selectedSpeed });
        renderSession();
      });
      return;
    }
    host.innerHTML = `
      <div class="hm-wb-ex-controls">
        <label class="hm-wb-field"><span>${esc(t.backgroundLabel)}</span>
          <select data-wb-ex-bg>${BACK_BACKGROUNDS.map((id) => `<option value="${id}" ${id === background ? "selected" : ""} ${id === "custom" && !audio.some((entry) => entry?.record) ? "disabled" : ""}>${esc(t.backgroundOptions?.[id] || id)}</option>`).join("")}</select>
        </label>
      </div>`;
    host.querySelector("[data-wb-ex-bg]")?.addEventListener("change", (e) => {
      background = e.target.value;
      applySettings({ backBackground: background });
      syncBackground();
      syncVideoSound();
    });
  }

  function customTotalSeconds() {
    return customPlan.filter((row) => row.enabled).reduce((sum, row) => sum + clampSec(row.sec, 0), 0);
  }
  function updateCustomTotal() {
    const node = rootEl?.querySelector("[data-wb-custom-total]");
    if (node) node.textContent = `${t.totalTime}: ${formatSeconds(customTotalSeconds())}`;
  }
  function refreshItemsFromCustom() {
    if (running) finishSession(false);
    saveCustomPlan();
    items = isEyes ? modeItems(all, selectedMode) : buildBackItems();
    resetSessionPosition();
    renderSession();
    updateCustomTotal();
  }
  function renderCustom() {
    const host = rootEl?.querySelector("[data-wb-ex-custom]");
    if (!host) return;
    host.innerHTML = `
      <div class="hm-wb-custom-box">
        <h4>${esc(t.customModeTitle)}</h4>
        <p class="hm-wb-hint">${esc(t.customModeHint)}</p>
        <label class="hm-wb-check"><input type="checkbox" data-wb-custom-enable ${customEnabled ? "checked" : ""}/><span>${esc(t.customModeEnable)}</span></label>
        <div class="hm-wb-custom-list">
          ${all.map((entry, i) => {
            const row = customPlan.find((item) => item.index === i) || { index: i, enabled: true, sec: Number(entry.sec) || 45 };
            return `<div class="hm-wb-custom-row">
              <label class="hm-wb-check"><input type="checkbox" data-wb-custom-item="${i}" ${row.enabled ? "checked" : ""}/><span>${esc(entry.name)}</span></label>
              <label class="hm-wb-field hm-wb-custom-sec"><span>${esc(t.exerciseTime)}, ${esc(t.secondsShort)}</span><input type="number" min="10" max="900" step="5" inputmode="numeric" value="${row.sec}" data-wb-custom-sec="${i}"/></label>
            </div>`;
          }).join("")}
        </div>
        <div class="hm-wb-custom-foot">
          <span class="hm-wb-custom-total" data-wb-custom-total></span>
          <button type="button" class="hm-wb-link-btn" data-wb-custom-reset>${esc(t.customReset)}</button>
        </div>
      </div>`;
    updateCustomTotal();
    host.querySelector("[data-wb-custom-enable]")?.addEventListener("change", (e) => {
      customEnabled = !!e.target.checked;
      refreshItemsFromCustom();
    });
    host.querySelectorAll("[data-wb-custom-item]").forEach((input) => input.addEventListener("change", (e) => {
      const idx = Number(e.target.dataset.wbCustomItem);
      const next = customPlan.map((row) => ({ ...row }));
      const row = next.find((item) => item.index === idx);
      if (!row) return;
      row.enabled = !!e.target.checked;
      if (!next.some((item) => item.enabled)) {
        e.target.checked = true;
        announce(t.customNeedOne);
        return;
      }
      customPlan = next;
      refreshItemsFromCustom();
    }));
    host.querySelectorAll("[data-wb-custom-sec]").forEach((input) => input.addEventListener("change", (e) => {
      const idx = Number(e.target.dataset.wbCustomSec);
      const row = customPlan.find((item) => item.index === idx);
      if (!row) return;
      const val = clampSec(e.target.value, row.sec);
      e.target.value = String(val);
      if (val === row.sec) return;
      row.sec = val;
      refreshItemsFromCustom();
    }));
    host.querySelector("[data-wb-custom-reset]")?.addEventListener("click", () => {
      customEnabled = false;
      customPlan = normalizeCustomPlan(null, all);
      refreshItemsFromCustom();
      renderCustom();
    });
  }

  function mediaCardHtml(which, slot) {
    const entry = which === "audio" ? audio[slot] : video[slot];
    const st = mediaState(which, slot);
    const title = `${which === "audio" ? t.customAudio : t.customVideo} ${slot + 1}`;
    const selected = slot === (which === "audio" ? selectedAudioSlot : selectedVideoSlot);
    const uploadLabel = which === "audio" ? t.uploadAudio : t.uploadVideo;
    const hint = which === "audio" ? t.uploadAudioHint : t.uploadVideoHint;
    const accept = which === "audio" ? "audio/*" : "video/*";
    if (!entry) {
      return `
        <h5>${esc(title)}</h5>
        <label class="hm-wb-upload"><span>${esc(uploadLabel)}</span><input type="file" accept="${accept}" data-wb-ex-upload="${which}" data-wb-slot="${slot}"/></label>
        <p class="hm-wb-hint">${esc(hint)}</p>`;
    }
    const playerHtml = which === "audio"
      ? `<audio class="hm-wb-media-el" data-wb-audio-el="${slot}" src="${esc(entry.url)}" controls preload="metadata"></audio>`
      : `<video class="hm-wb-media-el" data-wb-video-el="${slot}" src="${esc(entry.url)}" controls playsinline preload="metadata"></video>`;
    const useLabel = which === "audio" ? t.mediaUseAudio : t.mediaUseVideo;
    return `
      <div class="hm-wb-media-head"><h5>${esc(title)}</h5><span class="hm-wb-file-name">${esc(entry.record.name)}</span></div>
      ${playerHtml}
      <div class="hm-wb-media-actions hm-wb-media-seek" role="group" aria-label="${esc(t.mediaSeekBackFast)} / ${esc(t.mediaSeekForwardFast)}">
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-seek="${which}" data-wb-slot="${slot}" data-delta="-30">${esc(t.mediaSeekBackFast)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-seek="${which}" data-wb-slot="${slot}" data-delta="-5">${esc(t.mediaSeekBackSlow)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-seek="${which}" data-wb-slot="${slot}" data-delta="5">${esc(t.mediaSeekForwardSlow)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-seek="${which}" data-wb-slot="${slot}" data-delta="30">${esc(t.mediaSeekForwardFast)}</button>
      </div>
      <div class="hm-wb-media-actions">
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-play="${which}" data-wb-slot="${slot}">${esc(t.play)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-pause="${which}" data-wb-slot="${slot}">${esc(t.pause)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-stop="${which}" data-wb-slot="${slot}">${esc(t.stop)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-mute="${which}" data-wb-slot="${slot}" aria-pressed="${st.muted ? "true" : "false"}">${esc(st.muted ? t.mediaUnmute : t.mediaMute)}</button>
      </div>
      <label class="hm-wb-field hm-wb-media-volume"><span>${esc(t.volume)}</span><input type="range" min="0" max="100" step="1" value="${Math.round(st.volume * 100)}" data-wb-media-volume="${which}" data-wb-slot="${slot}"/><span data-wb-media-volume-label="${which}-${slot}">${Math.round(st.volume * 100)}%</span></label>
      <div class="hm-wb-media-foot">
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-use="${which}" data-wb-slot="${slot}" aria-pressed="${selected ? "true" : "false"}">${esc(useLabel)}</button>
        <button type="button" class="hm-wb-link-btn hm-wb-media-btn" data-wb-media-remove="${which}" data-wb-slot="${slot}">${esc(t.removeFile)}</button>
      </div>`;
  }
  function bindMediaCard(which, slot) {
    const card = rootEl?.querySelector(`[data-wb-media-card="${which}-${slot}"]`);
    if (!card) return;
    const media = mediaEl(which, slot);
    if (media) {
      const save = () => savePlayback(which, slot, media);
      media.addEventListener("timeupdate", () => savePlaybackThrottled(which, slot, media));
      media.addEventListener("play", save);
      media.addEventListener("pause", save);
      media.addEventListener("seeked", save);
      media.addEventListener("ended", save);
    }
    card.querySelectorAll("[data-wb-media-seek]").forEach((btn) => {
      btn.addEventListener("click", () => seekMedia(which, slot, Number(btn.dataset.delta)));
    });
    card.querySelector("[data-wb-ex-upload]")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(which, slot, file);
      e.target.value = "";
    });
    card.querySelector("[data-wb-media-play]")?.addEventListener("click", () => {
      const el = mediaEl(which, slot);
      if (!el) return;
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
    });
    card.querySelector("[data-wb-media-pause]")?.addEventListener("click", () => mediaEl(which, slot)?.pause());
    card.querySelector("[data-wb-media-stop]")?.addEventListener("click", () => {
      const el = mediaEl(which, slot);
      if (!el) return;
      el.pause();
      try { el.currentTime = 0; } catch { /* noop */ }
      savePlayback(which, slot, el);
    });
    card.querySelector("[data-wb-media-mute]")?.addEventListener("click", () => {
      const st = mediaState(which, slot);
      st.muted = !st.muted;
      applyMediaState(which, slot);
    });
    card.querySelector("[data-wb-media-volume]")?.addEventListener("input", (e) => {
      const st = mediaState(which, slot);
      st.volume = Math.max(0, Math.min(1, Number(e.target.value) / 100));
      applyMediaState(which, slot);
    });
    card.querySelector("[data-wb-media-use]")?.addEventListener("click", () => setSelectedSlot(which, slot));
    card.querySelector("[data-wb-media-remove]")?.addEventListener("click", () => removeSlot(which, slot));
  }
  function renderMediaCard(which, slot) {
    const card = rootEl?.querySelector(`[data-wb-media-card="${which}-${slot}"]`);
    if (!card) return;
    const entry = which === "audio" ? audio[slot] : video[slot];
    card.className = `hm-wb-media-card${entry ? "" : " is-empty"}`;
    card.innerHTML = mediaCardHtml(which, slot);
    bindMediaCard(which, slot);
    applyMediaState(which, slot);
    restorePlayback(which, slot);
  }
  function renderMedia() {
    const host = rootEl?.querySelector("[data-wb-ex-media]");
    if (!host) return;
    const cardSlots = (which) => Array.from({ length: MEDIA_SLOTS }, (_, i) => `<div data-wb-media-card="${which}-${i}"></div>`).join("");
    host.innerHTML = `
      <div class="hm-wb-media-box">
        <h4>${esc(t.mediaTitle)}</h4>
        <h5 class="hm-wb-media-group-title">${esc(t.customAudio)}</h5>
        <div class="hm-wb-media-grid">${cardSlots("audio")}</div>
        <h5 class="hm-wb-media-group-title">${esc(t.customVideo)}</h5>
        <div class="hm-wb-media-grid">${cardSlots("video")}</div>
      </div>`;
    for (let i = 0; i < MEDIA_SLOTS; i += 1) {
      renderMediaCard("audio", i);
      renderMediaCard("video", i);
    }
  }
  function refreshUseButtons(which) {
    const currentSlot = which === "audio" ? selectedAudioSlot : selectedVideoSlot;
    rootEl?.querySelectorAll(`[data-wb-media-use="${which}"]`).forEach((btn) => {
      const slot = Number(btn.dataset.wbSlot);
      btn.setAttribute("aria-pressed", slot === currentSlot ? "true" : "false");
    });
  }
  function ensureSelection(which) {
    const target = which === "audio" ? audio : video;
    const cur = which === "audio" ? selectedAudioSlot : selectedVideoSlot;
    if (target[cur]?.record) return false;
    const first = target.findIndex((entry) => entry?.record);
    if (first < 0) return false;
    if (which === "audio") { selectedAudioSlot = first; applySettings({ backCustomAudio: first }); }
    else { selectedVideoSlot = first; applySettings({ backCustomVideo: first }); }
    refreshUseButtons(which);
    return true;
  }
  function setSelectedSlot(which, slot) {
    if (slot < 0 || slot >= MEDIA_SLOTS) return;
    const target = which === "audio" ? audio : video;
    if (!target[slot]?.record) return;
    if (which === "audio") {
      const changedSlot = selectedAudioSlot !== slot;
      selectedAudioSlot = slot;
      if (changedSlot) {
        applySettings({ backCustomAudio: slot });
        refreshUseButtons("audio");
      }
      if (background !== "custom") {
        background = "custom";
        applySettings({ backBackground: background });
        const bgSelect = rootEl?.querySelector("[data-wb-ex-bg]");
        if (bgSelect) bgSelect.value = background;
      }
      syncCustomAudio();
      return;
    }
    if (selectedVideoSlot === slot) return;
    selectedVideoSlot = slot;
    applySettings({ backCustomVideo: slot });
    refreshUseButtons("video");
    renderSession();
    if (running && !paused) {
      syncVideoSound();
      const v = videoEl();
      if (v) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    }
  }

  async function handleUpload(which, slot, file) {
    if (!file || destroyed || slot < 0 || slot >= MEDIA_SLOTS) return;
    const mimeOk = String(file.type || "").startsWith(`${which}/`);
    const extOk = (which === "audio" ? AUDIO_URL_RE : VIDEO_URL_RE).test(String(file.name || ""));
    if (!mimeOk && !extOk) { announce(t.mediaWrongType); return; }
    if (!file.size) { announce(t.mediaEmpty); return; }
    if (file.size > MAX_MEDIA_BYTES) { announce(t.mediaTooBig); return; }
    try {
      const record = await saveMedia(mediaKey(which, slot), file);
      if (destroyed) return;
      const target = which === "audio" ? audio : video;
      const oldEl = mediaEl(which, slot);
      if (oldEl) { oldEl.pause(); oldEl.loop = false; }
      if (target[slot]?.url) URL.revokeObjectURL(target[slot].url);
      delete playback[playbackKey(which, slot)];
      writePlayback(playback);
      target[slot] = { record, url: URL.createObjectURL(record.blob) };
      const changed = ensureSelection(which);
      renderMediaCard(which, slot);
      if (changed) refreshUseButtons(which);
      if (which === "audio") {
        const bgSelect = rootEl?.querySelector("[data-wb-ex-bg]");
        const option = bgSelect?.querySelector('option[value="custom"]');
        if (option) option.disabled = !audio.some((entry) => entry?.record);
        if (background === "custom") {
          if (running && !paused) syncCustomAudio(); else syncVideoSound();
        } else syncVideoSound();
      } else if (changed) {
        renderSession();
      }
      announce(t.mediaSaved);
    } catch (error) {
      announce(error?.message === "empty-file" ? t.mediaEmpty : t.mediaError);
    }
  }

  async function removeSlot(which, slot) {
    if (slot < 0 || slot >= MEDIA_SLOTS) return;
    const target = which === "audio" ? audio : video;
    if (!target[slot]) return;
    const el = mediaEl(which, slot);
    if (el) { el.pause(); el.loop = false; try { el.currentTime = 0; } catch { /* noop */ } }
    if (which === "audio" && playingBackgroundSlot === slot) playingBackgroundSlot = -1;
    try { await removeMedia(mediaKey(which, slot)); } catch { /* noop */ }
    if (destroyed) return;
    if (target[slot]?.url) URL.revokeObjectURL(target[slot].url);
    target[slot] = null;
    delete playback[playbackKey(which, slot)];
    writePlayback(playback);
    if (which === "audio") audioState[slot] = { volume: 1, muted: false };
    else videoState[slot] = { volume: 1, muted: false };
    const changed = ensureSelection(which);
    renderMediaCard(which, slot);
    if (changed) refreshUseButtons(which);
    if (which === "audio") {
      const bgSelect = rootEl?.querySelector("[data-wb-ex-bg]");
      const option = bgSelect?.querySelector('option[value="custom"]');
      if (option) option.disabled = !audio.some((entry) => entry?.record);
      if (background === "custom" && !audio.some((entry) => entry?.record)) {
        background = "chimes";
        applySettings({ backBackground: background });
        if (bgSelect) bgSelect.value = background;
        syncBackground();
      } else if (background === "custom") syncCustomAudio();
      else syncVideoSound();
    } else if (changed) {
      renderSession();
    }
    announce(t.mediaRemoved);
  }

  function renderSession() {
    if (destroyed) return;
    const host = rootEl?.querySelector("[data-wb-ex-session]");
    if (!host) return;
    const item = items[index] || { name: "", cue: "", sec: 0, motion: "rest", visual: "breath" };
    const timeLeft = running ? formatSeconds(remaining ? Math.ceil(remaining / 1000) : item.sec) : formatSeconds(item.sec);
    const activeVideo = activeVideoEntry();
    const stage = isEyes ? `
      <div class="hm-wb-ex-stage hm-wb-eye-stage${item.motion === "rest" ? " is-rest" : ""}" data-wb-ex-track>
        <div class="hm-wb-ex-dot" data-wb-ex-dot></div>
      </div>` : `
      <div class="hm-wb-ex-stage hm-wb-back-stage">
        ${activeVideo
          ? `<video class="hm-wb-ex-video" data-wb-ex-video src="${esc(activeVideo.url)}" loop playsinline preload="metadata"></video>`
          : `<svg class="hm-wb-ex-figure hm-wb-back-figure" viewBox="0 0 260 180" role="img" aria-label="${esc(item.name)}" data-wb-ex-svg="${esc(item.visual || "breath")}">${figure(item.visual || "breath")}</svg>`}
      </div>`;
    host.innerHTML = `
      <div class="hm-wb-ex-meta">
        <span class="hm-wb-ex-total">${esc(item.name)} · ${esc(formatSeconds(item.sec))}</span>
        <span class="hm-wb-ex-count">${index + 1} / ${items.length}</span>
      </div>
      ${stage}
      <p class="hm-wb-ex-cue">${esc(item.cue)}</p>
      <div class="hm-wb-ex-footer">
        <span class="hm-wb-ex-timer" data-wb-ex-now>${timeLeft}</span>
        <div class="hm-wb-ex-actions">
          <button type="button" class="hm-wb-btn" data-wb-ex-start>${running ? (paused ? (t.resume || "Продолжить") : (t.pause || "Пауза")) : (t.start || "Начать")}</button>
          <button type="button" class="hm-wb-btn hm-wb-btn-secondary" data-wb-ex-next ${running ? "" : "disabled"}>${esc(t.next || "Далее")}</button>
          <button type="button" class="hm-wb-btn hm-wb-btn-secondary" data-wb-ex-stop ${running ? "" : "disabled"}>${esc(t.stop)}</button>
        </div>
      </div>
      <ol class="hm-wb-routine">${items.map((entry, i) => `<li data-wb-ex-step="${i}" class="${i === index ? "is-current" : ""}"><span>${esc(entry.name)}</span><small>${esc(formatSeconds(entry.sec))}</small></li>`).join("")}</ol>`;
    if (isEyes) {
      dotEl = host.querySelector("[data-wb-ex-dot]");
      if (running && !paused) startEyeAnimation();
      else if (dotEl) { dotEl.style.left = "50%"; dotEl.style.top = "50%"; dotEl.style.transform = "translate(-50%, -50%) scale(1)"; }
    } else {
      dotEl = null;
      const v = videoEl();
      if (v) {
        v.removeEventListener("ended", replayVideo);
        v.addEventListener("ended", replayVideo);
      }
      syncVideoSound();
      if (running && !paused && activeVideo && v) {
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      }
    }
    host.querySelector("[data-wb-ex-start]")?.addEventListener("click", () => { if (!running) startSession(); else togglePause(); });
    host.querySelector("[data-wb-ex-next]")?.addEventListener("click", () => { if (running) nextItem(); });
    host.querySelector("[data-wb-ex-stop]")?.addEventListener("click", () => { if (running) finishSession(false); });
  }
  function replayVideo() {
    const v = videoEl();
    if (!v) return;
    try { v.currentTime = 0; } catch { /* noop */ }
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }

  function onKey(e) {
    if (e.key !== " " && e.key !== "Spacebar") return;
    const target = e.target;
    if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) return;
    e.preventDefault();
    if (!running) startSession(); else togglePause();
  }

  async function loadMediaSlots() {
    for (const which of ["audio", "video"]) {
      const target = which === "audio" ? audio : video;
      for (let slot = 0; slot < MEDIA_SLOTS; slot += 1) {
        let record = null;
        try { record = await loadMedia(mediaKey(which, slot)); } catch { record = null; }
        if (!record && slot === 0) {
          try {
            const legacy = await loadMedia(legacyKey(which));
            if (legacy?.blob) {
              record = legacy;
              try {
                await saveMedia(mediaKey(which, 0), legacy.blob);
                await removeMedia(legacyKey(which));
              } catch { /* старый файл уже прочитан */ }
            }
          } catch { /* нет старого файла */ }
        }
        if (record?.blob) target[slot] = { record, url: URL.createObjectURL(record.blob) };
      }
    }
  }

  const onPageHide = () => persistAllPlayers();
  const onVisibilityHidden = () => { if (document.visibilityState === "hidden") persistAllPlayers(); };
  window.addEventListener("pagehide", onPageHide);
  document.addEventListener("visibilitychange", onVisibilityHidden);

  const shell = () => `
    <div class="hm-wb-exercise" data-wb-exercise="${kind}">
      <h3 class="hm-wb-title">${esc(t[def.titleKey])}</h3>
      <p class="hm-wb-hint">${esc(t[def.hintKey])}</p>
      <p class="hm-wb-safety">${esc(t[def.safetyKey])}</p>
      <div data-wb-ex-controls></div>
      <div data-wb-ex-session></div>
      ${isEyes ? "" : `<div data-wb-ex-custom></div><div data-wb-ex-media></div><p class="hm-wb-status" data-wb-ex-status hidden></p>`}
    </div>`;

  (async () => {
    if (destroyed) return;
    rootEl.innerHTML = shell();
    renderControls();
    if (!isEyes) {
      renderCustom();
      renderMedia();
    }
    renderSession();
    if (!isEyes) {
      await loadMediaSlots();
      if (destroyed) return;
      const audioChanged = ensureSelection("audio");
      const videoChanged = ensureSelection("video");
      if (background === "custom" && !audio.some((entry) => entry?.record)) {
        background = "chimes";
        applySettings({ backBackground: background });
      }
      renderControls();
      renderMedia();
      if (videoChanged) renderSession();
      if (audioChanged && background === "custom") syncCustomAudio();
    }
    onKeyDown = onKey;
    rootEl?.addEventListener("keydown", onKeyDown);
  })();

  return {
    destroy() {
      if (running) {
        const spent = Math.round(spentMs(false));
        try { onSave?.({ kind, seconds: spent, completed: false }); } catch { /* noop */ }
      }
      persistAllPlayers();
      destroyed = true;
      clearTimer();
      stopEyeAnimation();
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityHidden);
      if (player) player.stop();
      for (let i = 0; i < MEDIA_SLOTS; i += 1) {
        const a = audioEl(i);
        if (a) { a.pause(); a.loop = false; }
        const v = mediaEl("video", i);
        if (v) v.pause();
      }
      videoEl()?.pause();
      for (const entry of audio) if (entry?.url) URL.revokeObjectURL(entry.url);
      for (const entry of video) if (entry?.url) URL.revokeObjectURL(entry.url);
      if (onKeyDown) rootEl?.removeEventListener("keydown", onKeyDown);
      rootEl = null;
    },
  };
}
