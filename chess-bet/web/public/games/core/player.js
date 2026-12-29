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
  const embedded = !!options.embedded;
  const initialGame = typeof options.initialGame === "string" ? options.initialGame : "";
  const initialMode = typeof options.initialMode === "string" ? options.initialMode : "";
  if (embedded) root.classList.add("hmg-embedded");

  let active = null;
  let modal = null;
  let modalKeyHandler = null;
  let endOverlay = null;
  let endKeyHandler = null;
  const styleLinks = [];

  // The shell stylesheet must be present for the list and the start screen, before any game factory loads its own CSS.
  function ensureBaseStyle() {
    if (document.querySelector('link[data-hmg-base-css="1"]')) return;
    const baseLink = document.createElement("link");
    baseLink.rel = "stylesheet";
    baseLink.href = new URL("./player.css", import.meta.url).href;
    baseLink.dataset.hmgBaseCss = "1";
    document.head.appendChild(baseLink);
    styleLinks.push(baseLink);
  }
  ensureBaseStyle();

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
    const mode = active && active.game ? "resume" : "intro";
    closeModal();
    if (active && active.game) {
      try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
      persist();
    }
    destroyActive();
    i18n = await createI18n(next, "en");
    t = i18n.t;
    const spec = activeId ? GAMES.find((g) => g.id === activeId) : null;
    if (spec) openGame(spec, mode);
    else renderList();
  }

  function closeModal() {
    if (modalKeyHandler) document.removeEventListener("keydown", modalKeyHandler);
    modalKeyHandler = null;
    if (modal) modal.remove();
    modal = null;
  }

  function persist() {
    if (!active || !active.game) return;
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
    if (!active || !active.game) return;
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
    const action = el("span", "hmg-card-action", saved ? t("player.continue") : t("player.guestPlay"));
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

  function closeEnd() {
    if (endKeyHandler) document.removeEventListener("keydown", endKeyHandler);
    endKeyHandler = null;
    if (endOverlay) endOverlay.remove();
    endOverlay = null;
  }

  function destroyActive() {
    closeEnd();
    if (!active) return;
    if (active.game) {
      try { active.game.destroy && active.game.destroy(); } catch { /* игра уже остановлена */ }
    }
    active = null;
    telegram.hideBack();
  }

  function goBack() {
    if (!active) return;
    if (active.game) {
      try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
      persist();
    }
    destroyActive();
    renderList();
  }

  function restartGame() {
    if (!active) return;
    closeEnd();
    if (!active.game) {
      startGame({ resume: false });
      return;
    }
    active.ended = false;
    try { active.game.restart && active.game.restart(); } catch { /* рестарт не поддерживается */ }
    persist();
    syncHeader();
  }

  function undoMove() {
    if (!active || !active.game) return;
    try { active.game.undo && active.game.undo(); } catch { /* отмена недоступна */ }
    syncHeader();
  }

  function openRecords() {
    if (!active || !active.game) return;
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

  function renderIntro() {
    if (!active) return;
    const { spec, body } = active;
    body.textContent = "";
    const saved = storage.loadState(spec.id);
    const intro = el("div", "hmg-intro");
    const icon = el("div", "hmg-intro-icon", spec.icon);
    icon.setAttribute("aria-hidden", "true");
    intro.append(
      icon,
      el("h4", "hmg-intro-title", t(spec.titleKey)),
      el("p", "hmg-intro-desc", t(spec.descKey)),
      el("span", "hmg-badge", t("player.offlineBadge")),
      el("p", "hmg-intro-hint", t(saved ? "player.continueHint" : "player.startHint")),
    );
    const actions = el("div", "hmg-intro-actions");
    if (saved) {
      const cont = btn("hmg-btn hmg-btn-primary", t("player.continue"), "continue");
      const fresh = btn("hmg-btn", t("player.newGame"), "start");
      actions.append(cont, fresh);
    } else {
      actions.append(btn("hmg-btn hmg-btn-primary", t("player.guestPlay"), "start"));
    }
    intro.appendChild(actions);
    body.appendChild(intro);
  }

  function startGame({ resume = false } = {}) {
    if (!active) return;
    const { spec, body } = active;
    closeEnd();
    if (active.game) {
      try { active.game.pause && active.game.pause("nav"); } catch { /* нет паузы */ }
      try { active.game.destroy && active.game.destroy(); } catch { /* уже остановлена */ }
      active.game = null;
    }
    if (!resume) storage.clearState(spec.id);
    let game;
    try {
      game = spec.factory();
      ensureStyle(spec);
    } catch (err) {
      body.textContent = "";
      body.appendChild(el("p", "hmg-error", (err && err.message) || "error"));
      return;
    }
    const ctx = {
      i18n, storage, telegram,
      save: persist,
      clearSave: () => storage.clearState(spec.id),
      sync: syncHeader,
      setBusy: () => {},
      initialMode,
      finish,
    };
    body.textContent = "";
    active.game = game;
    active.phase = "playing";
    active.ended = false;
    if (active.gameActions) active.gameActions.hidden = false;
    try {
      game.init(body, ctx);
      if (resume) {
        const saved = storage.loadState(spec.id);
        if (saved) {
          try { game.loadState(JSON.stringify(saved)); } catch {
            storage.clearState(spec.id);
            try { game.restart && game.restart(); } catch { /* новая игра */ }
          }
        }
      }
      if (initialMode && active.game && typeof active.game.setMode === "function") {
        try { active.game.setMode(initialMode); } catch { /* игра без режимов */ }
      }
      persist();
    } catch (err) {
      active.game = null;
      try { game.destroy && game.destroy(); } catch { /* уже остановлена */ }
      body.textContent = "";
      body.appendChild(el("p", "hmg-error", (err && err.message) || "error"));
      return;
    }
    if (!embedded) telegram.showBack(goBack);
    syncHeader();
  }

  function showEnd(result = {}) {
    if (!active) return;
    closeEnd();
    const outcome = result.outcome === "lose" || result.outcome === "draw" ? result.outcome : "win";
    const backdrop = el("div", `hmg-end-backdrop is-${outcome}`);
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    const card = el("div", "hmg-end-card");
    const emblem = el("div", "hmg-end-emblem", outcome === "win" ? "★" : outcome === "lose" ? "✕" : "=");
    emblem.setAttribute("aria-hidden", "true");
    card.append(
      emblem,
      el("h4", "hmg-end-title", result.title || t(outcome === "lose" ? "player.lose" : outcome === "draw" ? "player.draw" : "player.win")),
    );
    if (result.text) card.appendChild(el("p", "hmg-end-text", result.text));
    const actions = el("div", "hmg-end-actions");
    const again = btn("hmg-btn hmg-btn-primary", t("player.newGame"), "new-game");
    actions.appendChild(again);
    if (result.keepPlaying) actions.appendChild(btn("hmg-btn", result.keepLabel || t("player.continue"), "keep-playing"));
    actions.appendChild(btn("hmg-btn hmg-btn-ghost", t("player.toGames"), "to-games"));
    card.appendChild(actions);
    backdrop.appendChild(card);
    active.screen.appendChild(backdrop);
    endOverlay = backdrop;
    endKeyHandler = (e) => { if (e.key === "Escape") closeEnd(); };
    document.addEventListener("keydown", endKeyHandler);
    again.focus({ preventScroll: true });
  }

  function finish(result = {}) {
    if (!active || !active.game || active.ended) return;
    active.ended = true;
    showEnd(result);
  }

  function openGame(spec, mode = "intro") {
    closeModal();
    if (active && active.game) {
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
    const gameActions = el("div", "hmg-game-actions");
    gameActions.hidden = true;
    const undoBtn = btn("hmg-chip", t("player.undo"), "undo");
    undoBtn.hidden = true;
    const restartBtn = btn("hmg-chip", t("player.restart"), "restart");
    const recordsBtn = btn("hmg-chip", t("player.records"), "records");
    gameActions.append(undoBtn, restartBtn, recordsBtn);
    actions.appendChild(gameActions);
    const trBtn = translateButton();
    if (trBtn) actions.appendChild(trBtn);
    header.append(back, title, actions);
    if (embedded) back.hidden = true;
    const body = el("div", "hmg-body");
    screen.append(header, body);
    root.appendChild(screen);
    active = { spec, game: null, undoBtn, persist, body, screen, gameActions, phase: "intro", ended: false };
    screen.addEventListener("click", (e) => {
      const target = e.target.closest("[data-action]");
      if (!target || !screen.contains(target)) return;
      const action = target.dataset.action;
      if (action === "back") goBack();
      else if (action === "restart") restartGame();
      else if (action === "undo") undoMove();
      else if (action === "records") openRecords();
      else if (action === "translate") void switchLanguage();
      else if (action === "start") startGame({ resume: false });
      else if (action === "continue") startGame({ resume: true });
      else if (action === "new-game") restartGame();
      else if (action === "to-games") goBack();
      else if (action === "keep-playing") {
        closeEnd();
        const keep = body.querySelector("[data-action='keep-going']");
        if (keep) keep.click();
      }
    });
    if (!embedded) telegram.showBack(goBack);
    if (mode === "resume" || mode === "new") startGame({ resume: mode === "resume" });
    else renderIntro();
  }

  const onVisibility = () => {
    if (!active || !active.game) return;
    if (document.hidden) {
      try { active.game.pause && active.game.pause("auto"); } catch { /* нет паузы */ }
      persist();
    } else {
      try { active.game.resume && active.game.resume(); } catch { /* нет продолжения */ }
    }
  };
  const onBlur = () => {
    if (!active || !active.game) return;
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

  if (initialGame) {
    const initialSpec = GAMES.find((g) => g.id === initialGame);
    if (initialSpec) openGame(initialSpec, "resume");
    else renderList();
  } else {
    renderList();
  }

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
      if (active && active.game) {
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
