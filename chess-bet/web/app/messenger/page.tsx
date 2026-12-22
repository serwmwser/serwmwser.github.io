"use client";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";

export default function MessengerPage() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const features = ru ? [
    ["Перевод сообщений", "Понимайте собеседников на поддерживаемых языках без ручного копирования текста в отдельный переводчик."],
    ["Личные чаты", "Общайтесь один на один и продолжайте знакомство после встречи в ленте или сообществе."],
    ["Фото и документы", "Делитесь фотографиями и PDF-файлами прямо в переписке."],
    ["Голосовые сообщения и звонки", "Выбирайте удобный формат: текст, голосовое сообщение или голосовой звонок."]
  ] : [
    ["Message translation", "Understand conversations in supported languages without copying text into a separate translator."],
    ["Private chats", "Chat one to one and continue conversations after meeting in the feed or a community."],
    ["Photos and documents", "Share photos and PDF files directly in a conversation."],
    ["Voice messages and calls", "Choose what works best: text, a voice message, or a voice call."]
  ];
  const faqs = ru ? [
    ["Есть ли автоматический перевод сообщений?", "Да. Перевод помогает общаться с людьми на поддерживаемых языках."],
    ["Можно ли отправлять фотографии и PDF?", "Да, в переписке доступны обмен фотографиями и PDF-документами."],
    ["Поддерживает ли HiMeet звонки?", "Да, HiMeet поддерживает голосовые звонки. Доступность функций зависит от устройства и подключения."],
    ["HiMeet — это только мессенджер?", "Нет. Это международная социальная платформа с профилями, лентой, сообществами, знакомствами и доской объявлений."]
  ] : [
    ["Does HiMeet translate messages automatically?", "Yes. Message translation helps people communicate across supported languages."],
    ["Can I share photos and PDF files?", "Yes. Photos and PDF documents can be shared in conversations."],
    ["Does HiMeet support calls?", "Yes. HiMeet supports voice calls; availability can depend on your device and connection."],
    ["Is HiMeet only a messenger?", "No. It is an international social platform with profiles, a feed, communities, dating, and classifieds."]
  ];
  return <PageShell
    title={ru ? "Международный мессенджер HiMeet — общайтесь без языковых границ" : "HiMeet Messenger — Chat Across Language Barriers"}
    intro={ru ? "Общайтесь с людьми из разных стран в личных чатах. Переводите сообщения, отправляйте фотографии и документы и переходите к голосовым звонкам." : "Connect with people around the world in private chats. Translate messages, share photos and documents, and move from messaging to voice calls."}
  >
    <nav aria-label="Breadcrumb" className="text-xs opacity-70"><Link href="/" className="underline">HiMeet</Link> › <span>{ru ? "Мессенджер" : "Messenger"}</span></nav>
    <section className="card space-y-3">
      <h2 className="text-xl font-bold">{ru ? "Один мессенджер для общения по всему миру" : "One messenger for conversations worldwide"}</h2>
      <p className="text-sm opacity-90">{ru ? "HiMeet объединяет личные сообщения и международное общение в социальной платформе. Пишите на удобном языке: автоматический перевод помогает понимать сообщения на поддерживаемых языках." : "HiMeet brings private messaging and international connections together in one social platform. Write in the language you prefer: automatic translation helps you understand messages in supported languages."}</p>
      <p className="text-sm opacity-90">{ru ? "В переписке можно обмениваться фотографиями и PDF-документами, отправлять голосовые сообщения и использовать голосовые звонки." : "Conversations support photo and PDF sharing, voice messages, and voice calls."}</p>
      <Link href="/" className="btn btn-primary inline-flex w-fit">{ru ? "Открыть HiMeet" : "Open HiMeet"}</Link>
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{ru ? "Возможности мессенджера" : "Messenger features"}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{features.map(([h,p]) => <article key={h} className="card space-y-2"><h3 className="font-semibold">{h}</h3><p className="text-sm opacity-85">{p}</p></article>)}</div>
    </section>
    <section className="card space-y-2">
      <h2 className="text-lg font-bold">{ru ? "Не только переписка" : "More than messaging"}</h2>
      <p className="text-sm opacity-90">{ru ? "HiMeet — международная социальная платформа: находите друзей, участвуйте в сообществах, публикуйте записи и размещайте объявления." : "HiMeet is an international social platform: find friends, join communities, share posts, and browse or publish classifieds."}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/chat-with-translation/" className="underline">{ru ? "Чат с автоматическим переводом" : "Chat with automatic translation"}</Link>
        <Link href="/communities/" className="underline">{ru ? "Международные сообщества" : "International communities"}</Link>
        <Link href="/find-friends/" className="underline">{ru ? "Поиск друзей" : "Find friends"}</Link>
        <Link href="/ads/" className="underline">{ru ? "Международная доска объявлений" : "International classifieds"}</Link>
      </div>
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{ru ? "Частые вопросы о мессенджере HiMeet" : "Frequently asked questions about HiMeet Messenger"}</h2>
      {faqs.map(([q,a]) => <details key={q} className="card"><summary className="font-semibold cursor-pointer">{q}</summary><p className="mt-2 text-sm opacity-85">{a}</p></details>)}
    </section>
  </PageShell>;
}
