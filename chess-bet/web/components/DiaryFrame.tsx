"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { MAIN_SECTIONS, NAVIGATION_REGISTRY, type NavigationGroup } from "@/lib/navigation";
import { normPath } from "@/lib/shellMode";
import { ROUTES } from "@/lib/urls";
import ru from "@/lib/diary/i18n/ru.json";
import en from "@/lib/diary/i18n/en.json";

const diaryEnabled = process.env.NEXT_PUBLIC_FEATURE_DIARY === "true";

type DiarySubsection = {
  key: string;
  href: string;
  icon: string;
  label: string;
  aliases?: readonly string[];
};

function matchesPath(path: string, href: string) {
  const target = normPath(href);
  if (target === "/") return path === "/";
  return path === target || path.startsWith(target);
}

function isGroupActive(path: string, group: NavigationGroup) {
  if ([group.href, ...(group.aliases ?? [])].some((href) => matchesPath(path, href))) return true;
  return group.items.some((item) => {
    const section = NAVIGATION_REGISTRY.find((entry) => entry.id === item.id);
    return Boolean(section && [section.href, ...(section.aliases ?? [])].some((href) => matchesPath(path, href)));
  });
}

/**
 * Вложенная рамка Ежедневника: шапка HiMeet находится снаружи (корневой layout), а внутри рамки —
 * навигация и содержимое текущей страницы. В режиме «HiMeet» в меню под «Мессенджером» есть вход
 * в Ежедневник, а у каждого раздела с подразделами открывается плашка подразделов.
 */
export default function DiaryFrame({ children }: { children: React.ReactNode }) {
  const path = normPath(usePathname() || "/");
  const { lang } = useApp();
  const isRu = lang === "ru";
  const t = isRu ? ru : en;
  const sections = MAIN_SECTIONS.filter((group) => !group.featureFlag || diaryEnabled);
  const activeGroupId = sections.find((group) => isGroupActive(path, group))?.id ?? null;
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroupId);

  useEffect(() => {
    setOpenGroup(activeGroupId);
  }, [activeGroupId]);

  if (!diaryEnabled) return <>{children}</>;

  const diaryPath = normPath(ROUTES.diary);
  const onDiary = path === diaryPath;
  const openGroupEntry = openGroup ? sections.find((group) => group.id === openGroup) : undefined;
  const openSubsections: DiarySubsection[] = openGroupEntry
    ? openGroupEntry.items.flatMap((item) => {
        const section = NAVIGATION_REGISTRY.find((entry) => entry.id === item.id);
        if (!section) return [];
        return [{
          key: `${openGroupEntry.id}-${item.id}`,
          href: section.href,
          icon: section.icon,
          label: isRu ? (item.ru || section.ru) : (item.en || section.en),
          aliases: section.aliases,
        }];
      })
    : [];

  return (
    // Вся оболочка — одна панель: слева навигация, справа содержимое текущей страницы.
    // Поэтому разделы и контент остаются внутри рамки при любых переходах.
    <section className="hm-diary-frame mx-auto w-full max-w-[1440px] px-3 pt-4 sm:px-6" aria-label={isRu ? "Ежедневник" : "Diary"} data-shell="diary">
      <div className="diary-panel rounded-2xl border p-4 shadow-sm sm:p-5">
        <aside className="diary-sidebar" data-pt aria-label={isRu ? "Навигация Ежедневника" : "Diary navigation"}>
          <nav aria-label={isRu ? "Разделы HiMeet" : "HiMeet sections"} className="diary-nav">
            <ul className="hm-diary-sections grid grid-cols-1 gap-1.5">
              {sections.map((group) => {
                const on = isGroupActive(path, group);
                const isMessenger = group.id === "messenger";
                return (
                  <li key={group.id} className={isMessenger ? "grid min-w-0 gap-1.5" : "min-w-0"}>
                    <Link
                      href={group.href}
                      prefetch={false}
                      onClick={() => { if (group.items.length) setOpenGroup(group.id); }}
                      aria-current={on ? "page" : undefined}
                      className={`hm-nav-item diary-section-link !min-h-[52px] !w-full !justify-start !gap-3 !px-3 !py-2 !text-left !text-sm ${on ? "hm-nav-item-active" : ""}`}
                    >
                      <span className="hm-nav-icon !h-8 !w-8 !rounded-xl !text-base" aria-hidden="true">{group.icon}</span>
                      <span className="min-w-0 break-words leading-tight">{isRu ? group.ru : group.en}</span>
                    </Link>
                    {isMessenger && !onDiary && (
                      <Link
                        href={ROUTES.diary}
                        prefetch={false}
                        className="hm-nav-item diary-section-link !min-h-[52px] !w-full !justify-start !gap-3 !px-3 !py-2 !text-left !text-sm"
                      >
                        <span className="hm-nav-icon !h-8 !w-8 !rounded-xl !text-base" aria-hidden="true">📔</span>
                        <span className="min-w-0 break-words leading-tight">{t.title}</span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
            {openGroupEntry && openSubsections.length > 0 && (
              <div
                className="diary-subnav"
                role="region"
                aria-label={isRu ? `Подразделы: ${openGroupEntry.ru}` : `Subsections: ${openGroupEntry.en}`}
              >
                <ul className="diary-subnav-list">
                  {openSubsections.map((item) => {
                    const on = [item.href, ...(item.aliases ?? [])].some((href) => matchesPath(path, href));
                    return (
                      <li key={item.key} className="min-w-0">
                        <Link
                          href={item.href}
                          prefetch={false}
                          aria-current={on ? "page" : undefined}
                          className={`diary-subnav-link ${on ? "is-active" : ""}`}
                        >
                          <span className="diary-subnav-icon" aria-hidden="true">{item.icon}</span>
                          <span className="min-w-0 break-words">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </nav>
        </aside>
        <div className="diary-content min-w-0">{children}</div>
      </div>
    </section>
  );
}
