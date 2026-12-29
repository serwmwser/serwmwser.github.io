"use client";
import PageShell from "@/components/PageShell";
import OfflineServices from "@/components/OfflineServices";
import { useApp } from "@/lib/ctx";

/** Общая страница офлайн-сервисов: /offline-services/ и короткий вход /breathing/. */
export default function OfflineServicesClient({ mode = "all" }: { mode?: "all" | "breathing" }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const breathingOnly = mode === "breathing";
  return (
    <PageShell
      title={breathingOnly
        ? (ru ? "Дыхание — Офлайн-сервисы" : "Breathing — Offline services")
        : (ru ? "Офлайн-сервисы" : "Offline services")}
      intro={breathingOnly
        ? (ru
          ? "Дыхательные практики 4–7–8, квадратное дыхание, 5–5, удлинённый выдох и спокойное дыхание. Работают без интернета, история сессий хранится на телефоне."
          : "Breathing practices: 4–7–8, box breathing, 5–5, extended exhale and calm breathing. They work offline and session history stays on your phone.")
        : (ru
          ? "Дыхательные практики, медитации и релаксация, белый шум и звуки природы. Всё работает без интернета: звук создаётся на устройстве, история сессий хранится на телефоне."
          : "Breathing practices, meditation and relaxation, white noise and nature sounds. Everything works offline: sound is generated on your device and session history stays on your phone.")}
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <a href="/play/" className="underline">HiMeet · {ru ? "Игры" : "Games"}</a> ›{" "}
        {breathingOnly ? <a href="/offline-services/" className="underline">{ru ? "Офлайн-сервисы" : "Offline services"}</a> : <span>{ru ? "Офлайн-сервисы" : "Offline services"}</span>}
        {breathingOnly && <> › <span>{ru ? "Дыхание" : "Breathing"}</span></>}
      </nav>
      <OfflineServices lang={lang} initialTab={breathingOnly ? "breathing" : undefined} />
    </PageShell>
  );
}
