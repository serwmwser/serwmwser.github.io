"use client";
// Автоперевод страницы приглашения на язык посетителя. Язык берётся из настроек сайта или из языков браузера
// (navigator.languages: самый надёжный признак региона и языка посетителя). Исходный текст страницы русский или английский;
// для других языков он переводится через сервер переводов (с общим кэшем), результат запоминается в браузере.
// Переводятся только текстовые узлы и атрибуты (placeholder, aria-label, title), разметка и React не затрагиваются.
import { useCallback, useEffect, useState, type RefObject } from "react";
import { API_URL } from "./config";

/** Языки, которые умеет переводчик на сервере (без en и ru: это языки самой страницы) */
const SUPPORTED = new Set(["es", "de", "fr", "it", "pt", "pl", "uk", "tr", "ar", "zh", "ja", "ko", "hi", "id", "vi", "nl", "cs", "ro", "bg", "el", "he", "th", "sv", "hu", "kk", "uz"]);
const RTL = new Set(["ar", "he"]);
const offKey = (target: string) => "hm_pt_off_" + target;
const ATTRS = ["placeholder", "aria-label", "title"] as const;
const SKIP = "[data-notr],[translate=no]:not(html),script,style,code,pre,textarea,svg,noscript";
const BATCH = 820;      // символов в одном запросе включая разделители (лимит сервера 1000)
const SEP = "\n"; // переводчик сохраняет переводы строк; нумерованные строки он переводит точнее, чем одиночные слова
const MAX_NODE = 12000;   // слишком длинные тексты не переводим (это чаще пользовательский текст)
const CACHE_MAX = 1200;

/** На какой язык переводить страницу (null: не нужно). appLang: язык интерфейса сайта (ru или en/другой, где текст английский). */
export function pageTarget(appLang: string, langs?: readonly string[]): string | null {
  if (appLang === "ru") return null; // русский интерфейс: текст страницы уже русский
  if (appLang !== "en" && SUPPORTED.has(appLang)) return appLang;
  const list = langs ?? (typeof navigator !== "undefined" ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : []);
  for (const l of list) {
    const c = String(l || "").slice(0, 2).toLowerCase();
    if (c === "en" || c === "ru") return null;
    if (SUPPORTED.has(c)) return c;
  }
  return null;
}

export function langName(code: string): string {
  try { return new Intl.DisplayNames([code], { type: "language" }).of(code) || code; } catch { return code; }
}

const loadCache = (t: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem("hm_pt_v5_" + t) || "{}"); } catch { return {}; } };
const saveCache = (t: string, c: Record<string, string>) => {
  try {
    const keys = Object.keys(c);
    const out: Record<string, string> = {};
    for (const k of keys.slice(-CACHE_MAX)) out[k] = c[k];
    localStorage.setItem("hm_pt_v5_" + t, JSON.stringify(out));
  } catch { /* хранилище недоступно: перевод просто не запомнится */ }
};
const pageId = (): string => {
  try {
    let v = localStorage.getItem("hm_pgid");
    if (!v) { v = "pg" + Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("hm_pgid", v); }
    return v;
  } catch { return "pgtmp" + Math.random().toString(36).slice(2, 12); }
};

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
/** Делит длинные публикации на части по границе слов, сохраняя исходные пробелы. */
function splitText(s: string, max = 700): string[] {
  const out: string[] = [];
  let rest = s;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    cut = cut < Math.floor(max * 0.55) ? max : cut + 1;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) out.push(rest);
  return out;
}
/** Числа оставляем в тексте как есть: подстановки вида {1} переводчик иногда выбрасывает, и такой текст навсегда остаётся непереведённым. */
const hasLetters = (s: string) => /\p{L}/u.test(s);

