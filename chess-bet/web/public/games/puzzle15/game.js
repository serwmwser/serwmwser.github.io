// 15-puzzle (3x3, 4x4, 5x5): solvable shuffles, tile tap, arrows/WASD, swipes.
const SIZES = [3, 4, 5];
const DEFAULT_SIZE = 4;
const SWIPE_MIN = 24;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function solvedTiles(n) {
  const arr = [];
  for (let i = 0; i < n * n; i++) arr.push(i);
  return arr;
}

function isSolved(tiles) {
  for (let i = 0; i < tiles.length - 1; i++) if (tiles[i] !== i + 1) return false;
  return tiles[tiles.length - 1] === 0;
}

function freshState(size = DEFAULT_SIZE) {
  const n = SIZES.includes(Number(size)) ? Number(size) : DEFAULT_SIZE;
  return { v: 1, size: n, tiles: solvedTiles(n), moves: 0, elapsed: 0, started: false, won: false };
}

// Legal random moves from the solved state guarantee solvability.
function shuffleTiles(tiles, n) {
  let blank = tiles.indexOf(0);
  let lastSwap = -1;
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const steps = 100 * n;
  for (let s = 0; s < steps; s++) {
    const br = Math.floor(blank / n), bc = blank % n;
    const options = [];
    for (const [dr, dc] of dirs) {
      const r = br + dr, c = bc + dc;
      if (r >= 0 && r < n && c >= 0 && c < n) {
        const idx = r * n + c;
        if (idx !== lastSwap) options.push(idx);
      }
    }
    const pick = options.length ? options[Math.floor(Math.random() * options.length)] : blank;
    if (pick === blank) continue;
    tiles[blank] = tiles[pick];
    tiles[pick] = 0;
    lastSwap = blank;
    blank = pick;
  }
  if (isSolved(tiles)) {
    const br = Math.floor(blank / n), bc = blank % n;
    const idx = br > 0 ? blank - n : blank + 1;
    tiles[blank] = tiles[idx];
    tiles[idx] = 0;
  }
  return tiles;
}

