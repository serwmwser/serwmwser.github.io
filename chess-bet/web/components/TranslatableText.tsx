"use client";
// Перевод пользовательского текста по кнопке «🌐 перевести» (как у постов в ленте): сообщения, комментарии,
// описания сообществ, письма, услуги, анкеты, записи ежедневника. Длинный текст режется на части по лимиту сервера.
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { targetLang, translateError, translateLong } from "@/lib/translate";
import LinkedText from "./LinkedText";

export default function TranslatableText({ text, token, className = "", textClassName = "", as: Tag = "p", paragraphs = false, buttonClassName = "" }: {
  text: string;
  token: string;
  /** класс обёртки (например, отступы) */
  className?: string;
  /** класс самого текста */
  textClassName?: string;
  as?: "p" | "div" | "span" | "h3" | "h4";
  /** делить текст на абзацы по пустой строке */
  paragraphs?: boolean;
  buttonClassName?: string;
}) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [translated, setTranslated] = useState<{ text: string; show: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    request.current += 1;
    setTranslated(null);
    setLoading(false);
  }, [lang, text]);

  if (!text) return null;

  const toggle = async () => {
    if (loading) return;
    if (translated) { setTranslated({ ...translated, show: !translated.show }); return; }
    const id = ++request.current;
    setLoading(true);
    try {
      const result = await translateLong(token, text, targetLang(lang));
      if (id !== request.current) return;
      if (result.same) {
        toast(ru ? "Текст уже на вашем языке" : "The text is already in your language", "info");
        return;
      }
      setTranslated({ text: result.text, show: true });
    } catch (e) {
      if (id === request.current) toast(translateError((e as Error).message, ru), "err");
    } finally {
      if (id === request.current) setLoading(false);
    }
  };

  const shown = translated?.show ? translated.text : text;
  return (
    <div className={className}>
      {paragraphs ? (
        shown.split(/\n{2,}/).map((para, k) => (
          <Tag key={k} className={textClassName + " whitespace-pre-wrap break-words"}><LinkedText text={para} ru={ru} /></Tag>
        ))
      ) : (
        <Tag className={textClassName + " whitespace-pre-wrap break-words"}><LinkedText text={shown} ru={ru} /></Tag>
      )}
      <button type="button" onClick={() => void toggle()} disabled={loading}
        className={"mt-1 inline-flex items-center gap-1 text-[11px] underline opacity-70 hover:opacity-100 disabled:opacity-40 " + buttonClassName}>
        🌐 {loading ? "…" : translated?.show ? (ru ? "оригинал" : "original") : (ru ? "перевести" : "translate")}
      </button>
    </div>
  );
}
