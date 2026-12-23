import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { ROUTES } from "@/lib/urls";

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
    <PageShell title="HiMeet Diary" intro="Персональная система управления жизнью с голосовым помощником, 12 сферами и интеграцией с HiMeet." showProfileDock={false}>
      <section className="card space-y-4 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-600">HiMeet</p>
        <p className="mx-auto max-w-2xl text-lg opacity-75">Заметки, задачи, календарь и напоминания — в одном личном пространстве. Выбирайте Diary как стартовый режим или открывайте его внутри HiMeet.</p>
        <a className="btn btn-primary" href={ROUTES.diaryApp}>Открыть ежедневник</a>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">12 сфер жизни</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {spheres.map((sphere) => <div key={sphere} className="card text-center font-medium">{sphere}</div>)}
        </div>
      </section>
    </PageShell>
  );
}