export function createPuzzle15() {
  let root = null, ctx = null, boardEl = null, innerEl = null;
  let statsMoves = null, statsTime = null, statsBest = null;
  let sizeWrap = null;
  let overlay = null, overlayTitle = null, overlayText = null, overlayRestart = null;
  let tileEls = new Map();
  let state = null;
  let timerId = null;
  let paused = false;
  let touchStart = null;
  let suppressClickUntil = 0;
  const t = (key, params) => ctx.i18n.t(key, params);

  function loadRecords() {
    const raw = ctx.storage.loadRecords("puzzle15");
    const out = {};
    for (const n of SIZES) {
      const r = raw[String(n)] || raw[n];
      out[n] = r && Number.isFinite(r.time) && r.time >= 0 && Number.isInteger(r.moves) && r.moves >= 0
        ? { time: Math.floor(r.time), moves: r.moves }
        : null;
    }
    return out;
  }

  function bestFor(n) {
    const r = loadRecords()[n];
    return r ? r.time : null;
  }

  function stopTimer() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    if (timerId !== null || !state || !state.started || state.won || paused) return;
    timerId = setInterval(() => {
      if (!state || paused || state.won || !state.started) return;
      state.elapsed += 1;
      renderStats();
    }, 1000);
  }

  function saveBest() {
    const prev = loadRecords()[state.size];
    if (!prev || state.elapsed < prev.time || (state.elapsed === prev.time && state.moves < prev.moves)) {
      const rec = loadRecords();
      rec[state.size] = { time: state.elapsed, moves: state.moves };
      ctx.storage.saveRecords("puzzle15", rec);
    }
  }

  function showOverlay(kind) {
    if (!overlay) return;
    if (!kind) { overlay.hidden = true; return; }
    overlay.hidden = false;
    overlayTitle.textContent = t("puzzle15.win");
    const best = bestFor(state.size);
    overlayText.textContent = `${t("puzzle15.time")}: ${formatTime(state.elapsed)} · ${t("puzzle15.moves")}: ${state.moves} · ${t("puzzle15.best")}: ${best === null ? "—" : formatTime(best)}`;
    overlayRestart.textContent = t("puzzle15.newGame");
  }

  function renderStats() {
    if (!state) return;
    if (statsMoves) statsMoves.textContent = String(state.moves);
    if (statsTime) statsTime.textContent = formatTime(state.elapsed);
    if (statsBest) {
      const b = bestFor(state.size);
      statsBest.textContent = b === null ? "—" : formatTime(b);
    }
  }

  function renderControls() {
    if (!state || !sizeWrap) return;
    for (const b of sizeWrap.querySelectorAll("button")) {
      const on = Number(b.dataset.value) === state.size;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function render() {
    if (!state || !boardEl) return;
    boardEl.style.setProperty("--n", String(state.size));
    boardEl.classList.toggle("is-won", state.won);
    renderStats();
    renderControls();
    for (let i = 0; i < state.tiles.length; i++) {
      const value = state.tiles[i];
      if (!value) continue;
      const btn = tileEls.get(value);
      if (!btn) continue;
      const row = Math.floor(i / state.size), col = i % state.size;
      btn.style.setProperty("--row", String(row));
      btn.style.setProperty("--col", String(col));
      btn.dataset.index = String(i);
      btn.textContent = String(value);
      btn.setAttribute("aria-label", `${t("puzzle15.tile")} ${value}`);
    }
  }

  function buildBoard() {
    if (!boardEl || !state) return;
    boardEl.textContent = "";
    tileEls = new Map();
    innerEl = document.createElement("div");
    innerEl.className = "hmg-p15-inner";
    const frag = document.createDocumentFragment();
    for (let value = 1; value < state.size * state.size; value++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hmg-p15-tile";
      b.dataset.value = String(value);
      frag.appendChild(b);
      tileEls.set(value, b);
    }
    innerEl.appendChild(frag);
    boardEl.appendChild(innerEl);
    render();
  }

  function restart(size = state ? state.size : DEFAULT_SIZE) {
    stopTimer();
    const n = SIZES.includes(Number(size)) ? Number(size) : DEFAULT_SIZE;
    state = freshState(n);
    state.tiles = shuffleTiles(state.tiles, n);
    paused = false;
    ctx.clearSave();
    buildBoard();
    showOverlay(null);
    ctx.sync();
  }

  function setSize(size) {
    const n = Number(size);
    if (!SIZES.includes(n) || (state && state.size === n)) return;
    restart(n);
  }

  function moveTileAt(idx) {
    if (!state || state.won) return;
    const n = state.size;
    const blank = state.tiles.indexOf(0);
    const br = Math.floor(blank / n), bc = blank % n;
    const r = Math.floor(idx / n), c = idx % n;
    if (Math.abs(r - br) + Math.abs(c - bc) !== 1) return;
    if (!state.started) {
      state.started = true;
      state.elapsed = 0;
      startTimer();
    }
    state.tiles[blank] = state.tiles[idx];
    state.tiles[idx] = 0;
    state.moves += 1;
    if (isSolved(state.tiles)) {
      state.won = true;
      stopTimer();
      saveBest();
      ctx.clearSave();
      render();
      showOverlay("win");
      const best = bestFor(state.size);
      if (ctx.finish) ctx.finish({
        outcome: "win",
        title: t("puzzle15.win"),
        text: `${t("puzzle15.time")}: ${formatTime(state.elapsed)} · ${t("puzzle15.moves")}: ${state.moves} · ${t("puzzle15.best")}: ${best === null ? "—" : formatTime(best)}`,
      });
      return;
    }
    render();
    ctx.save();
    ctx.sync();
  }

  // Pressed direction: the adjacent tile slides into the blank in that direction.
  function moveDir(dir) {
    if (!state || state.won) return;
    const n = state.size;
    const blank = state.tiles.indexOf(0);
    const br = Math.floor(blank / n), bc = blank % n;
    const vec = { left: [0, 1], right: [0, -1], up: [1, 0], down: [-1, 0] }[dir];
    if (!vec) return;
    const r = br + vec[0], c = bc + vec[1];
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    moveTileAt(r * n + c);
  }

  function onClick(e) {
    if (Date.now() < suppressClickUntil) return;
    const target = e.target.closest("[data-action], .hmg-p15-tile");
    if (!target || !root.contains(target)) return;
    if (target.classList.contains("hmg-p15-tile")) {
      moveTileAt(Number(target.dataset.index));
      return;
    }
    const action = target.dataset.action;
    if (action === "size") setSize(target.dataset.value);
    else if (action === "restart-overlay") restart();
  }

  function onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
    if (document.querySelector(".hmg-modal-backdrop")) return;
    const map = {
      ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
      a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down",
    };
    const dir = map[e.key] || ({ KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down" })[e.code];
    if (!dir) return;
    e.preventDefault();
    moveDir(dir);
  }

  function onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) { touchStart = null; return; }
    const p = e.touches[0];
    touchStart = { x: p.clientX, y: p.clientY };
  }

  function onTouchEnd(e) {
    if (!touchStart || !e.changedTouches || !e.changedTouches.length) { touchStart = null; return; }
    const p = e.changedTouches[0];
    const dx = p.clientX - touchStart.x, dy = p.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    suppressClickUntil = Date.now() + 400;
    if (Math.abs(dx) >= Math.abs(dy)) moveDir(dx < 0 ? "left" : "right");
    else moveDir(dy < 0 ? "up" : "down");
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
      root.className = "hmg-p15";

      const stats = document.createElement("div");
      stats.className = "hmg-stats";
      const mkStat = (label) => {
        const s = document.createElement("div"); s.className = "hmg-stat";
        const l = document.createElement("span"); l.textContent = label;
        const v = document.createElement("strong"); v.textContent = "0";
        s.append(l, v); stats.appendChild(s); return v;
      };
      statsMoves = mkStat(t("puzzle15.moves"));
      statsTime = mkStat(t("puzzle15.time"));
      statsBest = mkStat(t("puzzle15.best"));

      const controls = document.createElement("div");
      controls.className = "hmg-controls";
      const field = document.createElement("div");
      field.className = "hmg-field";
      const label = document.createElement("span");
      label.className = "hmg-label";
      label.textContent = t("puzzle15.size");
      sizeWrap = document.createElement("div");
      sizeWrap.className = "hmg-seg";
      sizeWrap.setAttribute("role", "group");
      sizeWrap.setAttribute("aria-label", t("puzzle15.size"));
      for (const n of SIZES) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.action = "size";
        b.dataset.value = String(n);
        b.textContent = `${n}×${n}`;
        b.setAttribute("aria-pressed", "false");
        sizeWrap.appendChild(b);
      }
      field.append(label, sizeWrap);
      controls.appendChild(field);

      const stage = document.createElement("div");
      stage.className = "hmg-p15-stage";
      boardEl = document.createElement("div");
      boardEl.className = "hmg-p15-board";
      boardEl.setAttribute("aria-label", t("puzzle15.boardLabel"));
      boardEl.addEventListener("touchstart", onTouchStart, { passive: true });
      boardEl.addEventListener("touchend", onTouchEnd, { passive: true });
      boardEl.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
      stage.append(boardEl, mkOverlay());

      const hint = document.createElement("p");
      hint.className = "hmg-hint";
      hint.textContent = t("puzzle15.hint");

      root.append(stats, controls, stage, hint);
      container.appendChild(root);

      root.addEventListener("click", onClick);
      window.addEventListener("keydown", onKeyDown);

      state = freshState(DEFAULT_SIZE);
      state.tiles = shuffleTiles(state.tiles, state.size);
      paused = false;
      buildBoard();
      showOverlay(null);
    },
    destroy() {
      stopTimer();
      root && root.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKeyDown);
      if (boardEl) {
        boardEl.removeEventListener("touchstart", onTouchStart);
        boardEl.removeEventListener("touchend", onTouchEnd);
      }
      if (root) root.remove();
      root = null; ctx = null; state = null; boardEl = null; innerEl = null; tileEls = new Map(); touchStart = null;
    },
    pause() {
      paused = true;
      stopTimer();
    },
    resume() {
      if (!state) return;
      paused = false;
      if (state.started && !state.won) startTimer();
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
      const n = d && Number(d.size);
      let permOk = false;
      if (d && SIZES.includes(n) && Array.isArray(d.tiles) && d.tiles.length === n * n) {
        const seen = new Set(d.tiles);
        permOk = seen.size === n * n;
        for (let i = 0; i < n * n && permOk; i++) if (!Number.isInteger(d.tiles[i]) || d.tiles[i] < 0 || d.tiles[i] >= n * n) permOk = false;
      }
      const ok = d && typeof d === "object" && SIZES.includes(n) && permOk
        && Number.isInteger(d.moves) && d.moves >= 0
        && Number.isFinite(d.elapsed) && d.elapsed >= 0;
      stopTimer();
      if (!ok) {
        state = freshState(DEFAULT_SIZE);
        state.tiles = shuffleTiles(state.tiles, state.size);
        paused = false;
        if (ctx) ctx.clearSave();
        buildBoard();
        showOverlay(null);
        return;
      }
      state = {
        v: 1, size: n, tiles: d.tiles.slice(),
        moves: d.moves, elapsed: Math.floor(d.elapsed),
        started: d.started === true, won: d.won === true,
      };
      paused = false;
      buildBoard();
      if (state.won) showOverlay("win");
      else { showOverlay(null); if (state.started) startTimer(); }
      ctx.sync();
    },
    recordRows() {
      const rec = loadRecords();
      return SIZES.map((n) => ({
        label: `${n}×${n}`,
        value: rec[n] ? `${formatTime(rec[n].time)} · ${rec[n].moves}` : "—",
      }));
    },
  };
}