/** Запускает перевод страницы; возвращает функцию остановки (она возвращает исходные тексты). */
export function startPageTranslate(target: string, getRoot: () => HTMLElement | null, setBusy: (b: boolean) => void = () => {}): () => void {
  const cache = loadCache(target);
  const g = pageId();
  const orig = new Map<Text, string>(), shown = new Map<Text, string>();
  const aorig = new Map<Element, Record<string, string>>(), ashown = new Map<Element, Record<string, string>>();
  let dead = 0; // до этого времени сервер перевода не трогаем (ошибка или лимит)
  let running = false, again = false, stopped = false, timer = 0, retryTimer = 0;
  const dirSet: HTMLElement[] = [];

  const roots = () => {
    const all = [getRoot(), ...Array.from(document.querySelectorAll<HTMLElement>("[data-pt]"))].filter((x): x is HTMLElement => !!x);
    return all.filter((r) => !all.some((o) => o !== r && o.contains(r)));
  };
  const textNodes = (): Text[] => {
    const out: Text[] = [];
    for (const r of roots()) {
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const v = n.nodeValue ?? "";
        if (v.length <= MAX_NODE && hasLetters(v)) out.push(n as Text);
      }
    }
    return out;
  };
  const attrEls = (): Element[] => {
    const out: Element[] = [];
    for (const r of roots()) r.querySelectorAll("[placeholder],[aria-label],[title]").forEach((e) => { if (!e.closest(SKIP) && !e.closest("[data-pt-orig]")) out.push(e); });
    return out;
  };

  const obs = new MutationObserver(() => schedule());
  const watch = () => obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS, "data-pt-orig"] });
  function schedule() { if (stopped) return; window.clearTimeout(timer); timer = window.setTimeout(() => { void process(); }, 250); }

  async function fetchBatch(keys: string[], depth = 0): Promise<void> {
    if (!keys.length || Date.now() < dead) return;
    let translated = "", wait = 15_000;
    try {
      const response = await fetch(`${API_URL}/api/page-translate`, {
        method: "POST", cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: keys.map((k, i) => `${i + 1}) ${k}`).join(SEP), to: target, g }),
      });
      if (response.status === 429) wait = 61_000;
      const result = await response.json() as { ok?: boolean; text?: string };
      if (!response.ok || !result.ok || typeof result.text !== "string") throw new Error("page_translate_failed");
      translated = result.text;
    } catch {
      dead = Date.now() + wait;
      if (!retryTimer) retryTimer = window.setTimeout(() => { retryTimer = 0; if (!stopped) schedule(); }, wait + 200);
      return;
    }
    const rawLines = translated.split(/\r?\n/).map((x) => x.trim());
    while (rawLines[0] === "") rawLines.shift();
    while (rawLines[rawLines.length - 1] === "") rawLines.pop();
    // Нумерация «1) » держит строки на местах; если провайдер всё же сломал строки, длинный ответ собираем в одну строку.
    const lines = keys.length === 1 && rawLines.length > 1 ? [translated.replace(/\s*\r?\n\s*/g, " ").trim()] : rawLines;
    if (lines.length === keys.length) {
      lines.forEach((x, i) => {
        // Снимаем номер строки только там, где он совпадает с её позицией: иначе «30) » остаётся в тексте, если провайдер пронумеровал не все строки.
        const v = x.replace(new RegExp("^\\s*" + (i + 1) + "\\s*[.)）]\\s*"), "").trim();
        if (v) cache[keys[i]] = v;
      });
    } else if (keys.length > 1 && depth < 2) {
      const mid = Math.ceil(keys.length / 2);
      await fetchBatch(keys.slice(0, mid), depth + 1);
      await fetchBatch(keys.slice(mid), depth + 1);
    }
  }

  const trans = (src: string): string | null => {
    const out: string[] = [];
    for (const chunk of splitText(src)) {
      const n = norm(chunk);
      if (!n) { out.push(chunk); continue; }
      const t = cache[n];
      if (!t) return null;
      const lead = chunk.match(/^\s*/)?.[0] ?? "", trail = chunk.match(/\s*$/)?.[0] ?? "";
      out.push(lead + t + trail);
    }
    return out.join("");
  };

  function apply() {
    obs.disconnect();
    try {
      for (const n of textNodes()) {
        const cur = n.nodeValue ?? "";
        if (n.parentElement?.closest("[data-pt-orig]")) {
          // Кнопка «оригинал» у описания: показываем исходный текст, пока атрибут установлен.
          if (shown.has(n) && cur === shown.get(n)) {
            const o = orig.get(n);
            if (o !== undefined) n.nodeValue = o;
          }
          shown.delete(n);
          orig.set(n, n.nodeValue ?? "");
          continue;
        }
        if (shown.get(n) === cur) continue;              // уже переведён нами
        orig.set(n, cur); shown.delete(n);                // новый или изменённый React текст
        const t = trans(cur);
        if (t && t !== cur) { n.nodeValue = t; shown.set(n, t); }
      }
      for (const e of attrEls()) {
        const o = aorig.get(e) ?? {}, s = ashown.get(e) ?? {};
        for (const a of ATTRS) {
          const cur = e.getAttribute(a);
          if (cur == null || s[a] === cur || !hasLetters(cur)) continue;
          o[a] = cur; delete s[a];
          const t = trans(cur);
          if (t && t !== cur) { e.setAttribute(a, t); s[a] = t; }
        }
        aorig.set(e, o); ashown.set(e, s);
      }
      if (RTL.has(target)) for (const r of roots()) if (r.dir !== "rtl") { r.dir = "rtl"; dirSet.push(r); }
    } finally { if (!stopped) watch(); }
  }

  function missing(): string[] {
    const need = new Set<string>();
    const add = (src: string) => {
      for (const chunk of splitText(src)) {
        const n = norm(chunk);
        if (!n || !hasLetters(n)) continue;
        if (!cache[n]) need.add(n);
      }
    };
    for (const n of textNodes()) {
      if (n.parentElement?.closest("[data-pt-orig]")) continue;
      const cur = n.nodeValue ?? "";
      if (shown.get(n) !== cur) add(cur);
    }
    for (const e of attrEls()) for (const a of ATTRS) { const cur = e.getAttribute(a); if (cur && ashown.get(e)?.[a] !== cur) add(cur); }
    return [...need];
  }

  async function process() {
    if (stopped) return;
    if (running) { again = true; return; }
    running = true;
    try {
      apply();                                           // сразу то, что уже есть в кэше (без мигания)
      const need = missing().filter((k) => k.length <= BATCH);
      if (need.length && Date.now() >= dead) {
        setBusy(true);
        const batches: string[][] = [];
        let batch: string[] = [], len = 0;
        for (const k of need) {
          if (len + k.length + 8 > BATCH) { batches.push(batch); batch = []; len = 0; }
          batch.push(k); len += k.length + 8;
          if (stopped) break;
        }
        if (batch.length) batches.push(batch);
        let nextBatch = 0;
        const worker = async () => {
          while (nextBatch < batches.length && !stopped) await fetchBatch(batches[nextBatch++]);
        };
        await Promise.all([worker(), worker(), worker()]);
        saveCache(target, cache);
        if (!stopped) apply();
      }
    } finally {
      setBusy(false);
      running = false;
      if (again && !stopped) { again = false; schedule(); }
    }
  }

  watch();
  void process();

  return () => {
    stopped = true; window.clearTimeout(timer); window.clearTimeout(retryTimer); obs.disconnect();
    for (const [n, s] of shown) if (n.isConnected && n.nodeValue === s) n.nodeValue = orig.get(n) ?? s;
    for (const [e, s] of ashown) { const o = aorig.get(e) ?? {}; for (const a of Object.keys(s)) if (e.getAttribute(a) === s[a] && o[a] != null) e.setAttribute(a, o[a]); }
    for (const r of dirSet) r.removeAttribute("dir");
  };
}

/** Хук для страницы: определяет язык, включает перевод, даёт переключатель «оригинал / перевод» (выбор помнится) */
export function usePageTranslate(rootRef: RefObject<HTMLElement>, appLang: string) {
  const [target, setTarget] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = pageTarget(appLang);
    setTarget(t);
    let off = false;
    try { off = localStorage.getItem(offKey(t || appLang)) === "1"; } catch { /* без хранилища */ }
    // При явном выборе румынского или узбекского в настройках сайта всегда включаем перевод страниц.
    setOn(!!t && (t === "ro" || t === "uz" || !off));
  }, [appLang]);

  useEffect(() => {
    if (!target || !on) return;
    return startPageTranslate(target, () => rootRef.current ?? (typeof document !== "undefined" ? document.body : null), setBusy);
  }, [target, on, rootRef]);

  const toggle = useCallback(() => {
    setOn((v) => { try { localStorage.setItem(offKey(target || appLang), v ? "1" : "0"); } catch { /* без хранилища */ } return !v; });
  }, []);

  return { target, on, busy, toggle, name: target ? langName(target) : "" };
}
