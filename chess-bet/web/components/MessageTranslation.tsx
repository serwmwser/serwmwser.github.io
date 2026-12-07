"use client";
import { useState } from "react";
import { useApp } from "@/lib/ctx";
import { targetLang, translateError, translateText } from "@/lib/translate";

/** Перевод входящего текстового сообщения с возможностью вернуть оригинал. */
export default function MessageTranslation({ text, token }: { text: string; token: string }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [result, setResult] = useState<{ text: string; show: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = async () => {
    if (loading) return;
    if (result) { setResult({ ...result, show: !result.show }); return; }
    setLoading(true);
    try {
      const r = await translateText(token, text, targetLang(lang));
      if (r.same) { toast(ru ? "Сообщение уже на вашем языке" : "The message is already in your language", "info"); return; }
      setResult({ text: r.text, show: true });
    } catch (e) {
      toast(translateError((e as Error).message, ru), "err");
    } finally { setLoading(false); }
  };

  return <div className="space-y-1">
    <p className="whitespace-pre-wrap break-words">{result?.show ? result.text : text}</p>
    <button type="button" onClick={() => void toggle()} disabled={loading} className="text-[10px] underline opacity-70 disabled:opacity-40">
      🌐 {loading ? "…" : result?.show ? (ru ? "оригинал" : "original") : (ru ? "перевести" : "translate")}
    </button>
  </div>;
}
