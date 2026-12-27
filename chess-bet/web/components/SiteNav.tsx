"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { MAIN_SECTIONS, NAVIGATION_GROUPS, getVisibleNavigation } from "@/lib/navigation";
import { findAppRoute } from "@/lib/routeRegistry";
import { SESSION_EVENT, tokenFor } from "@/lib/social";
import { useUnread } from "@/lib/dm";
import { useAdminInfo } from "./AdminPanel";

const norm = (p: string) => {
  const clean = p.split(/[?#]/, 1)[0] || "/";
  return clean.endsWith("/") ? clean : clean + "/";
};

const ITEMS = getVisibleNavigation("desktop");

export default function SiteNav() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const path = norm(usePathname() || "/");
  const account = useActiveAccount();
  const [token, setToken] = useState("");
  const [open, setOpen] = useState(false);
  const diaryOn = process.env.NEXT_PUBLIC_FEATURE_DIARY === "true";
  // В Ежедневнике верхнее меню — одна кнопка «Все разделы в ежедневнике» со всеми девятью разделами
  const diaryMode = path.startsWith(norm(ROUTES.diary)) || findAppRoute(path)?.group === "diary";

  useEffect(() => {
    const refresh = () => setToken(tokenFor(account?.address));
    refresh();
    window.addEventListener(SESSION_EVENT, refresh);
    return () => window.removeEventListener(SESSION_EVENT, refresh);
  }, [account?.address]);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const unread = useUnread(token);
  const adm = useAdminInfo(token);
  const groups = NAVIGATION_GROUPS
    .filter((group) => !group.featureFlag || diaryOn)
    .map((group) => ({
      ...group,
      items: group.items.flatMap((entry) => {
        const item = ITEMS.find((candidate) => candidate.id === entry.id);
        return item ? [{ ...item, ru: entry.ru ?? item.ru, en: entry.en ?? item.en }] : [];
      }),
    }));

  const isMatch = (href: string, aliases: readonly string[] = []) =>
    [href, ...aliases].some((value) => {
      const target = norm(value);
      return target === "/" ? path === "/" : path === target || path.startsWith(target);
    });

  const activeGroup = path === norm(ROUTES.crypto)
    ? "play"
    : groups.find((group) => isMatch(group.href, group.aliases))?.id
      ?? groups.find((group) => group.items.some((item) => isMatch(item.href, item.aliases)))?.id;

  const selected = groups.find((group) => group.id === activeGroup);

  if (diaryMode) {
    const sections = MAIN_SECTIONS.filter((group) => !group.featureFlag || diaryOn);
    return (
      <nav
        aria-label={ru ? "Разделы сайта" : "Site sections"}
        className="hm-site-nav mx-auto w-full max-w-6xl px-3 pt-3 sm:px-5"
      >
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="hm-diary-sections"
          className="hm-nav-item hm-nav-item-active !min-h-[44px] w-full !justify-center !gap-2 !px-3 !py-2 !text-xs sm:!text-sm"
        >
          <span className="hm-nav-icon !h-6 !w-6 !rounded-lg !text-sm" aria-hidden="true">📔</span>
          <span className="min-w-0 truncate">{ru ? "Все разделы в ежедневнике" : "All sections in Diary"}</span>
          <span aria-hidden="true">{open ? "▲" : "▼"}</span>
          {unread > 0 && <span className="hm-unread-badge">{unread > 99 ? "99+" : unread}</span>}
        </button>
        {open && (
          <ul id="hm-diary-sections" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {sections.map((group) => (
              <li key={group.id} className="min-w-0">
                <Link
                  href={group.href}
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  aria-current={group.id === "diary" ? "page" : undefined}
                  className="hm-nav-item !min-h-[44px] !justify-start !gap-2 !px-2 !py-2 !text-[12px] sm:!text-xs"
                >
                  <span className="hm-nav-icon !h-6 !w-6 !rounded-lg !text-sm" aria-hidden="true">{group.icon}</span>
                  <span className="min-w-0 truncate">{ru ? group.ru : group.en}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
    );
  }

  return (
    <nav
      aria-label={ru ? "Разделы сайта" : "Site sections"}
      className="hm-site-nav mx-auto w-full max-w-6xl px-3 pt-3 sm:px-5"
    >
      <ul className="grid grid-cols-3 gap-2 lg:grid-cols-8">
        {groups.map((group) => {
          const on = activeGroup === group.id;
          return (
            <li key={group.id} className="min-w-0">
              <Link
                href={group.href}
                prefetch={false}
                aria-current={on ? "page" : undefined}
                aria-expanded={on}
                className={`hm-nav-item !min-h-[44px] !justify-center !gap-1 !px-2 !py-2 !text-center !text-[11px] sm:!text-xs ${on ? "hm-nav-item-active" : ""}`}
              >
                <span className="hm-nav-icon !h-6 !w-6 !rounded-lg !text-sm" aria-hidden="true">{group.icon}</span>
                <span className="min-w-0 truncate">{ru ? group.ru : group.en}</span>
                {group.id === "messenger" && unread > 0 && (
                  <span className="hm-unread-badge">{unread > 99 ? "99+" : unread}</span>
                )}
              </Link>
            </li>
          );
        })}
        {adm.admin && (
          <li className="min-w-0">
            <Link href={ROUTES.profile + "#admin"} prefetch={false} className="hm-nav-item !min-h-[44px] !justify-center !px-2 !py-2 !text-center !text-xs">
              <span className="hm-nav-icon !h-6 !w-6" aria-hidden="true">🛡</span>
              <span className="min-w-0 truncate">{ru ? "Админ" : "Admin"}</span>
              {adm.todo > 0 && <span className="hm-unread-badge">{adm.todo > 99 ? "99+" : adm.todo}</span>}
            </Link>
          </li>
        )}
      </ul>
      {selected?.items.length ? (
        <ul className="mt-2 flex flex-wrap items-center gap-2" aria-label={ru ? `Подразделы: ${selected.ru}` : `Subsections: ${selected.en}`}>
          {selected.items.map((item) => {
            const on = isMatch(item.href, item.aliases);
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  prefetch={false}
                  aria-current={on ? "page" : undefined}
                  className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-violet-200/70 bg-white/75 px-3 py-1.5 text-xs font-semibold text-violet-800 shadow-sm hover:bg-violet-50 dark:border-violet-400/20 dark:bg-white/5 dark:text-violet-200 dark:hover:bg-violet-400/10"
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{ru ? item.ru : item.en}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </nav>
  );
}
