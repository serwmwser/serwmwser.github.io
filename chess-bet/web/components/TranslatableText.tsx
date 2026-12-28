"use client";
// Автоперевод пользовательского текста на язык сайта: сообщения, комментарии, описания сообществ,
// письма, услуги, товары, анкеты, записи ежедневника. Кнопка «🌐» возвращает оригинал.
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { targetLang, translateError, translateLongPublic } from "@/lib/translate";
import LinkedText from "./LinkedText";

export default function TranslatableText({ text, className = "", textClassName = "", as: Tag = "p", paragraphs = false, buttonClassName = "", showToggle = true }: {
  text: string;
  /** оставлен для совместимости с местами вызова; публичный перевод не требует входа */
  token?: string;
  /** класс обёртки (например, отступы) */
  className?: string;
  /** класс самого текста */
  textClassName?: string;
  as?: "p" | "div" | "span" | "h2" | "h3" | "h4";
  /** делить текст на абзацы по пустой строке */
  paragraphs?: boolean;
  buttonClassName?: string;
  /** показывать кнопку переключения (для заголовков можно скрыть) */
  showToggle?: boolean;
}) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [translated, setTranslated] = useState<{ text: string; show: boolean } | null>(null);
  const [same, setSame] = useState(false);
  const [loading, setLoading] = useState(false);
  const [seen, setSeen] = useState(false);
  const request = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { rootMargin: "160px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    request.current += 1;
    setTranslated(null);
    setSame(false);
    setLoading(false);
  }, [lang, text]);

  useEffect(() => {
    if (!seen || !text.trim()) return;
    const id = ++request.current;
    setLoading(true);
    translateLongPublic(text, targetLang(lang))
      .then((result) => {
        if (id !== request.current) return;
        if (result.same) { setSame(true); setTranslated(null); }
        else { setSame(false); setTranslated({ text: result.text, show: true }); }
      })
      .catch(() => { if (id === request.current) setTranslated(null); })
      .finally(() => { if (id === request.current) setLoading(false); });
    return () => { request.current += 1; };
  }, [seen, lang, text]);

  if (!text) return null;

  const toggle = async () => {
    if (loading) return;
    if (translated) { setTranslated({ ...translated, show: !translated.show }); return; }
    const id = ++request.current;
    setLoading(true);
    try {
      const result = await translateLongPublic(text, targetLang(lang));
      if (id !== request.current) return;
      if (result.same) {
        setSame(true);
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
    <div ref={box} className={className}>
      {paragraphs ? (
        <Tag data-notr translate="no" className={textClassName + " whitespace-pre-wrap break-words"}>
          {shown.split(/\n{2,}/).map((para, k) => <LinkedText key={k} text={para} ru={ru} />)}
        </Tag>
      ) : (
        <Tag data-notr translate="no" className={textClassName + " whitespace-pre-wrap break-words"}><LinkedText text={shown} ru={ru} /></Tag>
      )}
      {showToggle && !same && (
        <button type="button" onClick={() => void toggle()} disabled={loading}
          aria-label={translated?.show ? (ru ? "Показать оригинал" : "Show original") : (ru ? "Перевести" : "Translate")}
          className={"mt-1 inline-flex min-h-6 items-center gap-1 text-[11px] underline opacity-70 hover:opacity-100 disabled:opacity-40 " + buttonClassName}>
          🌐 {loading ? "…" : translated?.show ? (ru ? "оригинал" : "original") : (ru ? "перевести" : "translate")}
        </button>
      )}
    </div>
  );
}
