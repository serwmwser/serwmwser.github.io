"use client";

import { useEffect } from "react";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import LocalNavigator from "@/components/LocalNavigator";

export default function Home() {
  const { lang } = useApp();
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const telegramHash = /tgWebApp(Data|Version|Platform|ThemeParams|StartParam)=/.test(window.location.hash);
    let entered = false;
    try { entered = sessionStorage.getItem("hm_gate") === "1"; } catch { /* storage may be unavailable */ }
    const isWorldServicesAnchor = window.location.hash === "#hm-world-services";
    if (query.get("landing") !== "1" && !isWorldServicesAnchor && (window.location.search || (window.location.hash && !telegramHash) || entered)) {
      window.location.replace("/play/" + window.location.search + window.location.hash);
    }
  }, []);

  return (
    <>
      <Header />
      <SiteNav />
      <WorldPortalHome />
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-5">
        <section className="rounded-2xl border border-violet-200/70 bg-white/90 p-5 text-center shadow-sm dark:border-white/10 dark:bg-slate-900/80">
          <h2 className="font-extrabold text-slate-900 dark:text-white">HiMeet App</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Откройте полное приложение: шахматы, профиль, заработок и игровые функции.</p>
          <Link href="/play/" className="btn btn-primary mt-3">Открыть приложение →</Link>
        </section>
        <SiteFooter />
        <div className="mt-6">
          <LocalNavigator lang={lang} />
        </div>
      </div>
    </>
  );
}
