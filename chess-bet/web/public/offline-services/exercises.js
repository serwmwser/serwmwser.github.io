// Пошаговые комплексы «Зарядка для глаз» и «Упражнения для спины»: таймер, подсказки, звук/вибрация, история.
import { audioSupported, ensureAudio, playChime } from "./audio.js";

const ROUTINES = {
  eyes: { titleKey: "eyeTitle", hintKey: "eyeHint", safetyKey: "eyeSafety", listKey: "eyeRoutine" },
  back: { titleKey: "backTitle", hintKey: "backHint", safetyKey: "backSafety", listKey: "backRoutine" },
};

export function mountExercises(root, { t, kind, settings, onSettings, onSave }) {
  const routine = ROUTINES[kind] || ROUTINES.eyes;
  const items = Array.isArray(t[routine.listKey]) ? t[routine.listKey] : [];
  let destroyed = false;
  let running = false;
  let intervalId = null;
  let index = 0;
  let exerciseElapsed = 0;
  let totalElapsed = 0;
  let lastTick = 0;
  let soundOn = settings.sound !== false;
  let vibrationOn = settings.vibration !== false;
  const totalSec = items.reduce((sum, item) => sum + Number(item.sec || 0), 0);

  root.innerHTML = `
    <div class="hm-wb-panel" data-wb-exercise="${kind}">
      <div class="hm-wb-head">
        <h3>${t[routine.titleKey]}</h3>
        <p class="hm-wb-hint">${t[routine.hintKey]}</p>
      </div>
      <p class="hm-wb-warning">${t[routine.safetyKey]}</p>
      <div class="hm-wb-controls">
        <span class="hm-wb-ex-total">${t.totalTime}: <strong>${fmt(totalSec)}</strong></span>
        <label class="hm-wb-check"><input type="checkbox" data-wb-ex-sound ${soundOn ? "checked" : ""}> ${t.sound}: <span data-wb-ex-sound-label>${soundOn ? t.on : t.off}</span></label>
        <label class="hm-wb-check"><input type="checkbox" data-wb-ex-vibration ${vibrationOn ? "checked" : ""}> ${t.vibration}: <span data-wb-ex-vibration-label>${vibrationOn ? t.on : t.off}</span></label>
      </div>
      <div class="hm-wb-stage hm-wb-ex-stage" data-kind="${kind}">
        <div class="hm-wb-ex-meta"><span data-wb-ex-step></span><strong data-wb-ex-name></strong></div>
        <div class="hm-wb-ex-track" data-wb-ex-track><span class="hm-wb-ex-dot" data-wb-ex-dot></span></div>
        <div class="hm-wb-ex-now"><span>${t.exerciseTime}</span><strong data-wb-ex-now></strong></div>
        <p class="hm-wb-ex-cue" data-wb-ex-cue></p>
      </div>
      <div class="hm-wb-actions">
        <button type="button" class="btn btn-primary" data-wb-ex-start>${t.start}</button>
        <button type="button" class="btn hm-wb-secondary" data-wb-ex-next hidden>${t.nextExercise}</button>
      </div>
      <p class="hm-wb-status" data-wb-ex-status role="status"></p>
      <details class="hm-wb-routine">
        <summary>${t.workoutPlan}</summary>
        <ol>${items.map((item) => `<li>${item.name}<small>${item.sec} ${t.secondsShort}</small></li>`).join("")}</ol>
      </details>
      ${audioSupported() ? "" : `<p class="hm-wb-warning">${t.noSupport}</p>`}
    </div>`;

  const stepEl = root.querySelector("[data-wb-ex-step]");
  const nameEl = root.querySelector("[data-wb-ex-name]");
  const nowEl = root.querySelector("[data-wb-ex-now]");
  const cueEl = root.querySelector("[data-wb-ex-cue]");
  const trackEl = root.querySelector("[data-wb-ex-track]");
  const dotEl = root.querySelector("[data-wb-ex-dot]");
  const statusEl = root.querySelector("[data-wb-ex-status]");
  const startBtn = root.querySelector("[data-wb-ex-start]");
  const nextBtn = root.querySelector("[data-wb-ex-next]");
  const soundEl = root.querySelector("[data-wb-ex-sound]");
  const vibrationEl = root.querySelector("[data-wb-ex-vibration]");
  const soundLabel = root.querySelector("[data-wb-ex-sound-label]");
  const vibrationLabel = root.querySelector("[data-wb-ex-vibration-label]");

  function fmt(seconds) {
    const s = Math.max(0, Math.ceil(Number(seconds) || 0));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function updateDot() {
    const item = items[index];
    if (!item || kind !== "eyes" || !dotEl) return;
    const fraction = item.sec ? Math.min(1, exerciseElapsed / (item.sec * 1000)) : 0;
    const angle = fraction * Math.PI * 2;
    const motion = item.motion || "rest";
    let x = 50;
    let y = 50;
    let scale = 1;
    let opacity = 1;
    if (motion === "blink") {
      opacity = 0;
    } else if (motion === "rest") {
      opacity = 0;
    } else if (motion === "horizontal") {
      x = 50 + 38 * Math.sin(angle);
    } else if (motion === "vertical") {
      y = 50 + 38 * Math.sin(angle);
    } else if (motion === "diagonal") {
      x = 50 + 34 * Math.sin(angle);
      y = 50 + 34 * Math.sin(angle);
    } else if (motion === "figure8") {
      x = 50 + 38 * Math.cos(angle);
      y = 50 + 28 * Math.sin(angle * 2);
    } else if (motion === "focus") {
      scale = 0.55 + 0.9 * (0.5 + 0.5 * Math.sin(fraction * Math.PI * 2 * 5));
    }
    dotEl.style.left = `${x}%`;
    dotEl.style.top = `${y}%`;
    dotEl.style.opacity = String(opacity);
    dotEl.style.transform = `scale(${scale})`;
  }

  function showExercise() {
    const item = items[index];
    if (!item) return;
    stepEl.textContent = `${index + 1} / ${items.length}`;
    nameEl.textContent = item.name;
    cueEl.textContent = item.cue;
    nowEl.textContent = fmt(Math.max(0, item.sec - exerciseElapsed / 1000));
    updateDot();
  }

  function updateTimer() {
    const item = items[index];
    if (!item) return;
    nowEl.textContent = fmt(Math.max(0, item.sec - exerciseElapsed / 1000));
    updateDot();
  }

  function cue() {
    if (soundOn) playChime("phase");
    if (vibrationOn && navigator.vibrate) {
      try { navigator.vibrate(35); } catch { /* вибрация недоступна */ }
    }
  }

  function reset(clearStatus = true) {
    running = false;
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    index = 0;
    exerciseElapsed = 0;
    totalElapsed = 0;
    lastTick = 0;
    startBtn.textContent = t.start;
    nextBtn.hidden = true;
    trackEl.hidden = kind !== "eyes";
    showExercise();
    if (clearStatus) statusEl.textContent = "";
  }

  function finish(completed) {
    const sec = Math.round(totalElapsed / 1000);
    const label = t[routine.titleKey];
    if (completed) {
      if (soundOn) playChime("done");
      if (vibrationOn && navigator.vibrate) { try { navigator.vibrate([120, 80, 120]); } catch { /* вибрация недоступна */ } }
      statusEl.textContent = t.exerciseDone;
      if (sec >= 5 && onSave) onSave({ kind, label, seconds: sec, completed: true });
    } else if (sec >= 5 && onSave) {
      onSave({ kind, label, seconds: sec, completed: false });
      statusEl.textContent = `${label} · ${sec} — ${t.stoppedEarly}`;
    } else {
      statusEl.textContent = "";
    }
    reset(false);
  }

  function tick() {
    if (!running || destroyed || !items.length) return;
    const now = performance.now();
    const delta = Math.min(1000, now - lastTick);
    lastTick = now;
    totalElapsed += delta;
    exerciseElapsed += delta;
    let guard = 0;
    while (index < items.length && exerciseElapsed >= items[index].sec * 1000 && guard < 20) {
      exerciseElapsed -= items[index].sec * 1000;
      index += 1;
      guard += 1;
      if (index >= items.length) {
        finish(true);
        return;
      }
      showExercise();
      cue();
    }
    updateTimer();
  }

  async function start() {
    if (soundOn) await ensureAudio();
    if (destroyed || !items.length) return;
    reset(true);
    running = true;
    startBtn.textContent = t.stop;
    nextBtn.hidden = false;
    lastTick = performance.now();
    cue();
    intervalId = setInterval(tick, 100);
  }

  function onStartClick() {
    if (running) finish(false);
    else start();
  }

  function onNextClick() {
    if (!running) return;
    if (index >= items.length - 1) {
      finish(true);
      return;
    }
    index += 1;
    exerciseElapsed = 0;
    showExercise();
    cue();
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

  startBtn.addEventListener("click", onStartClick);
  nextBtn.addEventListener("click", onNextClick);
  soundEl.addEventListener("change", onSound);
  vibrationEl.addEventListener("change", onVibration);
  reset(true);

  return {
    destroy() {
      destroyed = true;
      if (intervalId) clearInterval(intervalId);
      startBtn.removeEventListener("click", onStartClick);
      nextBtn.removeEventListener("click", onNextClick);
      soundEl.removeEventListener("change", onSound);
      vibrationEl.removeEventListener("change", onVibration);
    },
  };
}
