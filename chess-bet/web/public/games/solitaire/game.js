import { el, stat, shuffle, clamp } from "../core/helpers.js";

export const SOLITAIRE_ID = "solitaire";
const SUITS = ["♠", "♥", "♦", "♣"];
const RED = new Set([1, 2]);
const MAX_HISTORY = 80;

const isRed = (c) => RED.has(c.s);
const color = (c) => (isRed(c) ? 1 : 0);
const cardId = (c) => c.s * 13 + (c.r - 1);
const isCard = (c) => c && typeof c === "object" && Number.isInteger(c.s) && c.s >= 0 && c.s <= 3 && Number.isInteger(c.r) && c.r >= 1 && c.r <= 13 && typeof c.up === "boolean";

function makeDeck() {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
  return shuffle(deck);
}

function deal() {
  const deck = makeDeck();
  const tableau = [[], [], [], [], [], [], []];
  for (let col = 0; col < 7; col++) {
    for (let i = 0; i <= col; i++) {
      const c = deck.pop();
      c.up = i === col;
      tableau[col].push(c);
    }
  }
  return { v: 1, stock: deck, waste: [], foundations: [[], [], [], []], tableau, moves: 0, over: false, history: [] };
}

function validSnapshot(b) {
  if (!b || typeof b !== "object") return false;
  if (!Array.isArray(b.stock) || !Array.isArray(b.waste) || !Array.isArray(b.tableau) || !Array.isArray(b.foundations)) return false;
  if (b.tableau.length !== 7 || b.foundations.length !== 4) return false;
  const seen = new Set();
  const take = (c, where) => {
    if (!isCard(c)) return false;
    const id = cardId(c);
    if (seen.has(id)) return false;
    seen.add(id);
    if (where === "stock" && c.up) return false;
    if (where === "waste" && !c.up) return false;
    return true;
  };
  for (const c of b.stock) if (!take(c, "stock")) return false;
  for (const c of b.waste) if (!take(c, "waste")) return false;
  for (let s = 0; s < 4; s++) {
    const pile = b.foundations[s];
    if (!Array.isArray(pile)) return false;
    for (let i = 0; i < pile.length; i++) {
      const c = pile[i];
      if (!take(c, "found")) return false;
      if (!c.up || c.s !== s || c.r !== i + 1) return false;
    }
  }
  for (const col of b.tableau) {
    if (!Array.isArray(col)) return false;
    let seenUp = false;
    for (const c of col) {
      if (!take(c, "tableau")) return false;
      if (c.up) seenUp = true;
      else if (seenUp) return false;
    }
  }
  return seen.size === 52 && Number.isFinite(b.moves) && b.moves >= 0;
}

const cloneBoard = (state) => ({
  stock: state.stock.map((c) => ({ ...c })),
  waste: state.waste.map((c) => ({ ...c })),
  foundations: state.foundations.map((p) => p.map((c) => ({ ...c }))),
  tableau: state.tableau.map((p) => p.map((c) => ({ ...c }))),
  moves: state.moves,
});

