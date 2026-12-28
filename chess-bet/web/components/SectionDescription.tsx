"use client";
// Описание раздела с видимой кнопкой переводчика. Сам перевод делает общий переводчик страницы
// (lib/pageTranslate.ts); кнопка переключает этот абзац между переводом и оригиналом.
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { pageTarget } from "@/lib/pageTranslate";

export default function SectionDescription({ text, as: Tag = "p", className = "", textClassName = "" }: {
  text: string;
  as?: "p" | "div" | "span";
  /** класс обёртки (например, flex-1 или отступы) */
  className?: string;
  /** класс самого текста */
  textClassName?: string;
}) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [showOriginal, setShowOriginal] = useState(false);
  const [canTranslate, setCanTranslate] = useState(false);

  useEffect(() => {
    setShowOriginal(false);
    const t = pageTarget(lang);
    let off = false;
    try { off = !!t && localStorage.getItem("hm_pt_off_" + t) === "1"; } catch { /* без хранилища */ }
    setCanTranslate(!!t && !off);
  }, [lang, text]);

  return (
    <div className={className}>
      <Tag {...(showOriginal ? { "data-pt-orig": "1" } : {})} className={textClassName + " whitespace-pre-wrap break-words"}>{text}</Tag>
      {canTranslate && (
        <button type="button" onClick={() => setShowOriginal((v) => !v)}
          aria-label={showOriginal ? (ru ? "Показать перевод" : "Show translation") : (ru ? "Показать оригинал" : "Show source text")}
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs underline opacity-70 hover:opacity-100">
          🌐 {showOriginal ? (ru ? "перевод" : "translation") : (ru ? "оригинал" : "source text")}
        </button>
      )}
    </div>
  );
}
