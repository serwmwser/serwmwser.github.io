"use client";
// Кабинет партнёра книги: ссылка, балансы, комиссии, партнёры по 5 уровням, заявка на выплату. Для администратора ниже раздел выплат.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { adminMark, fmtMoney, getAdmin, getPartner, partnerError, requestPayout, type AdminData, type Cur, type PartnerData } from "@/lib/bookpartner";

const T = {
  ru: {
    h1: "Кабинет партнёра", signin: "Войдите в аккаунт, чтобы открыть кабинет.", notPartner: "Вы пока не партнёр. Партнёром становятся, купив книгу по партнёрской цене.", buy: "К странице книги",
    link: "Ваша партнёрская ссылка", copy: "Копировать", copied: "Скопировано", linkHint: "Комиссия начисляется только с оплаченных покупок книги по этой ссылке. Ссылка запоминается у посетителя на 30 дней.",
    estimateH: "Примерный доход с продаж книги",
    estimateIntro: "Расчёт по базовым ценам страницы книги: обычная покупка — 990 ₽, партнёрская — 495 ₽. Это пример начисления на один уровень, а не гарантированный доход. Комиссия появляется только при реальной оплаченной покупке, если на соответствующем уровне есть партнёр.",
    estimateSale: "Тип покупки", estimateLevel: "Уровень", estimateRate: "Доля", estimateFull: "Обычная цена · 990 ₽", estimatePartner: "Партнёрская цена · 495 ₽",
    estimateVolume: "Если по вашей ссылке купят напрямую", estimateOne: "1 покупка", estimateTen: "10 покупок", estimateHundred: "100 покупок", estimateDisclaimer: "Суммы ориентировочные: фактическая цена может зависеть от настроек оплаты. Комиссия удерживается 7 дней на случай возврата; возврат отменяет начисление. Продажи и доход не гарантируются.",
    balH: "Баланс", hold: "Ждёт подтверждения (7 дней)", available: "Доступно к выплате", requested: "В заявке на выплату", paid: "Выплачено",
    payH: "Заявка на выплату", payHint: "Выплаты делаем вручную раз в неделю по понедельникам. Заявка забирает всю доступную сумму. Минимум:", payUsdc: "Адрес кошелька USDC (Polygon)", payRub: "Телефон для СБП (не вводите номер карты)", send: "Заказать выплату", sent: "Заявка отправлена",
    teamH: "Партнёры по уровням", level: "Уровень", comH: "Комиссии", date: "Дата", sum: "Сумма", status: "Статус", st: { hold: "ждёт", available: "доступна", requested: "в заявке", paid: "выплачена", void: "отменена" } as Record<string, string>,
    reqH: "Заявки на выплату", none: "Пока нет", note: "Заработок не гарантирован: комиссия начисляется только за оплаченные покупки книги по вашей ссылке, при возврате покупки она отменяется.",
    admH: "Администратор: выплаты", admReq: "Открытые заявки", admNote: "Заметка (необязательно)", ok: "Выплачено", reject: "Отклонить", salesH: "Продажи", debtH: "Обязательства по комиссиям", paidOutH: "Уже выплачено", tier: { full: "обычная цена", partner: "партнёрская цена" } as Record<string, string>,
    back: "О книге", reqSt: { requested: "в работе", paid: "выплачено", rejected: "отклонено" } as Record<string, string>,
  },
  en: {
    h1: "Partner dashboard", signin: "Please sign in to open the dashboard.", notPartner: "You are not a partner yet. You become a partner by buying the book at the partner price.", buy: "Go to the book page",
    link: "Your partner link", copy: "Copy", copied: "Copied", linkHint: "A commission is earned only on paid purchases of the book made through this link. The link is remembered for a visitor for 30 days.",
    estimateH: "Illustrative earnings from book sales",
    estimateIntro: "Based on the page's default prices: regular purchase — 990 RUB, partner purchase — 495 RUB. This shows the commission for one level, not guaranteed income. A commission is earned only after an actual paid purchase and only when a partner exists at that level.",
    estimateSale: "Purchase type", estimateLevel: "Level", estimateRate: "Share", estimateFull: "Regular price · 990 RUB", estimatePartner: "Partner price · 495 RUB",
    estimateVolume: "If customers buy directly through your link", estimateOne: "1 sale", estimateTen: "10 sales", estimateHundred: "100 sales", estimateDisclaimer: "Figures are illustrative; actual prices may depend on payment settings. Commissions are held for 7 days for refunds; a refund cancels the commission. Sales and earnings are not guaranteed.",
    balH: "Balance", hold: "Waiting for confirmation (7 days)", available: "Available for payout", requested: "In a payout request", paid: "Paid out",
    payH: "Payout request", payHint: "Payouts are made manually once a week on Mondays. A request takes the whole available amount. Minimum:", payUsdc: "USDC wallet address (Polygon)", payRub: "Phone number for SBP (do not enter a card number)", send: "Request payout", sent: "Request sent",
    teamH: "Partners by level", level: "Level", comH: "Commissions", date: "Date", sum: "Amount", status: "Status", st: { hold: "pending", available: "available", requested: "requested", paid: "paid", void: "cancelled" } as Record<string, string>,
    reqH: "Payout requests", none: "None yet", note: "Earnings are not guaranteed: a commission is earned only on paid purchases of the book made through your link, and it is cancelled if the purchase is refunded.",
    admH: "Administrator: payouts", admReq: "Open requests", admNote: "Note (optional)", ok: "Paid", reject: "Reject", salesH: "Sales", debtH: "Commission liabilities", paidOutH: "Already paid out", tier: { full: "regular price", partner: "partner price" } as Record<string, string>,
    back: "About the book", reqSt: { requested: "in progress", paid: "paid", rejected: "rejected" } as Record<string, string>,
  },
};

