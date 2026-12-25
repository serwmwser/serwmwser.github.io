"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { getVisibleNavigation } from "@/lib/navigation";
import { SESSION_EVENT, tokenFor } from "@/lib/social";
import { useUnread } from "@/lib/dm";
import { useAdminInfo } from "./AdminPanel";

const norm = (p: string) => {
  const clean = p.split(/[?#]/, 1)[0] || "/";
  return clean.endsWith("/") ? clean : clean + "/";
};

const ITEMS = getVisibleNavigation("desktop", {
  NEXT_PUBLIC_FEATURE_DIARY: process.env.NEXT_PUBLIC_FEATURE_DIARY === "true",
});

export default function SiteNav() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const path = norm(usePathname() || "/");
  const account = useActiveAccount();
  const [token, setToken] = useState("");

  useEffect(() => {
    const refresh = () => setToken(tokenFor(account?.address));
    refresh();
    window.addEventListener(SESSION_EVENT, refresh);
    return () => window.removeEventListener(SESSION_EVENT, refresh);
  }, [account?.address]);

  const unread = useUnread(token);
  const adm = useAdminInfo(token);

  return (
    <nav
      aria-label={ru ? "Разделы сайта" : "Site sections"}
      className="hm-site-nav mx-auto w-full max-w-6xl px-3 pt-3 sm:px-5"
    >
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
        {ITEMS.map((it) => {
          const on = [it.href, ...(it.aliases ?? [])]
            .map(norm)
            .some((href) => path === href || path.startsWith(href));

          return (
            <li key={it.id} className="min-w-0">
              <a
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`hm-nav-item ${on ? "hm-nav-item-active" : ""}`}
              >
                <span className="hm-nav-icon" aria-hidden="true">{it.icon}</span>
                <span className="min-w-0 truncate">{ru ? it.ru : it.en}</span>
                {it.id === "messages" && unread > 0 && (
                  <span className="hm-unread-badge">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </a>
            </li>
          );
        })}
        {adm.admin && (
          <li className="min-w-0">
            <a href={ROUTES.profile + "#admin"} className="hm-nav-item">
              <span className="hm-nav-icon" aria-hidden="true">🛡</span>
              <span className="min-w-0 truncate">{ru ? "Админ" : "Admin"}</span>
              {adm.todo > 0 && <span className="hm-unread-badge">{adm.todo > 99 ? "99+" : adm.todo}</span>}
            </a>
          </li>
        )}
      </ul>
    </nav>
  );
}
