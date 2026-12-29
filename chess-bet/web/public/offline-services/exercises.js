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
  let current = { ...settings };
  let selectedMode = EYE_MODES.includes(current.eyeMode) ? current.eyeMode : "full";
  let selectedSpeed = Object.prototype.hasOwnProperty.call(EYE_SPEEDS, current.eyeSpeed) ? current.eyeSpeed : "normal";
  let background = BACK_BACKGROUNDS.includes(current.backBackground) ? current.backBackground : "chimes";
  let items = isEyes ? modeItems(all, selectedMode) : all.slice();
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
  let audioRecord = null;
  let videoRecord = null;
  let customAudio = null;
  let videoUrl = null;
  let audioUrl = null;
  let rootEl = root;
  let onKeyDown = null;

  const applySettings = (patch) => {
    current = { ...current, ...patch };
    try { onSettings?.(patch); } catch { /* настройки уже сохранены */ }
  };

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

  function syncCustomAudio(autoplay = false) {
    if (!customAudio) return;
    const shouldPlay = background === "custom" && running && !paused;
    if (shouldPlay) {
      if (player) player.stop();
      customAudio.play().catch(() => {});
    } else {
      customAudio.pause();
    }
  }
  function syncBackground() {
    if (!player) return;
    if (!running || paused) { player.stop(); }
    else if (background === "none" || background === "chimes" || background === "custom") { player.stop(); }
    else { player.play(background).catch?.(() => {}); }
    syncCustomAudio();
    syncVideoSound();
  }
  function cueIfNeeded() {
    if (isEyes || background !== "chimes") return;
    try { playChime("phase"); } catch { /* noop */ }
  }
  function syncVideoSound() {
    const video = rootEl?.querySelector("video[data-wb-ex-video]");
    if (!video) return;
    const external = background === "music" || ["ocean", "forest", "rain"].includes(background) || (background === "custom" && audioRecord);
    video.muted = !!external;
  }

  function startCustomAudio() {
    if (!customAudio || background !== "custom") return;
    customAudio.play().catch(() => {});
  }

  async function handleUpload(which, file) {
    if (!file) return;
    const expected = which === "audio" ? "audio/" : "video/";
    if (!String(file.type || "").startsWith(expected)) { announce(t.mediaWrongType); return; }
    if (file.size > MAX_MEDIA_BYTES) { announce(t.mediaTooBig); return; }
    const key = which === "audio" ? AUDIO_KEY : VIDEO_KEY;
    try {
      const record = await saveMedia(key, file);
      if (destroyed) return;
      if (which === "audio") {
        audioRecord = record;
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        audioUrl = URL.createObjectURL(record.blob);
        customAudio = new Audio(audioUrl); customAudio.loop = true; customAudio.preload = "auto";
      } else {
        videoRecord = record;
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        videoUrl = URL.createObjectURL(record.blob);
      }
      if (which === "audio") {
        background = "custom";
        applySettings({ backBackground: background });
        render();
        syncVideoSound();
        syncCustomAudio();
      } else {
        render();
        syncVideoSound();
      }
      announce(t.mediaSaved);
    } catch (error) {
      announce(error?.message === "empty-file" ? t.mediaEmpty : t.mediaError);
    }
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
  function nextItem() {
    if (!running || !items.length) return;
    if (index + 1 >= items.length) { finishSession(false); return; }
    elapsedBefore += Math.max(0, stepTotal - currentLeftMs());
    index += 1;
    stepTotal = (Number(items[index].sec) || 0) * 1000;
    remaining = stepTotal;
    render();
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
        render();
        cueIfNeeded();
        if (running && !paused) startTimer(false);
      }
    };
    update();
    if (running && !paused && !destroyed) intervalId = setInterval(update, 250);
  }
  function clearTimer() { if (intervalId) { clearInterval(intervalId); intervalId = 0; } }
  function formatSeconds(sec) { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

  function startSession() {
    if (!items.length || running || destroyed) return;
    running = true; paused = false; index = 0; elapsedBefore = 0;
    stepTotal = (Number(items[0].sec) || 0) * 1000;
    remaining = stepTotal;
    try { ensureAudio?.(); } catch { /* noop */ }
    if (!isEyes) syncBackground();
    render();
    if (!isEyes) {
      syncVideoSound();
      const video = videoEl();
      if (videoRecord && video) video.play().catch(() => {});
      if (background === "custom") startCustomAudio();
    }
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
      try { customAudio?.pause(); videoEl()?.pause(); } catch { /* noop */ }
      if (player) player.stop();
      render();
    } else {
      paused = false;
      startedAt = Date.now();
      render();
      if (!isEyes) { syncBackground(); syncVideoSound(); const video = videoEl(); if (videoRecord && video) video.play().catch(() => {}); }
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
    try { customAudio?.pause(); videoEl()?.pause(); } catch { /* noop */ }
    index = 0; elapsedBefore = 0;
    stepTotal = (Number(items[0]?.sec) || 0) * 1000;
    remaining = stepTotal;
    onSave?.({ kind, seconds: Math.round(spent), completed: !!completed });
    render();
  }
  function videoEl() { return rootEl?.querySelector("video[data-wb-ex-video]"); }

  function render() {
    if (destroyed) return;
    const item = items[index] || { name: "", cue: "", sec: 0, motion: "rest", visual: "breath" };
    const timeLeft = running ? formatSeconds(remaining ? Math.ceil(remaining / 1000) : item.sec) : formatSeconds(item.sec);
    const controls = isEyes ? `
      <div class="hm-wb-ex-controls">
        <label class="hm-wb-field"><span>${esc(t.eyeModeLabel)}</span>
          <select data-wb-ex-mode>${EYE_MODES.map((id) => `<option value="${id}" ${id === selectedMode ? "selected" : ""}>${esc(t.eyeModes?.[id] || id)}</option>`).join("")}</select>
        </label>
        <label class="hm-wb-field"><span>${esc(t.eyeSpeedLabel)}</span>
          <select data-wb-ex-speed>${Object.keys(EYE_SPEEDS).map((id) => `<option value="${id}" ${id === selectedSpeed ? "selected" : ""}>${esc(t.eyeSpeeds?.[id] || id)}</option>`).join("")}</select>
        </label>
      </div>` : `
      <div class="hm-wb-ex-controls">
        <label class="hm-wb-field"><span>${esc(t.backgroundLabel)}</span>
          <select data-wb-ex-bg>${BACK_BACKGROUNDS.map((id) => `<option value="${id}" ${id === background ? "selected" : ""} ${id === "custom" && !audioRecord ? "disabled" : ""}>${esc(t.backgroundOptions?.[id] || id)}</option>`).join("")}</select>
        </label>
      </div>
      <div class="hm-wb-media-box">
        <h4>${esc(t.mediaTitle)}</h4>
        <div class="hm-wb-upload-row">
          <label class="hm-wb-upload"><span>${esc(t.uploadAudio)}</span><input type="file" accept="audio/*" data-wb-ex-upload="audio" /></label>
          ${audioRecord ? `<span class="hm-wb-file-name">${esc(audioRecord.name)}</span><button type="button" class="hm-wb-link-btn" data-wb-ex-remove="audio">${esc(t.removeFile)}</button>` : ""}
        </div>
        <p class="hm-wb-hint">${esc(t.uploadAudioHint)}</p>
        <div class="hm-wb-upload-row">
          <label class="hm-wb-upload"><span>${esc(t.uploadVideo)}</span><input type="file" accept="video/*" data-wb-ex-upload="video" /></label>
          ${videoRecord ? `<span class="hm-wb-file-name">${esc(videoRecord.name)}</span><button type="button" class="hm-wb-link-btn" data-wb-ex-remove="video">${esc(t.removeFile)}</button>` : ""}
        </div>
        <p class="hm-wb-hint">${esc(t.uploadVideoHint)}</p>
        <p class="hm-wb-status" data-wb-ex-status hidden></p>
      </div>`;

    const stage = isEyes ? `
      <div class="hm-wb-ex-stage hm-wb-eye-stage${item.motion === "rest" ? " is-rest" : ""}" data-wb-ex-track>
        <div class="hm-wb-ex-dot" data-wb-ex-dot></div>
      </div>` : `
      <div class="hm-wb-ex-stage hm-wb-back-stage">
        ${videoRecord
          ? `<video class="hm-wb-ex-video" data-wb-ex-video src="${esc(videoUrl || "")}" muted="${background === "music" || ["ocean", "forest", "rain"].includes(background) || (background === "custom" && audioRecord) ? "true" : "false"}" loop playsinline preload="metadata"></video>`
          : `<svg class="hm-wb-ex-figure hm-wb-back-figure" viewBox="0 0 260 180" role="img" aria-label="${esc(item.name)}" data-wb-ex-svg="${esc(item.visual || "breath")}">${figure(item.visual || "breath")}</svg>`}
      </div>`;

    rootEl.innerHTML = `
      <div class="hm-wb-exercise" data-wb-exercise="${kind}">
        <h3 class="hm-wb-title">${esc(t[def.titleKey])}</h3>
        <p class="hm-wb-hint">${esc(t[def.hintKey])}</p>
        <p class="hm-wb-safety">${esc(t[def.safetyKey])}</p>
        ${controls}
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
        <ol class="hm-wb-routine">${items.map((entry, i) => `<li data-wb-ex-step="${i}" class="${i === index ? "is-current" : ""}"><span>${esc(entry.name)}</span><small>${esc(formatSeconds(entry.sec))}</small></li>`).join("")}</ol>
      </div>`;

    if (isEyes) {
      dotEl = rootEl.querySelector("[data-wb-ex-dot]");
      if (running && !paused) startEyeAnimation();
      else { dotEl.style.left = "50%"; dotEl.style.top = "50%"; dotEl.style.transform = "translate(-50%, -50%) scale(1)"; }
    } else {
      dotEl = null;
      const video = videoEl();
      if (video) {
        video.removeEventListener("ended", replayVideo);
        video.addEventListener("ended", replayVideo);
        if (running && !paused) video.play().catch(() => {});
      }
    }
    bind();
  }
  function replayVideo() { const video = videoEl(); if (video) { video.currentTime = 0; video.play().catch(() => {}); } }

  function bind() {
    const mode = rootEl?.querySelector("[data-wb-ex-mode]");
    if (mode) mode.addEventListener("change", (e) => {
      if (running) finishSession(false);
      selectedMode = e.target.value;
      items = modeItems(all, selectedMode);
      index = 0; applySettings({ eyeMode: selectedMode });
      render();
    });
    const speed = rootEl?.querySelector("[data-wb-ex-speed]");
    if (speed) speed.addEventListener("change", (e) => {
      selectedSpeed = e.target.value;
      applySettings({ eyeSpeed: selectedSpeed });
      render();
    });
    const bg = rootEl?.querySelector("[data-wb-ex-bg]");
    if (bg) bg.addEventListener("change", (e) => {
      background = e.target.value;
      applySettings({ backBackground: background });
      syncBackground();
      syncVideoSound();
    });
    rootEl?.querySelector("[data-wb-ex-start]")?.addEventListener("click", () => { if (!running) startSession(); else togglePause(); });
    rootEl?.querySelector("[data-wb-ex-next]")?.addEventListener("click", () => { if (running) nextItem(); });
    rootEl?.querySelector("[data-wb-ex-stop]")?.addEventListener("click", () => { if (running) finishSession(false); });
    rootEl?.querySelectorAll("[data-wb-ex-upload]").forEach((input) => input.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(e.target.dataset.wbExUpload, file);
      e.target.value = "";
    }));
    rootEl?.querySelectorAll("[data-wb-ex-remove]").forEach((btn) => btn.addEventListener("click", async () => {
      const which = btn.dataset.wbExRemove;
      const key = which === "audio" ? AUDIO_KEY : VIDEO_KEY;
      try { await removeMedia(key); } catch { /* noop */ }
      if (which === "audio") {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        audioUrl = null; audioRecord = null; customAudio?.pause(); customAudio = null;
        if (background === "custom") { background = "chimes"; applySettings({ backBackground: background }); }
      } else {
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        videoUrl = null; videoRecord = null;
      }
      render();
      syncBackground();
      announce(t.mediaRemoved);
    }));
  }

  function onKey(e) {
    if (e.key !== " " && e.key !== "Spacebar") return;
    const target = e.target;
    if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) return;
    e.preventDefault();
    if (!running) startSession(); else togglePause();
  }

  (async () => {
    try {
      if (isEyes) { audioRecord = null; videoRecord = null; }
      else {
        try {
          audioRecord = await loadMedia(AUDIO_KEY);
          if (audioRecord?.blob) {
            audioUrl = URL.createObjectURL(audioRecord.blob);
            customAudio = new Audio(audioUrl); customAudio.loop = true; customAudio.preload = "auto";
          }
        } catch { audioRecord = null; }
        try {
          videoRecord = await loadMedia(VIDEO_KEY);
          if (videoRecord?.blob) videoUrl = URL.createObjectURL(videoRecord.blob);
        } catch { videoRecord = null; }
      }
    } catch { /* хранилище недоступно — работаем без своих файлов */ }
    if (destroyed) return;
    render();
    onKeyDown = onKey;
    rootEl.addEventListener("keydown", onKeyDown);
  })();

  return {
    destroy() {
      if (running) {
        const spent = Math.round(spentMs(false));
        try { onSave?.({ kind, seconds: spent, completed: false }); } catch { /* noop */ }
      }
      destroyed = true;
      clearTimer();
      stopEyeAnimation();
      if (player) player.stop();
      if (customAudio) { customAudio.pause(); customAudio.src = ""; }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (onKeyDown) rootEl?.removeEventListener("keydown", onKeyDown);
      rootEl = null;
    },
  };
}
