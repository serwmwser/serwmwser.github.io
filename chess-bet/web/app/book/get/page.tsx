"use client";
// Страница скачивания книги по одноразовой ссылке /book/get/?t=… Ссылка расходуется только по нажатию кнопки, не при открытии страницы.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { bookDownloadUrl, bookError, bookInfo, type BookInfo } from "@/lib/book";

export default function GetPage() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [t, setT] = useState("");
  const [info, setInfo] = useState<BookInfo | null>(null);
  const [err, setErr] = useState("");
  const [started, setStarted] = useState(false);

  const load = (tk: string) => bookInfo(tk).then((r) => { setInfo(r); setErr(""); }).catch((e) => setErr(bookError(e, ru)));
  useEffect(() => {
    const tk = new URLSearchParams(window.location.search).get("t") || "";
    setT(tk);
    if (!tk) { setErr(bookError(new Error("bad_token"), ru)); return; }
    load(tk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (l: string) => {
    setStarted(true);
    window.location.href = bookDownloadUrl(t, l);
    // после загрузки обновляем остаток попыток
    setTimeout(() => load(t), 6000);
  };
  const names: Record<string, string> = { ru: "Русская версия (PDF)", en: "English edition (PDF)", es: "Edición en español (PDF)" };

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-extrabold">{ru ? "Ваша книга" : "Your book"}</h1>
      {err && <p className="card text-sm">{err}</p>}
      {info && info.left > 0 && (
        <section className="card space-y-3">
          <p className="text-sm opacity-80">{ru ? "Эта ссылка работает один раз. Нажмите на нужную версию: файл скачается на ваше устройство. Сохраните его и сделайте копию." : "This link works once. Tap the edition you want: the file will download to your device. Save it and make a backup copy."}</p>
          <div className="flex flex-col gap-2">
            {info.langs.map((l) => <button key={l} className="btn btn-primary justify-center" onClick={() => go(l)}>{names[l] || l}</button>)}
          </div>
          {started && <p className="text-xs opacity-70">{ru ? "Если загрузка не началась, нажмите кнопку ещё раз: попытка не расходуется, пока файл не скачан полностью." : "If the download did not start, tap the button again: the attempt is not used up until the file is fully downloaded."}</p>}
        </section>
      )}
      {info && info.left <= 0 && <p className="card text-sm">{ru ? "Эта ссылка уже использована. Если файл потерялся, напишите в поддержку." : "This link has already been used. If you lost the file, please contact support."}</p>}
      <Link href="/book/" className="btn btn-ghost">{ru ? "О книге" : "About the book"}</Link>
    </main>
  );
}
