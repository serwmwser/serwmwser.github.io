"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { MAIN_SECTIONS } from "@/lib/navigation";
import { normPath } from "@/lib/shellMode";
import { ROUTES } from "@/lib/urls";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import ru from "@/lib/diary/i18n/ru.json";
import en from "@/lib/diary/i18n/en.json";

const diaryEnabled = process.env.NEXT_PUBLIC_FEATURE_DIARY === "true";

/**
 * Постоянная рамка Ежедневника вокруг всего сайта:
 * заголовок, подпись и сразу под ними разделы HiMeet (HiMeet Мир первым, без Главной и без Ежедневника).
 * Рисуется на каждой странице, в том числе в «режиме HiMeet»: разделы не исчезают из Ежедневника никогда,
 * а сам HiMeet открывается внутри неё. Живёт в корневом layout и переживает client-side переходы.
 */
export default function DiaryFrame({ children }: { children: React.ReactNode }) {
  const path = normPath(usePathname() || "/");
  const { lang } = useApp();
  const isRu = lang === "ru";
  const t = isRu ? ru : en;

  if (!diaryEnabled) return <>{children}</>;

  const sections = MAIN_SECTIONS.filter((group) => !group.featureFlag || diaryEnabled);
  const diaryPath = normPath(ROUTES.diary);
  const onDiaryPage = path === diaryPath;
  const TitleTag = onDiaryPage ? "h1" : "p";

  return (
    <>
      <section className="hm-diary-frame mx-auto w-full max-w-7xl px-3 pt-4 sm:px-6" aria-label={isRu ? "Ежедневник" : "Diary"}>
        <div className="diary-panel rounded-2xl border p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.2em] text-violet-600">HiMeet</p>
              <TitleTag className="mt-1 text-2xl font-bold sm:text-3xl">{t.title}</TitleTag>
              <p className="mt-1 text-sm opacity-70">{t.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Сам ежедневник и панель блогера — не плитки разделов, а входы из шапки рамки */}
              <Link
                href={ROUTES.diary}
                prefetch={false}
                aria-current={onDiaryPage ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  onDiaryPage ? "border-violet-600 bg-violet-600 text-white" : "border-violet-500/30 bg-violet-500/5 text-violet-700 hover:bg-violet-500/10 dark:text-violet-200"
                }`}
              >
                <span aria-hidden="true">📔</span>
                <span>{isRu ? "Открыть ежедневник" : "Open diary"}</span>
              </Link>
              <Link
                href={hrefForAppRoute("blogger-dashboard")}
                prefetch={false}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/5 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-500/10 dark:text-violet-200"
              >
                <span aria-hidden="true">✍️</span>
                <span>{isRu ? "Для блогеров" : "Blogger workspace"}</span>
              </Link>
              <span className="rounded-full border px-3 py-2 text-xs opacity-70">● {t.privateSpace}</span>
            </div>
          </div>
          <nav aria-label={isRu ? "Разделы HiMeet" : "HiMeet sections"} className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-600">
              {isRu ? "Разделы HiMeet" : "HiMeet sections"}
            </p>
            <ul className="hm-diary-sections mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {sections.map((group, i) => {
                const target = normPath(group.href);
                const on = target === "/" ? path === "/" : path === target || path.startsWith(target);
                // Семь разделов: на узком экране последняя плитка добивает ряд (3+3+1, на sm — 4+3)
                const fill = i === sections.length - 1 ? "col-span-3 sm:col-span-2 lg:col-span-1" : "";
                return (
                  <li key={group.id} className={`min-w-0 ${fill}`}>
                    <Link
                      href={group.href}
                      prefetch={false}
                      aria-current={on ? "page" : undefined}
                      className={`hm-nav-item !min-h-[60px] !w-full !flex-col !justify-center !gap-0.5 !px-1 !py-1.5 !text-center !text-[11px] leading-tight sm:!text-xs ${on ? "hm-nav-item-active" : ""}`}
                    >
                      <span className="hm-nav-icon !h-6 !w-6 !rounded-lg !text-sm" aria-hidden="true">{group.icon}</span>
                      <span className="min-w-0 break-words leading-tight">{isRu ? group.ru : group.en}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </section>
      {children}
    </>
  );
}
