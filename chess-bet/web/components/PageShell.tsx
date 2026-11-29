"use client";
import type { ReactNode } from "react";
import Header from "./Header";
import SiteFooter from "./SiteFooter";
import SiteNav from "./SiteNav";
import UnifiedProfileDock from "./UnifiedProfileDock";

/** Общая оболочка разделов HiMeet с единым профилем */
export default function PageShell({ title, intro, children, wide = false, showProfileDock = true }: { title: string; intro?: string; children: ReactNode; wide?: boolean; showProfileDock?: boolean }) {
  return (
    <>
      <Header />
      <SiteNav />
      <main className={`mx-auto ${wide || showProfileDock ? "max-w-7xl" : "max-w-3xl"} px-3 pt-4 pb-12 space-y-4`}>
        <header className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-violet-900 dark:text-violet-200">{title}</h1>
          {intro && <p className="text-sm sm:text-base opacity-85">{intro}</p>}
        </header>
        <div className={showProfileDock ? "hm-global-section-grid" : "min-w-0"}>
          <div className="hm-global-section-content min-w-0 space-y-4">
            {children}
          </div>
          {showProfileDock && <UnifiedProfileDock />}
        </div>
        <SiteFooter />
      </main>
    </>
  );
}
