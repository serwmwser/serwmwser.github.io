import { el, btn, stat, shuffle, isTypingTarget, modalOpen } from "../core/helpers.js";

export const TETRIS_ID = "tetris";
const COLS = 10;
const ROWS = 20;
const CELL = 40;
const BASE = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
};
const TYPES = Object.keys(BASE);
const COLORS = { I: "#3b6fd8", J: "#3b6fd8", L: "#ffa05c", O: "#f2c14e", S: "#55b97a", T: "#b06ad6", Z: "#e05a5a" };
const SCORES = [0, 100, 300, 500, 800];

const rotateMatrix = (m) => m[0].map((_, c) => m.map((row) => row[c]).reverse());
const ROT = {};
for (const type of TYPES) {
  ROT[type] = [BASE[type]];
  for (let i = 1; i < 4; i++) ROT[type].push(rotateMatrix(ROT[type][i - 1]));
}

const drawFromBag = (bagIn) => {
  let bag = Array.isArray(bagIn) && bagIn.length ? bagIn.slice() : shuffle(TYPES);
  const type = bag.shift();
  return { type, bag };
};

function spawnPiece(type, board) {
  const mat = ROT[type][0];
  const piece = { type, rot: 0, x: Math.floor((COLS - mat[0].length) / 2), y: 0 };
  return collides(board, piece) ? null : piece;
}

const fresh = () => {
  const board = new Array(COLS * ROWS).fill("");
  const a = drawFromBag(null);
  const b = drawFromBag(a.bag);
  const piece = spawnPiece(a.type, board) || { type: a.type, rot: 0, x: 3, y: 0 };
  return { v: 1, board, piece, nextType: b.type, bag: b.bag, score: 0, lines: 0, level: 1, over: false, history: [] };
};

function collides(board, piece) {
  const m = ROT[piece.type][piece.rot];
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const x = piece.x + c;
      const y = piece.y + r;
      if (x < 0 || x >= COLS || y >= ROWS) return true;
      if (y >= 0 && board[y * COLS + x]) return true;
    }
  }
  return false;
}

const intervalFor = (level) => Math.max(90, 800 - (level - 1) * 65);
const validBoard = (b) => Array.isArray(b) && b.length === COLS * ROWS && b.every((v) => v === "" || TYPES.includes(v));
const validPiece = (p) => !!p && TYPES.includes(p.type) && Number.isInteger(p.rot) && p.rot >= 0 && p.rot < 4 && Number.isInteger(p.x) && Number.isInteger(p.y) && p.y >= -4 && p.y < ROWS;

