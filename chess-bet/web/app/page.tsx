import Link from "next/link";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import WorldPortalHome from "@/components/WorldPortalHome";

export default function Home() {
  return (
    <>
      <Header />
      <SiteNav />
      <WorldPortalHome />
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-5">
        <div className="rounded-2xl border border-violet-200/70 bg-white/90 p-4 text-center shadow-sm dark:border-white/10 dark:bg-slate-900/80">
          <h2 className="font-extrabold text-slate-900 dark:text-white">HiMeet App</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Откройте полное приложение: шахматы, профиль, заработок и игровые функции.</p>
          <Link href="/play/" className="btn btn-primary mt-3">Открыть приложение →</Link>
        </div>
        <SiteFooter />
      </div>
    </>
  );
}
