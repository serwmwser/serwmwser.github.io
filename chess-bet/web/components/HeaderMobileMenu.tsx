"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LANGS, type Lang } from "@/lib/i18n";
import { useApp } from "@/lib/ctx";
import { GearIcon, GlobeIcon, MoonIcon, SunIcon } from "./HeaderIcons";
import MusicToggle from "./MusicToggle";

/** Компактное меню шапки на телефоне: язык, настройки, тема и музыка, чтобы строка поиска и уведомления помещались. */
export default function HeaderMobileMenu() {
  const { lang, setLang, dark, toggleDark } = useApp();
  const ru = lang === "ru";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div className="hm-mobile-menu" ref={rootRef}>
      <button
        type="button"
        className="hm-icon-button hm-mobile-menu-button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ru ? "Язык и настройки" : "Language and settings"}
        title={ru ? "Язык и настройки" : "Language and settings"}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <GlobeIcon width={20} height={20} />
      </button>
      {open && (
        <div className="hm-mobile-menu-panel" role="dialog" aria-label={ru ? "Язык и настройки" : "Language and settings"}>
          <label className="hm-mobile-menu-label" htmlFor="hm-mobile-lang">{ru ? "Язык сайта" : "Website language"}</label>
          <select
            id="hm-mobile-lang"
            className="hm-mobile-menu-select"
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
          >
            {Object.entries(LANGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
          <Link href="/settings/" prefetch={false} className="hm-mobile-menu-row" onClick={() => setOpen(false)}>
            <GearIcon />
            <span>{ru ? "Настройки" : "Settings"}</span>
          </Link>
          <button type="button" className="hm-mobile-menu-row" onClick={toggleDark}>
            {dark ? <SunIcon /> : <MoonIcon />}
            <span>{dark ? (ru ? "Светлая тема" : "Light theme") : (ru ? "Тёмная тема" : "Dark theme")}</span>
            <small>{dark ? "☀" : "☾"}</small>
          </button>
          <MusicToggle row />
        </div>
      )}
    </div>
  );
}
