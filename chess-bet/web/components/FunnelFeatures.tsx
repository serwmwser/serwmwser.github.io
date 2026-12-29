"use client";
import { useApp } from "@/lib/ctx";
import { NAVIGATION_GROUPS, NAVIGATION_REGISTRY } from "@/lib/navigation";
import { ROUTES } from "@/lib/urls";

// Короткое описание каждого раздела приложения — для страницы приглашения.
const GROUP_ABOUT: Record<string, { ru: string; en: string }> = {
  world: { ru: "Главный раздел HiMeet: лента, люди, поиск, NFT Studio, токен TCH, заработок без торговли и навигатор.", en: "The main HiMeet section: feed, people, search, NFT Studio, TCH token, earning without trading and the navigator." },
  messenger: { ru: "Личные сообщения, чат с автопереводом и языковой обмен.", en: "Direct messages, translated chat and language exchange." },
  communities: { ru: "Бесплатные и платные клубы, Crypto Community.", en: "Free and paid clubs, Crypto Community." },
  ads: { ru: "Доска объявлений для всех стран.", en: "A classifieds board for every country." },
  services: { ru: "Биржа услуг: фрилансеры, исполнители и цифровые товары.", en: "Services exchange: freelancers, gigs and digital goods." },
  dating: { ru: "Знакомства с автопереводом общения и поиск друзей.", en: "Dating with auto-translated chat and finding friends." },
  "offline-services": { ru: "Дыхательные практики, медитации, звуки природы, зарядка для глаз, упражнения для спины и офлайн-игры — всё без интернета.", en: "Breathing practices, meditation, nature sounds, an eye workout, back exercises and offline games — all without internet." },
  play: { ru: "Шахматы с мультяшными фигурами и 3D-доской, заочные партии, задачи, турниры.", en: "Chess with cartoon pieces and a 3D board, correspondence games, puzzles and tournaments." },
  diary: { ru: "Личный ежедневник: заметки, планы и 12 сфер жизни.", en: "Personal diary: notes, plans and 12 areas of life." },
};

// Страницы, которых нет отдельными пунктами в меню приложения, но они уже есть в HiMeet.
const EXTRA_LINKS = [
  { id: "cartoon", icon: "🐱", ru: "Мультяшные фигуры", en: "Cartoon pieces", href: ROUTES.cartoon },
  { id: "cartoon3d", icon: "🎲", ru: "3D-доска", en: "3D board", href: ROUTES.cartoon3d },
  { id: "android", icon: "📱", ru: "Android", en: "Android", href: ROUTES.android },
];

const diaryEnabled = true;

/** Блок «Все разделы HiMeet» на странице приглашения: те же разделы, что в приложении (общий реестр навигации),
 *  поэтому страница не отличается от самого HiMeet. Каждая кнопка ведёт на настоящую страницу и открывается
 *  в новой вкладке, чтобы гостевой чат остался открытым.
 *  tried — разделы, которые гость уже открывал (получают галочку); onPick сообщает странице о нажатии. */
export default function FunnelFeatures({ tried, onPick }: { tried: string[]; onPick: (id: string) => void }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const groups = NAVIGATION_GROUPS
    .filter((g) => g.featureFlag !== "NEXT_PUBLIC_FEATURE_DIARY" || diaryEnabled)
    .map((g) => ({
      id: g.id,
      href: g.href,
      icon: g.icon,
      ru: g.ru,
      en: g.en,
      items: g.items.flatMap((ref) => {
        const item = NAVIGATION_REGISTRY.find((s) => s.id === ref.id);
        return item ? [{ id: item.id, href: item.href, icon: item.icon, ru: ref.ru ?? item.ru, en: ref.en ?? item.en }] : [];
      }),
    }));

  return (
    <section className="card space-y-3" aria-label={ru ? "Все разделы HiMeet" : "All HiMeet sections"}>
      <div className="space-y-1">
        <h2 className="text-lg font-extrabold">{ru ? "Все разделы HiMeet" : "All HiMeet sections"}</h2>
        <p className="text-sm opacity-80">
          {ru
            ? "В приложении те же разделы. Главный из них — HiMeet Мир: лента, люди и поиск, NFT Studio, токен TCH, заработок без торговли и навигатор. Дальше — мессенджер, ежедневник, биржа услуг, объявления, сообщества, знакомства, шахматы и другие. Нажмите на раздел — он откроется в новой вкладке, а ваш чат останется здесь."
            : "The app has the same sections. The main one is HiMeet World: feed, people and search, NFT Studio, TCH token, earning without trading and the navigator. Then come messenger, diary, services exchange, classifieds, communities, dating, chess and more. Tap a section to open it in a new tab — your chat stays right here."}
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {groups.map((g) => {
          const done = tried.includes(g.id) || g.items.some((s) => tried.includes(s.id));
          const about = GROUP_ABOUT[g.id];
          return (
            <li key={g.id} className="rounded-2xl p-3" style={{ background: done ? "rgba(52,168,83,.12)" : "rgba(139,77,255,.08)" }}>
              <a
                href={g.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onPick(g.id)}
                className="flex items-start gap-2.5 rounded-xl hover:opacity-85"
                style={{ color: "inherit", textDecoration: "none" }}
              >
                <span className="text-2xl leading-none" aria-hidden="true">{g.icon}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-extrabold leading-tight">
                    {ru ? g.ru : g.en}
                    {done && <span className="ml-1.5 text-xs" aria-label={ru ? "Уже открывали" : "Already opened"}>✓</span>}
                  </b>
                  {about && <span className="block text-xs opacity-75 mt-1 leading-snug">{ru ? about.ru : about.en}</span>}
                </span>
                <span className="text-xs opacity-60" aria-hidden="true">↗</span>
              </a>
              {g.items.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={ru ? `Подразделы: ${g.ru}` : `Inside ${g.en}`}>
                  {g.items.map((s) => {
                    const sd = tried.includes(s.id);
                    return (
                      <li key={s.id}>
                        <a
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onPick(s.id)}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold hover:opacity-85"
                          style={{ background: sd ? "rgba(52,168,83,.18)" : "rgba(255,255,255,.7)", color: "inherit", textDecoration: "none" }}
                        >
                          <span aria-hidden="true">{s.icon}</span>{ru ? s.ru : s.en}
                          {sd && <span aria-hidden="true">✓</span>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div className="space-y-1.5">
        <h3 className="text-xs font-bold uppercase tracking-wide opacity-60">{ru ? "Ещё в HiMeet" : "More in HiMeet"}</h3>
        <ul className="flex flex-wrap gap-1.5">
          {EXTRA_LINKS.map((l) => {
            const done = tried.includes(l.id);
            return (
              <li key={l.id}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onPick(l.id)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold hover:opacity-85"
                  style={{ background: done ? "rgba(52,168,83,.14)" : "rgba(139,77,255,.10)", color: "inherit", textDecoration: "none" }}
                >
                  <span aria-hidden="true">{l.icon}</span>{ru ? l.ru : l.en}
                  {done && <span className="text-xs" aria-label={ru ? "Уже открывали" : "Already opened"}>✓</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
