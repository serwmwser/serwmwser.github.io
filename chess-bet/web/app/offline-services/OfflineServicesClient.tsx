"use client";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import OfflineServices from "@/components/OfflineServices";
import { useApp } from "@/lib/ctx";

export type OfflineServicesMode = "all" | "breathing" | "meditation" | "sounds" | "eyes" | "back" | "media";

const LABELS: Record<Exclude<OfflineServicesMode, "all">, { ru: string; en: string }> = {
  breathing: { ru: "Дыхание", en: "Breathing" },
  meditation: { ru: "Медитация", en: "Meditation" },
  sounds: { ru: "Звуки", en: "Sounds" },
  eyes: { ru: "Глаза", en: "Eyes" },
  back: { ru: "Спина", en: "Back" },
  media: { ru: "Свои аудио, видео и фото", en: "My audio, video and photos" },
};

const SUB_LINKS: { mode: Exclude<OfflineServicesMode, "all">; href: string }[] = [
  { mode: "breathing", href: "/breathing/" },
  { mode: "meditation", href: "/offline-services/meditation/" },
  { mode: "sounds", href: "/offline-services/sounds/" },
  { mode: "eyes", href: "/offline-services/eyes/" },
  { mode: "back", href: "/offline-services/back/" },
  { mode: "media", href: "/offline-services/media/" },
];

const INTRO: Record<OfflineServicesMode, { ru: string; en: string }> = {
  all: {
    ru: "Дыхательные практики, медитации и релаксация, белый шум и звуки природы, зарядка для глаз, упражнения для спины и свои аудио, видео и фото. Всё работает без интернета: звук создаётся на устройстве, история сессий хранится на телефоне.",
    en: "Breathing practices, meditation and relaxation, white noise and nature sounds, an eye workout, back exercises and your own audio, video and photos. Everything works offline: sound is generated on your device and session history stays on your phone.",
  },
  breathing: {
    ru: "Дыхательные практики 4–7–8, квадратное дыхание, 5–5, удлинённый выдох и спокойное дыхание. Работают без интернета, история сессий хранится на телефоне.",
    en: "Breathing practices: 4–7–8, box breathing, 5–5, extended exhale and calm breathing. They work offline and session history stays on your phone.",
  },
  meditation: {
    ru: "Медитации и релаксация с таймером и подсказками. Работают без интернета, история сессий хранится на телефоне.",
    en: "Guided meditation and relaxation with a timer and cues. They work offline and session history stays on your phone.",
  },
  sounds: {
    ru: "Белый, розовый и коричневый шум, дождь, океан, лес, ветер и камин. Звук создаётся на устройстве, интернет не нужен.",
    en: "White, pink and brown noise, rain, ocean, forest, wind and fireplace. Sound is generated on your device, no internet needed.",
  },
  eyes: {
    ru: "Зарядка для глаз с анимацией, режимами и подсказками. Работает без интернета, историю сессий можно смотреть ниже.",
    en: "An eye workout with animation, modes and cues. Works offline, and session history is shown below.",
  },
  back: {
    ru: "Упражнения для спины с анимацией, собственным режимом тренировки и своими аудио и видео. Работает без интернета.",
    en: "Back exercises with animation, a custom training mode and your own audio and video. Works offline.",
  },
  media: {
    ru: "Свои аудио, видео и фото: до 10 файлов каждого типа в профиле. Пересылайте их в HiMeet и делитесь ссылкой himeet.online с кем угодно — для открытия чужого аккаунта не нужно.",
    en: "Your own audio, video and photos: up to 10 files of each kind per profile. Forward them in HiMeet and share a himeet.online link with anyone — no account is needed to open it.",
  },
};

/** Общая страница офлайн-сервисов и её подразделов: /offline-services/, /breathing/ и /offline-services/<tab>/. */
export default function OfflineServicesClient({ mode = "all" }: { mode?: OfflineServicesMode }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const single = mode !== "all";
  const label = single ? (ru ? LABELS[mode].ru : LABELS[mode].en) : (ru ? "Офлайн-сервисы" : "Offline services");
  const intro = ru ? INTRO[mode].ru : INTRO[mode].en;
  return (
    <PageShell title={single ? `${label} — ${ru ? "Офлайн-сервисы" : "Offline services"}` : label} intro={intro}>
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <Link href="/" className="underline">HiMeet</Link> ›{" "}
        {single ? <Link href="/offline-services/" className="underline">{ru ? "Офлайн-сервисы" : "Offline services"}</Link> : <span>{ru ? "Офлайн-сервисы" : "Offline services"}</span>}
        {single && <> › <span>{label}</span></>}
      </nav>
      <nav aria-label={ru ? "Подразделы офлайн-сервисов" : "Offline services subsections"} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SUB_LINKS.map(({ mode: m, href }) => {
          const text = ru ? LABELS[m].ru : LABELS[m].en;
          return (
            <Link
              key={m}
              href={href}
              prefetch={false}
              aria-current={mode === m ? "page" : undefined}
              className={`inline-flex min-h-11 items-center justify-center rounded-xl border px-4 py-2 text-center text-sm font-semibold transition ${mode === m ? "border-[#FFA05C] bg-[#FFA05C] text-[#071A3A]" : "border-[#E2DDD6] bg-white text-[#071A3A] hover:bg-[#EFECE5]"}`}
            >
              {text}
            </Link>
          );
        })}
      </nav>
      {!single && (
        <section className="card space-y-2" aria-label={ru ? "Офлайн-игры" : "Offline games"}>
          <h2 className="text-lg font-bold">{ru ? "Офлайн-игры" : "Offline games"}</h2>
          <p className="text-sm opacity-80">{ru
            ? "15 бесплатных игр без интернета и ставок: от крестиков-ноликов и судоку до шашек, морского боя и косынки. Они также остаются в разделе «Играть»."
            : "15 free games with no internet and no stakes: from tic-tac-toe and sudoku to checkers, battleship and solitaire. They also remain in the Play section."}</p>
          <Link href="/offline-games/" prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#FFA05C] px-4 py-2 text-sm font-semibold text-[#071A3A]">
            {ru ? "Открыть офлайн-игры" : "Open offline games"}
          </Link>
        </section>
      )}
      <OfflineServices lang={lang} initialTab={single ? mode : undefined} />
    </PageShell>
  );
}
