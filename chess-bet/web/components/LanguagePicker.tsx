"use client";
import { LANGS, Lang } from "@/lib/i18n";
import { useApp } from "@/lib/ctx";

const FLAGS: Record<Lang, string> = {
  en:"🇬🇧", de:"🇩🇪", fr:"🇫🇷", es:"🇪🇸", pt:"🇵🇹", zh:"🇨🇳",
  ja:"🇯🇵", ko:"🇰🇷", hi:"🇮🇳", ar:"🇸🇦", tr:"🇹🇷", ru:"🇷🇺", ro:"🇲🇩", uz:"🇺🇿",
};

export default function LanguagePicker() {
  const { lang, setLang } = useApp();
  const ru = lang === "ru";
  return (
    <details className="relative z-[60]">
      <summary aria-label={ru ? "Выбрать язык" : "Choose language"}
        title={ru ? "Язык сайта" : "Website language"}
        className="hm-icon-button !flex min-w-[48px] cursor-pointer list-none items-center justify-center gap-1 [&::-webkit-details-marker]:hidden">
        <span>🌐</span><span>{FLAGS[lang]}</span>
      </summary>
      <div className="hm-language-picker-menu absolute right-0 top-full z-[100] mt-2 max-h-[min(70dvh,28rem)] w-[min(18rem,calc(100vw-1.5rem))] overflow-x-hidden overflow-y-auto rounded-xl border border-black/10 bg-white p-2 text-slate-900 shadow-xl dark:border-white/10 dark:bg-slate-900 dark:text-white">
        {Object.entries(LANGS).map(([code, label]) => {
          const key = code as Lang;
          const active = lang === key;
          return <button key={code} type="button"
            onClick={(e) => {
              setLang(key);
              e.currentTarget.closest("details")?.removeAttribute("open");
            }}
            className={`flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-left text-sm leading-snug hover:bg-black/5 dark:hover:bg-white/10 ${active ? "bg-black/5 font-bold dark:bg-white/10" : ""}`}>
            <span className="text-lg">{FLAGS[key]}</span>
            <span className="min-w-0 flex-1 whitespace-normal break-words">{label}</span>
            {active && <span className="ms-auto">✓</span>}
          </button>;
        })}
      </div>
    </details>
  );
}
