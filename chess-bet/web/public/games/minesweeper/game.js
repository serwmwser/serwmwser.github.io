// Minesweeper: 9x9/10, 16x16/40, 30x16/99 (W x H), safe first click, iterative flood fill.
const LEVELS = {
  beginner: { w: 9, h: 9, mines: 10 },
  intermediate: { w: 16, h: 16, mines: 40 },
  expert: { w: 30, h: 16, mines: 99 },
};
const LEVEL_IDS = ["beginner", "intermediate", "expert"];
const LONG_PRESS_MS = 350;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function freshState(level = "beginner") {
  const lid = LEVELS[level] ? level : "beginner";
  const { w, h } = LEVELS[lid];
  return {
    v: 1, level: lid, w, h,
    cells: Array.from({ length: w * h }, () => ({ mine: false, revealed: false, flag: false, adj: 0 })),
    started: false, over: false, won: false, lost: false,
    elapsed: 0, flagMode: false, exploded: null,
  };
}

export function createMinesweeper() {
  let root = null, ctx = null, stage = null, wrap = null, boardEl = null;
  let cells = [];
  let statsMines = null, statsTime = null, statsBest = null, flagBtn = null;
  let levelWrap = null;
  let overlay = null, overlayTitle = null, overlayText = null, overlayRestart = null;
  let state = null;
  let timerId = null;
  let paused = false;
  let longPressTimer = null, suppressClickUntil = 0, touchStart = null;
  const t = (key, params) => ctx.i18n.t(key, params);

  function loadRecords() {
    const r = ctx.storage.loadRecords("minesweeper");
    const out = {};
    for (const id of LEVEL_IDS) out[id] = Number.isFinite(r[id]) && r[id] >= 0 ? Math.floor(r[id]) : null;
    return out;
  }

  function bestFor(level) {
    const v = loadRecords()[level];
    return v === null || v === undefined ? null : v;
  }

  function forNeighbors(idx, fn) {
    const x = idx % state.w, y = Math.floor(idx / state.w);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < state.w && ny < state.h) fn(ny * state.w + nx);
      }
    }
  }

  function placeMines(safeIdx) {
    const total = state.w * state.h;
    const excluded = new Set([safeIdx]);
    forNeighbors(safeIdx, (n) => excluded.add(n));
    let candidates = [];
    for (let i = 0; i < total; i++) if (!excluded.has(i)) candidates.push(i);
    if (candidates.length < LEVELS[state.level].mines) {
      candidates = [];
      for (let i = 0; i < total; i++) if (i !== safeIdx) candidates.push(i);
    }
    // Fisher-Yates partial shuffle: first `mines` entries become mines.
    const need = LEVELS[state.level].mines;
    for (let k = 0; k < need && k < candidates.length; k++) {
      const j = k + Math.floor(Math.random() * (candidates.length - k));
      [candidates[k], candidates[j]] = [candidates[j], candidates[k]];
      state.cells[candidates[k]].mine = true;
    }
    for (let i = 0; i < total; i++) {
      if (state.cells[i].mine) continue;
      let adj = 0;
      forNeighbors(i, (n) => { if (state.cells[n].mine) adj++; });
      state.cells[i].adj = adj;
    }
  }

  // Iterative flood fill. Returns true when a mine is opened.
  function revealFrom(start) {
    const stack = [start];
    while (stack.length) {
      const i = stack.pop();
      const c = state.cells[i];
      if (!c || c.revealed || c.flag) continue;
      c.revealed = true;
      if (c.mine) { state.exploded = i; return true; }
      if (c.adj === 0) {
        forNeighbors(i, (n) => {
          const nc = state.cells[n];
          if (!nc.revealed && !nc.flag && !nc.mine) stack.push(n);
        });
      }
    }
    return false;
  }

  function countRevealed() {
    let n = 0;
    for (const c of state.cells) if (c.revealed) n++;
    return n;
  }

  function countFlags() {
    let n = 0;
    for (const c of state.cells) if (c.flag) n++;
    return n;
  }

  function stopTimer() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    if (timerId !== null || !state || !state.started || state.over || state.won || state.lost || paused) return;
    timerId = setInterval(() => {
      if (!state || paused || state.over || !state.started) return;
      state.elapsed += 1;
      renderStats();
    }, 1000);
  }

  function saveBest() {
    const prev = bestFor(state.level);
    if (prev === null || state.elapsed < prev) {
      const rec = loadRecords();
      rec[state.level] = state.elapsed;
      ctx.storage.saveRecords("minesweeper", rec);
    }
  }

  function showOverlay(kind) {
    if (!overlay) return;
    if (!kind) { overlay.hidden = true; return; }
    overlay.hidden = false;
    overlayTitle.textContent = kind === "win" ? t("minesweeper.win") : t("minesweeper.lost");
    const best = bestFor(state.level);
    overlayText.textContent = kind === "win"
      ? `${t("minesweeper.time")}: ${formatTime(state.elapsed)} · ${t("minesweeper.best")}: ${best === null ? "—" : formatTime(best)}`
      : t("minesweeper.lostText");
    overlayRestart.textContent = t("minesweeper.restart");
  }

  function finishAction(hitMine) {
    if (hitMine) {
      state.over = true;
      state.lost = true;
      state.won = false;
      stopTimer();
      ctx.clearSave();
      render();
      showOverlay("lost");
      if (ctx.finish) ctx.finish({ outcome: "lose", title: t("minesweeper.lost"), text: t("minesweeper.lostText") });
      return;
    }
    if (countRevealed() === state.w * state.h - LEVELS[state.level].mines) {
      state.over = true;
      state.won = true;
      state.lost = false;
      stopTimer();
      saveBest();
      ctx.clearSave();
      render();
      showOverlay("win");
      const best = bestFor(state.level);
      if (ctx.finish) ctx.finish({
        outcome: "win",
        title: t("minesweeper.win"),
        text: `${t("minesweeper.time")}: ${formatTime(state.elapsed)} · ${t("minesweeper.best")}: ${best === null ? "—" : formatTime(best)}`,
      });
      return;
    }
    render();
    ctx.save();
    ctx.sync();
  }

  function primary(idx) {
    if (!state || state.over) return;
    const c = state.cells[idx];
    if (!c || c.flag) return;
    if (c.revealed) { chord(idx); return; }
    if (!state.started) {
      state.started = true;
      state.elapsed = 0;
      placeMines(idx);
      startTimer();
    }
    const hit = revealFrom(idx);
    finishAction(hit);
  }

  function chord(idx) {
    const c = state.cells[idx];
    if (!c || !c.revealed || c.adj === 0 || state.over) return;
    let flags = 0;
    forNeighbors(idx, (n) => { if (state.cells[n].flag) flags++; });
    if (flags !== c.adj) return;
    let hit = false;
    forNeighbors(idx, (n) => {
      const nc = state.cells[n];
      if (!hit && !nc.flag && !nc.revealed) {
        if (revealFrom(n)) hit = true;
      }
    });
    finishAction(hit);
  }

  function toggleFlag(idx) {
    if (!state || state.over) return;
    const c = state.cells[idx];
    if (!c || c.revealed) return;
    c.flag = !c.flag;
    render();
    ctx.save();
    ctx.sync();
  }

  function renderStats() {
    if (!state) return;
    if (statsMines) statsMines.textContent = String(Math.max(0, LEVELS[state.level].mines - countFlags()));
    if (statsTime) statsTime.textContent = formatTime(state.elapsed);
    if (statsBest) {
      const b = bestFor(state.level);
      statsBest.textContent = b === null ? "—" : formatTime(b);
    }
  }

  function renderControls() {
    if (!state) return;
    if (levelWrap) {
      for (const b of levelWrap.querySelectorAll("button")) {
        const on = b.dataset.value === state.level;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      }
    }
    if (flagBtn) {
      flagBtn.classList.toggle("is-active", state.flagMode);
      flagBtn.setAttribute("aria-pressed", state.flagMode ? "true" : "false");
    }
  }

  function cellLabel(c, idx) {
    const pos = `${Math.floor(idx / state.w) + 1}×${(idx % state.w) + 1}`;
    if (c.revealed) {
      if (c.mine) return `${pos}: ${t("minesweeper.mine")}`;
      return c.adj ? `${pos}: ${c.adj}` : `${pos}: ${t("minesweeper.empty")}`;
    }
    if (c.flag) return `${pos}: ${t("minesweeper.flag")}`;
    return `${pos}: ${t("minesweeper.hidden")}`;
  }

  function render() {
    if (!root || !state) return;
    renderStats();
    renderControls();
    const lost = state.lost;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const c = state.cells[i];
      let text = "";
      let cls = "hmg-ms-cell";
      let mineShown = false;
      let flagShown = false;
      let wrongShown = false;
      if (c.revealed) {
        cls += " is-revealed";
        if (c.mine) { cls += " is-mine"; text = "✹"; mineShown = true; }
        else if (c.adj > 0) { cls += ` n${c.adj}`; text = String(c.adj); }
      } else if (c.flag) {
        cls += " is-flag"; text = "⚑"; flagShown = true;
      }
      if (lost) {
        if (c.mine && !c.revealed && !c.flag) { cls += " is-mine is-revealed-loss"; text = "✹"; mineShown = true; }
        if (!c.mine && c.flag) { cls += " is-wrong"; flagShown = false; wrongShown = true; text = "✕"; }
        if (c.mine && c.flag) { cls += " is-mine-flag"; }
        if (state.exploded === i) { cls += " is-exploded"; text = "✷"; }
      }
      if (state.won && c.mine && !c.revealed && !c.flag) { cls += " is-flag"; text = "⚑"; flagShown = true; }
      cell.className = cls;
      cell.textContent = text;
      cell.dataset.index = String(i);
      cell.setAttribute("aria-label", cellLabel(c, i));
      cell.dataset.mine = mineShown ? "1" : "0";
      cell.dataset.flag = flagShown ? "1" : "0";
      cell.dataset.wrong = wrongShown ? "1" : "0";
    }
  }

  function buildBoard() {
    if (!boardEl || !state) return;
    boardEl.textContent = "";
    boardEl.style.setProperty("--ms-cols", String(state.w));
    boardEl.setAttribute("aria-label", `${t("minesweeper.boardLabel")} ${state.w}×${state.h}`);
    cells = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < state.cells.length; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hmg-ms-cell";
      frag.appendChild(b);
      cells.push(b);
    }
    boardEl.appendChild(frag);
  }

  function restart(level = state ? state.level : "beginner") {
    stopTimer();
    cancelLongPress();
    state = freshState(level);
    paused = false;
    ctx.clearSave();
    buildBoard();
    render();
    showOverlay(null);
    ctx.sync();
  }

  function setLevel(level) {
    if (!LEVELS[level] || (state && state.level === level)) return;
    restart(level);
  }

  function cancelLongPress() {
    if (longPressTimer !== null) { clearTimeout(longPressTimer); longPressTimer = null; }
  }

  function cellIndexFromEvent(e) {
    const target = e.target && e.target.closest ? e.target.closest(".hmg-ms-cell") : null;
    if (!target || !boardEl || !boardEl.contains(target)) return -1;
    const idx = Number(target.dataset.index);
    return Number.isInteger(idx) && idx >= 0 && idx < state.cells.length ? idx : -1;
  }

  function onBoardClick(e) {
    if (!state) return;
    if (Date.now() < suppressClickUntil) return;
    const idx = cellIndexFromEvent(e);
    if (idx < 0) return;
    if (state.flagMode) toggleFlag(idx);
    else primary(idx);
  }

  function onContextMenu(e) {
    if (!state) return;
    const idx = cellIndexFromEvent(e);
    if (idx < 0) return;
    e.preventDefault();
    if (Date.now() < suppressClickUntil) return;
    toggleFlag(idx);
  }

  function onTouchStart(e) {
    cancelLongPress();
    if (!e.touches || e.touches.length !== 1) { touchStart = null; return; }
    const idx = cellIndexFromEvent(e);
    if (idx < 0) { touchStart = null; return; }
    const p = e.touches[0];
    touchStart = { x: p.clientX, y: p.clientY, idx };
    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      if (!state || !touchStart) return;
      suppressClickUntil = Date.now() + 600;
      toggleFlag(touchStart.idx);
      touchStart = null;
    }, LONG_PRESS_MS);
  }

  function onTouchMove(e) {
    if (!touchStart || !longPressTimer || !e.touches || !e.touches.length) return;
    const p = e.touches[0];
    if (Math.abs(p.clientX - touchStart.x) > 10 || Math.abs(p.clientY - touchStart.y) > 10) cancelLongPress();
  }

  function onTouchEnd() {
    cancelLongPress();
    touchStart = null;
  }

  function onKeyDown(e) {
    if (e.key === "f" || e.key === "F" || e.code === "KeyF") {
      const target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (document.querySelector(".hmg-modal-backdrop")) return;
      if (state && !state.over) {
        state.flagMode = !state.flagMode;
        renderControls();
        ctx.save();
      }
    }
  }

  function onClick(e) {
    const target = e.target.closest("[data-action]");
    if (!target || !root.contains(target)) return;
    const action = target.dataset.action;
    if (action === "level") setLevel(target.dataset.value);
    else if (action === "flag-mode") {
      if (!state || state.over) return;
      state.flagMode = !state.flagMode;
      renderControls();
      ctx.save();
    } else if (action === "restart-overlay") restart();
  }

  function mkOverlay() {
    overlay = document.createElement("div");
    overlay.className = "hmg-overlay";
    overlay.hidden = true;
    const card = document.createElement("div");
    card.className = "hmg-overlay-card";
    overlayTitle = document.createElement("h4"); overlayTitle.className = "hmg-overlay-title";
    overlayText = document.createElement("p"); overlayText.className = "hmg-overlay-text";
    const acts = document.createElement("div"); acts.className = "hmg-overlay-actions";
    overlayRestart = document.createElement("button"); overlayRestart.type = "button"; overlayRestart.className = "hmg-btn hmg-btn-primary"; overlayRestart.dataset.action = "restart-overlay";
    acts.appendChild(overlayRestart);
    card.append(overlayTitle, overlayText, acts);
    overlay.appendChild(card);
    return overlay;
  }

  return {
    init(container, context) {
      ctx = context;
      root = document.createElement("div");
      root.className = "hmg-ms";

      const stats = document.createElement("div");
      stats.className = "hmg-stats";
      const mkStat = (label) => {
        const s = document.createElement("div"); s.className = "hmg-stat";
        const l = document.createElement("span"); l.textContent = label;
        const v = document.createElement("strong"); v.textContent = "0";
        s.append(l, v); stats.appendChild(s); return v;
      };
      statsMines = mkStat(t("minesweeper.mines"));
      statsTime = mkStat(t("minesweeper.time"));
      statsBest = mkStat(t("minesweeper.best"));

      const controls = document.createElement("div");
      controls.className = "hmg-controls";
      const levelField = document.createElement("div");
      levelField.className = "hmg-field";
      const levelLabel = document.createElement("span");
      levelLabel.className = "hmg-label";
      levelLabel.textContent = t("minesweeper.level");
      levelWrap = document.createElement("div");
      levelWrap.className = "hmg-seg";
      levelWrap.setAttribute("role", "group");
      levelWrap.setAttribute("aria-label", t("minesweeper.level"));
      for (const id of LEVEL_IDS) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.action = "level";
        b.dataset.value = id;
        b.textContent = t(`minesweeper.${id}`);
        b.setAttribute("aria-pressed", "false");
        levelWrap.appendChild(b);
      }
      levelField.append(levelLabel, levelWrap);
      flagBtn = document.createElement("button");
      flagBtn.type = "button";
      flagBtn.className = "hmg-btn hmg-ms-flag-btn";
      flagBtn.dataset.action = "flag-mode";
      flagBtn.textContent = `⚑ ${t("minesweeper.flagMode")}`;
      flagBtn.setAttribute("aria-pressed", "false");
      controls.append(levelField, flagBtn);

      stage = document.createElement("div");
      stage.className = "hmg-ms-stage";
      wrap = document.createElement("div");
      wrap.className = "hmg-ms-board-wrap";
      boardEl = document.createElement("div");
      boardEl.className = "hmg-ms-board";
      boardEl.setAttribute("role", "grid");
      boardEl.addEventListener("click", onBoardClick);
      boardEl.addEventListener("contextmenu", onContextMenu);
      boardEl.addEventListener("touchstart", onTouchStart, { passive: true });
      boardEl.addEventListener("touchmove", onTouchMove, { passive: true });
      boardEl.addEventListener("touchend", onTouchEnd, { passive: true });
      boardEl.addEventListener("touchcancel", onTouchEnd, { passive: true });
      wrap.appendChild(boardEl);
      stage.append(wrap, mkOverlay());

      const hint = document.createElement("p");
      hint.className = "hmg-hint";
      hint.textContent = t("minesweeper.hint");

      root.append(stats, controls, stage, hint);
      container.appendChild(root);

      root.addEventListener("click", onClick);
      window.addEventListener("keydown", onKeyDown);

      state = freshState("beginner");
      paused = false;
      buildBoard();
      render();
      showOverlay(null);
    },
    destroy() {
      stopTimer();
      cancelLongPress();
      root && root.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKeyDown);
      if (boardEl) {
        boardEl.removeEventListener("click", onBoardClick);
        boardEl.removeEventListener("contextmenu", onContextMenu);
        boardEl.removeEventListener("touchstart", onTouchStart);
        boardEl.removeEventListener("touchmove", onTouchMove);
        boardEl.removeEventListener("touchend", onTouchEnd);
        boardEl.removeEventListener("touchcancel", onTouchEnd);
      }
      if (root) root.remove();
      root = null; ctx = null; state = null; cells = []; boardEl = null; touchStart = null;
    },
    pause() {
      paused = true;
      stopTimer();
      cancelLongPress();
    },
    resume() {
      if (!state) return;
      paused = false;
      if (state.started && !state.over) startTimer();
    },
    onVisible() { this.resume(); },
    onFocus() { this.resume(); },
    restart,
    saveState() {
      if (!state) return null;
      return JSON.stringify(state);
    },
    loadState(raw) {
      let d = null;
      try { d = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { d = null; }
      const def = d && LEVELS[d.level];
      const cellsOk = d && Array.isArray(d.cells) && def && d.cells.length === def.w * def.h
        && d.cells.every((c) => c && typeof c === "object" && typeof c.mine === "boolean" && typeof c.revealed === "boolean"
          && typeof c.flag === "boolean" && Number.isInteger(c.adj) && c.adj >= 0 && c.adj <= 8);
      const ok = d && typeof d === "object" && def && cellsOk
        && Number.isFinite(d.elapsed) && d.elapsed >= 0
        && (d.exploded === null || d.exploded === undefined || (Number.isInteger(d.exploded) && d.exploded >= 0 && d.exploded < def.w * def.h));
      stopTimer();
      cancelLongPress();
      if (!ok) {
        state = freshState("beginner");
        paused = false;
        if (ctx) ctx.clearSave();
        buildBoard();
        render();
        showOverlay(null);
        return;
      }
      state = {
        v: 1, level: d.level, w: def.w, h: def.h,
        cells: d.cells.map((c) => ({ mine: c.mine, revealed: c.revealed, flag: c.flag, adj: c.adj })),
        started: d.started === true,
        over: d.over === true,
        won: d.won === true,
        lost: d.lost === true,
        elapsed: Math.floor(d.elapsed),
        flagMode: d.flagMode === true,
        exploded: Number.isInteger(d.exploded) ? d.exploded : null,
      };
      paused = false;
      buildBoard();
      render();
      if (state.over) showOverlay(state.won ? "win" : "lost");
      else { showOverlay(null); if (state.started) startTimer(); }
      ctx.sync();
    },
    recordRows() {
      const rec = loadRecords();
      return LEVEL_IDS.map((id) => ({
        label: t(`minesweeper.${id}`),
        value: rec[id] === null ? "—" : formatTime(rec[id]),
      }));
    },
  };
}
