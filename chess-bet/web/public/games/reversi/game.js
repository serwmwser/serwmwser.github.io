import { el, btn, stat } from "../core/helpers.js";

export const REVERSI_ID = "reversi";
const DARK = 1;
const LIGHT = -1;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const WEIGHTS = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

const fresh = (mode = "ai", level = "normal") => {
  const board = new Array(64).fill(0);
  board[27] = DARK;
  board[36] = DARK;
  board[28] = LIGHT;
  board[35] = LIGHT;
  return { v: 1, board, turn: DARK, mode, level, passed: 0, over: false, winner: 0, history: [] };
};

const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function flipsFor(board, idx, side) {
  if (board[idx] !== 0) return [];
  const r0 = Math.floor(idx / 8);
  const c0 = idx % 8;
  const out = [];
  for (const [dr, dc] of DIRS) {
    let r = r0 + dr;
    let c = c0 + dc;
    const line = [];
    while (inside(r, c) && board[r * 8 + c] === -side) {
      line.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (line.length && inside(r, c) && board[r * 8 + c] === side) out.push(...line);
  }
  return out;
}

function legal(board, side) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const flips = flipsFor(board, i, side);
    if (flips.length) out.push({ idx: i, flips });
  }
  return out;
}

const counts = (board) => {
  let dark = 0;
  let light = 0;
  for (const v of board) { if (v === DARK) dark++; else if (v === LIGHT) light++; }
  return { dark, light };
};

function stepCore(s, mv) {
  const board = s.board.slice();
  board[mv.idx] = s.turn;
  for (const f of mv.flips) board[f] = s.turn;
  let next = -s.turn;
  let passed = 0;
  let over = false;
  let winner = 0;
  if (!legal(board, next).length) {
    if (legal(board, s.turn).length) {
      next = s.turn;
      passed = -s.turn;
    } else {
      over = true;
      const { dark, light } = counts(board);
      winner = dark === light ? 0 : dark > light ? DARK : LIGHT;
    }
  }
  return { ...s, board, turn: next, passed, over, winner };
}

function evaluate(s) {
  let score = 0;
  let dark = 0;
  let light = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (p === LIGHT) { score += WEIGHTS[i]; light++; }
    else if (p === DARK) { score -= WEIGHTS[i]; dark++; }
  }
  score += (light - dark) * 2;
  score += (legal(s.board, LIGHT).length - legal(s.board, DARK).length) * 4;
  return score;
}

