// Tic-tac-toe: 3x3 (3 in a row) and 5x5 (4 in a row), AI or two players.
import { chooseMove, getWinner, boardFull, winLength } from "./ai.js";

const marks = ["X", "O"];
const other = (m) => (m === "X" ? "O" : "X");

export function createTtt() {
  let root = null;
  let ctx = null;
  let st = null;
  let aiTimer = null;
  let paused = false;

  const t = (key, params) => ctx.i18n.t(key, params);
  const hardMode = () => st.mode === "ai" && (st.size === 5 || st.difficulty === "hard");

  function freshState(opts = {}) {
    const size = opts.size === 5 ? 5 : 3;
    const mode = opts.mode === "two" ? "two" : "ai";
    const difficulty = size === 5 ? "hard" : opts.difficulty === "easy" ? "easy" : "hard";
    const humanFirst = opts.humanFirst !== false;
    const twoFirst = opts.twoFirst === "O" ? "O" : "X";
    const humanMark = mode === "ai" ? (humanFirst ? "X" : "O") : null;
    const aiMark = mode === "ai" ? other(humanMark) : null;
    const startMark = mode === "ai" ? (humanFirst ? "X" : "O") : twoFirst;
    return {
      v: 1, size, mode, difficulty, humanFirst, twoFirst, humanMark, aiMark,
      board: Array(size * size).fill(null),
      turn: startMark,
      winner: null,
      winLine: [],
      moves: [],
      series: { X: 0, O: 0, draws: 0 },
      streak: 0,
    };
  }

  function startMark() {
    return st.mode === "ai" ? (st.humanFirst ? "X" : "O") : st.twoFirst;
  }

  function nextTurnAfterMoves() {
    if (!st.moves.length) return startMark();
    return other(st.moves[st.moves.length - 1].mark);
  }

  function clearAi() {
    if (aiTimer !== null) { clearTimeout(aiTimer); aiTimer = null; }
  }

  function loadRecords() {
    const r = ctx.storage.loadRecords("ttt");
    return { bestStreak: Number.isFinite(r.bestStreak) && r.bestStreak > 0 ? Math.floor(r.bestStreak) : 0 };
  }

  function scheduleAi() {
    clearAi();
    if (!st || paused || ctx === null) return;
    if (st.mode !== "ai" || st.winner || boardFull(st.board) || st.turn !== st.aiMark) return;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (!st || paused || st.winner || st.turn !== st.aiMark) return;
      const idx = chooseMove(st.board, st.size, st.aiMark, st.humanMark, st.difficulty);
      if (idx >= 0 && idx < st.board.length && !st.board[idx]) applyMove(idx, false);
    }, 120);
  }

  function updateRecordsAfterEnd() {
    if (!hardMode()) return;
    const records = loadRecords();
    if (st.winner === st.humanMark) {
      st.streak += 1;
      if (st.streak > records.bestStreak) ctx.storage.saveRecords("ttt", { ...records, bestStreak: st.streak });
    } else if (st.winner || boardFull(st.board)) {
      st.streak = 0;
    }
  }

  function applyMove(idx, byHuman) {
    if (!st || st.winner || idx < 0 || idx >= st.board.length || st.board[idx]) return;
    if (st.mode === "ai") {
      if (byHuman && st.turn !== st.humanMark) return;
      if (!byHuman && st.turn !== st.aiMark) return;
    }
    const mark = st.turn;
    st.board[idx] = mark;
    st.moves.push({ idx, mark });
    const win = getWinner(st.board, st.size, winLength(st.size));
    if (win) {
      st.winner = win.mark;
      st.winLine = win.line;
      if (win.mark === "X") st.series.X += 1; else st.series.O += 1;
      updateRecordsAfterEnd();
    } else if (boardFull(st.board)) {
      st.winner = "draw";
      st.series.draws += 1;
      updateRecordsAfterEnd();
    } else {
      st.turn = other(mark);
    }
    ctx.save();
    render();
    ctx.sync();
    if (st.winner) {
      const outcome = st.winner === "draw" ? "draw" : (st.mode === "ai" && st.winner !== st.humanMark ? "lose" : "win");
      const series = `${t("ttt.series")}: X ${st.series.X} : ${st.series.O} O · ${t("ttt.draws")} ${st.series.draws}`;
      if (ctx.finish) ctx.finish({ outcome, title: statusText(), text: series });
    }
    if (!st.winner) scheduleAi();
  }

  function undo() {
    if (!canUndo()) return;
    clearAi();
    if (st.mode === "two") {
      const last = st.moves.pop();
      if (!last) return;
      st.board[last.idx] = null;
      st.turn = last.mark;
    } else {
      let popped = 0;
      while (st.moves.length && popped < 2) {
        const last = st.moves.pop();
        st.board[last.idx] = null;
        popped += 1;
        if (nextTurnAfterMoves() === st.humanMark) break;
      }
      st.turn = nextTurnAfterMoves();
    }
    st.winner = null;
    st.winLine = [];
    ctx.save();
    render();
    ctx.sync();
    scheduleAi();
  }

  function canUndo() {
    if (!st || st.winner || !st.moves.length) return false;
    if (st.mode === "two") return true;
    if (paused) return false;
    return st.moves.some((m) => m.mark === st.humanMark);
  }

  function statusText() {
    if (st.winner === "draw") return t("ttt.draw");
    if (st.winner) {
      if (st.mode === "ai") return st.winner === st.humanMark ? t("ttt.winHuman") : t("ttt.winAi");
      return st.winner === "X" ? t("ttt.winX") : t("ttt.winO");
    }
    if (st.mode === "ai") {
      if (st.turn === st.aiMark) return t("player.thinking");
      return `${t("ttt.turnHuman")} (${st.humanMark})`;
    }
    return st.turn === "X" ? t("ttt.turnX") : t("ttt.turnO");
  }

  function seg(labelKey, action, options, activeValue) {
    const wrap = document.createElement("div");
    wrap.className = "hmg-field";
    const label = document.createElement("span");
    label.className = "hmg-label";
    label.textContent = t(labelKey);
    const group = document.createElement("div");
    group.className = "hmg-seg";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", t(labelKey));
    for (const opt of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t(opt.labelKey);
      b.dataset.action = action;
      b.dataset.value = String(opt.value);
      b.className = opt.value === activeValue ? "is-active" : "";
      b.setAttribute("aria-pressed", opt.value === activeValue ? "true" : "false");
      group.appendChild(b);
    }
    wrap.append(label, group);
    return wrap;
  }

  function render() {
    if (!root || !st) return;
    root.textContent = "";
    const controls = document.createElement("div");
    controls.className = "hmg-controls";
    controls.append(seg("ttt.size", "size", [
      { value: 3, labelKey: "ttt.size3" }, { value: 5, labelKey: "ttt.size5" },
    ], st.size));
    controls.append(seg("ttt.mode", "mode", [
      { value: "ai", labelKey: "ttt.modeAi" }, { value: "two", labelKey: "ttt.modeTwo" },
    ], st.mode));
    if (st.mode === "ai") {
      if (st.size === 3) {
        controls.append(seg("ttt.level", "difficulty", [
          { value: "easy", labelKey: "ttt.easy" }, { value: "hard", labelKey: "ttt.hard" },
        ], st.difficulty));
      }
      controls.append(seg("ttt.first", "first", [
        { value: "human", labelKey: "ttt.firstHuman" }, { value: "ai", labelKey: "ttt.firstAi" },
      ], st.humanFirst ? "human" : "ai"));
    } else {
      controls.append(seg("ttt.first", "first", [
        { value: "X", labelKey: "ttt.firstX" }, { value: "O", labelKey: "ttt.firstO" },
      ], st.twoFirst));
    }
    root.appendChild(controls);

    const stats = document.createElement("div");
    stats.className = "hmg-stats";
    const addStat = (label, value) => {
      const s = document.createElement("div");
      s.className = "hmg-stat";
      const l = document.createElement("span"); l.textContent = label;
      const v = document.createElement("strong"); v.textContent = String(value);
      s.append(l, v); stats.appendChild(s);
    };
    addStat(t("ttt.series"), `X ${st.series.X} : ${st.series.O} O · ${t("ttt.draws")} ${st.series.draws}`);
    if (st.mode === "ai") addStat(t("ttt.streak"), st.streak);
    root.appendChild(stats);

    const board = document.createElement("div");
    board.className = `hmg-ttt-board is-${st.size}`;
    board.setAttribute("role", "grid");
    const humanCanPlay = st.mode === "two" || st.turn === st.humanMark;
    for (let i = 0; i < st.board.length; i++) {
      const mark = st.board[i];
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "hmg-ttt-cell";
      cell.dataset.action = "cell";
      cell.dataset.index = String(i);
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `${Math.floor(i / st.size) + 1}×${(i % st.size) + 1}${mark ? ": " + mark : ""}`);
      if (mark) { cell.textContent = mark; cell.classList.add(mark === "X" ? "is-x" : "is-o"); }
      if (st.winLine.includes(i)) cell.classList.add("is-win");
      if (mark || st.winner || !humanCanPlay) cell.disabled = true;
      board.appendChild(cell);
    }
    root.appendChild(board);

    const status = document.createElement("p");
    status.className = "hmg-ttt-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = statusText();
    root.appendChild(status);
    if (st.mode === "two") {
      const hint = document.createElement("p");
      hint.className = "hmg-hint";
      hint.textContent = t("ttt.twoHint");
      root.appendChild(hint);
    }
    if (paused && st.mode === "ai" && st.turn === st.aiMark && !st.winner) {
      const p = document.createElement("p");
      p.className = "hmg-hint";
      p.textContent = t("player.thinking");
      root.appendChild(p);
    }
  }

  function resetAll(settings) {
    clearAi();
    st = freshState(settings);
    paused = false;
    if (ctx) ctx.clearSave();
    render();
    if (ctx) ctx.sync();
    scheduleAi();
  }

  function onClick(e) {
    if (!root || !st) return;
    const target = e.target.closest("[data-action]");
    if (!target || !root.contains(target)) return;
    const action = target.dataset.action;
    if (action === "cell") {
      if (st.mode === "ai" && st.turn !== st.humanMark) return;
      applyMove(Number(target.dataset.index), true);
    } else if (action === "size") {
      resetAll({ ...st, size: Number(target.dataset.value), board: undefined, difference: undefined, difficulty: st.difficulty });
    } else if (action === "mode") {
      resetAll({ ...st, mode: target.dataset.value });
    } else if (action === "difficulty") {
      resetAll({ ...st, difficulty: target.dataset.value });
    } else if (action === "first") {
      if (st.mode === "ai") resetAll({ ...st, humanFirst: target.dataset.value === "human" });
      else resetAll({ ...st, twoFirst: target.dataset.value });
    }
  }

  return {
    init(container, context) {
      ctx = context;
      root = document.createElement("div");
      root.className = "hmg-ttt";
      root.addEventListener("click", onClick);
      container.appendChild(root);
      st = freshState({});
      paused = false;
      render();
    },
    destroy() {
      clearAi();
      if (root) root.removeEventListener("click", onClick);
      if (root) root.remove();
      root = null; ctx = null; st = null;
    },
    pause() {
      paused = true;
      clearAi();
    },
    resume() {
      if (!st) return;
      paused = false;
      scheduleAi();
    },
    restart() {
      if (!st) return;
      clearAi();
      const keep = { series: { ...st.series }, streak: st.streak };
      st = { ...freshState(st), series: keep.series, streak: keep.streak };
      paused = false;
      ctx.clearSave();
      render();
      ctx.sync();
      scheduleAi();
    },
    undo,
    canUndo,
    saveState() {
      if (!st) return null;
      return JSON.stringify(st);
    },
    loadState(raw) {
      let data = null;
      try { data = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { data = null; }
      const valid = data && typeof data === "object" && (data.size === 3 || data.size === 5)
        && (data.mode === "ai" || data.mode === "two")
        && Array.isArray(data.board) && data.board.length === data.size * data.size
        && data.board.every((c) => c === null || c === "X" || c === "O")
        && (data.turn === "X" || data.turn === "O")
        && Array.isArray(data.moves)
        && data.moves.every((m) => m && Number.isInteger(m.idx) && m.idx >= 0 && m.idx < data.board.length && (m.mark === "X" || m.mark === "O"));
      if (!valid) {
        clearAi();
        st = freshState({});
        paused = false;
        if (ctx) ctx.clearSave();
        render();
        return;
      }
      const size = data.size;
      const mode = data.mode;
      const difficulty = size === 5 ? "hard" : data.difficulty === "easy" ? "easy" : "hard";
      const humanFirst = data.humanFirst !== false;
      const twoFirst = data.twoFirst === "O" ? "O" : "X";
      const humanMark = mode === "ai" ? (humanFirst ? "X" : "O") : null;
      const aiMark = mode === "ai" ? other(humanMark) : null;
      st = {
        v: 1, size, mode, difficulty, humanFirst, twoFirst, humanMark, aiMark,
        board: data.board.slice(),
        turn: data.turn,
        winner: data.winner === "X" || data.winner === "O" || data.winner === "draw" ? data.winner : null,
        winLine: Array.isArray(data.winLine) ? data.winLine.filter((i) => Number.isInteger(i) && i >= 0 && i < data.board.length) : [],
        moves: data.moves.map((m) => ({ idx: m.idx, mark: m.mark })),
        series: {
          X: Number.isFinite(data.series?.X) ? Math.max(0, Math.floor(data.series.X)) : 0,
          O: Number.isFinite(data.series?.O) ? Math.max(0, Math.floor(data.series.O)) : 0,
          draws: Number.isFinite(data.series?.draws) ? Math.max(0, Math.floor(data.series.draws)) : 0,
        },
        streak: Number.isFinite(data.streak) ? Math.max(0, Math.floor(data.streak)) : 0,
      };
      paused = false;
      render();
      ctx.sync();
      scheduleAi();
    },
    recordRows() {
      const records = loadRecords();
      return [{ label: t("records.bestStreak"), value: records.bestStreak ? String(records.bestStreak) : "—" }];
    },
  };
}
