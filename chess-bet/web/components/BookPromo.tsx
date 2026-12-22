"use client";
// Блок книги и партнёрской программы на странице сообщества (вкладка «Сообщество», над постами).
// Показывается в главном сообществе HiMeet и в сообществах про питание. Цены берутся с сервера.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { MAIN_SLUG } from "@/lib/communities";
import { getBookConfig, type BookConfig } from "@/lib/book";


const rub = (n: number) => (n / 100).toLocaleString("ru-RU", { maximumFractionDigits: 0 }) + " ₽";
const usd = (n: number) => (n / 1e6).toFixed(2) + " USDC";

export default function BookPromo({ c }: { c: { slug: string; name: string } }) {
  const { lang } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const [cfg, setCfg] = useState<BookConfig | null>(null);
  const show = c.slug === MAIN_SLUG || /питани|healthy|nutrition|diet/i.test(c.name);
  useEffect(() => { if (show) getBookConfig().then(setCfg).catch(() => setCfg(null)); }, [show]);
  if (!show) return null;

  const list = cfg ? (ru ? rub(cfg.prices.RUB.list) : usd(cfg.prices.USDC.list)) : "";
  const partner = cfg ? (ru ? rub(cfg.prices.RUB.partner) : usd(cfg.prices.USDC.partner)) : "";
  const href = ru ? "/book/?lang=ru" : "/book/?lang=en&pay=usdc";

  return (
    <section className="card space-y-3 border-2 border-red-500/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{ru ? "📖 Книга «Вкусно и сытно. Похудей за 30 дней»" : "📖 The Magic of Healthy Eating: Your 30-Day Plan"}</h2>
        {cfg && <p className="text-xl font-extrabold"><s className="mr-2 text-sm font-semibold opacity-50">{list}</s>{partner}</p>}
      </div>
      <p className="text-sm opacity-80">
        {ru
          ? "Цифровая книга с 5 планами питания на 30 дней, 120 полезными рецептами с калорийностью и КБЖУ, а также готовыми списками покупок. Нажмите на номер рецепта, чтобы сразу открыть подробный рецепт. Практичный помощник для планирования разнообразного питания на каждый день."
          : "Discover a practical 30-day healthy eating plan with 5 meal plans, 120 healthy recipes with calorie and nutrition information, and ready-to-use grocery shopping lists. Tap any recipe number to open the full recipe and make everyday meal planning easier."}
      </p>
      <div className="rounded-xl border border-black/10 p-3 text-sm dark:border-white/15">
        <b>{ru ? "Партнёрская программа" : "Partner programme"}</b>
        <p className="mt-1 opacity-90">
          {ru
            ? "Купите книгу по партнёрской цене и получите личную ссылку. Комиссия с оплаченных покупок по ней и по ссылкам вашей команды, 5 уровней: 30 / 10 / 5 / 3 / 2%. Выплаты раз в неделю."
            : "Buy the book at the partner price and get a personal link. You earn a commission on paid purchases through it and your team's links, 5 levels: 30 / 10 / 5 / 3 / 2%. Payouts once a week."}
        </p>
        <p className="mt-1 text-xs opacity-70">{ru ? "Заработок не гарантирован: комиссия только за оплаченные покупки книги. Книга не заменяет консультацию врача." : "Earnings are not guaranteed: commission is paid only on paid purchases of the book. The book does not replace medical advice."}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={href} className="btn btn-primary">{ru ? "Купить книгу" : "Get the book"}</Link>
        {token && <Link href="/book/partner/" className="btn btn-ghost">{ru ? "Кабинет партнёра" : "Partner dashboard"}</Link>}
      </div>
    </section>
  );
}