function search(s, depth, alpha, beta, deadline) {
  if (s.over) {
    const { dark, light } = counts(s.board);
    return (light - dark) * 1000;
  }
  if (depth <= 0 || performance.now() > deadline) return evaluate(s);
  const moves = legal(s.board, s.turn);
  if (!moves.length) return evaluate(s);
  const maxing = s.turn === LIGHT;
  let best = maxing ? -Infinity : Infinity;
  for (const mv of moves) {
    const val = search(stepCore(s, mv), depth - 1, alpha, beta, deadline);
    if (maxing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (alpha >= beta) break;
  }
  return best;
}

function chooseAiMove(s) {
  const moves = legal(s.board, LIGHT);
  if (!moves.length) return null;
  if (s.level === "easy") return moves[Math.floor(Math.random() * moves.length)];
  const depth = s.level === "hard" ? 3 : 2;
  const deadline = performance.now() + (s.level === "hard" ? 600 : 300);
  let best = moves[0];
  let bestVal = -Infinity;
  for (const mv of moves) {
    const val = search(stepCore(s, mv), depth - 1, -Infinity, Infinity, deadline) + Math.random() * 0.01;
    if (val > bestVal) { bestVal = val; best = mv; }
  }
  return best;
}

const snapshot = (s) => ({
  board: s.board.slice(), turn: s.turn, mode: s.mode, level: s.level,
  passed: s.passed, over: s.over, winner: s.winner,
});
const validBoard = (b) => Array.isArray(b) && b.length === 64 && b.every((v) => v === -1 || v === 0 || v === 1);
const validCore = (o) => !!o && validBoard(o.board) && (o.turn === DARK || o.turn === LIGHT) &&
  (o.passed === 0 || o.passed === DARK || o.passed === LIGHT);

export function createReversi() {
  let ctx = null;
  let root = null;
  let boardEl = null;
  let statusEl = null;
  let levelRow = null;
  let darkStat = null;
  let lightStat = null;
  let modeBtns = {};
  let levelBtns = {};
  let state = fresh();
  let aiTimer = null;
  let thinking = false;
  let recorded = false;
  let destroyed = false;

  const t = (k, p) => ctx.i18n.t(k, p);

  function canAct() {
    if (state.over) return false;
    if (state.mode === "two") return true;
    return state.turn === DARK && !thinking;
  }

  function statusText() {
    if (state.over) {
      if (state.winner === 0) return t("reversi.draw");
      if (state.mode === "ai") return state.winner === DARK ? t("reversi.win") : t("reversi.lose");
      return state.winner === DARK ? t("reversi.darkWin") : t("reversi.lightWin");
    }
    let base;
    if (state.mode === "ai") base = thinking || state.turn === LIGHT ? t("reversi.thinking") : t("reversi.turnHuman");
    else base = state.turn === DARK ? t("reversi.turnDark") : t("reversi.turnLight");
    if (state.passed) base += " · " + t("reversi.pass");
    return base;
  }

  function syncControls() {
    for (const [key, b] of Object.entries(modeBtns)) {
      const on = state.mode === key;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    for (const [key, b] of Object.entries(levelBtns)) {
      const on = state.level === key;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    levelRow.hidden = state.mode !== "ai";
  }

  function renderBoard() {
    boardEl.textContent = "";
    const { dark, light } = counts(state.board);
    darkStat.value.textContent = String(dark);
    lightStat.value.textContent = String(light);
    const side = state.mode === "two" ? state.turn : DARK;
    const moves = canAct() ? legal(state.board, side) : [];
    const legalSet = new Set(moves.map((m) => m.idx));
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      const cell = btn("hmg-rev-cell", "");
      cell.dataset.idx = String(i);
      if (p === DARK) {
        const d = el("span", "hmg-rev-disc is-dark");
        d.setAttribute("aria-hidden", "true");
        cell.append(d);
        cell.setAttribute("aria-label", t("reversi.cellDark"));
      } else if (p === LIGHT) {
        const d = el("span", "hmg-rev-disc is-light");
        d.setAttribute("aria-hidden", "true");
        cell.append(d);
        cell.setAttribute("aria-label", t("reversi.cellLight"));
      } else if (legalSet.has(i)) {
        cell.classList.add("is-legal");
        cell.setAttribute("aria-label", t("reversi.cellLegal"));
      } else {
        cell.setAttribute("aria-label", t("reversi.cellEmpty"));
      }
      cell.addEventListener("click", () => onCell(i));
      boardEl.append(cell);
    }
    statusEl.textContent = statusText();
  }

  function update() {
    syncControls();
    renderBoard();
    ctx?.sync();
  }

  function stopAi() {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
  }

  function scheduleAi(delay = 360) {
    if (destroyed || state.over || state.mode !== "ai" || state.turn !== LIGHT) return;
    stopAi();
    thinking = true;
    update();
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (destroyed || state.over || state.mode !== "ai" || state.turn !== LIGHT) return;
      const mv = chooseAiMove(state);
      thinking = false;
      if (!mv) {
        state = { ...state, turn: DARK, passed: LIGHT };
        ctx.save();
        update();
        return;
      }
      doMove(mv);
    }, delay);
  }

  function finishGame() {
    if (recorded) return;
    recorded = true;
    stopAi();
    thinking = false;
    update();
    const rec = ctx.storage.loadRecords() || {};
    const key = state.winner === 0 ? "draws" : state.mode === "ai" ? (state.winner === DARK ? "wins" : "losses") : (state.winner === DARK ? "wins" : "losses");
    rec[key] = (Number(rec[key]) || 0) + 1;
    ctx.storage.saveRecords(rec);
    const { dark, light } = counts(state.board);
    const title = state.winner === 0 ? t("reversi.draw")
      : state.mode === "ai" ? (state.winner === DARK ? t("reversi.win") : t("reversi.lose"))
      : (state.winner === DARK ? t("reversi.darkWin") : t("reversi.lightWin"));
    const outcome = state.winner === 0 ? "draw" : (state.mode === "two" ? (state.winner === DARK ? "win" : "lose") : (state.winner === DARK ? "win" : "lose"));
    ctx.finish({ outcome, title, text: t("reversi.winText", { black: dark, white: light }) });
  }

  function doMove(mv) {
    const hist = state.history.concat(snapshot(state));
    if (hist.length > 80) hist.shift();
    state = { ...stepCore(state, mv), history: hist };
    ctx.save();
    if (state.over) { finishGame(); return; }
    update();
    if (state.mode === "ai" && state.turn === LIGHT) scheduleAi();
  }

  function onCell(i) {
    if (!canAct()) return;
    const side = state.mode === "two" ? state.turn : DARK;
    const mv = legal(state.board, side).find((m) => m.idx === i);
    if (mv) doMove(mv);
  }

  function reset(mode = state.mode, level = state.level) {
    stopAi();
    thinking = false;
    recorded = false;
    state = fresh(mode, level);
    ctx.save();
    update();
  }

  function undo() {
    if (!state.history.length || thinking) return;
    stopAi();
    while (state.history.length) {
      const hist = state.history.slice(0, -1);
      const snap = state.history[state.history.length - 1];
      state = { ...snap, history: hist, v: 1, over: false, winner: 0 };
      if (state.mode !== "ai" || state.turn === DARK) break;
    }
    recorded = false;
    ctx.save();
    update();
    if (state.mode === "ai" && state.turn === LIGHT) scheduleAi(150);
  }

  function build() {
    root = el("div", "hmg-rev");
    const controls = el("div", "hmg-controls");
    const modeSeg = el("div", "hmg-seg");
    modeSeg.setAttribute("role", "group");
    modeSeg.setAttribute("aria-label", t("reversi.mode"));
    for (const [key, label] of [["ai", t("reversi.modeAi")], ["two", t("reversi.modeTwo")]]) {
      const b = btn("hmg-seg-btn", label);
      b.addEventListener("click", () => { if (state.mode !== key) reset(key, state.level); });
      modeBtns[key] = b;
      modeSeg.append(b);
    }
    levelRow = el("div", "hmg-seg");
    levelRow.setAttribute("role", "group");
    levelRow.setAttribute("aria-label", t("reversi.level"));
    for (const [key, label] of [["easy", t("reversi.easy")], ["normal", t("reversi.normal")], ["hard", t("reversi.hard")]]) {
      const b = btn("hmg-seg-btn", label);
      b.addEventListener("click", () => { if (state.level !== key) reset(state.mode, key); });
      levelBtns[key] = b;
      levelRow.append(b);
    }
    controls.append(modeSeg, levelRow);

    const stats = el("div", "hmg-stats");
    darkStat = stat(t("reversi.dark"), "2");
    lightStat = stat(t("reversi.light"), "2");
    stats.append(darkStat.box, lightStat.box);

    statusEl = el("div", "hmg-rev-status");
    statusEl.setAttribute("aria-live", "polite");
    boardEl = el("div", "hmg-rev-board");
    boardEl.setAttribute("role", "group");
    boardEl.setAttribute("aria-label", t("reversi.boardLabel"));
    const hint = el("p", "hmg-hint", t("reversi.hint"));
    root.append(controls, stats, statusEl, boardEl, hint);
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh();
      thinking = false;
      recorded = false;
      build();
      container.append(root);
      update();
    },
    destroy() {
      destroyed = true;
      stopAi();
      root?.remove();
    },
    pause() { stopAi(); },
    resume() { if (!destroyed && state.mode === "ai" && state.turn === LIGHT && !thinking && !state.over) scheduleAi(200); },
    saveState() { return JSON.stringify({ ...state, history: state.history.slice(-60) }); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!validCore(d) || d.over || !["ai", "two"].includes(d.mode) || !["easy", "normal", "hard"].includes(d.level)) return false;
        const history = [];
        if (Array.isArray(d.history)) {
          for (const h of d.history.slice(-60)) {
            if (validCore(h) && !h.over && ["ai", "two"].includes(h.mode) && ["easy", "normal", "hard"].includes(h.level)) history.push(snapshot(h));
          }
        }
        state = { ...fresh(d.mode, d.level), board: d.board.slice(), turn: d.turn, mode: d.mode, level: d.level, passed: d.passed, history };
        thinking = false;
        recorded = false;
        update();
        if (state.mode === "ai" && state.turn === LIGHT) scheduleAi(250);
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(state.mode, state.level); },
    canUndo() { return state.history.length > 0 && !thinking; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("reversi.recordsWins"), value: String(Number(rec.wins) || 0) },
        { label: t("reversi.recordsLosses"), value: String(Number(rec.losses) || 0) },
        { label: t("reversi.recordsDraws"), value: String(Number(rec.draws) || 0) },
      ];
    },
  };
}
