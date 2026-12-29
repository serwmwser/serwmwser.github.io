// 2048: classic 4x4, one-step undo, best score, continue after 2048.
const SIZE = 4;
const KEY_DIR = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  a: "left", d: "right", w: "up", s: "down",
  KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down",
  ф: "left", в: "right", ц: "up", ы: "down",
};

function collapse(line) {
  const vals = line.filter((v) => v !== 0);
  const out = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
      const merged = vals[i] * 2;
      out.push(merged);
      gained += merged;
      i += 1;
    } else {
      out.push(vals[i]);
    }
  }
  while (out.length < SIZE) out.push(0);
  return { out, gained };
}

function hasMoves(board) {
  for (let i = 0; i < board.length; i++) {
    if (!board[i]) return true;
    const x = i % SIZE, y = Math.floor(i / SIZE);
    if (x + 1 < SIZE && board[i] === board[i + 1]) return true;
    if (y + 1 < SIZE && board[i] === board[i + SIZE]) return true;
  }
  return false;
}

function isPowerOfTwo(v) { return Number.isInteger(v) && v >= 2 && (v & (v - 1)) === 0; }

function validBoard(b) {
  return Array.isArray(b) && b.length === 16 && b.every((v) => v === 0 || (isPowerOfTwo(v) && v <= 131072)) && b.some(Boolean);
}

function addRandomTile(board) {
  const empty = [];
  for (let i = 0; i < board.length; i++) if (!board[i]) empty.push(i);
  if (!empty.length) return -1;
  const idx = empty[Math.floor(Math.random() * empty.length)];
  board[idx] = Math.random() < 0.9 ? 2 : 4;
  return idx;
}

function freshState() {
  const board = Array(16).fill(0);
  addRandomTile(board);
  addRandomTile(board);
  return { v: 1, board, score: 0, won: false, continueAfterWin: false, over: false, prev: null };
}

