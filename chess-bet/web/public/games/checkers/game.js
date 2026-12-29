import { el, btn, stat } from "../core/helpers.js";

export const CHECKERS_ID = "checkers";
const HUMAN = 1;
const AI = -1;
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const START = [
  0, -1, 0, -1, 0, -1, 0, -1,
  -1, 0, -1, 0, -1, 0, -1, 0,
  0, -1, 0, -1, 0, -1, 0, -1,
  0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0,
  1, 0, 1, 0, 1, 0, 1, 0,
  0, 1, 0, 1, 0, 1, 0, 1,
  1, 0, 1, 0, 1, 0, 1, 0,
];

const fresh = (mode = "ai", level = "normal") => ({
  v: 1, board: START.slice(), turn: HUMAN, mode, level, mustFrom: null, over: false, winner: 0, history: [],
});
const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const rowOf = (i) => Math.floor(i / 8);

function capturesFrom(board, from, side) {
  const p = board[from];
  if (Math.sign(p) !== side) return [];
  const king = Math.abs(p) === 2;
  const r0 = rowOf(from);
  const c0 = from % 8;
  const out = [];
  for (const [dr, dc] of DIRS) {
    let r = r0 + dr;
    let c = c0 + dc;
    if (!inside(r, c)) continue;
    if (king) {
      while (inside(r, c) && board[r * 8 + c] === 0) { r += dr; c += dc; }
      if (!inside(r, c) || Math.sign(board[r * 8 + c]) !== -side) continue;
      const captured = r * 8 + c;
      let lr = r + dr;
      let lc = c + dc;
      while (inside(lr, lc) && board[lr * 8 + lc] === 0) {
        out.push({ from, to: lr * 8 + lc, captures: [captured] });
        lr += dr;
        lc += dc;
      }
    } else {
      if (Math.sign(board[r * 8 + c]) === -side) {
        const lr = r + dr;
        const lc = c + dc;
        if (inside(lr, lc) && board[lr * 8 + lc] === 0) {
          out.push({ from, to: lr * 8 + lc, captures: [r * 8 + c] });
        }
      }
    }
  }
  return out;
}

function simpleFrom(board, from, side) {
  const p = board[from];
  if (Math.sign(p) !== side) return [];
  const king = Math.abs(p) === 2;
  const r0 = rowOf(from);
  const c0 = from % 8;
  const out = [];
  const dirs = king ? DIRS : DIRS.filter(([dr]) => dr === (side === HUMAN ? -1 : 1));
  for (const [dr, dc] of dirs) {
    let r = r0 + dr;
    let c = c0 + dc;
    while (inside(r, c) && (king || (r === r0 + dr && c === c0 + dc))) {
      if (board[r * 8 + c] !== 0) break;
      out.push({ from, to: r * 8 + c, captures: [] });
      if (!king) break;
      r += dr;
      c += dc;
    }
  }
  return out;
}

function legalMoves(s) {
  const side = s.turn;
  if (s.mustFrom != null) return capturesFrom(s.board, s.mustFrom, side);
  const caps = [];
  for (let i = 0; i < 64; i++) {
    if (Math.sign(s.board[i]) === side) caps.push(...capturesFrom(s.board, i, side));
  }
  if (caps.length) return caps;
  const simple = [];
  for (let i = 0; i < 64; i++) {
    if (Math.sign(s.board[i]) === side) simple.push(...simpleFrom(s.board, i, side));
  }
  return simple;
}

function stepCore(s, mv) {
  const board = s.board.slice();
  const side = s.turn;
  let p = board[mv.from];
  board[mv.from] = 0;
  for (const c of mv.captures) board[c] = 0;
  if (Math.abs(p) === 1 && (p > 0 ? rowOf(mv.to) === 0 : rowOf(mv.to) === 7)) p *= 2;
  board[mv.to] = p;
  let over = !board.some((v) => v * side < 0);
  let winner = over ? side : 0;
  const chain = mv.captures.length > 0 && capturesFrom(board, mv.to, side).length > 0;
  const turn = chain ? side : -side;
  if (!chain && !over) {
    if (!legalMoves({ ...s, board, turn, mustFrom: null, over: false }).length) {
      over = true;
      winner = side;
    }
  }
  return { ...s, board, turn, mustFrom: chain ? mv.to : null, over, winner };
}

