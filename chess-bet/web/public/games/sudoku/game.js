import { el, btn, stat, fmtTime, shuffle, isTypingTarget, modalOpen } from "../core/helpers.js";

export const SUDOKU_ID = "sudoku";
const SIZES = [4, 9];
const DIFFS = ["easy", "medium", "hard"];
const TARGET = {
  4: { easy: 9, medium: 8, hard: 7 },
  9: { easy: 40, medium: 34, hard: 29 },
};

function pattern(r, c, n) {
  const box = Math.sqrt(n);
  return (box * (r % box) + Math.floor(r / box) + c) % n;
}

function makeSolution(n) {
  const box = Math.sqrt(n);
  const groups = Array.from({ length: box }, (_, i) => i);
  const rows = shuffle(groups).flatMap((g) => shuffle(groups).map((i) => g * box + i));
  const cols = shuffle(groups).flatMap((g) => shuffle(groups).map((i) => g * box + i));
  const nums = shuffle(Array.from({ length: n }, (_, i) => i + 1));
  return rows.flatMap((r) => cols.map((c) => nums[pattern(r, c, n)]));
}

function countSolutions(input, n, limit = 2) {
  const grid = input.slice();
  const boxSize = Math.sqrt(n);
  const boxesCount = n;
  const rows = new Array(n).fill(0);
  const cols = new Array(n).fill(0);
  const boxes = new Array(boxesCount).fill(0);
  const boxOf = (r, c) => Math.floor(r / boxSize) * boxSize + Math.floor(c / boxSize);
  for (let i = 0; i < n * n; i++) {
    const d = grid[i];
    if (!d) continue;
    const r = Math.floor(i / n);
    const c = i % n;
    const bit = 1 << d;
    if ((rows[r] & bit) || (cols[c] & bit) || (boxes[boxOf(r, c)] & bit)) return 0;
    rows[r] |= bit;
    cols[c] |= bit;
    boxes[boxOf(r, c)] |= bit;
  }
  let count = 0;
  const rec = () => {
    if (count >= limit) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = n + 1;
    for (let i = 0; i < n * n; i++) {
      if (grid[i]) continue;
      const r = Math.floor(i / n);
      const c = i % n;
      const used = rows[r] | cols[c] | boxes[boxOf(r, c)];
      let free = 0;
      for (let d = 1; d <= n; d++) if (!(used & (1 << d))) free++;
      if (!free) return;
      if (free < bestCount) {
        best = i;
        bestMask = used;
        bestCount = free;
        if (free === 1) break;
      }
    }
    if (best < 0) { count++; return; }
    const r = Math.floor(best / n);
    const c = best % n;
    const b = boxOf(r, c);
    for (let d = 1; d <= n; d++) {
      const bit = 1 << d;
      if (bestMask & bit) continue;
      grid[best] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      rec();
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      grid[best] = 0;
      if (count >= limit) return;
    }
  };
  rec();
  return count;
}

function generate(n, diff) {
  const solution = makeSolution(n);
  const puzzle = solution.slice();
  const target = TARGET[n][diff];
  let clues = n * n;
  for (const pos of shuffle(Array.from({ length: n * n }, (_, i) => i))) {
    if (clues <= target) break;
    const saved = puzzle[pos];
    puzzle[pos] = 0;
    if (countSolutions(puzzle, n, 2) !== 1) puzzle[pos] = saved;
    else clues--;
  }
  return { puzzle, solution };
}

function peerList(n) {
  const box = Math.sqrt(n);
  const out = Array.from({ length: n * n }, () => []);
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    for (let j = 0; j < n * n; j++) {
      if (i === j) continue;
      const rr = Math.floor(j / n);
      const cc = j % n;
      if (rr === r || cc === c || (Math.floor(rr / box) === Math.floor(r / box) && Math.floor(cc / box) === Math.floor(c / box))) out[i].push(j);
    }
  }
  return out;
}