export default function PartnerPage() {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const t = ru ? T.ru : T.en;
  const [d, setD] = useState<PartnerData | null>(null);
  const [adm, setAdm] = useState<AdminData | null>(null);
  const [dest, setDest] = useState<Record<Cur, string>>({ USDC: "", RUB: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const wallet = token ? token.split("|")[0] : "";
  const origin = typeof window !== "undefined" ? window.location.origin : "https://himeet.online";
  const date = (n: number) => new Date(n).toLocaleDateString(ru ? "ru-RU" : "en-GB");

  const load = () => {
    if (!token) return;
    getPartner(token).then((r) => { setD(r); if (r.admin) getAdmin(token).then(setAdm).catch(() => setAdm(null)); }).catch((e) => toast(partnerError(e, ru), "err"));
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);
  useEffect(() => { if (wallet) setDest((x) => ({ ...x, USDC: x.USDC || wallet })); }, [wallet]);

  const payout = async (c: Cur) => {
    setBusy(true);
    try { await requestPayout(token, c, dest[c].trim()); toast(t.sent, "ok"); load(); } catch (e) { toast(partnerError(e, ru), "err"); }
    setBusy(false);
  };
  const mark = async (id: number, paid: boolean) => {
    setBusy(true);
    try { await adminMark(token, id, paid, note.trim()); setNote(""); load(); } catch (e) { toast(partnerError(e, ru), "err"); }
    setBusy(false);
  };

  if (!token) return <main className="mx-auto max-w-3xl px-4 py-8"><p className="card">{t.signin}</p></main>;
  if (!d) return <main className="mx-auto max-w-3xl px-4 py-8"><p className="opacity-60">…</p></main>;

  const link = d.partner ? `${origin}/book/?ref=${d.partner.code}` : "";
  const cur: Cur[] = ["USDC", "RUB"];

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-extrabold">{t.h1}</h1><Link href="/book/" className="btn btn-ghost !py-1.5 !text-xs">{t.back}</Link></div>

      {d.partner && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t.estimateH}</h2>
          <p className="text-sm opacity-75">{t.estimateIntro}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-sm">
              <thead><tr className="border-b border-black/10 dark:border-white/15"><th className="py-2">{t.estimateLevel}</th><th>{t.estimateRate}</th><th>{t.estimateFull}</th><th>{t.estimatePartner}</th></tr></thead>
              <tbody>{[30,10,5,3,2].map((rate,i)=><tr key={rate} className="border-b border-black/5 dark:border-white/10"><td className="py-2">{i+1}</td><td>{rate}%</td><td>{(990*rate/100).toLocaleString(ru?"ru-RU":"en-GB",{maximumFractionDigits:2})} ₽</td><td>{(495*rate/100).toLocaleString(ru?"ru-RU":"en-GB",{maximumFractionDigits:2})} ₽</td></tr>)}</tbody>
            </table>
          </div>
          <h3 className="text-sm font-bold">{t.estimateVolume}</h3>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            {[1,10,100].map(n=><div key={n} className="rounded-xl border border-black/10 p-3 dark:border-white/15"><b className="block">{n===1?t.estimateOne:n===10?t.estimateTen:t.estimateHundred}</b><span className="mt-1 block text-xs opacity-70"> {(n*990*.3).toLocaleString(ru?"ru-RU":"en-GB",{maximumFractionDigits:2})} ₽</span><span className="text-xs opacity-60">{ru?"обычные покупки":"regular purchases"}</span><span className="mt-1 block text-xs opacity-70">{(n*495*.3).toLocaleString(ru?"ru-RU":"en-GB",{maximumFractionDigits:2})} ₽</span><span className="text-xs opacity-60">{ru?"партнёрские покупки":"partner purchases"}</span></div>)}
          </div>
          <p className="text-xs opacity-70">{t.estimateDisclaimer}</p>
        </section>
      )}

      {!d.partner && (
        <section className="card space-y-3"><p>{t.notPartner}</p><Link href="/book/" className="btn btn-primary">{t.buy}</Link></section>
      )}

      {d.partner && (
        <>
          <section className="card space-y-2">
            <h2 className="text-lg font-bold">{t.link}</h2>
            <code className="block break-all rounded-lg bg-black/5 p-2 text-xs dark:bg-white/10">{link}</code>
            <button className="btn btn-ghost !py-1.5 !text-xs" onClick={() => { navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); }}>{copied ? t.copied : t.copy}</button>
            <p className="text-xs opacity-70">{t.linkHint}</p>
          </section>

          <section className="card space-y-3">
            <h2 className="text-lg font-bold">{t.balH}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {cur.map((c) => {
                const b = d.balances?.[c];
                if (!b) return null;
                return (
                  <div key={c} className="space-y-1 rounded-xl border border-black/10 p-3 text-sm dark:border-white/15">
                    <b>{c === "USDC" ? "USDC" : "₽"}</b>
                    <p className="text-2xl font-extrabold">{fmtMoney(b.available, c)}</p>
                    <p className="opacity-70">{t.available}</p>
                    <p>{t.hold}: {fmtMoney(b.hold, c)}</p>
                    <p>{t.requested}: {fmtMoney(b.requested, c)}</p>
                    <p>{t.paid}: {fmtMoney(b.paid, c)}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card space-y-3">
            <h2 className="text-lg font-bold">{t.payH}</h2>
            <p className="text-xs opacity-70">{t.payHint} {fmtMoney(d.min.USDC, "USDC")} / {fmtMoney(d.min.RUB, "RUB")}.</p>
            {cur.map((c) => (
              <div key={c} className="space-y-2">
                <label className="text-sm font-semibold">{c === "USDC" ? t.payUsdc : t.payRub}</label>
                <div className="flex flex-wrap gap-2">
                  <input className="min-w-0 flex-1 rounded-lg border border-black/15 bg-transparent p-2 text-sm dark:border-white/20" value={dest[c]} onChange={(e) => setDest((x) => ({ ...x, [c]: e.target.value }))} />
                  <button className="btn btn-primary" disabled={busy || (d.balances?.[c]?.available || 0) < d.min[c]} onClick={() => payout(c)}>{t.send}</button>
                </div>
              </div>
            ))}
            {(d.requests || []).length > 0 && (
              <div className="space-y-1">
                <h3 className="text-sm font-bold">{t.reqH}</h3>
                <ul className="space-y-1 text-sm">{(d.requests || []).map((r) => <li key={r.id}>{date(r.created)} · {fmtMoney(r.amount, r.currency)} · {t.reqSt[r.status] || r.status}{r.note ? ` · ${r.note}` : ""}</li>)}</ul>
              </div>
            )}
          </section>

          <section className="card space-y-2">
            <h2 className="text-lg font-bold">{t.teamH}</h2>
            <ul className="grid grid-cols-5 gap-2 text-center">{(d.team || [0, 0, 0, 0, 0]).map((n, i) => <li key={i} className="rounded-lg border border-black/10 p-2 dark:border-white/15"><b className="block text-xl">{n}</b><span className="text-xs opacity-70">{t.level} {i + 1}</span></li>)}</ul>
          </section>

          <section className="card space-y-2">
            <h2 className="text-lg font-bold">{t.comH}</h2>
            {(d.commissions || []).length === 0 ? <p className="text-sm opacity-70">{t.none}</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="opacity-70"><th className="py-1">{t.date}</th><th>{t.level}</th><th>{t.sum}</th><th>{t.status}</th></tr></thead>
                  <tbody>{(d.commissions || []).map((c) => (
                    <tr key={c.id} className="border-t border-black/10 dark:border-white/15"><td className="py-1">{date(c.created)}</td><td>{c.level}</td><td>{fmtMoney(c.amount, c.currency)}</td><td>{t.st[c.status] || c.status}{c.status === "hold" ? ` · ${date(c.releaseAt)}` : ""}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {d.admin && adm && (
        <section className="card space-y-3 border-2 border-amber-500/60">
          <h2 className="text-lg font-bold">{t.admH}</h2>
          <h3 className="text-sm font-bold">{t.admReq}</h3>
          {adm.requests.length === 0 && <p className="text-sm opacity-70">{t.none}</p>}
          <ul className="space-y-2">
            {adm.requests.map((r) => (
              <li key={r.id} className="space-y-1 rounded-lg border border-black/10 p-2 text-sm dark:border-white/15">
                <p><b>{r.name ? "@" + r.name : r.addr.slice(0, 6) + "…" + r.addr.slice(-4)}</b> · {fmtMoney(r.amount, r.currency)} · {date(r.created)}</p>
                <code className="block break-all text-xs">{r.dest}</code>
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-primary !py-1.5 !text-xs" disabled={busy} onClick={() => mark(r.id, true)}>{t.ok}</button>
                  <button className="btn btn-ghost !py-1.5 !text-xs" disabled={busy} onClick={() => mark(r.id, false)}>{t.reject}</button>
                </div>
              </li>
            ))}
          </ul>
          {adm.requests.length > 0 && <input className="w-full rounded-lg border border-black/15 bg-transparent p-2 text-sm dark:border-white/20" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.admNote} />}
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div><h3 className="font-bold">{t.salesH}</h3><ul>{adm.sales.map((s, i) => <li key={i}>{t.tier[s.tier] || s.tier}: {s.n} · {fmtMoney(s.sum, s.currency)}</li>)}</ul></div>
            <div><h3 className="font-bold">{t.debtH}</h3><ul>{adm.liabilities.map((s, i) => <li key={i}>{t.st[s.status] || s.status}: {fmtMoney(s.sum, s.currency)}</li>)}</ul></div>
            <div><h3 className="font-bold">{t.paidOutH}</h3><ul>{adm.paidOut.map((s, i) => <li key={i}>{fmtMoney(s.sum, s.currency)}</li>)}</ul></div>
          </div>
        </section>
      )}

      <p className="text-xs opacity-70">{t.note}</p>
    </main>
  );
}
