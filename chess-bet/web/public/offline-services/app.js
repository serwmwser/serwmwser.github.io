// Точка входа «Офлайн-сервисов»: дыхание, медитация, звуки, зарядка для глаз, упражнения для спины и история сессий.
import { audioSupported, setMasterVolume, createSoundPlayer } from "./audio.js";
import { stringsFor } from "./i18n.js";
import { loadSettings, saveSettings, loadHistory, addHistory, clearHistory } from "./storage.js";
import { mountBreathing } from "./breathing.js";
import { mountMeditation } from "./meditation.js";
import { mountSounds } from "./sounds.js";
import { mountExercises } from "./exercises.js";
import { mountMediaLibrary } from "./mediashare.js";

export function mountOfflineServices(host, { lang = "ru", initialTab = "breathing", token = "", profile = "", profileKey = "", apiBase = "", basePath = "", onSignIn = null } = {}) {
  const t = stringsFor(lang === "ru" ? "ru" : "en");
  let styleLink = null;
  if (typeof document !== "undefined" && !document.querySelector('link[data-hmwb-css="1"]')) {
    styleLink = document.createElement("link");
    styleLink.rel = "stylesheet";
    styleLink.href = new URL("./style.css", import.meta.url).href;
    styleLink.dataset.hmwbCss = "1";
    document.head.appendChild(styleLink);
  }
  const tabs = ["breathing", "meditation", "sounds", "eyes", "back", "media"];
  let activeTab = tabs.includes(initialTab) ? initialTab : "breathing";
  let module = null;
  let settings = loadSettings();
  let timerHandler = null;
  const player = audioSupported() ? createSoundPlayer(() => { timerHandler?.(); }) : null;
  if (player) setMasterVolume(settings.volume);

  host.innerHTML = `
    <div class="hm-wb-app">
      <div class="hm-wb-tabs" role="tablist" aria-label="${t.title}">
        ${tabs.map((id) => `<button type="button" class="hm-wb-tab" role="tab" data-wb-tab="${id}" aria-selected="false">${t.tabs[id]}</button>`).join("")}
      </div>
      <div class="hm-wb-content" data-wb-content></div>
      <section class="hm-wb-history" data-wb-history hidden>
        <div class="hm-wb-history-head">
          <h3>${t.history}</h3>
          <button type="button" class="btn hm-wb-clear" data-wb-clear>${t.clearHistory}</button>
        </div>
        <div class="hm-wb-history-list" data-wb-history-list></div>
      </section>
      <p class="hm-wb-offline-note">${t.intro}</p>
    </div>`;

  const tabEls = Array.from(host.querySelectorAll("[data-wb-tab]"));
  const content = host.querySelector("[data-wb-content]");
  const historySection = host.querySelector("[data-wb-history]");
  const historyList = host.querySelector("[data-wb-history-list]");
  const clearBtn = host.querySelector("[data-wb-clear]");

  function fmtDuration(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const m = Math.floor(s / 60);
    return m > 0 ? `${m}:${String(s % 60).padStart(2, "0")}` : `${s} ${lang === "ru" ? "с" : "s"}`;
  }

  function renderHistory() {
    const rows = loadHistory();
    historyList.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "hm-wb-history-empty";
      empty.textContent = t.historyEmpty;
      historyList.appendChild(empty);
      return;
    }
    const locale = lang === "ru" ? "ru-RU" : "en-US";
    for (const row of rows) {
      const item = document.createElement("div");
      item.className = "hm-wb-history-row";
      const main = document.createElement("div");
      main.className = "hm-wb-history-main";
      const title = document.createElement("strong");
      title.textContent = row.label || (row.kind === "meditation" ? t.meditationTitle : row.kind === "eyes" ? t.eyeTitle : row.kind === "back" ? t.backTitle : t.breathingTitle);
      const meta = document.createElement("small");
      let when = "";
      try {
        when = new Date(row.at).toLocaleString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      } catch { when = new Date(row.at).toLocaleDateString(); }
      const kind = t.tabs[row.kind] || t.tabs.breathing;
      meta.textContent = `${when} · ${kind} · ${fmtDuration(row.seconds)} · ${row.completed ? t.completed : t.stoppedEarly}`;
      main.append(title, meta);
      const badge = document.createElement("span");
      badge.className = `hm-wb-badge${row.completed ? " is-done" : ""}`;
      badge.textContent = row.completed ? "✓" : "–";
      item.append(main, badge);
      historyList.appendChild(item);
    }
  }

  function onSave(entry) {
    addHistory(entry);
    renderHistory();
  }

  function onSettings(patch) {
    settings = saveSettings(patch);
    if (Object.prototype.hasOwnProperty.call(patch, "volume") && player) setMasterVolume(settings.volume);
  }

  function selectTab(id) {
    if (!tabs.includes(id)) return;
    activeTab = id;
    if (module) { module.destroy(); module = null; }
    timerHandler = null;
    if (player) player.stop();
    content.replaceChildren();
    content.innerHTML = '<div class="hm-wb-panel"><p class="hm-wb-hint">…</p></div>';
    tabEls.forEach((btn) => {
      const active = btn.dataset.wbTab === id;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.tabIndex = active ? 0 : -1;
    });
    if (id === "breathing") {
      module = mountBreathing(content, { t, settings, onSettings, onSave });
    } else if (id === "meditation") {
      module = mountMeditation(content, { t, settings, onSettings, onSave, player });
    } else if (id === "eyes" || id === "back") {
      module = mountExercises(content, { t, kind: id, settings, onSettings, onSave, player });
    } else if (id === "media") {
      module = mountMediaLibrary(content, { t, token, profile, profileKey, apiBase, basePath, onSignIn });
    } else {
      module = mountSounds(content, {
        t,
        settings,
        onSettings,
        player,
        onTimerEnd: (fn) => { timerHandler = fn; },
      });
    }
    const showHistory = id !== "sounds" && id !== "media";
    historySection.hidden = !showHistory;
    if (showHistory) renderHistory();
  }

  function onTabClick(e) {
    const btn = e.target.closest?.("[data-wb-tab]");
    if (btn) selectTab(btn.dataset.wbTab);
  }

  function onTabKeydown(e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const idx = tabs.indexOf(activeTab);
    const next = tabs[(idx + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next);
    tabEls.find((btn) => btn.dataset.wbTab === next)?.focus();
  }

  function onHistoryClick(e) {
    if (!e.target.closest?.("[data-wb-clear]")) return;
    clearHistory();
    renderHistory();
  }

  host.addEventListener("click", onTabClick);
  host.addEventListener("keydown", onTabKeydown);
  historySection.addEventListener("click", onHistoryClick);
  selectTab(activeTab);

  return {
    destroy() {
      if (module) module.destroy();
      module = null;
      timerHandler = null;
      if (player) player.stop();
      host.removeEventListener("click", onTabClick);
      host.removeEventListener("keydown", onTabKeydown);
      historySection.removeEventListener("click", onHistoryClick);
      host.innerHTML = "";
      try { styleLink?.remove(); } catch { /* уже удалён */ }
      styleLink = null;
    },
  };
}
