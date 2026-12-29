import { el, btn, stat, isTypingTarget, modalOpen } from "../core/helpers.js";

export const HANGMAN_ID = "hangman";
const MAX = 6;

const LISTS = {
  ru: [
    { w: "КОТ", hint: "Домашнее животное, которое ловит мышей" },
    { w: "СОБАКА", hint: "Верный друг человека" },
    { w: "ЛИСА", hint: "Рыжая хитрая хищница" },
    { w: "МЕДВЕДЬ", hint: "Крупный лесной зверь, любит мёд" },
    { w: "БЕРЁЗА", hint: "Белоствольное дерево" },
    { w: "РАДУГА", hint: "Разноцветная дуга после дождя" },
    { w: "КОСМОС", hint: "Бескрайнее пространство со звёздами" },
    { w: "ПЛАНЕТА", hint: "Земля, Марс или Венера" },
    { w: "КОМПЬЮТЕР", hint: "Машина для работы с данными" },
    { w: "ТЕЛЕФОН", hint: "Устройство для звонков" },
    { w: "МУЗЫКА", hint: "Искусство звуков" },
    { w: "КНИГА", hint: "Источник знаний" },
    { w: "ГОРОД", hint: "Крупный населённый пункт" },
    { w: "РЕКА", hint: "Водный поток" },
    { w: "ЗИМА", hint: "Самое холодное время года" },
    { w: "ВЕТЕР", hint: "Движение воздуха" },
    { w: "ФУТБОЛ", hint: "Командная игра с мячом" },
    { w: "ПИРОГ", hint: "Печёное изделие с начинкой" },
    { w: "САМОЛЁТ", hint: "Летательный аппарат" },
    { w: "КЛЮЧ", hint: "Им открывают замок" },
  ],
  en: [
    { w: "CAT", hint: "A pet that meows" },
    { w: "DOG", hint: "A loyal friend of humans" },
    { w: "FOX", hint: "A clever red animal" },
    { w: "BEAR", hint: "A big forest animal that loves honey" },
    { w: "BIRCH", hint: "A tree with white bark" },
    { w: "RAINBOW", hint: "A colourful arc after rain" },
    { w: "SPACE", hint: "The vast area with stars" },
    { w: "PLANET", hint: "Earth, Mars or Venus" },
    { w: "COMPUTER", hint: "A machine for working with data" },
    { w: "PHONE", hint: "A device for calls" },
    { w: "MUSIC", hint: "The art of sounds" },
    { w: "BOOK", hint: "A source of knowledge" },
    { w: "CITY", hint: "A large settlement" },
    { w: "RIVER", hint: "A stream of water" },
    { w: "WINTER", hint: "The coldest season" },
    { w: "WIND", hint: "Moving air" },
    { w: "FOOTBALL", hint: "A team ball game" },
    { w: "PIE", hint: "A baked dish with filling" },
    { w: "PLANE", hint: "A flying machine" },
    { w: "KEY", hint: "It opens a lock" },
  ],
};

const ALPHABET = {
  ru: [..."АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"],
  en: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
};

const fresh = (lang) => {
  const list = LISTS[lang] || LISTS.ru;
  const idx = Math.floor(Math.random() * list.length);
  return { v: 1, lang: LISTS[lang] ? lang : "ru", idx, guessed: [], over: false, won: false };
};

const SVG_NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const k of Object.keys(attrs)) n.setAttribute(k, String(attrs[k]));
  return n;
}

