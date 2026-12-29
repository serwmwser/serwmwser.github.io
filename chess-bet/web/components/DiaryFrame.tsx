"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { MAIN_SECTIONS, NAVIGATION_REGISTRY, type NavigationGroup } from "@/lib/navigation";
import { normPath } from "@/lib/shellMode";
import ru from "@/lib/diary/i18n/ru.json";
import en from "@/lib/diary/i18n/en.json";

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
 * навигация и содержимое текущей страницы. Подразделы закрыты по умолчанию и открываются
 * только по нажатию на раздел.
 */
export default function DiaryFrame({ children }: { children: React.ReactNode }) {
  const path = normPath(usePathname() || "/");
  const { lang } = useApp();
  const isRu = lang === "ru";
  const t = isRu ? ru : en;
  // Ежедневник уже открыт этой рамкой: его собственная группа не должна повторяться внутри HiMeet.
  const groups = MAIN_SECTIONS.filter((group) => group.id !== "diary").map((group) => ({
    group,
    subsections: group.items.flatMap<DiarySubsection>((item) => {
      const section = NAVIGATION_REGISTRY.find((entry) => entry.id === item.id);
      if (!section) return [];
      return [{
        key: `${group.id}-${item.id}`,
        href: section.href,
        icon: section.icon,
        label: isRu ? (item.ru || section.ru) : (item.en || section.en),
        aliases: section.aliases,
      }];
    }),
  }));
  const pickedGroup = useRef<string | null>(null);
  const firstPath = useRef(true);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  useEffect(() => {
    // Next прокручивает страницу к началу нового содержимого. На телефоне это уводит разделы
    // Ежедневника (они над содержимым) за верх экрана — возвращаем взгляд к рамке Ежедневника.
    if (firstPath.current) { firstPath.current = false; return; }
    if (typeof window === "undefined" || !window.matchMedia("(max-width: 1023px)").matches) return;
    window.scrollTo(0, 0);
    const raf = window.requestAnimationFrame(() => window.scrollTo(0, 0));
    const timer = window.setTimeout(() => window.scrollTo(0, 0), 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [path]);

  useEffect(() => {
    // Подразделы открываются только кликом по разделу; при прямом заходе на страницу они закрыты.
    // Если раздел выбран кликом, его подразделы не закрываются при переходе на дочернюю страницу.
    const picked = pickedGroup.current;
    if (picked) {
      const pickedEntry = groups.find(({ group }) => group.id === picked);
      if (pickedEntry && pickedEntry.subsections.length > 0 && isGroupActive(path, pickedEntry.group)) return;
    }
    pickedGroup.current = null;
    setOpenGroup(null);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEntry = openGroup ? groups.find(({ group }) => group.id === openGroup) : undefined;
  const openSubsections = openEntry?.subsections ?? [];
  const openLabel = openEntry ? (isRu ? openEntry.group.ru : openEntry.group.en) : "";

  const chooseGroup = (group: NavigationGroup) => {
    pickedGroup.current = group.items.length > 0 ? group.id : null;
    setOpenGroup(group.items.length > 0 ? group.id : null);
  };

  return (
    // Вся оболочка — одна панель: слева навигация, справа содержимое текущей страницы.
    // Поэтому разделы и контент остаются внутри рамки при любых переходах.
    <section className="hm-diary-frame mx-auto w-full max-w-[1440px] px-3 pt-4 sm:px-6" aria-label={isRu ? "Ежедневник" : "Diary"} data-shell="diary">
      <div className="diary-panel rounded-2xl border p-4 shadow-sm sm:p-5">
        <aside className="diary-sidebar" data-pt aria-label={isRu ? "Навигация Ежедневника" : "Diary navigation"}>
          <div className="diary-sidebar-head">
            <h2 className="diary-title">{t.title}</h2>
            <p className="diary-subtitle">{t.subtitle}</p>
          </div>
          <nav aria-label={isRu ? "Разделы HiMeet" : "HiMeet sections"} className="diary-nav">
            <ul className="hm-diary-sections grid grid-cols-1 gap-1.5">
              {groups.map(({ group }) => {
                const on = isGroupActive(path, group);
                const expanded = openGroup === group.id && group.items.length > 0;
                return (
                  <li key={group.id} className="diary-section-block min-w-0">
                    <Link
                      href={group.href}
                      prefetch={false}
                      onClick={() => chooseGroup(group)}
                      aria-current={on ? "page" : undefined}
                      aria-expanded={group.items.length > 0 ? expanded : undefined}
                      className={`hm-nav-item diary-section-link w-full !justify-start !text-left ${on ? "hm-nav-item-active" : ""}`}
                    >
                      <span className="hm-nav-icon !h-8 !w-8 !rounded-xl !text-base" aria-hidden="true">{group.icon}</span>
                      <span className="min-w-0 break-words leading-tight">{isRu ? group.ru : group.en}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {openEntry && openSubsections.length > 0 && (
              <div
                className="diary-subnav"
                role="region"
                aria-label={isRu ? `Подразделы: ${openLabel}` : `Subsections: ${openLabel}`}
              >
                <ul className="diary-subnav-list">
                  {openSubsections.map((item) => {
                    const subOn = [item.href, ...(item.aliases ?? [])].some((href) => matchesPath(path, href));
                    return (
                      <li key={item.key} className="min-w-0">
                        <Link
                          href={item.href}
                          prefetch={false}
                          aria-current={subOn ? "page" : undefined}
                          className={`diary-subnav-link ${subOn ? "is-active" : ""}`}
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
