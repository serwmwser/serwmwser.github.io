import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "HiMeet Diary — личный ежедневник и 12 сфер жизни",
  description: "Узнайте о ежедневнике HiMeet: заметки, задачи, события, календарь и 12 сфер жизни в одном личном пространстве. Публичная информация о возможностях без доступа к личным записям.",
  alternates: { canonical: "https://himeet.online/diary-info/" },
  openGraph: {
    type: "website",
    url: "https://himeet.online/diary-info/",
    siteName: "HiMeet",
    title: "HiMeet Diary — личный ежедневник",
    description: "Планируйте дела, сохраняйте заметки и организуйте календарь по 12 сферам жизни.",
  },
  twitter: {
    card: "summary",
    title: "HiMeet Diary — личный ежедневник",
    description: "Заметки, задачи, события, календарь и 12 сфер жизни в HiMeet.",
  },
  robots: { index: true, follow: true },
};

export default function DiaryInfoPage() {
  return <>
    <Header />
    <SiteNav />
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <article className="rounded-3xl border border-violet-200/70 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">HiMeet · Personal productivity</p>
        <h1 className="mt-3 text-3xl font-black text-slate-950 dark:text-white sm:text-4xl">Личный ежедневник HiMeet — планы, заметки и 12 сфер жизни</h1>
        <p className="mt-5 text-lg leading-8 text-slate-700 dark:text-slate-300">Ежедневник HiMeet помогает собирать повседневные дела в одном месте: записывать мысли, планировать задачи, отмечать события и просматривать расписание в календаре.</p>
        <h2 className="mt-8 text-xl font-bold text-slate-950 dark:text-white">Организация по сферам жизни</h2>
        <p className="mt-2 leading-7 text-slate-700 dark:text-slate-300">Разделение на 12 сфер помогает структурировать записи и быстрее находить нужное. Можно вести личные заметки, рабочие планы, идеи, поездки, занятия и другие дела отдельно друг от друга.</p>
        <h2 className="mt-8 text-xl font-bold text-slate-950 dark:text-white">Заметки, задачи, события и календарь</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 leading-7 text-slate-700 dark:text-slate-300">
          <li>Сохраняйте заметки и личные идеи.</li>
          <li>Планируйте задачи и сроки выполнения.</li>
          <li>Добавляйте события и просматривайте их по датам.</li>
          <li>Используйте сферы жизни для упорядочивания записей.</li>
        </ul>
        <h2 className="mt-8 text-xl font-bold text-slate-950 dark:text-white">Конфиденциальность личных записей</h2>
        <p className="mt-2 leading-7 text-slate-700 dark:text-slate-300">Эта страница содержит только общедоступное описание возможностей HiMeet Diary. Личный ежедневник доступен в авторизованной части сервиса; его пользовательские записи не публикуются на этой странице и не включаются в sitemap.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/diary/" className="inline-flex min-h-11 items-center rounded-xl bg-violet-600 px-5 font-bold text-white hover:bg-violet-700">Открыть ежедневник</Link>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-5 font-bold text-slate-800 dark:border-white/20 dark:text-white">HiMeet World</Link>
        </div>
      </article>
    </main>
    <div className="mx-auto max-w-6xl px-4"><SiteFooter /></div>
  </>;
}
