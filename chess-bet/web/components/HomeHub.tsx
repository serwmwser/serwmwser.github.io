"use client";
// Верх главной внутри приложения: что можно делать на HiMeet. Шахматы ниже, как «отдых».
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { BASE, ROUTES } from "@/lib/urls";
import SectionDescription from "@/components/SectionDescription";

type L = [string, string];
const CREATE = BASE + "/communities/new/";
const CARDS: { icon: string; title: L; text: L; href: string; cta: L; primary?: boolean }[] = [
  { icon: "🏛", title: ["Откройте платное сообщество", "Open a paid community"], href: CREATE, primary: true,
    text: ["Подписки в рублях или USDC, чат и посты для участников, партнёрская ссылка. Есть бесплатный пробный период. Доход зависит от вашей аудитории.", "Membership plans in roubles or USDC, chat and posts for members, a partner link. A free trial is available. Income depends on your audience."],
    cta: ["Создать сообщество", "Create a community"] },
  { icon: "📦", title: ["Продавайте цифровые товары и услуги", "Sell digital products and services"], href: CREATE,
    text: ["Книги, гайды и курсы в виде PDF-файлов, а также консультации и другие услуги. Покупатель платит рублями или USDC и скачивает файл сразу после оплаты. Комиссия платформы 20%.", "Books, guides and courses as PDF files, plus consultations and other services. Buyers pay in roubles or USDC and download the file right after payment. Platform fee 20%."],
    cta: ["Начать продавать", "Start selling"] },
  { icon: "🏷", title: ["Бесплатные объявления", "Free classifieds"], href: ROUTES.ads,
    text: ["Первое объявление бесплатно. Текст и чат переводятся, поэтому покупатель из другой страны вас поймёт.", "Your first ad is free. The text and chat are translated, so a buyer from another country understands you."],
    cta: ["К объявлениям", "See listings"] },
  { icon: "💬", title: ["Чат с автопереводом", "Chat with auto-translation"], href: ROUTES.translateChat,
    text: ["Пишите на своём языке, собеседник читает на своём. Звонки, видеозвонки и голосовые сообщения.", "Write in your language, your contact reads in theirs. Calls, video calls and voice messages."],
    cta: ["Открыть мессенджер", "Open the messenger"] },
];

export default function HomeHub() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <section aria-label={ru ? "Возможности HiMeet" : "What you can do on HiMeet"} className="space-y-3">
      <h2 className="text-lg font-extrabold">{ru ? "Что можно делать на HiMeet" : "What you can do on HiMeet"}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {CARDS.map((c) => (
          <div key={c.title[1]} className="card flex flex-col gap-2">
            <div className="font-extrabold">{c.icon} {ru ? c.title[0] : c.title[1]}</div>
            <SectionDescription className="flex-1" textClassName="text-sm opacity-80" text={ru ? c.text[0] : c.text[1]} />
            <Link href={c.href} className={"btn w-full justify-center " + (c.primary ? "btn-primary" : "btn-ghost")}>{ru ? c.cta[0] : c.cta[1]}</Link>
          </div>
        ))}
      </div>
      <p className="text-center text-sm">
        <Link href={ROUTES.communities} className="underline">{ru ? "Смотреть сообщества и магазины →" : "Browse communities and shops →"}</Link>
      </p>
    </section>
  );
}