export function createTetris() {
  let ctx = null;
  let root = null;
  let canvas = null;
  let c2d = null;
  let nextCanvas = null;
  let n2d = null;
  let scoreEl = null;
  let linesEl = null;
  let levelEl = null;
  let state = fresh();
  let best = 0;
  let timer = null;
  let running = true;
  let recorded = false;
  let destroyed = false;
  let onKey = null;

  const t = (k, p) => ctx.i18n.t(k, p);
  const clearTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };

  function drawCell(g, x, y, color, ghost = false) {
    if (y < 0) return;
    const px = x * CELL;
    const py = y * CELL;
    if (ghost) {
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.globalAlpha = 0.7;
      g.strokeRect(px + 4, py + 4, CELL - 8, CELL - 8);
      g.globalAlpha = 1;
      return;
    }
    g.fillStyle = color;
    g.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
    g.fillStyle = "rgba(255,255,255,.22)";
    g.fillRect(px + 2, py + 2, CELL - 4, 7);
  }

  function drawNext() {
    if (!n2d || !state.nextType) return;
    n2d.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const m = ROT[state.nextType][0];
    const cells = [];
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) cells.push([c, r]);
    const minC = Math.min(...cells.map((v) => v[0]));
    const maxC = Math.max(...cells.map((v) => v[0]));
    const minR = Math.min(...cells.map((v) => v[1]));
    const maxR = Math.max(...cells.map((v) => v[1]));
    const size = 22;
    const w = (maxC - minC + 1) * size;
    const h = (maxR - minR + 1) * size;
    const ox = (nextCanvas.width - w) / 2;
    const oy = (nextCanvas.height - h) / 2;
    n2d.fillStyle = COLORS[state.nextType];
    for (const [c, r] of cells) n2d.fillRect(ox + (c - minC) * size + 1, oy + (r - minR) * size + 1, size - 2, size - 2);
  }

  function draw() {
    if (!c2d) return;
    c2d.fillStyle = "#071a3a";
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    c2d.strokeStyle = "rgba(255,255,255,.07)";
    c2d.lineWidth = 1;
    for (let c = 1; c < COLS; c++) { c2d.beginPath(); c2d.moveTo(c * CELL, 0); c2d.lineTo(c * CELL, canvas.height); c2d.stroke(); }
    for (let r = 1; r < ROWS; r++) { c2d.beginPath(); c2d.moveTo(0, r * CELL); c2d.lineTo(canvas.width, r * CELL); c2d.stroke(); }
    for (let i = 0; i < state.board.length; i++) {
      const v = state.board[i];
      if (v) drawCell(c2d, i % COLS, Math.floor(i / COLS), COLORS[v]);
    }
    if (state.piece) {
      const p = state.piece;
      const m = ROT[p.type][p.rot];
      let gy = p.y;
      while (!collides(state.board, { ...p, y: gy + 1 })) gy++;
      if (gy > p.y) {
        for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) drawCell(c2d, p.x + c, gy + r, COLORS[p.type], true);
      }
      for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c]) drawCell(c2d, p.x + c, p.y + r, COLORS[p.type]);
    }
    drawNext();
  }

  function render() {
    if (!root) return;
    if (scoreEl) scoreEl.textContent = String(state.score);
    if (linesEl) linesEl.textContent = String(state.lines);
    if (levelEl) levelEl.textContent = String(state.level);
    draw();
  }

  function commit() {
    render();
    ctx?.save();
    ctx?.sync();
  }

  function schedule() {
    clearTimer();
    if (destroyed || !running || state.over) return;
    timer = setTimeout(tick, intervalFor(state.level));
  }

  function tick() {
    timer = null;
    if (destroyed || !running || state.over) return;
    if (collides(state.board, { ...state.piece, y: state.piece.y + 1 })) lockPiece();
    else {
      state.piece = { ...state.piece, y: state.piece.y + 1 };
      render();
    }
    schedule();
  }

  function snapshot() {
    return {
      board: state.board.slice(), piece: { ...state.piece }, nextType: state.nextType,
      bag: state.bag.slice(), score: state.score, lines: state.lines, level: state.level,
    };
  }

  function gameOver() {
    state.over = true;
    clearTimer();
    const rec = ctx.storage.loadRecords() || {};
    rec.bestScore = Math.max(Number(rec.bestScore) || 0, state.score);
    rec.bestLines = Math.max(Number(rec.bestLines) || 0, state.lines);
    rec.games = (Number(rec.games) || 0) + 1;
    ctx.storage.saveRecords(rec);
    best = Math.max(best, rec.bestScore);
    commit();
    if (!recorded) {
      recorded = true;
      ctx.finish({
        outcome: "lose",
        title: t("tetris.gameOver"),
        text: t("tetris.overText", { score: state.score, lines: state.lines }),
      });
    }
  }

  function lockPiece() {
    const p = state.piece;
    const hist = state.history.concat([snapshot()]);
    if (hist.length > 8) hist.shift();
    const board = state.board.slice();
    const m = ROT[p.type][p.rot];
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const x = p.x + c;
      const y = p.y + r;
      if (y >= 0) board[y * COLS + x] = p.type;
    }
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      const row = board.slice(r * COLS, r * COLS + COLS);
      if (row.every((v) => v)) {
        board.splice(r * COLS, COLS);
        board.unshift(...new Array(COLS).fill(""));
        cleared++;
        r++;
      }
    }
    const level = state.level;
    const score = state.score + SCORES[cleared] * level;
    const lines = state.lines + cleared;
    const nextLevel = 1 + Math.floor(lines / 10);
    const next = drawFromBag(state.bag);
    const piece = spawnPiece(state.nextType, board);
    state = { ...state, board, piece, nextType: next.type, bag: next.bag, score, lines, level: nextLevel, history: hist };
    if (!piece) { gameOver(); return; }
    commit();
  }

  function move(dx) {
    if (state.over || !state.piece) return;
    const p = { ...state.piece, x: state.piece.x + dx };
    if (!collides(state.board, p)) { state.piece = p; render(); }
  }

  function rotate(dir) {
    if (state.over || !state.piece) return;
    const p = state.piece;
    const rot = (p.rot + dir + 4) % 4;
    for (const off of [0, -1, 1, -2, 2]) {
      const cand = { ...p, rot, x: p.x + off };
      if (!collides(state.board, cand)) { state.piece = cand; render(); return; }
    }
  }

  function softDrop() {
    if (state.over || !state.piece) return;
    const p = { ...state.piece, y: state.piece.y + 1 };
    if (!collides(state.board, p)) {
      state.piece = p;
      state.score += 1;
      render();
    }
  }

  function hardDrop() {
    if (state.over || !state.piece) return;
    let p = state.piece;
    let dropped = 0;
    while (!collides(state.board, { ...p, y: p.y + 1 })) { p = { ...p, y: p.y + 1 }; dropped++; }
    state.piece = p;
    state.score += dropped * 2;
    clearTimer();
    lockPiece();
    if (!state.over) schedule();
  }

  function undo() {
    if (!state.history.length) return;
    clearTimer();
    const hist = state.history.slice(0, -1);
    const snap = state.history[state.history.length - 1];
    state = {
      ...state, board: snap.board.slice(), piece: { ...snap.piece }, nextType: snap.nextType,
      bag: snap.bag.slice(), score: snap.score, lines: snap.lines, level: snap.level, history: hist, over: false,
    };
    recorded = false;
    running = true;
    commit();
    schedule();
  }

  function reset() {
    clearTimer();
    state = fresh();
    running = true;
    recorded = false;
    commit();
    schedule();
  }

  function build() {
    root = el("div", "hmg-tet");
    const top = el("div", "hmg-tet-top");
    const stats = el("div", "hmg-stats hmg-tet-stats");
    const s1 = stat(t("tetris.score"), "0");
    const s2 = stat(t("tetris.lines"), "0");
    const s3 = stat(t("tetris.level"), "1");
    scoreEl = s1.value;
    linesEl = s2.value;
    levelEl = s3.value;
    stats.append(s1.box, s2.box, s3.box);
    const nextBox = el("div", "hmg-tet-next");
    nextBox.append(el("span", "hmg-stat-label", t("tetris.next")));
    nextCanvas = el("canvas", "hmg-tet-next-canvas");
    nextCanvas.width = 96;
    nextCanvas.height = 72;
    nextCanvas.setAttribute("aria-hidden", "true");
    nextBox.append(nextCanvas);
    top.append(stats, nextBox);

    canvas = el("canvas", "hmg-tet-board");
    canvas.width = COLS * CELL;
    canvas.height = ROWS * CELL;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", t("tetris.boardLabel"));
    c2d = canvas.getContext("2d");
    n2d = nextCanvas.getContext("2d");

    const pad = el("div", "hmg-tet-pad");
    const mk = (label, cls, fn) => {
      const b = btn("hmg-tet-key " + cls, label, null, label);
      b.addEventListener("click", fn);
      return b;
    };
    pad.append(
      mk(t("tetris.left"), "is-left", () => move(-1)),
      mk(t("tetris.rotate"), "is-rot", () => rotate(1)),
      mk(t("tetris.right"), "is-right", () => move(1)),
      mk(t("tetris.down"), "is-down", softDrop),
      mk(t("tetris.drop"), "is-drop", hardDrop),
    );
    const hint = el("p", "hmg-hint", t("tetris.hint"));
    root.append(top, canvas, pad, hint);
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      running = true;
      recorded = false;
      state = fresh();
      const rec = ctx.storage.loadRecords() || {};
      best = Number(rec.bestScore) || 0;
      build();
      container.append(root);
      render();
      onKey = (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        if (isTypingTarget(e.target) || modalOpen() || !running || state.over || !root || !root.isConnected) return;
        if (e.code === "ArrowLeft") { e.preventDefault(); move(-1); }
        else if (e.code === "ArrowRight") { e.preventDefault(); move(1); }
        else if (e.code === "ArrowDown") { e.preventDefault(); softDrop(); }
        else if (e.code === "ArrowUp" || e.code === "KeyX") { e.preventDefault(); rotate(1); }
        else if (e.code === "KeyZ") { e.preventDefault(); rotate(-1); }
        else if (e.code === "Space") { e.preventDefault(); hardDrop(); }
      };
      document.addEventListener("keydown", onKey);
      schedule();
    },
    destroy() {
      destroyed = true;
      clearTimer();
      if (onKey) { document.removeEventListener("keydown", onKey); onKey = null; }
      root?.remove();
      root = null;
    },
    pause() { running = false; clearTimer(); },
    resume() { if (destroyed) return; running = true; if (!state.over) schedule(); },
    saveState() { return JSON.stringify({ ...state, history: state.history.slice(-6) }); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1 || d.over || !validBoard(d.board) || !validPiece(d.piece)) return false;
        if (!TYPES.includes(d.nextType) || !Array.isArray(d.bag) || !d.bag.every((x) => TYPES.includes(x))) return false;
        if (![d.score, d.lines, d.level].every((n) => Number.isInteger(n) && n >= 0) || d.level < 1) return false;
        if (collides(d.board, d.piece)) return false;
        const history = [];
        if (Array.isArray(d.history)) {
          for (const h of d.history.slice(-6)) {
            if (h && validBoard(h.board) && validPiece(h.piece) && TYPES.includes(h.nextType) && Array.isArray(h.bag) && h.bag.every((x) => TYPES.includes(x)) && [h.score, h.lines, h.level].every((n) => Number.isInteger(n) && n >= 0)) {
              history.push({ board: h.board.slice(), piece: { ...h.piece }, nextType: h.nextType, bag: h.bag.slice(), score: h.score, lines: h.lines, level: h.level });
            }
          }
        }
        state = { v: 1, board: d.board.slice(), piece: { ...d.piece }, nextType: d.nextType, bag: d.bag.slice(), score: d.score, lines: d.lines, level: d.level, over: false, history };
        recorded = false;
        running = true;
        render();
        schedule();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    canUndo() { return !state.over && state.piece && state.history.length > 0; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("tetris.recordsBestScore"), value: String(Number(rec.bestScore) || 0) },
        { label: t("tetris.recordsBestLines"), value: String(Number(rec.bestLines) || 0) },
        { label: t("tetris.recordsGames"), value: String(Number(rec.games) || 0) },
      ];
    },
  };
}
