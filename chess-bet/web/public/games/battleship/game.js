import { el, btn, stat } from "../core/helpers.js";

export const BATTLESHIP_ID = "battleship";
const SIZE = 10;
const SIZES = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
const ORIENT = [[0, 1], [1, 0]];

const coord = (r, c) => r * SIZE + c;
const cellName = (i) => String.fromCharCode(65 + (i % SIZE)) + (Math.floor(i / SIZE) + 1);

const fresh = () => ({
  v: 1,
  phase: "place",
  horizontal: true,
  placed: [],
  shipsHuman: [],
  shipsAi: [],
  shotsHuman: new Array(100).fill(0),
  shotsAi: new Array(100).fill(0),
  turn: "human",
  lastH: 0,
  lastA: 0,
  winner: 0,
});

const shipCells = (len, horizontal, r0, c0) => {
  const cells = [];
  for (let k = 0; k < len; k++) {
    const r = r0 + (horizontal ? 0 : k);
    const c = c0 + (horizontal ? k : 0);
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return null;
    cells.push(coord(r, c));
  }
  return cells;
};

const fits = (ships, cells) => {
  const busy = new Set();
  for (const s of ships) {
    for (const x of s.cells) {
      const r = Math.floor(x / SIZE);
      const c = x % SIZE;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) busy.add(coord(rr, cc));
      }
    }
  }
  return cells.every((x) => !busy.has(x));
};

function randomShips() {
  const ships = [];
  for (const len of SIZES) {
    for (let attempt = 0; attempt < 5000; attempt++) {
      const horizontal = Math.random() < 0.5;
      const cells = shipCells(len, horizontal, Math.floor(Math.random() * SIZE), Math.floor(Math.random() * SIZE));
      if (cells && fits(ships, cells)) { ships.push({ len, cells }); break; }
    }
  }
  return ships;
}

const allSunk = (ships, shots) => ships.every((s) => s.cells.every((x) => shots[x] === 2));

function sunkSet(ships, shots) {
  const out = new Set();
  for (const s of ships) if (s.cells.every((x) => shots[x] === 2)) for (const x of s.cells) out.add(x);
  return out;
}

const intercept = (a, b) => a.some((c) => b.includes(c));

function chooseAiShot(s) {
  const unknown = [];
  for (let i = 0; i < 100; i++) if (s.shotsAi[i] === 0) unknown.push(i);
  if (!unknown.length) return -1;
  for (const ship of s.shipsHuman) {
    const hits = ship.cells.filter((x) => s.shotsAi[x] === 2);
    if (!hits.length || ship.cells.every((x) => s.shotsAi[x] === 2)) continue;
    const cands = new Set();
    for (const x of hits) {
      const r = Math.floor(x / SIZE);
      const c = x % SIZE;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) {
          const y = coord(rr, cc);
          if (s.shotsAi[y] === 0) cands.add(y);
        }
      }
    }
    if (cands.size) return [...cands][Math.floor(Math.random() * cands.size)];
  }
  const even = unknown.filter((x) => ((Math.floor(x / SIZE) + (x % SIZE)) % 2) === 0);
  const pool = even.length ? even : unknown;
  return pool[Math.floor(Math.random() * pool.length)];
}

const validShip = (s) => !!s && Number.isInteger(s.len) && s.len >= 1 && s.len <= 4 && Array.isArray(s.cells) && s.cells.length === s.len && s.cells.every((x) => Number.isInteger(x) && x >= 0 && x < 100);
const validShips = (arr) => Array.isArray(arr) && arr.every(validShip);
const validShots = (arr) => Array.isArray(arr) && arr.length === 100 && arr.every((v) => v === 0 || v === 1 || v === 2);