function validSolution(arr, n) {
  if (!Array.isArray(arr) || arr.length !== n * n) return false;
  const box = Math.sqrt(n);
  for (let r = 0; r < n; r++) {
    const seen = new Set();
    for (let c = 0; c < n; c++) {
      const v = arr[r * n + c];
      if (!Number.isInteger(v) || v < 1 || v > n || seen.has(v)) return false;
      seen.add(v);
    }
  }
  for (let c = 0; c < n; c++) {
    const seen = new Set();
    for (let r = 0; r < n; r++) {
      const v = arr[r * n + c];
      if (seen.has(v)) return false;
      seen.add(v);
    }
  }
  for (let br = 0; br < n; br += box) {
    for (let bc = 0; bc < n; bc += box) {
      const seen = new Set();
      for (let r = br; r < br + box; r++) {
        for (let c = bc; c < bc + box; c++) {
          const v = arr[r * n + c];
          if (seen.has(v)) return false;
          seen.add(v);
        }
      }
    }
  }
  return true;
}

function fresh(size = 9, diff = "easy") {
  const { puzzle, solution } = generate(size, diff);
  return {
    v: 1, size, diff, puzzle, solution, values: puzzle.slice(), notes: new Array(size * size).fill(0),
    hints: 0, time: 0, moves: 0, history: [],
  };
}

function snapshot(s) {
  return { values: s.values.slice(), notes: s.notes.slice(), hints: s.hints, moves: s.moves };
}

function validSave(d) {
  if (!d || !SIZES.includes(d.size) || !DIFFS.includes(d.diff)) return false;
  const size = d.size;
  const len = size * size;
  if (!validSolution(d.solution, size)) return false;
  if (!Array.isArray(d.puzzle) || d.puzzle.length !== len || !Array.isArray(d.values) || d.values.length !== len || !Array.isArray(d.notes) || d.notes.length !== len) return false;
  for (let i = 0; i < len; i++) {
    const p = d.puzzle[i];
    const v = d.values[i];
    if (!Number.isInteger(p) || p < 0 || p > size) return false;
    if (!Number.isInteger(v) || v < 0 || v > size) return false;
    if (p !== 0 && p !== d.solution[i]) return false;
    if (p !== 0 && v !== p) return false;
    if (!Number.isInteger(d.notes[i]) || d.notes[i] < 0 || d.notes[i] >= (1 << size)) return false;
  }
  if (d.values.every((v, i) => v === d.solution[i])) return false;
  if (!Number.isFinite(d.time) || d.time < 0 || !Number.isFinite(d.hints) || d.hints < 0 || !Number.isFinite(d.moves) || d.moves < 0) return false;
  return true;
}