export function createSolitaire() {
  let ctx = null;
  let root = null;
  let statsBox = null;
  let movesStat = null;
  let doneStat = null;
  let state = deal();
  let selection = null; // { zone: "waste" | "foundation" | "tableau", col?, index?, suit? }
  let recorded = false;
  let destroyed = false;
  let boardEl = null;

  const t = (k, p) => ctx.i18n.t(k, p);
  const foundationCount = () => state.foundations.reduce((n, p) => n + p.length, 0);

  const rankLabel = (r) => {
    if (ctx.i18n.lang === "ru") return ["", "Т", "2", "3", "4", "5", "6", "7", "8", "9", "10", "В", "Д", "К"][r];
    return ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][r];
  };

  function snap() {
    state.history.push(cloneBoard(state));
    if (state.history.length > MAX_HISTORY) state.history.shift();
  }

  function save() { ctx?.save(); }

  function isRun(col, index) {
    for (let i = index; i < col.length; i++) {
      if (!col[i].up) return false;
      if (i > index) {
        if (col[i].r !== col[i - 1].r - 1) return false;
        if (color(col[i]) === color(col[i - 1])) return false;
      }
    }
    return index >= 0 && index < col.length;
  }

  function selectedCards() {
    if (!selection) return [];
    if (selection.zone === "waste") return state.waste.length ? [state.waste[state.waste.length - 1]] : [];
    if (selection.zone === "foundation") {
      const p = state.foundations[selection.suit];
      return p && p.length ? [p[p.length - 1]] : [];
    }
    const col = state.tableau[selection.col];
    if (!col || selection.index == null || selection.index >= col.length) return [];
    return col.slice(selection.index);
  }

  function removeSelected() {
    if (selection.zone === "waste") state.waste.pop();
    else if (selection.zone === "foundation") state.foundations[selection.suit].pop();
    else state.tableau[selection.col].splice(selection.index);
  }

  function flipExposed(colIdx) {
    const col = state.tableau[colIdx];
    if (col && col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
  }

  function checkWin() {
    if (foundationCount() !== 52 || state.over) return false;
    state.over = true;
    selection = null;
    if (!recorded) {
      recorded = true;
      const rec = ctx.storage.loadRecords() || {};
      rec.wins = (Number(rec.wins) || 0) + 1;
      rec.bestMoves = rec.bestMoves ? Math.min(Number(rec.bestMoves), state.moves) : state.moves;
      ctx.storage.saveRecords(rec);
    }
    save();
    render();
    ctx.finish({ outcome: "win", title: t("solitaire.win"), text: t("solitaire.winText", { moves: state.moves }) });
    return true;
  }

  function drawStock() {
    if (state.over) return;
    if (!state.stock.length && !state.waste.length) return;
    snap();
    if (state.stock.length) {
      const c = state.stock.pop();
      c.up = true;
      state.waste.push(c);
    } else {
      state.stock = state.waste.reverse().map((c) => ({ ...c, up: false }));
      state.waste = [];
    }
    state.moves++;
    selection = null;
    save();
    render();
  }

  function tryMoveToTableau(colIdx) {
    const moving = selectedCards();
    if (!moving.length) return false;
    const first = moving[0];
    const target = state.tableau[colIdx];
    if (target.length === 0) {
      if (first.r !== 13) return false;
    } else {
      const top = target[target.length - 1];
      if (!top.up || top.r !== first.r + 1 || color(top) === color(first)) return false;
    }
    snap();
    const source = selection.zone === "tableau" ? selection.col : null;
    removeSelected();
    target.push(...moving);
    if (source !== null && source !== colIdx) flipExposed(source);
    state.moves++;
    selection = null;
    save();
    if (!checkWin()) render();
    return true;
  }

  function tryMoveToFoundation(suitIdx) {
    const moving = selectedCards();
    if (moving.length !== 1) return false;
    const card = moving[0];
    if (card.s !== suitIdx) return false;
    const pile = state.foundations[suitIdx];
    if (card.r !== pile.length + 1) return false;
    snap();
    const source = selection.zone === "tableau" ? selection.col : null;
    removeSelected();
    pile.push(card);
    if (source !== null) flipExposed(source);
    state.moves++;
    selection = null;
    save();
    if (!checkWin()) render();
    return true;
  }

  function flipTop(colIdx) {
    const col = state.tableau[colIdx];
    if (!col || !col.length || col[col.length - 1].up || state.over) return;
    snap();
    col[col.length - 1].up = true;
    state.moves++;
    selection = null;
    save();
    render();
  }

  function cardNode(card, opts = {}) {
    const b = el("button", "hmg-sol-card");
    b.type = "button";
    if (!card.up || opts.back) {
      b.classList.add("is-back");
      b.setAttribute("aria-label", t("solitaire.faceDown"));
      b.append(el("span", "hmg-sol-back-mark", "H"));
      return b;
    }
    if (isRed(card)) b.classList.add("is-red");
    if (opts.selected) b.classList.add("is-selected");
    b.setAttribute("aria-label", `${rankLabel(card.r)} ${SUITS[card.s]}`);
    const corner = el("span", "hmg-sol-corner");
    corner.append(el("span", "hmg-sol-rank", rankLabel(card.r)), el("span", "hmg-sol-suit", SUITS[card.s]));
    const center = el("span", "hmg-sol-center", SUITS[card.s]);
    b.append(corner, center);
    return b;
  }

  function emptySlot(extraClass, text) {
    const d = el("div", "hmg-sol-slot " + extraClass);
    if (text) d.append(el("span", "hmg-sol-slot-mark", text));
    return d;
  }

  function renderHeader() {
    const top = el("div", "hmg-sol-top");
    // stock
    const stockBtn = el("button", state.stock.length ? "hmg-sol-card is-back is-stock" : "hmg-sol-slot is-stock is-recycle");
    stockBtn.type = "button";
    stockBtn.setAttribute("aria-label", state.stock.length ? t("solitaire.stockLabel", { n: state.stock.length }) : t("solitaire.recycleLabel"));
    if (state.stock.length) {
      stockBtn.append(el("span", "hmg-sol-back-mark", "H"), el("span", "hmg-sol-count", String(state.stock.length)));
    } else {
      stockBtn.append(el("span", "hmg-sol-slot-mark", "↻"));
    }
    stockBtn.addEventListener("click", () => { if (!state.over) { selection = null; drawStock(); } });
    top.append(stockBtn);

    // waste
    const wasteTop = state.waste[state.waste.length - 1];
    let wasteNode;
    if (wasteTop) {
      const sel = selection && selection.zone === "waste";
      wasteNode = cardNode(wasteTop, { selected: sel, back: !wasteTop.up });
      wasteNode.classList.add("is-slot-card");
      wasteNode.addEventListener("click", () => {
        if (state.over) return;
        selection = sel ? null : { zone: "waste" };
        render();
      });
    } else {
      wasteNode = emptySlot("is-waste", "");
    }
    top.append(wasteNode);
    top.append(emptySlot("is-gap", ""));

    // foundations
    for (let s = 0; s < 4; s++) {
      const pile = state.foundations[s];
      if (pile.length) {
        const sel = selection && selection.zone === "foundation" && selection.suit === s;
        const node = cardNode(pile[pile.length - 1], { selected: sel });
        node.classList.add("is-slot-card");
        node.addEventListener("click", () => {
          if (state.over) return;
          if (selection && !(selection.zone === "foundation" && selection.suit === s)) {
            if (tryMoveToFoundation(s)) return;
          }
          selection = sel ? null : { zone: "foundation", suit: s };
          render();
        });
        top.append(node);
      } else {
        const slot = el("button", "hmg-sol-slot is-foundation");
        slot.type = "button";
        slot.setAttribute("aria-label", `${t("solitaire.foundationLabel")} ${SUITS[s]}`);
        slot.append(el("span", "hmg-sol-slot-mark" + (isRed({ s }) ? " is-red" : ""), SUITS[s]));
        slot.addEventListener("click", () => {
          if (state.over) return;
          if (selection) tryMoveToFoundation(s);
          else render();
        });
        top.append(slot);
      }
    }
    return top;
  }

  function renderTableau() {
    const wrap = el("div", "hmg-sol-tableau");
    for (let colIdx = 0; colIdx < 7; colIdx++) {
      const col = state.tableau[colIdx];
      const colEl = el("div", "hmg-sol-col");
      colEl.setAttribute("aria-label", t("solitaire.tableauLabel", { n: colIdx + 1 }));
      if (!col.length) {
        const slot = el("button", "hmg-sol-slot is-empty-col");
        slot.type = "button";
        slot.setAttribute("aria-label", t("solitaire.emptyColumnLabel", { n: colIdx + 1 }));
        slot.addEventListener("click", () => {
          if (state.over || !selection) return;
          if (!tryMoveToTableau(colIdx)) { selection = null; render(); }
        });
        colEl.append(slot);
      } else {
        const movingStart = selection && selection.zone === "tableau" && selection.col === colIdx ? selection.index : -1;
        col.forEach((card, i) => {
          const node = cardNode(card, { selected: movingStart >= 0 && i >= movingStart });
          node.classList.add("hmg-sol-tcard");
          node.style.top = "0px";
          node.addEventListener("click", () => {
            if (state.over) return;
            if (!card.up) { flipTop(colIdx); return; }
            const same = selection && selection.zone === "tableau" && selection.col === colIdx && selection.index === i;
            if (same) { selection = null; render(); return; }
            const hadSelection = !!selection;
            if (hadSelection && tryMoveToTableau(colIdx)) return;
            if (isRun(col, i)) { selection = { zone: "tableau", col: colIdx, index: i }; render(); }
            else { selection = null; render(); }
          });
          colEl.append(node);
        });
      }
      wrap.append(colEl);
    }
    // Position overlapping cards after layout so the step fits the real column width.
    requestAnimationFrame(() => {
      if (destroyed || !root || !wrap.isConnected) return;
      wrap.querySelectorAll(".hmg-sol-col").forEach((colEl, idx) => {
        const col = state.tableau[idx];
        const nodes = colEl.querySelectorAll(".hmg-sol-tcard");
        if (!nodes.length) return;
        const w = colEl.clientWidth || 48;
        const h = w * 1.4;
        const gap = 6;
        const maxVisible = Math.max(12, w * 0.34);
        let step = nodes.length > 1 ? Math.min(maxVisible, (240 - h) / (nodes.length - 1)) : 0;
        step = clamp(step, 11, h);
        colEl.style.height = `${Math.round(h + step * (nodes.length - 1))}px`;
        nodes.forEach((n, i) => { n.style.top = `${Math.round(i * step)}px`; });
      });
    });
    return wrap;
  }

  function render() {
    if (!root || !boardEl) return;
    movesStat.value.textContent = String(state.moves);
    doneStat.value.textContent = `${foundationCount()}/52`;
    boardEl.textContent = "";
    boardEl.append(renderHeader(), renderTableau());
    ctx?.sync();
  }

  function undo() {
    if (!state.history.length || state.over) return;
    const prev = state.history.pop();
    state.stock = prev.stock.map((c) => ({ ...c }));
    state.waste = prev.waste.map((c) => ({ ...c }));
    state.foundations = prev.foundations.map((p) => p.map((c) => ({ ...c })));
    state.tableau = prev.tableau.map((p) => p.map((c) => ({ ...c })));
    state.moves = prev.moves;
    state.over = false;
    selection = null;
    save();
    render();
  }

  function reset() {
    state = deal();
    selection = null;
    recorded = false;
    save();
    render();
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = deal();
      selection = null;
      recorded = false;
      root = el("div", "hmg-sol");
      const bar = el("div", "hmg-sol-bar");
      const stats = el("div", "hmg-stats");
      movesStat = stat(t("solitaire.moves"), "0");
      doneStat = stat(t("solitaire.collected"), "0/52");
      stats.append(movesStat.box, doneStat.box);
      const hint = el("p", "hmg-hint", t("solitaire.hint"));
      bar.append(stats, hint);
      boardEl = el("div", "hmg-sol-board");
      root.append(bar, boardEl);
      container.append(root);
      render();
    },
    destroy() {
      destroyed = true;
      root?.remove();
      root = null;
      boardEl = null;
    },
    pause() {},
    resume() {},
    saveState() { return JSON.stringify(state); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1 || !validSnapshot(d)) return false;
        if (foundationCountOf(d) === 52) return false;
        const next = {
          v: 1,
          stock: d.stock.map((c) => ({ ...c })),
          waste: d.waste.map((c) => ({ ...c })),
          foundations: d.foundations.map((p) => p.map((c) => ({ ...c }))),
          tableau: d.tableau.map((p) => p.map((c) => ({ ...c }))),
          moves: d.moves,
          over: false,
          history: [],
        };
        if (Array.isArray(d.history)) {
          for (const h of d.history.slice(-MAX_HISTORY)) {
            if (validSnapshot(h)) next.history.push(cloneBoard(h));
          }
        }
        state = next;
        selection = null;
        recorded = false;
        render();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    canUndo() { return state.history.length > 0 && !state.over; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("solitaire.recordsWins"), value: String(Number(rec.wins) || 0) },
        { label: t("solitaire.recordsBest"), value: rec.bestMoves ? String(rec.bestMoves) : "—" },
      ];
    },
  };
}

function foundationCountOf(d) {
  return d.foundations.reduce((n, p) => n + p.length, 0);
}
