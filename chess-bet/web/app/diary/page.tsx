import type { Metadata } from "next";

const SITE = "https://himeet.online";
export const metadata: Metadata = {
  title: "HiMeet Diary — личный ежедневник и планировщик жизни",
  description: "HiMeet Diary объединяет заметки, задачи, планы и 12 сфер жизни в одном личном пространстве с голосовым помощником и интеграцией с HiMeet.",
  alternates: { canonical: SITE + "/diary/" },
  openGraph: {
    title: "HiMeet Diary — личный ежедневник и планировщик жизни",
    description: "Заметки, задачи и планы по 12 сферам жизни внутри HiMeet.",
    url: SITE + "/diary/",
    siteName: "HiMeet",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "HiMeet Diary", description: "Личный ежедневник и планировщик жизни внутри HiMeet." },
};

const spheres = ["Здоровье", "Спорт", "Медицина", "Путешествия", "Отдых", "Финансы", "Подарки", "Инвестиции", "Работа", "Хобби", "Праздники", "Прочее"];

export default function DiaryLandingPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <section className="card space-y-4 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-600">HiMeet</p>
        <h1 className="text-3xl font-bold sm:text-5xl">HiMeet Diary</h1>
        <p className="mx-auto max-w-2xl text-lg opacity-75">Персональная система управления жизнью с голосовым помощником, 12 сферами и интеграцией с HiMeet.</p>
        <a className="btn btn-primary" href="/diary/app/">Открыть ежедневник</a>
      </section>
      <section className="space-y-4">
        <h2 className="text-2xl font-bold">12 сфер жизни</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {spheres.map((sphere) => <div key={sphere} className="card text-center font-medium">{sphere}</div>)}
        </div>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold">Один ежедневник — два режима HiMeet</h2>
        <p className="opacity-75">Используйте Diary как самостоятельный стартовый режим или открывайте его как полноценный раздел HiMeet. Записи и настройки остаются общими в рамках одной учётной записи.</p>
      </section>
    </main>
  );
}
