"use client";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { modMe, modReports } from "@/lib/mod";
import { confirmOrder, listAdminShopPayouts, listOrders, shopError, type AdminShopPayouts, type OrderAdmin } from "@/lib/shop";

const REFRESH_MS = 60_000;

/** Данные администратора: признак админа и число дел (жалобы + оплаты на подтверждение) */
export function useAdminInfo(token: string) {
  const [admin, setAdmin] = useState(false);
  const [todo, setTodo] = useState(0);
  useEffect(() => {
    let stop = false;
    setAdmin(false); setTodo(0);
    if (!token) return;
    const load = async () => {
      try {
        const ok = await modMe(token);
        if (stop) return;
        setAdmin(ok);
        if (!ok) return;
        const [r, o] = await Promise.allSettled([modReports(token), listOrders(token)]);
        if (stop) return;
        const reports = r.status === "fulfilled" ? r.value.length : 0;
        const claimed = o.status === "fulfilled" ? o.value.filter((x) => x.status === "claimed").length : 0;
        setTodo(reports + claimed);
      } catch { if (!stop) setAdmin(false); }
    };
    void load();
    const i = setInterval(() => { if (document.visibilityState === "visible") void load(); }, REFRESH_MS);
    return () => { stop = true; clearInterval(i); };
  }, [token]);
  return { admin, todo };
}

const money = (n: number, cur: "rub" | "usdc") => cur === "rub" ? n.toLocaleString("ru-RU") + " ₽" : n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " USDC";

/** Панель администратора в своём профиле */
export default function AdminPanel({ token }: { token: string }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { admin } = useAdminInfo(token);
  const [reports, setReports] = useState<number | null>(null);
  const [orders, setOrders] = useState<OrderAdmin[]>([]);
  const [pay, setPay] = useState<AdminShopPayouts | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    if (!token) return;
    modReports(token).then((r) => setReports(r.length)).catch(() => setReports(null));
    listOrders(token).then((l) => setOrders(l.filter((x) => x.status === "claimed"))).catch(() => setOrders([]));
    listAdminShopPayouts(token).then(setPay).catch(() => setPay(null));
  }, [token]);
  useEffect(() => { if (admin) load(); }, [admin, load]);
  useEffect(() => {
    if (!admin) return;
    const i = setInterval(() => { if (document.visibilityState === "visible") load(); }, REFRESH_MS);
    return () => clearInterval(i);
  }, [admin, load]);

  if (!admin) return null;

  const act = async (o: OrderAdmin, action: "paid" | "reject") => {
    const q = action === "paid"
      ? (ru ? `Подтвердить оплату ${o.code} на ${o.amount.toLocaleString("ru-RU")} ₽? Покупатель сразу получит доступ.` : `Confirm payment ${o.code}? The buyer gets access immediately.`)
      : (ru ? `Отклонить заказ ${o.code}?` : `Reject order ${o.code}?`);
    if (!window.confirm(q)) return;
    setBusy(o.id);
    try { await confirmOrder(token, o.id, action); toast(action === "paid" ? (ru ? "Оплата подтверждена" : "Payment confirmed") : (ru ? "Заказ отклонён" : "Order rejected"), "ok"); load(); }
    catch (e) { toast(shopError(e, ru), "err"); }
    finally { setBusy(""); }
  };

  const dueRub = (pay?.items ?? []).reduce((s, x) => s + x.rub, 0);
  const dueUsdc = (pay?.items ?? []).reduce((s, x) => s + x.usdc, 0);
  const row = "flex items-center justify-between gap-2 text-sm";
  return (
    <section id="admin" className="card space-y-3" style={{ borderColor: "#7c3aed" }}>
      <div className="flex items-center gap-2">
        <h3 className="font-bold flex-1">🛡 {ru ? "Панель администратора" : "Admin panel"}</h3>
        <button type="button" className="text-xs underline opacity-70" onClick={load}>{ru ? "Обновить" : "Refresh"}</button>
      </div>

      <div className="space-y-1">
        <div className={row}><span>{ru ? "Жалобы на проверку" : "Reports to review"}</span><b>{reports ?? "—"}</b></div>
        <div className={row}><span>{ru ? "Оплаты СБП ждут подтверждения" : "SBP payments awaiting confirmation"}</span><b>{orders.length}</b></div>
        <div className={row}><span>{ru ? "Ждёт выплаты владельцам сообществ" : "Owed to community owners"}</span><b>{pay ? `${money(dueRub, "rub")} · ${money(dueUsdc, "usdc")}` : "—"}</b></div>
        <div className={row}><span>{ru ? "Комиссия платформы с этих заказов (20%)" : "Platform fee on these orders (20%)"}</span><b>{pay ? `${money(pay.feeRub, "rub")} · ${money(pay.feeUsdc, "usdc")}` : "—"}</b></div>
      </div>

      {orders.length > 0 && (
        <div className="space-y-2">
          <b className="text-sm">{ru ? "Подтвердите оплату после проверки поступления на счёт" : "Confirm after checking the money arrived"}</b>
          {orders.map((o) => (
            <div key={o.id} className="rounded-xl border p-2 text-sm space-y-1" style={{ borderColor: "rgba(127,127,127,.3)" }}>
              <div><b>{o.code}</b> · {o.amount.toLocaleString("ru-RU")} ₽ · {o.title || "—"}</div>
              <div className="text-xs opacity-70 break-all">{o.email}{o.note ? ` · ${o.note}` : ""} · {new Date(o.created).toLocaleString(ru ? "ru-RU" : "en-US")}</div>
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary !py-1.5 !text-xs" disabled={busy === o.id} onClick={() => void act(o, "paid")}>{ru ? "Оплачено" : "Paid"}</button>
                <button type="button" className="btn btn-ghost !py-1.5 !text-xs" disabled={busy === o.id} onClick={() => void act(o, "reject")}>{ru ? "Отклонить" : "Reject"}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <a href="/admin/" className="btn btn-ghost !py-1.5 !text-xs">{ru ? "Жалобы и пользователи" : "Reports and users"}</a>
        <a href="/admin/shop-payouts/" className="btn btn-ghost !py-1.5 !text-xs">{ru ? "Выплаты владельцам" : "Owner payouts"}</a>
      </div>
    </section>
  );
}