function evaluate(s) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) continue;
    const r = rowOf(i);
    const c = i % 8;
    if (p < 0) {
      score += p === -2 ? 290 : 100 + r * 4 + (r === 0 ? 8 : 0);
    } else {
      score -= p === 2 ? 290 : 100 + (7 - r) * 4 + (r === 7 ? 8 : 0);
    }
    if (r > 0 && r < 7 && c > 0 && c < 7) score += p < 0 ? 3 : -3;
  }
  return score;
}

function search(s, depth, alpha, beta, deadline) {
  if (s.over) return s.winner === AI ? 100000 : -100000;
  if (depth <= 0 || performance.now() > deadline) return evaluate(s);
  const moves = legalMoves(s);
  if (!moves.length) return s.turn === AI ? -100000 : 100000;
  const maxing = s.turn === AI;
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
  const moves = legalMoves(s);
  if (!moves.length) return null;
  if (s.level === "easy") return moves[Math.floor(Math.random() * moves.length)];
  const depth = s.level === "hard" ? 3 : 2;
  const deadline = performance.now() + (s.level === "hard" ? 650 : 350);
  let best = moves[0];
  let bestVal = -Infinity;
  for (const mv of moves) {
    const val = search(stepCore(s, mv), depth - 1, -Infinity, Infinity, deadline) + (Math.random() * 0.01);
    if (val > bestVal) { bestVal = val; best = mv; }
  }
  return best;
}

const snapshot = (s) => ({
  board: s.board.slice(), turn: s.turn, mode: s.mode, level: s.level,
  mustFrom: s.mustFrom, over: s.over, winner: s.winner,
});

function validBoard(b) {
  return Array.isArray(b) && b.length === 64 && b.every((v) => Number.isInteger(v) && v >= -2 && v <= 2);
}
function validCore(o) {
  return !!o && validBoard(o.board) && (o.turn === HUMAN || o.turn === AI) &&
    (o.mustFrom == null || (Number.isInteger(o.mustFrom) && o.mustFrom >= 0 && o.mustFrom < 64));
}