export function createHangman() {
  let ctx = null;
  let root = null;
  let destroyed = false;
  let state = fresh("ru");
  let recorded = false;
  let hintEl = null;
  let wordEl = null;
  let statusEl = null;
  let statsBox = null;
  let mistakesStat = null;
  let winsStat = null;
  let langBtns = {};
  let keyboardEl = null;
  let keyboardLang = null;
  let keyBtns = new Map();
  let parts = [];

  const t = (k, p) => ctx.i18n.t(k, p);
  const meta = () => LISTS[state.lang][state.idx];
  const word = () => meta().w;
  const mistakes = () => state.guessed.filter((l) => !word().includes(l)).length;

  function buildHangman() {
    parts = [];
    const s = svg("svg", { viewBox: "0 0 210 160", class: "hmg-hm-svg", "aria-hidden": "true", focusable: "false" });
    const frame = [
      ["line", { x1: 45, y1: 142, x2: 175, y2: 142 }],
      ["line", { x1: 70, y1: 142, x2: 70, y2: 20 }],
      ["line", { x1: 70, y1: 20, x2: 140, y2: 20 }],
      ["line", { x1: 140, y1: 20, x2: 140, y2: 34 }],
    ];
    for (const [tag, attrs] of frame) s.append(svg(tag, { ...attrs, class: "hmg-hm-frame", "stroke-linecap": "round" }));
    const body = [
      ["circle", { cx: 140, cy: 49, r: 15, fill: "none" }],
      ["line", { x1: 140, y1: 64, x2: 140, y2: 108 }],
      ["line", { x1: 140, y1: 76, x2: 116, y2: 96 }],
      ["line", { x1: 140, y1: 76, x2: 164, y2: 96 }],
      ["line", { x1: 140, y1: 108, x2: 116, y2: 136 }],
      ["line", { x1: 140, y1: 108, x2: 164, y2: 136 }],
    ];
    for (const [tag, attrs] of body) {
      const n = svg(tag, { ...attrs, class: "hmg-hm-part", "stroke-linecap": "round" });
      s.append(n);
      parts.push(n);
    }
    return s;
  }

  function drawHangman() {
    const m = mistakes();
    parts.forEach((p, i) => p.classList.toggle("is-shown", i < m));
  }

  function buildKeyboard(lang) {
    keyboardLang = lang;
    keyBtns = new Map();
    keyboardEl.textContent = "";
    keyboardEl.classList.toggle("is-ru", lang === "ru");
    for (const letter of ALPHABET[lang]) {
      const b = btn("hmg-hm-key", letter);
      b.setAttribute("aria-label", letter);
      b.addEventListener("click", () => guess(letter));
      keyBtns.set(letter, b);
      keyboardEl.append(b);
    }
  }

  function render() {
    if (!root) return;
    const m = mistakes();
    const w = word();
    hintEl.textContent = t("hangman.hintPrefix", { hint: meta().hint });
    wordEl.textContent = "";
    for (const ch of w) {
      const tile = el("span", "hmg-hm-tile" + (state.guessed.includes(ch) || state.over ? " is-open" : ""), state.guessed.includes(ch) || state.over ? ch : "");
      wordEl.append(tile);
    }
    wordEl.setAttribute("aria-label", t("hangman.wordLabel", { revealed: [...w].map((c) => (state.guessed.includes(c) || state.over ? c : "_")).join(" ") }));
    statusEl.textContent = t("hangman.mistakes", { n: m, max: MAX });
    mistakesStat.value.textContent = `${m}/${MAX}`;
    const rec = ctx?.storage.loadRecords() || {};
    winsStat.value.textContent = String(Number(rec.wins) || 0);
    drawHangman();
    if (keyboardLang !== state.lang) buildKeyboard(state.lang);
    for (const [letter, b] of keyBtns) {
      const used = state.guessed.includes(letter);
      b.disabled = used || state.over;
      b.classList.toggle("is-correct", used && w.includes(letter));
      b.classList.toggle("is-wrong", used && !w.includes(letter));
    }
    for (const k of Object.keys(langBtns)) {
      const active = k === state.lang;
      langBtns[k].classList.toggle("is-active", active);
      langBtns[k].setAttribute("aria-pressed", active ? "true" : "false");
    }
    ctx?.sync();
  }

  function save() { ctx?.save(); }

  function guess(raw) {
    if (state.over || !raw) return;
    const letter = String(raw).toUpperCase();
    if (!ALPHABET[state.lang].includes(letter) || state.guessed.includes(letter)) return;
    state.guessed = state.guessed.concat([letter]);
    const w = word();
    const won = [...new Set(w)].every((ch) => state.guessed.includes(ch));
    const lost = mistakes() >= MAX;
    if (won || lost) {
      state.over = true;
      state.won = won;
      if (!recorded) {
        recorded = true;
        const rec = ctx.storage.loadRecords() || {};
        if (won) rec.wins = (Number(rec.wins) || 0) + 1;
        else rec.losses = (Number(rec.losses) || 0) + 1;
        ctx.storage.saveRecords(rec);
      }
      save();
      render();
      ctx.finish({
        outcome: won ? "win" : "lose",
        title: t(won ? "hangman.win" : "hangman.lose"),
        text: t(won ? "hangman.winText" : "hangman.loseText", { word: w }),
      });
      return;
    }
    save();
    render();
  }

  function setLang(lang) {
    if (!LISTS[lang] || state.lang === lang) return;
    state = fresh(lang);
    recorded = false;
    save();
    render();
  }

  function reset() {
    state = fresh(state.lang);
    recorded = false;
    save();
    render();
  }

  function undo() {
    if (state.over || !state.guessed.length) return;
    state.guessed = state.guessed.slice(0, -1);
    save();
    render();
  }

  function onKey(e) {
    if (destroyed || modalOpen() || isTypingTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const letter = String(e.key || "").toUpperCase();
    if (letter.length === 1 && ALPHABET[state.lang].includes(letter)) {
      e.preventDefault();
      guess(letter);
    }
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh(ctx.i18n.lang === "en" ? "en" : "ru");
      recorded = false;
      root = el("div", "hmg-hm");

      const seg = el("div", "hmg-seg hmg-hm-langs");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", t("hangman.langLabel"));
      langBtns = {};
      for (const lang of ["ru", "en"]) {
        const b = btn("", t(lang === "ru" ? "hangman.langRu" : "hangman.langEn"));
        b.addEventListener("click", () => setLang(lang));
        langBtns[lang] = b;
        seg.append(b);
      }

      const stage = el("div", "hmg-hm-stage");
      stage.append(buildHangman());

      const stats = el("div", "hmg-stats");
      mistakesStat = stat(t("hangman.mistakesLabel"), `0/${MAX}`);
      winsStat = stat(t("hangman.recordsWins"), "0");
      stats.append(mistakesStat.box, winsStat.box);

      hintEl = el("p", "hmg-hm-hint");
      wordEl = el("div", "hmg-hm-word");
      wordEl.setAttribute("role", "img");
      statusEl = el("p", "hmg-hm-status");
      statusEl.setAttribute("aria-live", "polite");

      keyboardEl = el("div", "hmg-hm-keys");
      keyboardEl.setAttribute("role", "group");
      keyboardEl.setAttribute("aria-label", t("hangman.keysLabel"));

      const hint = el("p", "hmg-hint", t("hangman.hint"));
      root.append(seg, hintEl, stage, wordEl, stats, statusEl, keyboardEl, hint);
      container.append(root);
      document.addEventListener("keydown", onKey);
      render();
    },
    destroy() {
      destroyed = true;
      document.removeEventListener("keydown", onKey);
      root?.remove();
      root = null;
    },
    pause() {},
    resume() {},
    saveState() { return JSON.stringify(state); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1 || !LISTS[d.lang] || !Number.isInteger(d.idx) || d.idx < 0 || d.idx >= LISTS[d.lang].length) return false;
        if (!Array.isArray(d.guessed)) return false;
        const alphabet = ALPHABET[d.lang];
        const guessed = [];
        for (const l of d.guessed) {
          if (typeof l !== "string" || !alphabet.includes(l) || guessed.includes(l)) return false;
          guessed.push(l);
        }
        const w = LISTS[d.lang][d.idx].w;
        const m = guessed.filter((l) => !w.includes(l)).length;
        const finished = m >= MAX || [...new Set(w)].every((ch) => guessed.includes(ch));
        if (finished) return false;
        state = { v: 1, lang: d.lang, idx: d.idx, guessed, over: false, won: false };
        recorded = false;
        render();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    canUndo() { return state.guessed.length > 0 && !state.over; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("hangman.recordsWins"), value: String(Number(rec.wins) || 0) },
        { label: t("hangman.recordsLosses"), value: String(Number(rec.losses) || 0) },
      ];
    },
  };
}
