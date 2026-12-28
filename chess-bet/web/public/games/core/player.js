// Shared UI shell for offline games: list, game header, records, lifecycle and autosave.
import { storage } from "./storage.js";
import { createI18n } from "./i18n.js";
import { GAMES } from "./registry.js";

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
};

const btn = (className, text, action, label) => {
  const b = el("button", className, text);
  b.type = "button";
  if (action) b.dataset.action = action;
  if (label) b.setAttribute("aria-label", label);
  return b;
};

function createTelegram(root) {
  const tg = (typeof window !== "undefined" && window.Telegram && window.Telegram.WebApp) || null;
  if (!tg) return { tg: null, showBack() {}, hideBack() {}, destroy() {} };
  try { tg.ready && tg.ready(); tg.expand && tg.expand(); } catch { /* старший WebApp */ }

  const applyTheme = () => {
    const p = tg.themeParams;
    if (!p || typeof p !== "object") return;
    const map = {
      bg_color: "--hmg-tg-bg", text_color: "--hmg-tg-text", hint_color: "--hmg-tg-hint",
      button_color: "--hmg-tg-button", secondary_bg_color: "--hmg-tg-secondary",
    };
    for (const [key, cssVar] of Object.entries(map)) {
      if (typeof p[key] === "string" && p[key]) root.style.setProperty(cssVar, p[key]);
    }
    root.classList.toggle("hmg-tg", true);
  };
  applyTheme();
  try { tg.onEvent && tg.onEvent("themeChanged", applyTheme); } catch { /* нет события */ }

  let backHandler = null;
  return {
    tg,
    showBack(handler) {
      this.hideBack();
      backHandler = handler;
      try {
        tg.BackButton && (tg.BackButton.show(), tg.BackButton.onClick(backHandler));
      } catch { /* BackButton недоступен */ }
    },
    hideBack() {
      if (!backHandler) return;
      try { tg.BackButton && (tg.BackButton.offClick(backHandler), tg.BackButton.hide()); } catch { /* нет BackButton */ }
      backHandler = null;
    },
    destroy() {
      this.hideBack();
      try { tg.offEvent && tg.offEvent("themeChanged", applyTheme); } catch { /* нет события */ }
    },
  };
}

