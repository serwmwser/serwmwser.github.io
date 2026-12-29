import { el, btn, stat, shuffle } from "../core/helpers.js";

export const BULLS_ID = "bulls";
const LEN = 4;
const DIGITS = "0123456789";

const makeSecret = () => shuffle(DIGITS.split("")).slice(0, LEN).join("");
const validCode = (s) => typeof s === "string" && s.length === LEN && /^[0-9]+$/.test(s) && new Set(s).size === LEN;

const score = (secret, guess) => {
  let bulls = 0;
  let cows = 0;
  for (let i = 0; i < LEN; i++) {
    if (secret[i] === guess[i]) bulls++;
    else if (secret.includes(guess[i])) cows++;
  }
  return { bulls, cows };
};

const fresh = () => ({ v: 1, secret: makeSecret(), guesses: [], over: false });

export function createBulls() {
  let ctx = null;
  let root = null;
  let inputEl = null;
  let errorEl = null;
  let listEl = null;
  let attemptsStat = null;
  let formEl = null;
  let state = fresh();
  let recorded = false;
  let destroyed = false;

  const t = (k, p) => ctx.i18n.t(k, p);

  function render() {
    if (!root) return;
    attemptsStat.value.textContent = String(state.guesses.length);
    errorEl.textContent = "";
    listEl.textContent = "";
    if (!state.guesses.length) {
      listEl.append(el("li", "hmg-bulls-empty", t("bulls.empty")));
    } else {
      for (let i = state.guesses.length - 1; i >= 0; i--) {
        const g = state.guesses[i];
        const row = el("li", "hmg-bulls-row");
        const num = el("span", "hmg-bulls-no", String(i + 1));
        const code = el("span", "hmg-bulls-code", g.g);
        const res = el("span", "hmg-bulls-res" + (g.b === LEN ? " is-win" : ""), `${g.b} ${t("bulls.bullsShort")} · ${g.c} ${t("bulls.cowsShort")}`);
        row.setAttribute("aria-label", `${t("bulls.move")} ${i + 1}: ${g.g}, ${g.b} ${t("bulls.bullsShort")}, ${g.c} ${t("bulls.cowsShort")}`);
        row.append(num, code, res);
        listEl.append(row);
      }
    }
    formEl.hidden = state.over;
    ctx?.sync();
  }

  function save() { ctx?.save(); }

  function submit() {
    if (state.over || !inputEl) return;
    const raw = inputEl.value.replace(/\D/g, "").slice(0, LEN);
    inputEl.value = raw;
    if (raw.length !== LEN) { errorEl.textContent = t("bulls.need4"); return; }
    if (new Set(raw).size !== LEN) { errorEl.textContent = t("bulls.unique"); return; }
    if (state.guesses.some((g) => g.g === raw)) { errorEl.textContent = t("bulls.repeat"); return; }
    errorEl.textContent = "";
    const { bulls, cows } = score(state.secret, raw);
    state.guesses = state.guesses.concat([{ g: raw, b: bulls, c: cows }]);
    inputEl.value = "";
    if (bulls === LEN) {
      state.over = true;
      if (!recorded) {
        recorded = true;
        const rec = ctx.storage.loadRecords() || {};
        const attempts = state.guesses.length;
        rec.wins = (Number(rec.wins) || 0) + 1;
        rec.best = rec.best ? Math.min(Number(rec.best), attempts) : attempts;
        ctx.storage.saveRecords(rec);
        ctx.finish({ outcome: "win", title: t("bulls.win"), text: t("bulls.winText", { attempts }) });
      }
    }
    save();
    render();
  }

  function undo() {
    if (!state.guesses.length || state.over) return;
    state.guesses = state.guesses.slice(0, -1);
    save();
    render();
  }

  function reset() {
    state = fresh();
    recorded = false;
    if (inputEl) inputEl.value = "";
    save();
    render();
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      state = fresh();
      recorded = false;
      root = el("div", "hmg-bulls");
      const legend = el("p", "hmg-bulls-legend", t("bulls.legend"));
      const stats = el("div", "hmg-stats");
      attemptsStat = stat(t("bulls.attempts"), "0");
      stats.append(attemptsStat.box);

      listEl = el("ol", "hmg-bulls-list");
      listEl.setAttribute("aria-label", t("bulls.historyLabel"));

      formEl = el("form", "hmg-bulls-form");
      formEl.setAttribute("novalidate", "");
      inputEl = el("input", "hmg-bulls-input");
      inputEl.type = "text";
      inputEl.inputMode = "numeric";
      inputEl.pattern = "[0-9]*";
      inputEl.maxLength = LEN;
      inputEl.autocomplete = "off";
      inputEl.placeholder = t("bulls.placeholder");
      inputEl.setAttribute("aria-label", t("bulls.inputLabel"));
      inputEl.addEventListener("input", () => {
        inputEl.value = inputEl.value.replace(/\D/g, "").slice(0, LEN);
        errorEl.textContent = "";
      });
      const go = btn("hmg-btn hmg-btn-primary", t("bulls.guess"));
      go.type = "submit";
      formEl.append(inputEl, go);
      formEl.addEventListener("submit", (e) => { e.preventDefault(); submit(); });

      errorEl = el("p", "hmg-bulls-error");
      errorEl.setAttribute("role", "alert");
      const hint = el("p", "hmg-hint", t("bulls.hint"));
      root.append(legend, stats, listEl, formEl, errorEl, hint);
      container.append(root);
      render();
    },
    destroy() {
      destroyed = true;
      root?.remove();
      root = null;
    },
    pause() {},
    resume() {},
    saveState() { return JSON.stringify(state); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1 || !validCode(d.secret) || !Array.isArray(d.guesses)) return false;
        const seen = new Set();
        const guesses = [];
        for (const g of d.guesses) {
          if (!g || !validCode(g.g) || seen.has(g.g)) return false;
          const sc = score(d.secret, g.g);
          if (g.b !== sc.bulls || g.c !== sc.cows) return false;
          if (sc.bulls === LEN) return false;
          seen.add(g.g);
          guesses.push({ g: g.g, b: g.b, c: g.c });
        }
        state = { v: 1, secret: d.secret, guesses, over: false };
        recorded = false;
        if (inputEl) { inputEl.value = ""; errorEl.textContent = ""; }
        render();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    canUndo() { return state.guesses.length > 0 && !state.over; },
    undo,
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("bulls.recordsBest"), value: rec.best ? String(rec.best) : "—" },
        { label: t("bulls.recordsWins"), value: String(Number(rec.wins) || 0) },
      ];
    },
  };
}
