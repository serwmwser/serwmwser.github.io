"use client";
// Автоперевод полей объявления на язык сайта через /api/translate (только для вошедших; сервер кэширует переводы).
import { useEffect, useState } from "react";
import { targetLang, translateLong } from "./translate";

/** Возвращает поля, переведённые на язык сайта, и признак «перевод применён». Без входа или при ошибке остаются оригиналы. */
export function useTranslated(src: Record<string, string>, token: string, lang: string, enabled = true) {
  const to = targetLang(lang);
  const key = JSON.stringify(src) + "|" + to + "|" + (token ? 1 : 0);
  const [res, setRes] = useState<{ key: string; out: Record<string, string>; translated: boolean } | null>(null);

  useEffect(() => {
    if (!enabled || !token || !Object.values(src).some((v) => v.trim())) return;
    let on = true;
    (async () => {
      const out: Record<string, string> = {};
      let any = false;
      for (const [k, v] of Object.entries(src)) {
        if (!v.trim()) { out[k] = v; continue; }
        try {
          const r = await translateLong(token, v, to);
          out[k] = r.text;
          if (!r.same) any = true;
        } catch { out[k] = v; }
      }
      if (on) setRes({ key, out, translated: any });
    })();
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const ok = !!res && res.key === key && res.translated;
  return { out: ok && res ? res.out : src, translated: ok };
}