export function createSudoku() {
  let ctx = null;
  let root = null;
  let boardEl = null;
  let padEl = null;
  let notesBtn = null;
  let hintEl = null;
  let sizeBtns = {};
  let diffBtns = {};
  let timeStat = null;
  let movesStat = null;
  let hintsStat = null;
  let state = fresh();
  let peers = peerList(9);
  let selected = -1;
  let notesMode = false;
  let timer = null;
  let solved = false;
  let recorded = false;
  let destroyed = false;
  let keyHandler = null;

  const t = (k, p) => ctx.i18n.t(k, p);

  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function startTimer() {
    stopTimer();
    if (solved || destroyed) return;
    timer = setInterval(() => {
      if (destroyed || solved || state.over) return;
      state.time++;
      if (timeStat) timeStat.value.textContent = fmtTime(state.time);
      if (state.time % 5 === 0) ctx.save();
    }, 1000);
  }

  function conflicts() {
    const n = state.size;
    const box = Math.sqrt(n);
    const bad = new Set();
    const addDup = (cells) => {
      const by = new Map();
      for (const i of cells) {
        const v = state.values[i];
        if (!v) continue;
        if (!by.has(v)) by.set(v, []);
        by.get(v).push(i);
      }
      for (const list of by.values()) if (list.length > 1) list.forEach((i) => bad.add(i));
    };
    for (let r = 0; r < n; r++) addDup(Array.from({ length: n }, (_, c) => r * n + c));
    for (let c = 0; c < n; c++) addDup(Array.from({ length: n }, (_, r) => r * n + c));
    for (let br = 0; br < n; br += box) {
      for (let bc = 0; bc < n; bc += box) {
        const cells = [];
        for (let r = br; r < br + box; r++) for (let c = bc; c < bc + box; c++) cells.push(r * n + c);
        addDup(cells);
      }
    }
    return bad;
  }

  function syncControls() {
    for (const [key, b] of Object.entries(sizeBtns)) {
      const on = state.size === Number(key);
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    for (const [key, b] of Object.entries(diffBtns)) {
      const on = state.diff === key;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    if (notesBtn) {
      notesBtn.classList.toggle("is-active", notesMode);
      notesBtn.setAttribute("aria-pressed", String(notesMode));
    }
  }

  function renderStats() {
    timeStat.value.textContent = fmtTime(state.time);
    movesStat.value.textContent = String(state.moves);
    hintsStat.value.textContent = String(state.hints);
  }

  function renderPad() {
    padEl.textContent = "";
    for (let d = 1; d <= state.size; d++) {
      const b = btn("hmg-sud-num", String(d), "", t("sudoku.number", { n: d }));
      b.addEventListener("click", () => place(d));
      padEl.append(b);
    }
  }

  function renderBoard() {
    boardEl.textContent = "";
    boardEl.style.setProperty("--sud-n", String(state.size));
    boardEl.classList.toggle("is-small", state.size === 4);
    const n = state.size;
    const box = Math.sqrt(n);
    const bad = conflicts();
    const sel = selected;
    const sr = sel >= 0 ? Math.floor(sel / n) : -1;
    const sc = sel >= 0 ? sel % n : -1;
    const sb = sel >= 0 ? Math.floor(sr / box) * box + Math.floor(sc / box) : -1;
    const sv = sel >= 0 ? state.values[sel] : 0;
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const c = i % n;
      const b = Math.floor(r / box) * box + Math.floor(c / box);
      const cell = btn("hmg-sud-cell", "");
      cell.dataset.idx = String(i);
      const given = state.puzzle[i] !== 0;
      if (given) cell.classList.add("is-given");
      if ((c + 1) % box === 0 && c + 1 < n) cell.classList.add("is-box-r");
      if ((r + 1) % box === 0 && r + 1 < n) cell.classList.add("is-box-b");
      if (i === sel) cell.classList.add("is-selected");
      else if (sel >= 0) {
        if (r === sr || c === sc || b === sb) cell.classList.add("is-peer");
        if (sv && state.values[i] === sv) cell.classList.add("is-same");
      }
      if (bad.has(i)) cell.classList.add("is-conflict");
      if (state.values[i]) {
        cell.append(el("span", "hmg-sud-val", String(state.values[i])));
        cell.setAttribute("aria-label", t("sudoku.cellValue", { row: r + 1, col: c + 1, value: state.values[i] }));
      } else if (state.notes[i]) {
        const wrap = el("span", "hmg-sud-notes");
        wrap.style.setProperty("--notes-cols", String(box));
        for (let d = 1; d <= n; d++) {
          const dot = el("span", "hmg-sud-note", String(d));
          if (!(state.notes[i] & (1 << (d - 1)))) dot.classList.add("is-off");
          wrap.append(dot);
        }
        cell.append(wrap);
        cell.setAttribute("aria-label", t("sudoku.cellNotes", { row: r + 1, col: c + 1 }));
      } else {
        cell.setAttribute("aria-label", t("sudoku.cellEmpty", { row: r + 1, col: c + 1 }));
      }
      cell.addEventListener("click", () => {
        selected = i;
        renderBoard();
      });
      boardEl.append(cell);
    }
  }

  function update() {
    syncControls();
    renderStats();
    renderBoard();
    renderPad();
    ctx?.sync();
  }

  function isSolved() {
    return state.values.every((v, i) => v === state.solution[i]);
  }

  function finish() {
    if (recorded) return;
    recorded = true;
    solved = true;
    stopTimer();
    const rec = ctx.storage.loadRecords() || {};
    const key = `${state.size}-${state.diff}`;
    const prev = Number(rec[key]);
    if (!prev || state.time < prev) rec[key] = state.time;
    ctx.storage.saveRecords(rec);
    update();
    ctx.finish({
      outcome: "win", title: t("sudoku.win"),
      text: t("sudoku.winText", { time: fmtTime(state.time), hints: state.hints }),
    });
  }

  function pushHistory() {
    state.history.push(snapshot(state));
    if (state.history.length > 60) state.history.shift();
  }

  function afterInput() {
    ctx.save();
    update();
    if (isSolved()) finish();
  }

  function place(d) {
    if (solved || selected < 0 || selected >= state.size * state.size) return;
    if (state.puzzle[selected] !== 0) return;
    if (notesMode) {
      if (state.values[selected] !== 0) return;
      pushHistory();
      state.notes[selected] ^= 1 << (d - 1);
      state.moves++;
      afterInput();
      return;
    }
    if (state.values[selected] === d) return;
    pushHistory();
    state.values[selected] = d;
    state.notes[selected] = 0;
    for (const p of peers[selected]) state.notes[p] &= ~(1 << (d - 1));
    state.moves++;
    afterInput();
  }

  function erase() {
    if (solved || selected < 0 || selected >= state.size * state.size) return;
    if (state.puzzle[selected] !== 0) return;
    if (state.values[selected] === 0 && state.notes[selected] === 0) return;
    pushHistory();
    state.values[selected] = 0;
    state.notes[selected] = 0;
    state.moves++;
    afterInput();
  }

  function hint() {
    if (solved) return;
    let target = -1;
    if (selected >= 0 && state.puzzle[selected] === 0 && state.values[selected] !== state.solution[selected]) target = selected;
    if (target < 0) target = state.values.findIndex((v, i) => v !== state.solution[i]);
    if (target < 0) return;
    pushHistory();
    const d = state.solution[target];
    state.values[target] = d;
    state.notes[target] = 0;
    for (const p of peers[target]) state.notes[p] &= ~(1 << (d - 1));
    state.hints++;
    state.moves++;
    selected = target;
    afterInput();
  }

  function undo() {
    if (solved || !state.history.length) return;
    const snap = state.history.pop();
    state.values = snap.values.slice();
    state.notes = snap.notes.slice();
    state.hints = snap.hints;
    state.moves = snap.moves;
    ctx.save();
    update();
  }

  function reset(size = state.size, diff = state.diff) {
    stopTimer();
    state = fresh(size, diff);
    peers = peerList(size);
    selected = -1;
    solved = false;
    recorded = false;
    startTimer();
    ctx.save();
    update();
  }

  function build() {
    root = el("div", "hmg-sud");
    const controls = el("div", "hmg-controls");
    const sizeSeg = el("div", "hmg-seg");
    sizeSeg.setAttribute("role", "group");
    sizeSeg.setAttribute("aria-label", t("sudoku.size"));
    for (const n of SIZES) {
      const b = btn("hmg-seg-btn", `${n}×${n}`);
      b.addEventListener("click", () => { if (state.size !== n) reset(n, state.diff); });
      sizeBtns[String(n)] = b;
      sizeSeg.append(b);
    }
    const diffSeg = el("div", "hmg-seg");
    diffSeg.setAttribute("role", "group");
    diffSeg.setAttribute("aria-label", t("sudoku.difficulty"));
    for (const d of DIFFS) {
      const b = btn("hmg-seg-btn", t(`sudoku.${d}`));
      b.addEventListener("click", () => { if (state.diff !== d) reset(state.size, d); });
      diffBtns[d] = b;
      diffSeg.append(b);
    }
    const tools = el("div", "hmg-sud-tools");
    notesBtn = btn("hmg-btn hmg-sud-tool", "✎ " + t("sudoku.notes"));
    notesBtn.addEventListener("click", () => { notesMode = !notesMode; syncControls(); });
    const eraseBtn = btn("hmg-btn hmg-sud-tool", "⌫ " + t("sudoku.erase"));
    eraseBtn.addEventListener("click", erase);
    const hintBtn = btn("hmg-btn hmg-sud-tool", "💡 " + t("sudoku.hint"));
    hintBtn.addEventListener("click", hint);
    const newBtn = btn("hmg-btn hmg-sud-tool", "✦ " + t("sudoku.new"));
    newBtn.addEventListener("click", () => reset(state.size, state.diff));
    tools.append(notesBtn, eraseBtn, hintBtn, newBtn);
    controls.append(sizeSeg, diffSeg, tools);

    const stats = el("div", "hmg-stats");
    timeStat = stat(t("sudoku.time"), "0:00");
    movesStat = stat(t("sudoku.moves"), "0");
    hintsStat = stat(t("sudoku.hintCount"), "0");
    stats.append(timeStat.box, movesStat.box, hintsStat.box);

    boardEl = el("div", "hmg-sud-board");
    boardEl.setAttribute("role", "group");
    boardEl.setAttribute("aria-label", t("sudoku.boardLabel"));
    padEl = el("div", "hmg-sud-pad");
    hintEl = el("p", "hmg-hint", t("sudoku.hintText"));
    root.append(controls, stats, boardEl, padEl, hintEl);
  }

  keyHandler = (e) => {
    if (modalOpen() || isTypingTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key;
    if (/^[1-9]$/.test(key)) {
      const d = Number(key);
      if (d <= state.size) { e.preventDefault(); place(d); }
      return;
    }
    if (key === "Backspace" || key === "Delete" || key === "0") { e.preventDefault(); erase(); return; }
    if (key.toLowerCase() === "n") { e.preventDefault(); notesMode = !notesMode; syncControls(); return; }
    if (key.toLowerCase() === "h") { e.preventDefault(); hint(); return; }
    const dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (dirs[key]) {
      e.preventDefault();
      const n = state.size;
      const cur = selected < 0 ? 0 : selected;
      let r = Math.floor(cur / n) + dirs[key][0];
      let c = (cur % n) + dirs[key][1];
      r = Math.max(0, Math.min(n - 1, r));
      c = Math.max(0, Math.min(n - 1, c));
      selected = r * n + c;
      renderBoard();
    }
  };

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh();
      peers = peerList(9);
      selected = -1;
      notesMode = false;
      solved = false;
      recorded = false;
      build();
      container.append(root);
      document.addEventListener("keydown", keyHandler);
      startTimer();
      update();
    },
    destroy() {
      destroyed = true;
      stopTimer();
      document.removeEventListener("keydown", keyHandler);
      root?.remove();
    },
    pause() { stopTimer(); },
    resume() { if (!solved) startTimer(); },
    saveState() {
      return JSON.stringify({ ...state, history: state.history.slice(-40) });
    },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!validSave(d)) return false;
        const history = [];
        if (Array.isArray(d.history)) {
          for (const h of d.history.slice(-40)) {
            if (!h || !Array.isArray(h.values) || h.values.length !== d.size * d.size || !Array.isArray(h.notes) || h.notes.length !== d.size * d.size) continue;
            if (!h.values.every((v) => Number.isInteger(v) && v >= 0 && v <= d.size)) continue;
            if (!h.notes.every((v) => Number.isInteger(v) && v >= 0 && v < (1 << d.size))) continue;
            history.push({ values: h.values.slice(), notes: h.notes.slice(), hints: Math.max(0, Number(h.hints) || 0), moves: Math.max(0, Number(h.moves) || 0) });
          }
        }
        state = {
          v: 1, size: d.size, diff: d.diff, puzzle: d.puzzle.slice(), solution: d.solution.slice(),
          values: d.values.slice(), notes: d.notes.slice(), hints: Math.floor(d.hints), time: Math.floor(d.time),
          moves: Math.floor(d.moves), history,
        };
        peers = peerList(state.size);
        selected = -1;
        solved = false;
        recorded = false;
        startTimer();
        update();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(state.size, state.diff); },
    canUndo() { return state.history.length > 0 && !solved; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      const rows = [];
      for (const n of SIZES) {
        for (const d of DIFFS) {
          const key = `${n}-${d}`;
          if (Number(rec[key]) > 0) {
            rows.push({ label: t("sudoku.bestRow", { size: n, diff: t(`sudoku.${d}`) }), value: fmtTime(rec[key]) });
          }
        }
      }
      return rows.length ? rows : [{ label: t("sudoku.noRecords"), value: "—" }];
    },
  };
}
