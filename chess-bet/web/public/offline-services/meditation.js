// Медитации и релаксация: выбор практики, таймер, сменяющиеся подсказки и фоновый звук.
import { ensureAudio, playChime } from "./audio.js";

const PRACTICES = ["breath", "body", "relax", "gratitude"];
const DURATIONS = [180, 300, 600, 900, 1200];
const AMBIENTS = [
  { id: "none", labelKey: "ambientNone" },
  { id: "ocean", labelKey: "ambientOcean" },
  { id: "forest", labelKey: "ambientForest" },
  { id: "white", labelKey: "ambientWhite" },
];

export function mountMeditation(root, { t, settings, onSettings, onSave, player }) {
  let destroyed = false;
  let practiceId = "breath";
  let duration = DURATIONS.includes(Number(settings.meditationDuration)) ? Number(settings.meditationDuration) : 300;
  let ambient = AMBIENTS.some((a) => a.id === settings.ambient) ? settings.ambient : "ocean";
  let running = false;
  let intervalId = null;
  let elapsedMs = 0;
  let lastTick = 0;
  let stepIndex = -1;

  root.innerHTML = `
    <div class="hm-wb-panel" data-wb-meditation>
      <div class="hm-wb-head">
        <h3>${t.meditationTitle}</h3>
        <p class="hm-wb-hint">${t.meditationHint}</p>
      </div>
      <div class="hm-wb-patterns" role="radiogroup" aria-label="${t.meditationTitle}">
        ${PRACTICES.map((id) => `
          <label class="hm-wb-choice">
            <input type="radio" name="wb-practice" value="${id}" ${id === practiceId ? "checked" : ""}>
            <span><strong>${t.practices[id].name}</strong><small>${t.practices[id].desc}</small></span>
          </label>`).join("")}
      </div>
      <div class="hm-wb-controls">
        <label class="hm-wb-field">${t.duration}
          <select data-wb-med-duration>
            ${DURATIONS.map((sec) => `<option value="${sec}" ${sec === duration ? "selected" : ""}>${sec / 60} ${t.minutes}</option>`).join("")}
          </select>
        </label>
        <label class="hm-wb-field">${t.ambient}
          <select data-wb-ambient>
            ${AMBIENTS.map((a) => `<option value="${a.id}" ${a.id === ambient ? "selected" : ""}>${t[a.labelKey]}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="hm-wb-stage hm-wb-med-stage">
        <div class="hm-wb-orb-wrap" aria-hidden="true">
          <div class="hm-wb-orb hm-wb-med-orb" data-wb-med-orb></div>
        </div>
        <div class="hm-wb-timer">
          <div class="hm-wb-remaining"><span>${t.remaining}</span> <strong data-wb-med-remaining>${String(duration / 60).padStart(2, "0")}:00</strong></div>
          <p class="hm-wb-step" data-wb-step>${t.practices[practiceId].steps[0]}</p>
        </div>
      </div>
      <div class="hm-wb-actions">
        <button type="button" class="btn btn-primary" data-wb-med-start>${t.start}</button>
      </div>
      <p class="hm-wb-status" data-wb-med-status role="status"></p>
    </div>`;

  const orb = root.querySelector("[data-wb-med-orb]");
  const remainingEl = root.querySelector("[data-wb-med-remaining]");
  const stepEl = root.querySelector("[data-wb-step]");
  const statusEl = root.querySelector("[data-wb-med-status]");
  const startBtn = root.querySelector("[data-wb-med-start]");
  const durationEl = root.querySelector("[data-wb-med-duration]");
  const ambientEl = root.querySelector("[data-wb-ambient]");

  function fmt(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function steps() {
    return t.practices[practiceId].steps;
  }

  function showStep(index) {
    const list = steps();
    const safe = Math.max(0, Math.min(list.length - 1, index));
    if (safe === stepIndex) return;
    stepIndex = safe;
    stepEl.classList.remove("is-visible");
    stepEl.textContent = list[safe];
    requestAnimationFrame(() => stepEl.classList.add("is-visible"));
  }

  function lockControls(locked) {
    root.querySelectorAll('input[name="wb-practice"], [data-wb-med-duration], [data-wb-ambient]').forEach((el) => { el.disabled = locked; });
  }

  function reset(clearStatus = true) {
    running = false;
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    elapsedMs = 0;
    lastTick = 0;
    stepIndex = -1;
    lockControls(false);
    startBtn.textContent = t.start;
    orb.classList.remove("is-running");
    remainingEl.textContent = fmt(duration);
    stepEl.textContent = steps()[0];
    stepEl.classList.add("is-visible");
    if (clearStatus) statusEl.textContent = "";
  }

  function finish(completed) {
    const sec = Math.round(elapsedMs / 1000);
    const label = t.practices[practiceId].name;
    if (player) player.stop();
    if (completed) {
      playChime("done");
      statusEl.textContent = t.sessionDone;
      if (sec >= 5 && onSave) onSave({ kind: "meditation", label, seconds: sec, completed: true });
    } else if (sec >= 5 && onSave) {
      onSave({ kind: "meditation", label, seconds: sec, completed: false });
      statusEl.textContent = `${label} · ${sec} — ${t.stoppedEarly}`;
    }
    reset(false);
  }

  function tick() {
    if (!running || destroyed) return;
    const now = performance.now();
    const delta = Math.min(1000, now - lastTick);
    lastTick = now;
    elapsedMs += delta;
    const total = duration * 1000;
    remainingEl.textContent = fmt(Math.max(0, duration - elapsedMs / 1000));
    const list = steps();
    const idx = Math.min(list.length - 1, Math.floor((elapsedMs / total) * list.length));
    showStep(idx);
    if (elapsedMs >= total) finish(true);
  }

  async function start() {
    if (running) return;
    reset(true);
    await ensureAudio();
    if (destroyed) return;
    if (ambient !== "none" && player) await player.play(ambient, 0);
    if (destroyed) return;
    running = true;
    lockControls(true);
    startBtn.textContent = t.stop;
    orb.classList.add("is-running");
    stepIndex = -1;
    lastTick = performance.now();
    showStep(0);
    playChime("start");
    intervalId = setInterval(tick, 250);
  }

  function stop() {
    if (running) finish(false);
  }

  function onPractice(e) {
    const input = e.target;
    if (input && input.name === "wb-practice" && input.checked && !running) {
      practiceId = input.value;
      stepIndex = -1;
      stepEl.textContent = steps()[0];
      stepEl.classList.add("is-visible");
    }
  }

  function onDuration(e) {
    duration = Number(e.target.value) || 300;
    if (!running) {
      reset(true);
      onSettings?.({ meditationDuration: duration });
    }
  }

  function onAmbient(e) {
    ambient = e.target.value;
    onSettings?.({ ambient });
  }

  function onStartClick() { if (running) stop(); else start(); }

  root.addEventListener("change", onPractice);
  durationEl.addEventListener("change", onDuration);
  ambientEl.addEventListener("change", onAmbient);
  startBtn.addEventListener("click", onStartClick);
  reset(true);

  return {
    destroy() {
      destroyed = true;
      if (intervalId) clearInterval(intervalId);
      root.removeEventListener("change", onPractice);
      durationEl.removeEventListener("change", onDuration);
      ambientEl.removeEventListener("change", onAmbient);
      startBtn.removeEventListener("click", onStartClick);
      if (player) player.stop();
    },
  };
}
