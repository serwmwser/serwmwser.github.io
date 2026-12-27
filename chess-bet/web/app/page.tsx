"use client";

import { useEffect } from "react";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";
import LocalNavigatorPageClient from "@/components/LocalNavigatorPageClient";
import { goTo } from "@/lib/nav";

export default function Home() {
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const telegramHash = /tgWebApp(Data|Version|Platform|ThemeParams|StartParam)=/.test(window.location.hash);
    let entered = false;
    try { entered = sessionStorage.getItem("hm_gate") === "1"; } catch { /* storage may be unavailable */ }
    const isWorldServicesAnchor = window.location.hash === "#hm-world-services";
    if (query.get("landing") !== "1" && !isWorldServicesAnchor && (window.location.search || (window.location.hash && !telegramHash) || entered)) {
      goTo("/play/" + window.location.search + window.location.hash, { replace: true });
    }
  }, []);

  return (
    <>
      <Header />
      <SiteNav />
      <WorldPortalHome />
      <LocalNavigatorPageClient showBackLink={false} />
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-5">
        <SiteFooter />
      </div>
    </>
  );
}
