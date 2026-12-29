// Cartoon Chess — offline cartoon-style chess against a local bot.
// Rules come from the bundled chess.js (BSD-2-Clause, see chess.js header); the bot and UI are local.
import { Chess } from "./chess.js";
import { el, stat } from "../core/helpers.js";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const HUMAN = "w";
const BOT = "b";
const LEVELS = ["easy", "normal", "hard"];
const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MAX_HISTORY = 400;

function evaluateFor(chess, botColor) {
  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (!p) continue;
      let val = VALUE[p.type] || 0;
      if (p.type === "p") {
        const advance = p.color === "w" ? 7 - r : r;
        val += advance * advance * 2;
      }
      const center = 3 - Math.abs(3.5 - c) - Math.abs(3.5 - r);
      if (p.type !== "k") val += center * 4;
      score += p.color === botColor ? val : -val;
    }
  }
  return score;
}

function orderedMoves(chess) {
  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => (b.captured ? VALUE[b.captured] || 0 : 0) - (a.captured ? VALUE[a.captured] || 0 : 0));
  return moves;
}

function search(chess, depth, alpha, beta, deadline, botColor) {
  if (chess.isCheckmate()) return chess.turn() === botColor ? -100000 - depth : 100000 + depth;
  if (chess.isStalemate() || chess.isDraw()) return 0;
  if (depth <= 0 || performance.now() > deadline) return evaluateFor(chess, botColor);
  const maxing = chess.turn() === botColor;
  let best = maxing ? -Infinity : Infinity;
  for (const m of orderedMoves(chess)) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion || "q" });
    const val = search(chess, depth - 1, alpha, beta, deadline, botColor);
    chess.undo();
    if (maxing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (alpha >= beta) break;
    if (performance.now() > deadline && best !== (maxing ? -Infinity : Infinity)) break;
  }
  return best;
}

function chooseBotMove(chess, level) {
  const moves = orderedMoves(chess);
  if (!moves.length) return null;
  if (level === "easy") {
    let best = moves[0];
    let bestVal = -Infinity;
    for (const m of moves) {
      chess.move({ from: m.from, to: m.to, promotion: m.promotion || "q" });
      const val = evaluateFor(chess, BOT) + Math.random() * 35;
      chess.undo();
      if (val > bestVal) { bestVal = val; best = m; }
    }
    return best;
  }
  const depth = level === "hard" ? 3 : 2;
  const deadline = performance.now() + (level === "hard" ? 700 : 420);
  let best = moves[0];
  let bestVal = -Infinity;
  for (const m of moves) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion || "q" });
    const val = search(chess, depth - 1, -Infinity, Infinity, deadline, BOT) + Math.random() * 2;
    chess.undo();
    if (val > bestVal) { bestVal = val; best = m; }
  }
  return best;
}

function validFens(raw) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_HISTORY) return null;
  const fens = [];
  for (const fen of raw) {
    if (typeof fen !== "string" || fen.length > 120) return null;
    try {
      const check = new Chess(fen);
      if (typeof check.fen() !== "string") return null;
    } catch { return null; }
    fens.push(fen);
  }
  return fens;
}

function findKing(chess, color) {
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (p && p.type === "k" && p.color === color) return String.fromCharCode(97 + c) + (8 - r);
    }
  }
  return null;
}

function pieceNameKey(type) {
  return { k: "pieceK", q: "pieceQ", r: "pieceR", b: "pieceB", n: "pieceN", p: "pieceP" }[type] || "pieceP";
}

