// Дыхательные практики: ритм, таймер, анимация круга, звук/вибрация и сохранение сессии.
import { audioSupported, ensureAudio, playChime } from "./audio.js";

export const BREATHING_PATTERNS = {
  "478": [{ key: "inhale", sec: 4 }, { key: "hold", sec: 7 }, { key: "exhale", sec: 8 }],
  box: [{ key: "inhale", sec: 4 }, { key: "hold", sec: 4 }, { key: "exhale", sec: 4 }, { key: "holdEmpty", sec: 4 }],
  "55": [{ key: "inhale", sec: 5 }, { key: "exhale", sec: 5 }],
  longExhale: [{ key: "inhale", sec: 4 }, { key: "exhale", sec: 8 }],
  calm: [{ key: "inhale", sec: 4 }, { key: "exhale", sec: 6 }],
};

const DURATIONS = [60, 180, 300, 600, 900];
const SCALE = { inhale: 1, hold: 1, exhale: 0.62, holdEmpty: 0.62 };

export function mountBreathing(root, { t, settings, onSettings, onSave }) {
  let destroyed = false;
  let running = false;
  let patternId = "478";
  let duration = DURATIONS.includes(Number(settings.duration)) ? Number(settings.duration) : 180;
  let soundOn = settings.sound !== false;
  let vibrationOn = settings.vibration !== false;
  let intervalId = null;
  let elapsedMs = 0;
  let lastTick = 0;
  let phaseIndex = 0;
  let phaseElapsed = 0;
  let starting = false;

  root.innerHTML = `
    <div class="hm-wb-panel" data-wb-breathing>
      <div class="hm-wb-head">
        <h3>${t.breathingTitle}</h3>
        <p class="hm-wb-hint">${t.breathingHint}</p>
      </div>
      <div class="hm-wb-patterns" role="radiogroup" aria-label="${t.breathingTitle}">
        ${Object.keys(BREATHING_PATTERNS).map((id) => `
          <label class="hm-wb-choice">
            <input type="radio" name="wb-pattern" value="${id}" ${id === patternId ? "checked" : ""}>
            <span><strong>${t.patterns[id].name}</strong><small>${t.patterns[id].desc}</small></span>
          </label>`).join("")}
      </div>
      <div class="hm-wb-controls">
        <label class="hm-wb-field">${t.duration}
          <select data-wb-duration>
            ${DURATIONS.map((sec) => `<option value="${sec}" ${sec === duration ? "selected" : ""}>${sec / 60} ${t.minutes}</option>`).join("")}
          </select>
        </label>
        <label class="hm-wb-check"><input type="checkbox" data-wb-sound ${soundOn ? "checked" : ""}> ${t.sound}: <span data-wb-sound-label>${soundOn ? t.on : t.off}</span></label>
        <label class="hm-wb-check"><input type="checkbox" data-wb-vibration ${vibrationOn ? "checked" : ""}> ${t.vibration}: <span data-wb-vibration-label>${vibrationOn ? t.on : t.off}</span></label>
      </div>
      <div class="hm-wb-stage" aria-live="polite">
        <div class="hm-wb-orb-wrap" aria-hidden="true">
          <div class="hm-wb-orb" data-wb-orb><span data-wb-phase></span></div>
        </div>
        <div class="hm-wb-timer">
          <div class="hm-wb-remaining"><span>${t.remaining}</span> <strong data-wb-remaining>${String(duration / 60).padStart(2, "0")}:00</strong></div>
          <div class="hm-wb-phase-count" data-wb-phase-count></div>
        </div>
      </div>
      <div class="hm-wb-actions">
        <button type="button" class="btn btn-primary hm-wb-start" data-wb-start>${t.start}</button>
      </div>
      <p class="hm-wb-status" data-wb-status role="status"></p>
      ${audioSupported() ? "" : `<p class="hm-wb-warning">${t.noSupport}</p>`}
    </div>`;

  const orb = root.querySelector("[data-wb-orb]");
  const phaseEl = root.querySelector("[data-wb-phase]");
  const phaseCount = root.querySelector("[data-wb-phase-count]");
  const remainingEl = root.querySelector("[data-wb-remaining]");
  const statusEl = root.querySelector("[data-wb-status]");
  const startBtn = root.querySelector("[data-wb-start]");
  const durationEl = root.querySelector("[data-wb-duration]");
  const soundEl = root.querySelector("[data-wb-sound]");
  const vibrationEl = root.querySelector("[data-wb-vibration]");
  const soundLabel = root.querySelector("[data-wb-sound-label]");
  const vibrationLabel = root.querySelector("[data-wb-vibration-label]");

  function fmt(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function currentPhases() {
    return BREATHING_PATTERNS[patternId];
  }

  function applyPhase(animate = true) {
    const phases = currentPhases();
    const phase = phases[phaseIndex];
    const ms = phase.sec * 1000;
    phaseEl.textContent = t[phase.key];
    phaseCount.textContent = `${Math.max(0, Math.ceil((ms - phaseElapsed) / 1000))}`;
    orb.dataset.phase = phase.key;
    orb.style.transitionDuration = animate ? `${ms}ms` : "0ms";
    orb.style.transform = `scale(${SCALE[phase.key]})`;
  }

  function cuePhase() {
    if (soundOn) playChime("phase");
    if (vibrationOn && navigator.vibrate) {
      try { navigator.vibrate(35); } catch { /* вибрация недоступна */ }
    }
  }

  function lockControls(locked) {
    root.querySelectorAll('input[name="wb-pattern"], [data-wb-duration]').forEach((input) => { input.disabled = locked; });
  }

  function reset(resetStatus = true) {
    running = false;
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    elapsedMs = 0;
    phaseElapsed = 0;
    phaseIndex = 0;
    lastTick = 0;
    lockControls(false);
    startBtn.textContent = t.start;
    root.querySelector(".hm-wb-stage")?.classList.remove("is-running");
    remainingEl.textContent = fmt(duration);
    orb.style.transitionDuration = "0ms";
    orb.style.transform = "scale(0.62)";
    phaseEl.textContent = t.start;
    phaseCount.textContent = "";
    if (resetStatus) statusEl.textContent = "";
  }

  function finish(completed) {
    const sec = Math.round(elapsedMs / 1000);
    const label = t.patterns[patternId].name;
    if (completed) {
      if (soundOn) playChime("done");
      if (vibrationOn && navigator.vibrate) { try { navigator.vibrate([120, 80, 120]); } catch { /* вибрация недоступна */ } }
      statusEl.textContent = t.sessionDone;
    } else if (sec >= 5 && onSave) {
      onSave({ kind: "breathing", label, seconds: sec, completed: false });
      statusEl.textContent = `${label} · ${sec} — ${t.stoppedEarly}`;
    } else {
      statusEl.textContent = "";
    }
    if (completed && sec >= 5 && onSave) onSave({ kind: "breathing", label, seconds: sec, completed: true });
    reset(false);
  }

  function tick() {
    if (!running || destroyed) return;
    const now = performance.now();
    const delta = Math.min(1000, now - lastTick);
    lastTick = now;
    elapsedMs += delta;
    phaseElapsed += delta;
    const phases = currentPhases();
    let changed = false;
    let guard = 0;
    while (phaseElapsed >= phases[phaseIndex].sec * 1000 && guard < 20) {
      phaseElapsed -= phases[phaseIndex].sec * 1000;
      phaseIndex = (phaseIndex + 1) % phases.length;
      changed = true;
      guard += 1;
    }
    if (changed) {
      applyPhase(true);
      cuePhase();
    } else {
      phaseCount.textContent = `${Math.max(0, Math.ceil((phases[phaseIndex].sec * 1000 - phaseElapsed) / 1000))}`;
    }
    remainingEl.textContent = fmt(Math.max(0, duration - elapsedMs / 1000));
    if (elapsedMs >= duration * 1000) finish(true);
  }

  async function start() {
    if (soundOn) await ensureAudio();
    if (destroyed) return;
    reset(true);
    running = true;
    lockControls(true);
    startBtn.textContent = t.stop;
    root.querySelector(".hm-wb-stage")?.classList.add("is-running");
    lastTick = performance.now();
    phaseIndex = 0;
    phaseElapsed = 0;
    applyPhase(true);
    cuePhase();
    if (soundOn) playChime("start");
    intervalId = setInterval(tick, 100);
  }

  function stop() {
    if (running) finish(false);
  }

  function onPattern(e) {
    const input = e.target;
    if (input && input.name === "wb-pattern" && input.checked && !running) {
      patternId = input.value;
      reset(true);
    }
  }

  function onDuration(e) {
    duration = Number(e.target.value) || 180;
    if (!running) { reset(true); onSettings?.({ duration }); }
  }

  function onSound(e) {
    soundOn = Boolean(e.target.checked);
    soundLabel.textContent = soundOn ? t.on : t.off;
    onSettings?.({ sound: soundOn });
  }

  function onVibration(e) {
    vibrationOn = Boolean(e.target.checked);
    vibrationLabel.textContent = vibrationOn ? t.on : t.off;
    onSettings?.({ vibration: vibrationOn });
  }

  function onStartClick() { if (running) stop(); else start(); }

  root.addEventListener("change", onPattern);
  durationEl.addEventListener("change", onDuration);
  soundEl.addEventListener("change", onSound);
  vibrationEl.addEventListener("change", onVibration);
  startBtn.addEventListener("click", onStartClick);
  reset(true);

  return {
    destroy() {
      destroyed = true;
      if (intervalId) clearInterval(intervalId);
      root.removeEventListener("change", onPattern);
      durationEl.removeEventListener("change", onDuration);
      soundEl.removeEventListener("change", onSound);
      vibrationEl.removeEventListener("change", onVibration);
      startBtn.removeEventListener("click", onStartClick);
    },
  };
}
