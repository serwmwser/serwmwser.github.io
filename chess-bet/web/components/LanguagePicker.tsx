"use client";
import { LANGS, Lang } from "@/lib/i18n";
import { useApp } from "@/lib/ctx";
import { GlobeIcon } from "./HeaderIcons";

const FLAGS: Record<Lang, string> = {
  en:"🇬🇧", de:"🇩🇪", fr:"🇫🇷", es:"🇪🇸", pt:"🇵🇹", zh:"🇨🇳",
  ja:"🇯🇵", ko:"🇰🇷", hi:"🇮🇳", ar:"🇸🇦", tr:"🇹🇷", ru:"🇷🇺", ro:"🇲🇩", uz:"🇺🇿",
  it:"🇮🇹", pl:"🇵🇱", uk:"🇺🇦", id:"🇮🇩", vi:"🇻🇳", nl:"🇳🇱", cs:"🇨🇿",
  bg:"🇧🇬", el:"🇬🇷", he:"🇮🇱", th:"🇹🇭", sv:"🇸🇪", hu:"🇭🇺", kk:"🇰🇿",
};

export default function LanguagePicker() {
  const { lang, setLang } = useApp();
  const ru = lang === "ru";
  return (
    <details className="hm-language-picker relative z-[60]" data-notr translate="no">
      <summary aria-label={`${ru ? "Выбрать язык" : "Choose language"}: ${LANGS[lang]}`}
        title={`${ru ? "Язык сайта" : "Website language"}: ${LANGS[lang]}`}
        className="hm-icon-button flex cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden">
        <GlobeIcon />
      </summary>
      <div className="hm-language-picker-menu absolute right-0 top-full z-[100] mt-2 max-h-[min(70dvh,28rem)] w-[min(18rem,calc(100vw-1.5rem))] overflow-x-hidden overflow-y-auto rounded-xl border border-black/10 bg-white p-2 text-slate-900 shadow-xl dark:border-white/10 dark:bg-slate-900 dark:text-white">
        {Object.entries(LANGS).map(([code, label]) => {
          const key = code as Lang;
          const active = lang === key;
          return <button key={code} type="button"
            lang={key}
            onClick={(e) => {
              setLang(key);
              e.currentTarget.closest("details")?.removeAttribute("open");
            }}
            className={`flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm leading-snug hover:bg-black/5 dark:hover:bg-white/10 ${active ? "bg-black/5 font-bold dark:bg-white/10" : ""}`}>
            <span className="hm-language-flag text-lg" aria-hidden="true">{FLAGS[key]}</span>
            <span className="min-w-0 flex-1 whitespace-normal break-words" dir="auto">{label}</span>
            {active && <span className="ms-auto" aria-hidden="true">✓</span>}
          </button>;
        })}
      </div>
    </details>
  );
}