export function createCartoonChess() {
  let ctx = null;
  let root = null;
  let boardEl = null;
  let statusEl = null;
  let levelSeg = null;
  let movesStat = null;
  let levelStat = null;
  const levelBtns = {};
  let chess = new Chess();
  let fens = [START_FEN];
  let level = "normal";
  let selected = null;
  let targets = [];
  let lastMove = null;
  let thinking = false;
  let paused = false;
  let over = false;
  let result = "";
  let recorded = false;
  let destroyed = false;
  let botTimer = null;

  const t = (key) => (ctx && ctx.i18n ? ctx.i18n.t(key) : key);

  function resetState() {
    chess = new Chess();
    fens = [START_FEN];
    selected = null;
    targets = [];
    lastMove = null;
    thinking = false;
    over = false;
    result = "";
    recorded = false;
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
  }

  function statusText() {
    if (over) {
      if (result === "win") return t("cartoonchess.statusWin");
      if (result === "lose") return t("cartoonchess.statusLose");
      return t("cartoonchess.statusDraw");
    }
    if (thinking || chess.turn() === BOT) return t("cartoonchess.statusThinking");
    if (chess.inCheck()) return t("cartoonchess.statusCheck");
    return t("cartoonchess.statusYourTurn");
  }

  function renderStatus() {
    if (!statusEl) return;
    statusEl.textContent = statusText();
    statusEl.classList.toggle("is-check", !over && chess.inCheck());
    statusEl.classList.toggle("is-over", over);
  }

  function renderLevels() {
    for (const key of LEVELS) {
      const b = levelBtns[key];
      if (!b) continue;
      const on = key === level;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
  }

  function renderStats() {
    if (movesStat) movesStat.value.textContent = String(Math.max(0, fens.length - 1));
    if (levelStat) levelStat.value.textContent = t(`cartoonchess.${level}`);
  }

  function squareLabel(sq, piece) {
    if (!piece) return sq;
    const color = piece.color === HUMAN ? t("cartoonchess.white") : t("cartoonchess.black");
    return `${t(`cartoonchess.${pieceNameKey(piece.type)}`)} ${color}, ${sq}`;
  }

  function renderBoard() {
    if (!boardEl) return;
    const board = chess.board();
    const targetSet = new Set(targets);
    const checkSq = !over && chess.inCheck() ? findKing(chess, chess.turn()) : null;
    let html = "";
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const sq = String.fromCharCode(97 + c) + (8 - r);
        const p = board[r][c];
        const cls = ["hmg-cc-sq", (r + c) % 2 === 0 ? "is-light" : "is-dark"];
        if (selected === sq) cls.push("is-selected");
        if (targetSet.has(sq)) cls.push("is-target");
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) cls.push("is-last");
        if (checkSq === sq) cls.push("is-check");
        if (p && p.color === HUMAN && chess.turn() === HUMAN && !over) cls.push("is-human");
        const piece = p
          ? `<span class="hmg-cc-piece is-${p.color} is-${p.type}" aria-hidden="true"><span class="hmg-cc-glyph">${GLYPH[p.type]}</span></span>`
          : "";
        const targetDot = targetSet.has(sq) ? `<span class="hmg-cc-dot" aria-hidden="true"></span>` : "";
        html += `<button type="button" class="${cls.join(" ")}" data-sq="${sq}" aria-label="${squareLabel(sq, p)}" aria-pressed="${selected === sq}">${targetDot}${piece}</button>`;
      }
    }
    boardEl.innerHTML = html;
  }

  function renderAll() {
    renderLevels();
    renderBoard();
    renderStatus();
    renderStats();
  }

  function clearBot() {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    thinking = false;
  }

  function progress() {
    const rec = ctx?.storage?.loadRecords("cartoonchess") || {};
    return { wins: Number(rec.wins) || 0, losses: Number(rec.losses) || 0, draws: Number(rec.draws) || 0 };
  }

  function recordResult(outcome) {
    if (recorded || !ctx) return;
    recorded = true;
    const rec = progress();
    if (outcome === "win") rec.wins += 1;
    else if (outcome === "lose") rec.losses += 1;
    else rec.draws += 1;
    ctx.storage.saveRecords("cartoonchess", rec);
  }

  function checkOver() {
    if (!over && chess.isCheckmate()) {
      over = true;
      result = chess.turn() === HUMAN ? "lose" : "win";
    } else if (!over && (chess.isStalemate() || chess.isDraw())) {
      over = true;
      result = "draw";
    }
    if (!over) return false;
    recordResult(result);
    renderAll();
    ctx.save();
    ctx.sync();
    ctx.finish({
      outcome: result,
      title: statusText(),
      text: result === "win" ? t("cartoonchess.winText") : result === "lose" ? t("cartoonchess.loseText") : t("cartoonchess.drawText"),
    });
    return true;
  }

  function scheduleBot(delay = 430) {
    if (destroyed || paused || over || chess.turn() !== BOT || botTimer) return;
    thinking = true;
    renderStatus();
    botTimer = setTimeout(() => {
      botTimer = null;
      if (destroyed || paused || over || chess.turn() !== BOT) { thinking = false; renderStatus(); return; }
      const mv = chooseBotMove(chess, level);
      thinking = false;
      if (!mv) { renderAll(); return; }
      let made = null;
      try { made = chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion || "q" }); } catch { made = null; }
      if (!made) { renderAll(); return; }
      fens.push(chess.fen());
      if (fens.length > MAX_HISTORY) fens = fens.slice(-MAX_HISTORY);
      lastMove = { from: made.from, to: made.to };
      selected = null;
      targets = [];
      renderAll();
      if (checkOver()) return;
      ctx.save();
      ctx.sync();
    }, delay);
  }

  function makeMove(from, to) {
    if (destroyed || over || thinking || paused || chess.turn() !== HUMAN) return false;
    let made = null;
    try { made = chess.move({ from, to, promotion: "q" }); } catch { made = null; }
    if (!made) return false;
    fens.push(chess.fen());
    if (fens.length > MAX_HISTORY) fens = fens.slice(-MAX_HISTORY);
    selected = null;
    targets = [];
    lastMove = { from: made.from, to: made.to };
    renderAll();
    if (checkOver()) return true;
    ctx.save();
    ctx.sync();
    scheduleBot();
    return true;
  }

  function onBoardClick(e) {
    if (destroyed || over || thinking || paused || chess.turn() !== HUMAN) return;
    const sqBtn = e.target.closest?.("[data-sq]");
    if (!sqBtn || !boardEl || !boardEl.contains(sqBtn)) return;
    const sq = sqBtn.dataset.sq;
    if (selected && targets.includes(sq)) {
      makeMove(selected, sq);
      return;
    }
    const piece = chess.get(sq);
    if (piece && piece.color === HUMAN) {
      if (selected === sq) { selected = null; targets = []; }
      else {
        selected = sq;
        targets = chess.moves({ square: sq, verbose: true }).map((m) => m.to);
      }
    } else {
      selected = null;
      targets = [];
    }
    renderBoard();
  }

  function onKey(e) {
    if (e.key === "Escape") {
      selected = null;
      targets = [];
      renderBoard();
    }
  }

  function undoMove() {
    if (destroyed || fens.length <= 1 || over) return;
    clearBot();
    if (chess.turn() === HUMAN) {
      fens.pop();
      if (fens.length > 1) fens.pop();
    } else {
      fens.pop();
    }
    try { chess = new Chess(fens[fens.length - 1]); }
    catch { resetState(); }
    over = false;
    result = "";
    recorded = false;
    selected = null;
    targets = [];
    lastMove = null;
    renderAll();
    if (ctx) { ctx.save(); ctx.sync(); }
  }

  function restart() {
    clearBot();
    resetState();
    renderAll();
    if (ctx) { ctx.save(); ctx.sync(); }
  }

  function build() {
    root = el("div", "hmg-cc");
    const controls = el("div", "hmg-controls");
    levelSeg = el("div", "hmg-seg");
    levelSeg.setAttribute("role", "group");
    levelSeg.setAttribute("aria-label", t("cartoonchess.level"));
    for (const key of LEVELS) {
      const b = el("button", "hmg-seg-btn", t(`cartoonchess.${key}`));
      b.type = "button";
      b.setAttribute("aria-pressed", String(key === level));
      b.addEventListener("click", () => {
        if (level === key) return;
        level = key;
        renderAll();
        if (ctx) { ctx.save(); ctx.sync(); }
      });
      levelBtns[key] = b;
      levelSeg.append(b);
    }
    controls.append(levelSeg);

    const stats = el("div", "hmg-stats");
    movesStat = stat(t("cartoonchess.moves"), "0");
    levelStat = stat(t("cartoonchess.level"), t(`cartoonchess.${level}`));
    stats.append(movesStat.box, levelStat.box);

    statusEl = el("div", "hmg-cc-status");
    statusEl.setAttribute("aria-live", "polite");

    boardEl = el("div", "hmg-cc-board");
    boardEl.setAttribute("role", "group");
    boardEl.setAttribute("aria-label", t("cartoonchess.boardLabel"));

    const hintEl = el("p", "hmg-hint", t("cartoonchess.hint"));
    root.append(controls, stats, statusEl, boardEl, hintEl);
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      paused = false;
      level = "normal";
      resetState();
      build();
      container.append(root);
      boardEl.addEventListener("click", onBoardClick);
      document.addEventListener("keydown", onKey);
      renderAll();
    },
    destroy() {
      destroyed = true;
      clearBot();
      document.removeEventListener("keydown", onKey);
      boardEl?.removeEventListener("click", onBoardClick);
      root?.remove();
      root = null;
      boardEl = null;
      statusEl = null;
      levelSeg = null;
      movesStat = null;
      levelStat = null;
      ctx = null;
    },
    pause() {
      paused = true;
      clearBot();
      renderStatus();
    },
    resume() {
      if (destroyed) return;
      paused = false;
      renderStatus();
      if (!over && chess.turn() === BOT && !botTimer) scheduleBot(260);
    },
    restart,
    undo: undoMove,
    canUndo() {
      return !over && !thinking && !botTimer && fens.length > 1;
    },
    saveState() {
      return JSON.stringify({
        v: 1,
        fens: fens.slice(-MAX_HISTORY),
        level,
        over,
        result,
      });
    },
    loadState(json) {
      try {
        const data = typeof json === "string" ? JSON.parse(json) : json;
        if (!data || data.v !== 1 || !Array.isArray(data.fens)) return false;
        const list = validFens(data.fens);
        if (!list) return false;
        let restored;
        try { restored = new Chess(list[list.length - 1]); } catch { return false; }
        clearBot();
        chess = restored;
        fens = list;
        level = LEVELS.includes(data.level) ? data.level : "normal";
        over = !!data.over;
        result = ["win", "lose", "draw"].includes(data.result) ? data.result : (over ? "draw" : "");
        recorded = over;
        selected = null;
        targets = [];
        lastMove = null;
        renderAll();
        if (!over && chess.turn() === BOT) scheduleBot(260);
        return true;
      } catch { return false; }
    },
    recordRows() {
      const rec = progress();
      return [
        { label: t("cartoonchess.recordsWins"), value: String(rec.wins) },
        { label: t("cartoonchess.recordsLosses"), value: String(rec.losses) },
        { label: t("cartoonchess.recordsDraws"), value: String(rec.draws) },
      ];
    },
  };
}