export async function mountGames(container, options = {}) {
  if (!container) throw new Error("mountGames: container is required");
  container.innerHTML = "";
  const translateTo = /^[a-z]{2}$/.test(options.translateTo || "") ? options.translateTo : "";
  let i18n = await createI18n(options.lang || "en", "en");
  let t = i18n.t;
  const root = el("div", "hm-games");
  root.dataset.gamesRoot = "1";
  container.appendChild(root);
  const telegram = createTelegram(root);

  let active = null;
  let modal = null;
  let modalKeyHandler = null;
  const styleLinks = [];

  function ensureStyle(spec) {
    if (!spec.style) return;
    const href = new URL(spec.style, import.meta.url).href;
    if (styleLinks.some((l) => l.href === href) || document.querySelector(`link[data-hmg-css="${spec.id}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.hmgCss = spec.id;
    document.head.appendChild(link);
    styleLinks.push(link);
  }

  const mountNode = () => { root.textContent = ""; };

  function translateButton() {
    if (!translateTo || !i18n.supported.includes(translateTo)) return null;
    const toTranslation = i18n.lang !== translateTo;
    const label = toTranslation ? t("player.translate") : t("player.original");
    const b = btn("hmg-chip", "🌐 " + label, "translate");
    b.setAttribute("aria-label", label);
    return b;
  }

  async function switchLanguage() {
    if (!translateTo || !i18n.supported.includes(translateTo)) return;
    const next = i18n.lang === translateTo ? "en" : translateTo;
    if (next === i18n.lang) return;
    const activeId = active ? active.spec.id : null;
    closeModal();
    if (active) {
      try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
      persist();
    }
    destroyActive();
    i18n = await createI18n(next, "en");
    t = i18n.t;
    const spec = activeId ? GAMES.find((g) => g.id === activeId) : null;
    if (spec) openGame(spec);
    else renderList();
  }

  function closeModal() {
    if (modalKeyHandler) document.removeEventListener("keydown", modalKeyHandler);
    modalKeyHandler = null;
    if (modal) modal.remove();
    modal = null;
  }

  function persist() {
    if (!active) return;
    let raw = null;
    try { raw = active.game.saveState ? active.game.saveState() : null; } catch { raw = null; }
    if (raw === null || raw === undefined || raw === "") {
      storage.clearState(active.spec.id);
      return;
    }
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === "object") storage.saveState(active.spec.id, parsed);
      else storage.clearState(active.spec.id);
    } catch {
      storage.clearState(active.spec.id);
    }
  }

  function syncHeader() {
    if (!active) return;
    let canUndo = false;
    try { canUndo = !!(active.game.canUndo && active.game.canUndo()); } catch { canUndo = false; }
    active.undoBtn.hidden = !canUndo;
    active.undoBtn.disabled = !canUndo;
  }

  function buildCard(spec) {
    const saved = storage.loadState(spec.id);
    const card = btn("hmg-card", "", "open", t(spec.titleKey));
    card.dataset.game = spec.id;
    const icon = el("span", "hmg-card-icon", spec.icon);
    icon.setAttribute("aria-hidden", "true");
    const body = el("span", "hmg-card-body");
    const title = el("span", "hmg-card-title", t(spec.titleKey));
    const desc = el("span", "hmg-card-desc", t(spec.descKey));
    const badge = el("span", "hmg-badge", t("player.offlineBadge"));
    const action = el("span", "hmg-card-action", saved ? t("player.continue") : t("player.play"));
    body.append(title, desc, badge, action);
    card.append(icon, body);
    card.addEventListener("click", () => openGame(spec));
    return card;
  }

  function renderList() {
    closeModal();
    mountNode();
    const list = el("section", "hmg-list");
    list.setAttribute("aria-label", t("player.title"));
    const head = el("div", "hmg-list-head");
    const top = el("div", "hmg-list-top");
    top.append(el("h2", "hmg-list-title", t("player.title")));
    const trBtn = translateButton();
    if (trBtn) top.appendChild(trBtn);
    head.append(top, el("p", "hmg-list-subtitle", t("player.subtitle")));
    const grid = el("div", "hmg-grid");
    for (const spec of GAMES) grid.appendChild(buildCard(spec));
    list.append(head, grid);
    root.appendChild(list);
  }

  function destroyActive() {
    if (!active) return;
    try { active.game.destroy && active.game.destroy(); } catch { /* игра уже остановлена */ }
    active = null;
    telegram.hideBack();
  }

  function goBack() {
    if (!active) return;
    try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
    persist();
    destroyActive();
    renderList();
  }

  function restartGame() {
    if (!active) return;
    try { active.game.restart && active.game.restart(); } catch { /* рестарт не поддерживается */ }
    syncHeader();
  }

  function undoMove() {
    if (!active) return;
    try { active.game.undo && active.game.undo(); } catch { /* отмена недоступна */ }
    syncHeader();
  }

  function openRecords() {
    if (!active) return;
    closeModal();
    let rows = [];
    try { rows = active.game.recordRows ? active.game.recordRows() : []; } catch { rows = []; }
    const backdrop = el("div", "hmg-modal-backdrop");
    const dialog = el("div", "hmg-modal");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", t("player.records"));
    const head = el("div", "hmg-modal-head");
    head.append(el("h3", "hmg-modal-title", `${t("player.records")} — ${t(active.spec.titleKey)}`));
    const closeBtn = btn("hmg-icon-btn", "✕", "close", t("player.close"));
    closeBtn.addEventListener("click", closeModal);
    head.appendChild(closeBtn);
    const table = el("div", "hmg-records");
    if (!Array.isArray(rows) || rows.length === 0) table.appendChild(el("p", "hmg-muted", t("player.noRecords")));
    else for (const row of rows) {
      const line = el("div", "hmg-record-row");
      line.append(el("span", "hmg-record-label", row.label), el("strong", "hmg-record-value", row.value));
      table.appendChild(line);
    }
    dialog.append(head, table);
    backdrop.appendChild(dialog);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    modalKeyHandler = (e) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", modalKeyHandler);
    root.appendChild(backdrop);
    modal = backdrop;
    closeBtn.focus({ preventScroll: true });
  }

  function openGame(spec) {
    closeModal();
    if (active) {
      try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
      persist();
    }
    destroyActive();
    mountNode();
    const screen = el("section", "hmg-screen");
    screen.setAttribute("aria-label", t(spec.titleKey));
    const header = el("header", "hmg-header");
    const back = btn("hmg-icon-btn hmg-back", "←", "back", t("player.back"));
    const title = el("h3", "hmg-title", t(spec.titleKey));
    const actions = el("div", "hmg-actions");
    const undoBtn = btn("hmg-chip", t("player.undo"), "undo");
    undoBtn.hidden = true;
    const restartBtn = btn("hmg-chip", t("player.restart"), "restart");
    const recordsBtn = btn("hmg-chip", t("player.records"), "records");
    actions.append(undoBtn, restartBtn, recordsBtn);
    const trBtn = translateButton();
    if (trBtn) actions.appendChild(trBtn);
    header.append(back, title, actions);
    const body = el("div", "hmg-body");
    screen.append(header, body);
    root.appendChild(screen);
    screen.addEventListener("click", (e) => {
      const target = e.target.closest("[data-action]");
      if (!target || !screen.contains(target)) return;
      if (target.dataset.action === "back") goBack();
      else if (target.dataset.action === "restart") restartGame();
      else if (target.dataset.action === "undo") undoMove();
      else if (target.dataset.action === "records") openRecords();
      else if (target.dataset.action === "translate") void switchLanguage();
    });

    const game = spec.factory();
    ensureStyle(spec);
    const ctx = {
      i18n, storage, telegram,
      save: persist,
      clearSave: () => storage.clearState(spec.id),
      sync: syncHeader,
      setBusy: () => {},
    };
    active = { spec, game, undoBtn, persist };
    try {
      game.init(body, ctx);
      const saved = storage.loadState(spec.id);
      if (saved) {
        try { game.loadState(JSON.stringify(saved)); } catch {
          storage.clearState(spec.id);
          try { game.restart && game.restart(); } catch { /* новая игра */ }
        }
      }
    } catch (err) {
      active = null;
      try { game.destroy && game.destroy(); } catch { /* уже остановлена */ }
      body.textContent = "";
      body.appendChild(el("p", "hmg-error", t("player.noRecords") + ": " + (err && err.message ? err.message : "error")));
    }
    telegram.showBack(goBack);
    syncHeader();
  }

  const onVisibility = () => {
    if (!active) return;
    if (document.hidden) {
      try { active.game.pause && active.game.pause("auto"); } catch { /* нет паузы */ }
      persist();
    } else {
      try { active.game.resume && active.game.resume(); } catch { /* нет продолжения */ }
    }
  };
  const onBlur = () => {
    if (!active) return;
    try { active.game.pause && active.game.pause("auto"); } catch { /* нет паузы */ }
    persist();
  };
  const onPageHide = () => persist();
  const onBeforeUnload = () => persist();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("beforeunload", onBeforeUnload);

  root.addEventListener("click", (e) => {
    const target = e.target.closest("[data-action='translate']");
    if (!target || !root.contains(target)) return;
    if (target.closest(".hmg-screen")) return; // the screen handler already switches language
    void switchLanguage();
  });

  renderList();

  return {
    open(id) {
      const spec = GAMES.find((g) => g.id === id);
      if (spec) openGame(spec);
    },
    back: goBack,
    get activeId() { return active ? active.spec.id : null; },
    get i18n() { return i18n; },
    destroy() {
      closeModal();
      if (active) {
        try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
        persist();
      }
      destroyActive();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      telegram.destroy();
      for (const link of styleLinks) { try { link.remove(); } catch { /* already removed */ } }
      styleLinks.length = 0;
      root.remove();
      container.innerHTML = "";
    },
  };
}

if (typeof window !== "undefined") {
  window.HimeetGames = { ...(window.HimeetGames || {}), mountGames };
}
