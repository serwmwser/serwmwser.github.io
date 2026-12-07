"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import LinkedText from "./LinkedText";
import { targetLang, translateError, translateText } from "@/lib/translate";

/** Перевод входящего текстового сообщения на язык интерфейса с переключением оригинала. */
export default function TranslatedMessage({ text, token, canTranslate = true, className = "" }: {
  text: string;
  token: string;
  canTranslate?: boolean;
  className?: string;
}) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [translated, setTranslated] = useState<{ text: string; show: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setTranslated(null);
    setLoading(false);
  }, [lang, text]);

  const toggle = async () => {
    if (loading || !canTranslate) return;
    if (translated) {
      setTranslated({ ...translated, show: !translated.show });
      return;
    }
    setLoading(true);
    try {
      const result = await translateText(token, text, targetLang(lang));
      if (result.same) {
        toast(ru ? "Сообщение уже на вашем языке" : "The message is already in your language", "info");
        return;
      }
      setTranslated({ text: result.text, show: true });
    } catch (e) {
      toast(translateError((e as Error).message, ru), "err");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={className}>
      <p className="whitespace-pre-wrap break-words"><LinkedText text={translated?.show ? translated.text : text} ru={ru} /></p>
      {canTranslate && (
        <button type="button" onClick={() => void toggle()} disabled={loading} className="mt-1 text-[10px] underline opacity-70 disabled:opacity-40">
          🌐 {loading ? "…" : translated?.show ? (ru ? "оригинал" : "original") : (ru ? "перевести" : "translate")}
        </button>
      )}
    </div>
  );
}