export function createCheckers() {
  let ctx = null;
  let root = null;
  let boardEl = null;
  let statusEl = null;
  let levelRow = null;
  let modeBtns = {};
  let levelBtns = {};
  let yourStat = null;
  let aiStat = null;
  let hintEl = null;
  let state = fresh();
  let selected = -1;
  let aiTimer = null;
  let thinking = false;
  let recorded = false;
  let destroyed = false;
  let keyHandler = null;

  const t = (k, p) => ctx.i18n.t(k, p);

  function canInteract() {
    return !state.over && (state.mode === "two" || (state.turn === HUMAN && !thinking));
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

  function statusText() {
    if (state.over) {
      if (state.mode === "two") return state.winner === HUMAN ? t("checkers.whiteWin") : t("checkers.blackWin");
      return state.winner === HUMAN ? t("checkers.win") : t("checkers.lose");
    }
    if (state.mode === "ai") return thinking || state.turn === AI ? t("checkers.thinking") : t("checkers.turnHuman");
    return state.turn === HUMAN ? t("checkers.turnWhite") : t("checkers.turnBlack");
  }

  function renderStats() {
    const white = state.board.filter((v) => v > 0).length;
    const black = state.board.filter((v) => v < 0).length;
    yourStat.box.firstElementChild.textContent = t("checkers.whitePieces");
    aiStat.box.firstElementChild.textContent = t("checkers.blackPieces");
    yourStat.value.textContent = String(white);
    aiStat.value.textContent = String(black);
  }

  function renderBoard() {
    boardEl.textContent = "";
    const moves = canInteract() ? legalMoves(state) : [];
    const src = selected >= 0 ? selected : (state.mustFrom != null ? state.mustFrom : -1);
    const dests = new Set(moves.filter((m) => m.from === src).map((m) => m.to));
    for (let i = 0; i < 64; i++) {
      const r = rowOf(i);
      const c = i % 8;
      const dark = (r + c) % 2 === 1;
      const cell = btn("hmg-chk-cell " + (dark ? "is-dark" : "is-light"), "", "", t("checkers.cell", { n: i + 1 }));
      cell.dataset.idx = String(i);
      if (!dark) { cell.disabled = true; cell.tabIndex = -1; }
      if (src === i && !state.over) cell.classList.add("is-selected");
      if (dests.has(i)) cell.classList.add("is-dest");
      const p = state.board[i];
      if (p) {
        const piece = el("span", "hmg-chk-piece " + (p > 0 ? "is-white" : "is-black") + (Math.abs(p) === 2 ? " is-king" : ""));
        piece.setAttribute("aria-hidden", "true");
        cell.append(piece);
        const key = p > 0 ? (Math.abs(p) === 2 ? "checkers.sqWhiteKing" : "checkers.sqWhiteMan")
          : (Math.abs(p) === 2 ? "checkers.sqBlackKing" : "checkers.sqBlackMan");
        cell.setAttribute("aria-label", t(key));
      }
      cell.addEventListener("click", () => onCell(i));
      boardEl.append(cell);
    }
  }

  function update() {
    syncControls();
    renderStats();
    statusEl.textContent = statusText();
    renderBoard();
    ctx?.sync();
  }

  function finishGame() {
    if (recorded) return;
    recorded = true;
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    thinking = false;
    update();
    const win = state.winner === HUMAN;
    const rec = ctx.storage.loadRecords() || {};
    rec.wins = Number(rec.wins) || 0;
    rec.losses = Number(rec.losses) || 0;
    if (win) rec.wins++; else rec.losses++;
    ctx.storage.saveRecords(rec);
    const title = state.mode === "two"
      ? (win ? t("checkers.whiteWin") : t("checkers.blackWin"))
      : (win ? t("checkers.win") : t("checkers.lose"));
    ctx.finish({ outcome: win ? "win" : "lose", title, text: t("checkers.winText") });
  }

  function scheduleAi(delay = 300) {
    if (destroyed || state.mode !== "ai" || state.turn !== AI || state.over) return;
    if (aiTimer) clearTimeout(aiTimer);
    thinking = true;
    statusEl.textContent = statusText();
    renderBoard();
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (destroyed || state.over || state.turn !== AI) return;
      const mv = chooseAiMove(state);
      thinking = false;
      if (!mv) { state.over = true; state.winner = HUMAN; finishGame(); return; }
      doMove(mv);
    }, delay);
  }

  function doMove(mv) {
    const hist = state.history.concat(snapshot(state));
    if (hist.length > 80) hist.shift();
    state = { ...stepCore(state, mv), history: hist };
    selected = state.mustFrom != null ? state.mustFrom : -1;
    ctx.save();
    update();
    if (state.over) { finishGame(); return; }
    if (state.mode === "ai" && state.turn === AI) scheduleAi();
  }

  function onCell(i) {
    if (!canInteract()) return;
    const src = selected >= 0 ? selected : state.mustFrom;
    const moves = legalMoves(state);
    if (src != null && src >= 0) {
      const mv = moves.find((m) => m.from === src && m.to === i);
      if (mv) { doMove(mv); return; }
    }
    const p = state.board[i];
    if (p && Math.sign(p) === state.turn && moves.some((m) => m.from === i)) {
      selected = i;
      renderBoard();
    } else if (state.mustFrom == null) {
      selected = -1;
      renderBoard();
    }
  }

  function reset(mode = state.mode, level = state.level) {
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    thinking = false;
    recorded = false;
    state = fresh(mode, level);
    selected = -1;
    ctx.save();
    update();
  }

  function undo() {
    if (!state.history.length || thinking) return;
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    let restored = null;
    while (state.history.length) {
      const hist = state.history.slice(0, -1);
      const snap = state.history[state.history.length - 1];
      state = { ...snap, history: hist, v: 1 };
      if (state.mode !== "ai" || state.turn === HUMAN) { restored = state; break; }
    }
    if (!restored) return;
    state.over = false;
    state.winner = 0;
    selected = state.mustFrom != null ? state.mustFrom : -1;
    recorded = false;
    ctx.save();
    update();
    if (state.mode === "ai" && state.turn === AI) scheduleAi(150);
  }

  function build() {
    root = el("div", "hmg-chk");
    const controls = el("div", "hmg-controls");
    const modeSeg = el("div", "hmg-seg");
    modeSeg.setAttribute("role", "group");
    modeSeg.setAttribute("aria-label", t("checkers.mode"));
    for (const [key, label] of [["ai", t("checkers.modeAi")], ["two", t("checkers.modeTwo")]]) {
      const b = btn("hmg-seg-btn", label);
      b.addEventListener("click", () => { if (state.mode !== key) reset(key, state.level); });
      modeBtns[key] = b;
      modeSeg.append(b);
    }
    levelRow = el("div", "hmg-seg");
    levelRow.setAttribute("role", "group");
    levelRow.setAttribute("aria-label", t("checkers.level"));
    for (const [key, label] of [["easy", t("checkers.easy")], ["normal", t("checkers.normal")], ["hard", t("checkers.hard")]]) {
      const b = btn("hmg-seg-btn", label);
      b.addEventListener("click", () => { if (state.level !== key) reset(state.mode, key); });
      levelBtns[key] = b;
      levelRow.append(b);
    }
    controls.append(modeSeg, levelRow);

    const stats = el("div", "hmg-stats");
    yourStat = stat(t("checkers.whitePieces"), "12");
    aiStat = stat(t("checkers.blackPieces"), "12");
    stats.append(yourStat.box, aiStat.box);

    statusEl = el("div", "hmg-chk-status");
    statusEl.setAttribute("aria-live", "polite");
    boardEl = el("div", "hmg-chk-board");
    boardEl.setAttribute("role", "group");
    boardEl.setAttribute("aria-label", t("checkers.boardLabel"));
    hintEl = el("p", "hmg-hint", t("checkers.hint"));
    root.append(controls, stats, statusEl, boardEl, hintEl);
  }

  keyHandler = (e) => {
    if (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      undo();
    }
  };

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh();
      selected = -1;
      thinking = false;
      recorded = false;
      build();
      container.append(root);
      document.addEventListener("keydown", keyHandler);
      update();
    },
    destroy() {
      destroyed = true;
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
      document.removeEventListener("keydown", keyHandler);
      root?.remove();
    },
    pause() {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    },
    resume() {
      if (!destroyed && !state.over && state.mode === "ai" && state.turn === AI && !aiTimer) scheduleAi(200);
    },
    saveState() {
      return JSON.stringify({ ...state, history: state.history.slice(-60) });
    },
    loadState(json) {
      try {
        const data = typeof json === "string" ? JSON.parse(json) : json;
        if (!validCore(data) || data.over || !["ai", "two"].includes(data.mode) || !["easy", "normal", "hard"].includes(data.level)) return false;
        const history = [];
        if (Array.isArray(data.history)) {
          for (const h of data.history.slice(-60)) {
            if (validCore(h) && !h.over && ["ai", "two"].includes(h.mode) && ["easy", "normal", "hard"].includes(h.level)) history.push(snapshot(h));
          }
        }
        state = { ...fresh(data.mode, data.level), board: data.board.slice(), turn: data.turn, mode: data.mode, level: data.level, mustFrom: data.mustFrom, history };
        selected = state.mustFrom != null ? state.mustFrom : -1;
        thinking = false;
        recorded = false;
        update();
        if (state.mode === "ai" && state.turn === AI) scheduleAi(250);
        return true;
      } catch (_) {
        return false;
      }
    },
    restart() { reset(state.mode, state.level); },
    canUndo() { return state.history.length > 0 && !thinking; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("checkers.recordsWins"), value: String(Number(rec.wins) || 0) },
        { label: t("checkers.recordsLosses"), value: String(Number(rec.losses) || 0) },
      ];
    },
  };
}
