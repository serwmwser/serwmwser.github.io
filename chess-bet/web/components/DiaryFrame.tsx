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
 * Вложенная рамка Ежедневника: шапка HiMeet находится снаружи (корневой layout), а внутри рамки —
 * заголовок, подпись, все разделы HiMeet и содержимое текущей страницы. Поэтому HiMeet всегда
 * открывается внутри Ежедневника, а сам Ежедневник — внутри оболочки HiMeet; разделы не исчезают.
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
    // Вся оболочка — одна панель: слева навигация Ежедневника, справа содержимое HiMeet.
    // Поэтому и разделы, и контент любой страницы остаются внутри рамки Ежедневника.
    <section className="hm-diary-frame mx-auto w-full max-w-[1440px] px-3 pt-4 sm:px-6" aria-label={isRu ? "Ежедневник" : "Diary"} data-shell="diary">
      <div className="diary-panel rounded-2xl border p-4 shadow-sm sm:p-5">
        <aside className="diary-sidebar" aria-label={isRu ? "Навигация Ежедневника" : "Diary navigation"}>
          <div className="diary-heading min-w-0">
            <p className="diary-kicker text-xs font-semibold uppercase tracking-[.2em]">HiMeet</p>
            <TitleTag className="diary-title mt-1 text-2xl font-bold sm:text-3xl">{t.title}</TitleTag>
            <p className="diary-subtitle mt-2 text-sm leading-6">{t.subtitle}</p>
          </div>
          <div className="diary-actions flex flex-wrap items-center gap-2">
            {/* Сам ежедневник и панель блогера — не плитки разделов, а входы из шапки рамки */}
            <Link
              href={ROUTES.diary}
              prefetch={false}
              aria-current={onDiaryPage ? "page" : undefined}
              className={`diary-link inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                onDiaryPage ? "diary-link-active" : ""
              }`}
            >
              <span aria-hidden="true">📔</span>
              <span>{isRu ? "Открыть ежедневник" : "Open diary"}</span>
            </Link>
            <Link
              href={hrefForAppRoute("blogger-dashboard")}
              prefetch={false}
              className="diary-link inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
            >
              <span aria-hidden="true">✍️</span>
              <span>{isRu ? "Для блогеров" : "Blogger workspace"}</span>
            </Link>
            <span className="diary-private rounded-full border px-3 py-2 text-xs">● {t.privateSpace}</span>
          </div>
          <nav aria-label={isRu ? "Разделы HiMeet" : "HiMeet sections"} className="diary-nav">
            <p className="diary-nav-title text-xs font-semibold uppercase tracking-[.16em]">
              {isRu ? "Разделы HiMeet" : "HiMeet sections"}
            </p>
            <ul className="hm-diary-sections mt-2 grid grid-cols-1 gap-1.5">
              {sections.map((group) => {
                const target = normPath(group.href);
                const on = target === "/" ? path === "/" : path === target || path.startsWith(target);
                return (
                  <li key={group.id} className="min-w-0">
                    <Link
                      href={group.href}
                      prefetch={false}
                      aria-current={on ? "page" : undefined}
                      className={`hm-nav-item diary-section-link !min-h-[52px] !w-full !justify-start !gap-3 !px-3 !py-2 !text-left !text-sm ${on ? "hm-nav-item-active" : ""}`}
                    >
                      <span className="hm-nav-icon !h-8 !w-8 !rounded-xl !text-base" aria-hidden="true">{group.icon}</span>
                      <span className="min-w-0 break-words leading-tight">{isRu ? group.ru : group.en}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>
        <div className="diary-content min-w-0">{children}</div>
      </div>
    </section>
  );
}