export function createBattleship() {
  let ctx = null;
  let root = null;
  let statusEl = null;
  let eventEl = null;
  let enemyEl = null;
  let ownEl = null;
  let enemyStat = null;
  let ownStat = null;
  let phaseBox = null;
  let battleBox = null;
  let orientBtn = null;
  let startBtn = null;
  let aiTimer = null;
  let placeMsg = "";
  let recorded = false;
  let destroyed = false;
  let state = fresh();

  const t = (k, p) => ctx.i18n.t(k, p);
  const stopAi = () => { if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } };

  function eventText(code) {
    return code === 3 ? t("battleship.sunk") : code === 2 ? t("battleship.hit") : code === 1 ? t("battleship.miss") : "";
  }

  function renderPlace() {
    phaseBox.hidden = false;
    battleBox.hidden = true;
    eventEl.textContent = "";
    orientBtn.textContent = state.horizontal ? t("battleship.horizontal") : t("battleship.vertical");
    const left = SIZES.length - state.placed.length;
    statusEl.textContent = placeMsg || (left > 0 ? t("battleship.nextShip", { len: SIZES[state.placed.length], n: left }) : t("battleship.allPlaced"));
    startBtn.disabled = left > 0;
    ownEl.textContent = "";
    const occupied = new Set();
    for (const s of state.placed) for (const x of s.cells) occupied.add(x);
    for (let i = 0; i < 100; i++) {
      const r = Math.floor(i / SIZE);
      const c = i % SIZE;
      const cell = btn("hmg-bs-cell", "");
      cell.setAttribute("aria-label", t("battleship.cellShip") + " " + cellName(i));
      if (occupied.has(i)) cell.classList.add("is-ship");
      cell.addEventListener("click", () => placeAt(r, c));
      ownEl.append(cell);
    }
  }

  function renderBattle() {
    phaseBox.hidden = true;
    battleBox.hidden = false;
    const enemySunk = sunkSet(state.shipsAi, state.shotsHuman);
    const ownSunk = sunkSet(state.shipsHuman, state.shotsAi);
    const ownHitCell = new Set(state.shipsHuman.flatMap((s) => s.cells));
    enemyStat.value.textContent = String(state.shipsAi.filter((s) => !s.cells.every((x) => state.shotsHuman[x] === 2)).length);
    ownStat.value.textContent = String(state.shipsHuman.filter((s) => !s.cells.every((x) => state.shotsAi[x] === 2)).length);
    statusEl.textContent = state.winner ? (state.winner === 1 ? t("battleship.win") : t("battleship.lose")) : state.turn === "human" ? t("battleship.yourTurn") : t("battleship.aiTurn");
    const parts = [];
    if (state.lastH) parts.push(t("battleship.you") + ": " + eventText(state.lastH));
    if (state.lastA) parts.push(t("battleship.ai") + ": " + eventText(state.lastA));
    eventEl.textContent = parts.join(" · ");
    enemyEl.textContent = "";
    ownEl.textContent = "";
    for (let i = 0; i < 100; i++) {
      const e = btn("hmg-bs-cell", "");
      const eh = state.shotsHuman[i];
      if (enemySunk.has(i)) e.classList.add("is-sunk");
      else if (eh === 2) e.classList.add("is-hit");
      else if (eh === 1) e.classList.add("is-miss");
      e.setAttribute("aria-label", cellName(i) + " " + (enemySunk.has(i) ? t("battleship.cellSunk") : eh === 2 ? t("battleship.cellHit") : eh === 1 ? t("battleship.cellMiss") : t("battleship.cellUnknown")));
      e.addEventListener("click", () => humanShoot(i));
      enemyEl.append(e);

      const o = btn("hmg-bs-cell", "");
      const oh = state.shotsAi[i];
      if (ownHitCell.has(i)) o.classList.add("is-ship");
      if (ownSunk.has(i)) o.classList.add("is-sunk");
      else if (oh === 2) o.classList.add("is-hit");
      else if (oh === 1) o.classList.add("is-miss");
      o.disabled = true;
      o.setAttribute("aria-label", cellName(i) + " " + (ownSunk.has(i) ? t("battleship.cellSunk") : oh === 2 ? t("battleship.cellHit") : oh === 1 ? t("battleship.cellMiss") : ownHitCell.has(i) ? t("battleship.cellShip") : t("battleship.cellUnknown")));
      ownEl.append(o);
    }
  }

  function update() {
    if (state.phase === "place") renderPlace();
    else renderBattle();
    ctx?.sync();
  }

  function placeAt(r, c) {
    if (state.phase !== "place" || state.placed.length >= SIZES.length) return;
    const len = SIZES[state.placed.length];
    const cells = shipCells(len, state.horizontal, r, c);
    if (!cells || !fits(state.placed, cells)) {
      placeMsg = t("battleship.invalid");
      update();
      return;
    }
    placeMsg = "";
    state.placed = state.placed.concat([{ len, cells }]);
    ctx.save();
    update();
  }

  function randomPlace() {
    if (state.phase !== "place") return;
    state.placed = randomShips();
    placeMsg = "";
    ctx.save();
    update();
  }

  function clearPlace() {
    if (state.phase !== "place") return;
    state.placed = [];
    placeMsg = "";
    ctx.save();
    update();
  }

  function rotate() {
    if (state.phase !== "place") return;
    state.horizontal = !state.horizontal;
    placeMsg = "";
    ctx.save();
    update();
  }

  function startBattle() {
    if (state.phase !== "place" || state.placed.length !== SIZES.length) return;
    state = {
      ...fresh(), phase: "battle", horizontal: state.horizontal, placed: state.placed,
      shipsHuman: state.placed.map((s) => ({ len: s.len, cells: s.cells.slice() })), shipsAi: randomShips(),
    };
    placeMsg = "";
    recorded = false;
    ctx.save();
    update();
  }

  function finishIfOver() {
    const humanDead = allSunk(state.shipsHuman, state.shotsAi);
    const aiDead = allSunk(state.shipsAi, state.shotsHuman);
    if (!humanDead && !aiDead) return false;
    state.winner = aiDead ? 1 : -1;
    state.phase = "over";
    stopAi();
    ctx.save();
    update();
    if (!recorded) {
      recorded = true;
      const rec = ctx.storage.loadRecords() || {};
      const key = state.winner === 1 ? "wins" : "losses";
      rec[key] = (Number(rec[key]) || 0) + 1;
      ctx.storage.saveRecords(rec);
      ctx.finish({
        outcome: state.winner === 1 ? "win" : "lose",
        title: state.winner === 1 ? t("battleship.win") : t("battleship.lose"),
        text: state.winner === 1 ? t("battleship.winText") : t("battleship.loseText"),
      });
    }
    return true;
  }

  function humanShoot(i) {
    if (state.phase !== "battle" || state.turn !== "human" || state.shotsHuman[i] !== 0) return;
    const ship = state.shipsAi.find((s) => s.cells.includes(i));
    state.shotsHuman[i] = ship ? 2 : 1;
    state.lastH = ship ? (ship.cells.every((x) => state.shotsHuman[x] === 2) ? 3 : 2) : 1;
    state.turn = "ai";
    ctx.save();
    if (finishIfOver()) return;
    update();
    scheduleAi();
  }

  function scheduleAi(delay = 480) {
    stopAi();
    if (destroyed || state.phase !== "battle" || state.turn !== "ai") return;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (destroyed || state.phase !== "battle" || state.turn !== "ai") return;
      const i = chooseAiShot(state);
      if (i < 0) { state.turn = "human"; finishIfOver(); update(); return; }
      const ship = state.shipsHuman.find((s) => s.cells.includes(i));
      state.shotsAi[i] = ship ? 2 : 1;
      state.lastA = ship ? (ship.cells.every((x) => state.shotsAi[x] === 2) ? 3 : 2) : 1;
      state.turn = "human";
      ctx.save();
      if (finishIfOver()) return;
      update();
    }, delay);
  }

  function reset() {
    stopAi();
    state = fresh();
    placeMsg = "";
    recorded = false;
    ctx.save();
    update();
  }

  function build() {
    root = el("div", "hmg-bs");
    statusEl = el("div", "hmg-bs-status");
    statusEl.setAttribute("aria-live", "polite");
    eventEl = el("div", "hmg-bs-event");
    eventEl.setAttribute("aria-live", "polite");

    phaseBox = el("div", "hmg-bs-phase");
    const phaseBtns = el("div", "hmg-bs-tools");
    orientBtn = btn("hmg-btn", "");
    orientBtn.addEventListener("click", rotate);
    const randomBtn = btn("hmg-btn", t("battleship.random"));
    randomBtn.addEventListener("click", randomPlace);
    const clearBtn = btn("hmg-btn", t("battleship.clear"));
    clearBtn.addEventListener("click", clearPlace);
    startBtn = btn("hmg-btn is-primary", t("battleship.start"));
    startBtn.addEventListener("click", startBattle);
    phaseBtns.append(orientBtn, randomBtn, clearBtn, startBtn);
    phaseBox.append(phaseBtns);

    battleBox = el("div", "hmg-bs-battle");
    const enemyTitle = el("div", "hmg-bs-title", t("battleship.enemyFleet"));
    enemyEl = el("div", "hmg-bs-grid is-enemy");
    enemyEl.setAttribute("role", "group");
    enemyEl.setAttribute("aria-label", t("battleship.boardEnemyLabel"));
    const stats = el("div", "hmg-stats");
    enemyStat = stat(t("battleship.enemyShips"), "10");
    ownStat = stat(t("battleship.yourShips"), "10");
    stats.append(enemyStat.box, ownStat.box);
    battleBox.append(stats, enemyTitle, enemyEl);

    const ownTitle = el("div", "hmg-bs-title", t("battleship.yourFleet"));
    ownEl = el("div", "hmg-bs-grid is-own");
    ownEl.setAttribute("role", "group");
    ownEl.setAttribute("aria-label", t("battleship.boardOwnLabel"));

    const hint = el("p", "hmg-hint", t("battleship.hint"));
    root.append(statusEl, eventEl, phaseBox, battleBox, ownTitle, ownEl, hint);
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh();
      placeMsg = "";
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
    resume() { if (!destroyed && state.phase === "battle" && state.turn === "ai" && !aiTimer) scheduleAi(200); },
    saveState() { return JSON.stringify(state); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1 || d.phase === "over" || d.winner) return false;
        if (d.phase === "place") {
          if (!validShips(d.placed) || d.placed.length > SIZES.length) return false;
          if (d.placed.some((s, i) => s.len !== SIZES[i])) return false;
          state = { ...fresh(), horizontal: !!d.horizontal, placed: d.placed.map((s) => ({ len: s.len, cells: s.cells.slice() })) };
        } else if (d.phase === "battle") {
          if (!validShips(d.shipsHuman) || !validShips(d.shipsAi) || !d.shipsHuman.length || d.shipsHuman.length !== SIZES.length) return false;
          if (!validShots(d.shotsHuman) || !validShots(d.shotsAi) || !["human", "ai"].includes(d.turn)) return false;
          if (allSunk(d.shipsHuman, d.shotsAi) || allSunk(d.shipsAi, d.shotsHuman)) return false;
          state = {
            ...fresh(), phase: "battle", horizontal: !!d.horizontal,
            shipsHuman: d.shipsHuman.map((s) => ({ len: s.len, cells: s.cells.slice() })), shipsAi: d.shipsAi.map((s) => ({ len: s.len, cells: s.cells.slice() })),
            shotsHuman: d.shotsHuman.slice(), shotsAi: d.shotsAi.slice(), turn: d.turn,
            lastH: [0, 1, 2, 3].includes(d.lastH) ? d.lastH : 0, lastA: [0, 1, 2, 3].includes(d.lastA) ? d.lastA : 0,
          };
        } else return false;
        placeMsg = "";
        recorded = false;
        update();
        if (state.phase === "battle" && state.turn === "ai") scheduleAi(250);
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    canUndo() { return false; },
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("battleship.recordsWins"), value: String(Number(rec.wins) || 0) },
        { label: t("battleship.recordsLosses"), value: String(Number(rec.losses) || 0) },
      ];
    },
  };
}
