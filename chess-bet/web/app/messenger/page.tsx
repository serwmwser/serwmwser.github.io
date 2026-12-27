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
    ["Голосовые сообщения и звонки", "Выбирайте удобный формат: текст, голосовое сообщение или голосовой звонок."],
    ["Поиск людей по языку", "Найдите собеседников в разделе «Люди» по языку или нику и начните личный чат."],
    ["Лента и сообщества", "Публикуйте записи, подписывайтесь на людей и находите сообщества по интересам."]
  ] : [
    ["Message translation", "Understand conversations in supported languages without copying text into a separate translator."],
    ["Private chats", "Chat one to one and continue conversations after meeting in the feed or a community."],
    ["Photos and documents", "Share photos and PDF files directly in a conversation."],
    ["Voice messages and calls", "Choose what works best: text, a voice message, or a voice call."],
    ["Find people by language", "Search the People tab by language or nickname and start a private chat."],
    ["Feed and communities", "Share posts, follow people, and find communities by interest."]
  ];
  const faqs = ru ? [
    ["Есть ли автоматический перевод сообщений?", "Да. Перевод помогает общаться с людьми на поддерживаемых языках."],
    ["Можно ли отправлять фотографии и PDF?", "Да, в переписке доступны обмен фотографиями и PDF-документами."],
    ["Поддерживает ли HiMeet звонки?", "Да, HiMeet поддерживает голосовые звонки. Доступность функций зависит от устройства и подключения."],
    ["HiMeet — это только мессенджер?", "Нет. Это международная социальная платформа с профилями, лентой, сообществами, знакомствами и доской объявлений."],
    ["Как найти собеседника в HiMeet?", "Откройте раздел «Люди», выберите язык или введите начало ника, посмотрите профиль и нажмите «Написать». Новое сообщение появится в разделе сообщений."],
    ["Что такое чат с переводом?", "Это переписка, в которой сообщения автоматически переводятся на язык читателя на поддерживаемых языках, поэтому собеседники могут писать каждый на своём языке."],
    ["Сколько стоит пользоваться мессенджером?", "Регистрация, личные сообщения и голосовые звонки в HiMeet бесплатны."]
  ] : [
    ["Does HiMeet translate messages automatically?", "Yes. Message translation helps people communicate across supported languages."],
    ["Can I share photos and PDF files?", "Yes. Photos and PDF documents can be shared in conversations."],
    ["Does HiMeet support calls?", "Yes. HiMeet supports voice calls; availability can depend on your device and connection."],
    ["Is HiMeet only a messenger?", "No. It is an international social platform with profiles, a feed, communities, dating, and classifieds."],
    ["How do I find someone to chat with on HiMeet?", "Open the People tab, choose a language or type the start of a nickname, view the profile and press Message. The new conversation appears in your messages."],
    ["What is translated chat?", "It is a conversation where messages are automatically translated into the reader's language on supported languages, so each person can write in their own language."],
    ["How much does the messenger cost?", "Sign-up, private messages and voice calls on HiMeet are free."]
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
    <section className="card space-y-2">
      <h2 className="text-xl font-bold">{ru ? "Как начать общение в мессенджере" : "How to start chatting in the messenger"}</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm opacity-90">
        <li>{ru ? "Зарегистрируйтесь по почте или через Google и заполните профиль: фото, языки и интересы." : "Sign up with email or Google and complete your profile: photo, languages and interests."}</li>
        <li>{ru ? "Откройте раздел «Люди» и выберите язык или введите начало ника." : "Open the People tab and choose a language or type the start of a nickname."}</li>
        <li>{ru ? "Посмотрите профиль и нажмите «Написать» — откроется личный чат." : "View the profile and press Message to open a private chat."}</li>
        <li>{ru ? "Пишите на своём языке: перевод поможет собеседнику понять сообщение." : "Write in your own language: translation helps the other person understand your message."}</li>
      </ol>
    </section>
    <section className="card space-y-2">
      <h2 className="text-xl font-bold">{ru ? "Знакомьтесь и общайтесь в мессенджере без языкового барьера" : "Meet new people in the messenger without a language barrier"}</h2>
      <p className="text-sm opacity-90">{ru ? "В HiMeet Messenger можно познакомиться с людьми из разных стран, найти друзей по интересам и продолжить общение в личных сообщениях. Поиск по языку помогает выбрать собеседников, с которыми будет комфортно, а автоматический перевод — понять ответ." : "In HiMeet Messenger you can meet people from different countries, find friends by interests and continue the conversation in private messages. Language search helps you choose people you can talk to comfortably, and automatic translation helps you understand their reply."}</p>
      <p className="text-sm opacity-90">{ru ? "Если вы учите язык, напишите человеку, для которого этот язык родной, и предложите языковой обмен. Фотографии, PDF-файлы, голосовые сообщения и звонки делают переписку удобнее." : "If you are learning a language, message someone who speaks it natively and suggest a language exchange. Photos, PDF files, voice messages and calls make the conversation easier."}</p>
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
