"use client";
// Страница сообщества: /community/?slug=…  Витрина для всех, для владельца ещё и баннер с таймером тарифа, настройки и партнёры.
// Реферальный код из ссылки партнёра (?ref=…) запоминается и уходит вместе с платежом участника.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import UnifiedProfileDock from "@/components/UnifiedProfileDock";
import SectionsGrid from "@/components/SectionsGrid";
import CommunityAbout from "@/components/CommunityAbout";
import CommunityManage from "@/components/CommunityManage";
import CommunityPartners from "@/components/CommunityPartners";
import ProductsSection from "@/components/ProductsSection";
import CommunityPosts from "@/components/CommunityPosts";
import BookPromo from "@/components/BookPromo";
import CommunityMembers from "@/components/CommunityMembers";
import ShareMenu from "@/components/ShareMenu";
import TrialBanner from "@/components/TrialBanner";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { absoluteUrl, BASE } from "@/lib/urls";
import { communityUrl, getCommunity, MAIN_SLUG, type Community } from "@/lib/communities";
import { rememberRef } from "@/lib/pay";

function View() {
  const { lang } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const params = useSearchParams();
  const slug = (params.get("slug") || MAIN_SLUG).toLowerCase();
  const ref = params.get("ref") || "";
  const [c, setC] = useState<Community | null>(null);
  const [failed, setFailed] = useState(false);
const [tab, setTab] = useState("");

  useEffect(() => { if (ref) rememberRef(slug, ref); }, [slug, ref]);

  const load = useCallback(() => {
    setFailed(false);
    getCommunity(token || "", slug).then(setC).catch(() => { setC(null); setFailed(true); });
  }, [token, slug]);
  useEffect(() => { setC(null); load(); }, [load]);

  useEffect(() => {
    if (c) document.title = `${c.name} | HiMeet`;
  }, [c]);

  const owner = !!c && c.role === "owner"; // владелец сообщества или администратор (для главного сообщества HiMeet)
  const isMain = !!c && c.slug === MAIN_SLUG;

  return (
    <>
      <Header />
      <SiteNav />
      <main className="mx-auto max-w-7xl px-3 pt-4 pb-12 space-y-6">
        <div className="hm-global-section-grid">
          <div className="hm-global-section-content min-w-0 space-y-6">
        <Link href={`${BASE}/communities/`} className="text-sm underline opacity-80">← {ru ? "Все сообщества" : "All communities"}</Link>

        {failed && (
          <section className="card text-center space-y-3">
            <p className="text-sm opacity-80">{ru ? "Сообщество не найдено или закрыто." : "Community not found or unavailable."}</p>
            <button type="button" className="btn btn-ghost" onClick={load}>{ru ? "Повторить" : "Retry"}</button>
          </section>
        )}
        {!c && !failed && <p className="text-sm opacity-60">…</p>}

        {c && (
          <>
            {owner && !isMain && <TrialBanner sub={c.sub} onPaid={load} />}
            <header>
              <h1 className="text-2xl sm:text-3xl font-extrabold break-words">{c.name}</h1>
            </header>
            {(() => {
              const member = c.state === "member" || owner;
              const tabs: [string, string][] = [
                ["feed", ru ? "Сообщество" : "Community"],
                ...(owner ? ([["members", ru ? "Участники" : "Members"]] as [string, string][]) : []),
                ["about", ru ? "О сообществе" : "About"],
                ...(owner ? ([["manage", ru ? "Управление" : "Manage"]] as [string, string][]) : []),
              ];
              const asked = tab || params.get("tab") || "";
              const cur = tabs.some(([id]) => id === asked) ? asked : (member || isMain ? "feed" : "about");
              const pick = (id: string) => {
                setTab(id);
                try { window.history.replaceState(null, "", communityUrl(c.slug) + "&tab=" + id); } catch { /* адрес не обновился: не страшно */ }
              };
              return (
                <>
                  <nav role="tablist" aria-label={ru ? "Разделы сообщества" : "Community sections"} className="flex gap-1 overflow-x-auto border-b border-black/10 dark:border-white/15">
                    {tabs.map(([id, label]) => (
                      <button key={id} type="button" role="tab" aria-selected={cur === id} onClick={() => pick(id)}
                        className={"whitespace-nowrap px-3 py-2 text-sm -mb-px border-b-2 " + (cur === id ? "border-violet-600 font-bold" : "border-transparent opacity-70 hover:opacity-100")}>
                        {label}
                      </button>
                    ))}
                  </nav>
                  {cur === "feed" && (
                    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                      <div className="min-w-0 space-y-6">
                        <BookPromo c={c} />
                        <CommunityPosts c={c} />
                        <ProductsSection c={c} />
                        {c.slug === MAIN_SLUG && token && <SectionsGrid force />}
                      </div>
                      <aside className="card space-y-3 lg:sticky lg:top-4">
                        <h2 className="font-bold break-words">{c.name}</h2>
                        {c.descr && <p className="text-sm opacity-80 break-words">{c.descr}</p>}
                        <div className="grid grid-cols-2 gap-2 border-t border-black/10 dark:border-white/15 pt-3 text-center">
                          <div><div className="text-lg font-extrabold">{c.members}</div><div className="text-xs opacity-70">{ru ? "участников" : "members"}</div></div>
                          <div><div className="text-lg font-extrabold">+{c.recent}</div><div className="text-xs opacity-70">{ru ? "за 7 дней" : "in 7 days"}</div></div>
                        </div>
                        <ShareMenu url={absoluteUrl(communityUrl(c.slug))} text={ru ? `Сообщество «${c.name}» на HiMeet` : `${c.name} community on HiMeet`} label={ru ? "Пригласить" : "Invite"} className="btn btn-ghost w-full justify-center" />
                        {!member && !isMain && <button type="button" className="btn btn-primary w-full justify-center" onClick={() => pick("about")}>{ru ? "Вступить" : "Join"}</button>}
                      </aside>
                    </div>
                  )}
                  {cur === "members" && owner && <CommunityMembers c={c} />}
                  {cur === "about" && <CommunityAbout c={c} onChange={setC} />}
                  {cur === "manage" && owner && (
                    <div className="space-y-6">
                      <CommunityManage c={c} onChange={setC} />
                      {!isMain && <CommunityPartners c={c} />}
                    </div>
                  )}
                </>
              );
            })()}
          </>
        )}
          </div>
          <UnifiedProfileDock />
        </div>
        <SiteFooter />
      </main>
    </>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={null}>
      <View />
    </Suspense>
  );
}
