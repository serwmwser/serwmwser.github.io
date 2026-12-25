"use client";

import { useEffect } from "react";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";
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
        <SiteFooter />
        <div className="mt-6">
          <LocalNavigator lang={lang} />
        </div>
      </div>
    </>
  );
}