export function createG2048() {
  let root = null, ctx = null, stage = null, boardEl = null;
  let scoreEl = null, bestEl = null, overlay = null, overlayTitle = null, overlayText = null, overlayStats = null;
  let overlayBtn = null, overlayRestart = null;
  let cells = [];
  let state = null;
  let best = 0;
  let paused = false;
  let touch = null;
  const t = (key, params) => ctx.i18n.t(key, params);

  function loadBest() {
    const r = ctx.storage.loadRecords("g2048");
    const v = Number.isFinite(r.best) && r.best > 0 ? Math.floor(r.best) : 0;
    return v;
  }

  function updateBest() {
    if (state.score > best) {
      best = state.score;
      ctx.storage.saveRecords("g2048", { ...ctx.storage.loadRecords("g2048"), best });
    }
  }

  function applyDirection(dir) {
    if (!state || paused || state.over) return;
    if (state.won && !state.continueAfterWin) return;
    const before = state.board.slice();
    const next = before.slice();
    let gained = 0;
    for (let n = 0; n < SIZE; n++) {
      const line = [];
      for (let k = 0; k < SIZE; k++) {
        let idx;
        if (dir === "left") idx = n * SIZE + k;
        else if (dir === "right") idx = n * SIZE + (SIZE - 1 - k);
        else if (dir === "up") idx = k * SIZE + n;
        else idx = (SIZE - 1 - k) * SIZE + n;
        line.push(idx);
      }
      const { out, gained: g } = collapse(line.map((i) => before[i]));
      gained += g;
      for (let k = 0; k < SIZE; k++) next[line[k]] = out[k];
    }
    if (next.every((v, i) => v === before[i])) return;

    state.prev = {
      board: before, score: state.score, won: state.won,
      continueAfterWin: state.continueAfterWin, over: state.over,
    };
    state.board = next;
    state.score += gained;
    addRandomTile(state.board);
    if (!state.won && state.board.includes(2048)) {
      state.won = true;
      state.continueAfterWin = false;
    }
    if (!hasMoves(state.board)) state.over = true;
    updateBest();
    render(new Set(state.board.map((v, i) => (v && v !== before[i] ? i : -1)).filter((i) => i >= 0)));
    ctx.save();
    ctx.sync();
  }

  function undo() {
    if (!state || !state.prev) return;
    const p = state.prev;
    state = {
      ...state,
      board: p.board.slice(), score: p.score, won: p.won,
      continueAfterWin: p.continueAfterWin, over: p.over, prev: null,
    };
    render();
    ctx.save();
    ctx.sync();
  }

  function canUndo() { return !!(state && state.prev); }

  function restart() {
    state = freshState();
    paused = false;
    render();
    ctx.clearSave();
    if (ctx) { ctx.save(); ctx.sync(); }
  }

  function setOverlay(show, kind) {
    if (!show) { overlay.hidden = true; return; }
    overlay.hidden = false;
    overlayTitle.textContent = kind === "win" ? t("g2048.win") : t("g2048.over");
    overlayText.textContent = kind === "win" ? t("g2048.winText") : t("g2048.overText");
    overlayStats.textContent = `${t("g2048.score")}: ${state.score} · ${t("g2048.best")}: ${best}`;
    overlayBtn.hidden = kind !== "win";
    overlayBtn.textContent = t("g2048.keepGoing");
    overlayRestart.textContent = t("g2048.restart");
    if (ctx && ctx.finish) {
      ctx.finish({
        outcome: kind === "win" ? "win" : "lose",
        title: overlayTitle.textContent,
        text: overlayStats.textContent,
        keepPlaying: kind === "win",
        keepLabel: t("g2048.keepGoing"),
      });
    }
  }

  function render(pops = null) {
    if (!root || !state) return;
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(best);
    for (let i = 0; i < 16; i++) {
      const v = state.board[i];
      const cell = cells[i];
      cell.textContent = v ? String(v) : "";
      cell.dataset.value = String(v);
      cell.className = `hmg-2048-cell${v ? ` is-filled v-${v}` : ""}`;
      if (pops && pops.has(i) && v) {
        void cell.offsetWidth;
        cell.classList.add("is-pop");
      }
    }
    if (state.won && !state.continueAfterWin) setOverlay(true, "win");
    else if (state.over) setOverlay(true, "over");
    else setOverlay(false);
  }

  function onKey(e) {
    if (!state || paused) return;
    const target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
    if (document.querySelector(".hmg-modal-backdrop")) return;
    const dir = KEY_DIR[e.key] || KEY_DIR[e.code];
    if (!dir) return;
    e.preventDefault();
    applyDirection(dir);
  }

  function onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) { touch = null; return; }
    const p = e.touches[0];
    touch = { x: p.clientX, y: p.clientY };
  }
  function onTouchMove(e) {
    if (touch && e.cancelable) e.preventDefault();
  }
  function onTouchEnd(e) {
    if (!touch || !e.changedTouches || !e.changedTouches.length) { touch = null; return; }
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x;
    const dy = p.clientY - touch.y;
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) applyDirection(dx > 0 ? "right" : "left");
    else applyDirection(dy > 0 ? "down" : "up");
  }
  function onTouchCancel() { touch = null; }

  function onClick(e) {
    const target = e.target.closest("[data-action]");
    if (!target || !root.contains(target)) return;
    if (target.dataset.action === "keep-going") {
      if (!state) return;
      state.continueAfterWin = true;
      render();
      ctx.save();
      ctx.sync();
    } else if (target.dataset.action === "restart-overlay") {
      restart();
    }
  }

  return {
    init(container, context) {
      ctx = context;
      best = loadBest();
      root = document.createElement("div");
      root.className = "hmg-2048";
      const stats = document.createElement("div");
      stats.className = "hmg-stats";
      const mkStat = (label) => {
        const s = document.createElement("div"); s.className = "hmg-stat";
        const l = document.createElement("span"); l.textContent = label;
        const v = document.createElement("strong"); v.textContent = "0";
        s.append(l, v); stats.appendChild(s); return v;
      };
      scoreEl = mkStat(t("g2048.score"));
      bestEl = mkStat(t("g2048.best"));
      stage = document.createElement("div");
      stage.className = "hmg-stage hmg-2048-stage";
      boardEl = document.createElement("div");
      boardEl.className = "hmg-2048-board";
      boardEl.setAttribute("role", "application");
      boardEl.setAttribute("aria-label", t("g2048.boardLabel"));
      cells = [];
      for (let i = 0; i < 16; i++) {
        const c = document.createElement("div");
        c.className = "hmg-2048-cell";
        c.dataset.value = "0";
        boardEl.appendChild(c);
        cells.push(c);
      }
      overlay = document.createElement("div");
      overlay.className = "hmg-overlay";
      overlay.hidden = true;
      const card = document.createElement("div");
      card.className = "hmg-overlay-card";
      overlayTitle = document.createElement("h4"); overlayTitle.className = "hmg-overlay-title";
      overlayText = document.createElement("p"); overlayText.className = "hmg-overlay-text";
      overlayStats = document.createElement("p"); overlayStats.className = "hmg-overlay-text hmg-2048-overlay-stats";
      const acts = document.createElement("div"); acts.className = "hmg-overlay-actions";
      overlayBtn = document.createElement("button"); overlayBtn.type = "button"; overlayBtn.className = "hmg-btn hmg-btn-primary"; overlayBtn.dataset.action = "keep-going";
      overlayRestart = document.createElement("button"); overlayRestart.type = "button"; overlayRestart.className = "hmg-btn"; overlayRestart.dataset.action = "restart-overlay";
      acts.append(overlayBtn, overlayRestart);
      card.append(overlayTitle, overlayText, overlayStats, acts);
      overlay.appendChild(card);
      stage.append(boardEl, overlay);
      const hint = document.createElement("p");
      hint.className = "hmg-hint";
      hint.textContent = t("g2048.hint");
      root.append(stats, stage, hint);
      container.appendChild(root);

      root.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
      stage.addEventListener("touchstart", onTouchStart, { passive: true });
      stage.addEventListener("touchmove", onTouchMove, { passive: false });
      stage.addEventListener("touchend", onTouchEnd, { passive: true });
      stage.addEventListener("touchcancel", onTouchCancel, { passive: true });

      state = freshState();
      paused = false;
      render();
    },
    destroy() {
      root && root.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      if (stage) {
        stage.removeEventListener("touchstart", onTouchStart);
        stage.removeEventListener("touchmove", onTouchMove);
        stage.removeEventListener("touchend", onTouchEnd);
        stage.removeEventListener("touchcancel", onTouchCancel);
      }
      if (root) root.remove();
      root = null; ctx = null; state = null; cells = []; touch = null;
    },
    pause() { paused = true; },
    resume() { paused = false; },
    restart,
    undo,
    canUndo,
    saveState() { return state ? JSON.stringify(state) : null; },
    loadState(raw) {
      let d = null;
      try { d = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { d = null; }
      const prevOk = d && d.prev === null || (d && d.prev && validBoard(d.prev.board) && Number.isFinite(d.prev.score));
      const ok = d && typeof d === "object" && validBoard(d.board)
        && Number.isFinite(d.score) && d.score >= 0
        && prevOk;
      if (!ok) {
        state = freshState();
        paused = false;
        if (ctx) ctx.clearSave();
        render();
        return;
      }
      state = {
        v: 1,
        board: d.board.slice(),
        score: Math.floor(d.score),
        won: d.won === true,
        continueAfterWin: d.continueAfterWin === true,
        over: d.over === true || !hasMoves(d.board),
        prev: d.prev ? {
          board: d.prev.board.slice(), score: Math.max(0, Math.floor(d.prev.score)),
          won: d.prev.won === true, continueAfterWin: d.prev.continueAfterWin === true, over: d.prev.over === true,
        } : null,
      };
      if (state.won && state.continueAfterWin && !state.board.includes(2048) && state.score < 2048) state.won = false;
      paused = false;
      updateBest();
      render();
      ctx.sync();
    },
    recordRows() {
      best = Math.max(best, loadBest());
      return [{ label: t("g2048.best"), value: best ? String(best) : "—" }];
    },
  };
}
