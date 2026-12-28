// Tiny i18n loader. Locale files are static JSON under public/games/locales.
const cache = new Map();

async function loadLocale(lang) {
  const code = /^[a-z]{2}$/.test(lang || "") ? lang : "ru";
  if (cache.has(code)) return cache.get(code);
  try {
    const url = new URL(`../locales/${code}.json`, import.meta.url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`locale ${code}: ${res.status}`);
    const data = await res.json();
    cache.set(code, data);
    return data;
  } catch {
    // English is a stub; fall back to Russian if the requested file is unavailable.
    if (code !== "ru") return loadLocale("ru");
    cache.set("ru", {});
    return {};
  }
}

export async function createI18n(lang = "ru", fallbackLang = "ru") {
  const requested = /^[a-z]{2}$/.test(lang || "") ? lang : "ru";
  const dict = await loadLocale(requested);
  const fallback = requested === fallbackLang ? dict : await loadLocale(fallbackLang);
  const i18n = {
    lang: requested,
    supported: ["ru", "en"],
    async setLang(next) {
      if (next === i18n.lang) return;
      const nextDict = await loadLocale(next);
      Object.assign(dict, nextDict);
      i18n.lang = next;
    },
    t(key, params) {
      const raw = dict[key] ?? fallback[key] ?? key;
      if (!params) return String(raw);
      return String(raw).replace(/\{(\w+)\}/g, (_m, name) =>
        params[name] === undefined || params[name] === null ? `{${name}}` : String(params[name]));
    },
  };
  return i18n;
}
