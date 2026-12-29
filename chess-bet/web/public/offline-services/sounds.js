// Белый шум и звуки природы: выбор, громкость, таймер сна. Звук синтезируется в audio.js.
import { setMasterVolume } from "./audio.js";
const SOUND_IDS = ["white", "pink", "brown", "rain", "ocean", "forest", "wind", "fireplace"];
const TIMERS = [
  { sec: 0, key: "off" },
  { sec: 300, label: "5" },
  { sec: 900, label: "15" },
  { sec: 1800, label: "30" },
  { sec: 3600, label: "60" },
];

export function mountSounds(root, { t, settings, onSettings, player, onTimerEnd }) {
  let destroyed = false;
  let selected = "white";
  let volume = Math.max(0, Math.min(1, Number(settings.volume ?? 0.7)));
  let sleepTimer = TIMERS.some((x) => x.sec === Number(settings.sleepTimer)) ? Number(settings.sleepTimer) : 0;
  let pending = false;

  root.innerHTML = `
    <div class="hm-wb-panel" data-wb-sounds>
      <div class="hm-wb-head">
        <h3>${t.soundsTitle}</h3>
        <p class="hm-wb-hint">${t.soundsHint}</p>
      </div>
      <div class="hm-wb-sound-grid" role="radiogroup" aria-label="${t.soundsTitle}">
        ${SOUND_IDS.map((id) => `
          <button type="button" class="hm-wb-sound-card" data-sound="${id}" aria-pressed="false">
            <strong>${t.soundNames[id]}</strong><small>${t.soundDescs[id]}</small>
          </button>`).join("")}
      </div>
      <div class="hm-wb-controls">
        <label class="hm-wb-field">${t.volume}
          <input type="range" min="0" max="100" step="1" value="${Math.round(volume * 100)}" data-wb-volume>
          <span data-wb-volume-label>${Math.round(volume * 100)}%</span>
        </label>
        <label class="hm-wb-field">${t.sleepTimer}
          <select data-wb-sleep>
            ${TIMERS.map((x) => `<option value="${x.sec}" ${x.sec === sleepTimer ? "selected" : ""}>${x.label ? `${x.label} ${t.minutes}` : t.timerOff}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="hm-wb-actions">
        <button type="button" class="btn btn-primary" data-wb-play>${t.play}</button>
      </div>
      <p class="hm-wb-status" data-wb-status role="status"></p>
      ${player ? "" : `<p class="hm-wb-warning">${t.noSupport}</p>`}
    </div>`;

  const cardEls = Array.from(root.querySelectorAll("[data-sound]"));
  const playBtn = root.querySelector("[data-wb-play]");
  const volumeEl = root.querySelector("[data-wb-volume]");
  const volumeLabel = root.querySelector("[data-wb-volume-label]");
  const sleepEl = root.querySelector("[data-wb-sleep]");
  const statusEl = root.querySelector("[data-wb-status]");
  let statusTimer = null;

  function fmt(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function refresh() {
    const playing = Boolean(player && player.isPlaying(selected));
    cardEls.forEach((card) => {
      const active = card.dataset.sound === selected;
      card.classList.toggle("is-selected", active);
      card.setAttribute("aria-pressed", active ? "true" : "false");
      card.classList.toggle("is-playing", active && playing);
    });
    playBtn.textContent = playing ? t.stopSound : t.play;
    if (playing) {
      const rem = player.remainingMs();
      statusEl.textContent = `${t.playing}: ${t.soundNames[selected]}${rem > 0 ? ` · ${fmt(rem / 1000)}` : ""}`;
      if (!statusTimer) statusTimer = setInterval(refresh, 500);
    } else {
      if (statusTimer) { clearInterval(statusTimer); statusTimer = null; }
    }
  }

  async function start() {
    if (!player) { statusEl.textContent = t.noSupport; return; }
    if (pending) return;
    pending = true;
    try {
      const ok = await player.play(selected, sleepTimer);
      if (!ok) statusEl.textContent = t.noSupport;
    } finally {
      pending = false;
      refresh();
    }
  }

  function stop() {
    if (!player) return;
    player.stop();
    statusEl.textContent = "";
    refresh();
  }

  function onCardClick(e) {
    const card = e.target.closest?.("[data-sound]");
    if (!card) return;
    const id = card.dataset.sound;
    if (!SOUND_IDS.includes(id)) return;
    selected = id;
    if (player?.current()) start();
    else refresh();
  }

  function onPlayClick() {
    if (player?.isPlaying(selected)) stop(); else start();
  }

  function onVolume(e) {
    volume = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    volumeLabel.textContent = `${Math.round(volume * 100)}%`;
    onSettings?.({ volume });
    setMasterVolume(volume);
  }

  function onSleep(e) {
    sleepTimer = Number(e.target.value) || 0;
    onSettings?.({ sleepTimer });
    if (player?.current()) start();
  }

  function handleTimerEnd() {
    if (destroyed) return;
    statusEl.textContent = t.soundDone;
    refresh();
  }

  onTimerEnd(handleTimerEnd);
  root.addEventListener("click", onCardClick);
  playBtn.addEventListener("click", onPlayClick);
  volumeEl.addEventListener("input", onVolume);
  sleepEl.addEventListener("change", onSleep);
  refresh();

  return {
    refresh,
    destroy() {
      destroyed = true;
      if (statusTimer) clearInterval(statusTimer);
      onTimerEnd(null);
      root.removeEventListener("click", onCardClick);
      playBtn.removeEventListener("click", onPlayClick);
      volumeEl.removeEventListener("input", onVolume);
      sleepEl.removeEventListener("change", onSleep);
      if (player) player.stop();
    },
  };
}
