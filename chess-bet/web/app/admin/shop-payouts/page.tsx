"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import LoginPrompt from "@/components/LoginPrompt";
import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { modMe } from "@/lib/mod";
import { listAdminShopPayouts, recordShopPayout, shopError, type AdminShopPayouts } from "@/lib/shop";

const rub=(n:number)=>`${Math.round(n).toLocaleString("ru-RU")} ₽`;
const usdc=(n:number)=>`${n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})} USDC`;
function Report({token}:{token:string}){
 const {lang,toast}=useApp();const ru=lang==="ru";const [data,setData]=useState<AdminShopPayouts|null>(null);const [busy,setBusy]=useState("");
 const load=useCallback(()=>{listAdminShopPayouts(token).then(setData).catch(e=>{setData(null);toast(shopError(e,ru),"err");});},[token,ru,toast]);
 useEffect(()=>{load();},[load]);
 const pay=async(item:AdminShopPayouts["items"][number],currency:"rub"|"usdc")=>{
  const amount=currency==="rub"?item.rub:item.usdc;if(amount<=0)return;const label=currency==="rub"?rub(amount):usdc(amount);
  if(!window.confirm(ru?`Подтверждаете, что уже перевели продавцу ${label}?`:`Confirm that you have transferred ${label} to this seller?`))return;
  const reference=window.prompt(ru?"Введите номер банковской операции или хеш перевода:":"Enter the bank transaction reference or transfer hash:","");
  if(reference===null)return;if(reference.trim().length<3){toast(ru?"Нужен номер операции или хеш. Выплата не отмечена.":"A transfer reference is required. Payout was not recorded.","err");return;}
  const key=item.community+currency;setBusy(key);
  try{await recordShopPayout(token,item.community,currency,reference.trim());toast(ru?"Фактическая выплата записана":"Actual payout recorded","ok");load();}
  catch(e){toast(shopError(e,ru),"err");}finally{setBusy("");}
 };
 if(!data)return <p className="text-sm opacity-60">…</p>;
 return <div className="space-y-4">
  <div className="card flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{ru?"Очередь выплат продавцам":"Seller payout queue"}</h2><p className="text-xs opacity-70">{ru?"Все накопленные невыплаченные продажи. Обычно переводы выполняются по понедельникам за прошлую неделю.":"All accumulated unpaid sales. Transfers are normally made on Mondays for the previous week."}</p></div><button type="button" className="btn btn-ghost !py-1.5 text-sm" onClick={load}>↻ {ru?"Обновить":"Refresh"}</button></div>
  <div className="grid gap-3 sm:grid-cols-2"><div className="card"><div className="text-xs opacity-70">{ru?"Комиссия платформы — рубли":"Platform fee — RUB"}</div><div className="text-xl font-bold">{rub(data.feeRub)}</div></div><div className="card"><div className="text-xs opacity-70">{ru?"Комиссия платформы — USDC":"Platform fee — USDC"}</div><div className="text-xl font-bold">{usdc(data.feeUsdc)}</div></div></div>
  {data.items.length===0&&<div className="card text-center text-sm opacity-70">{ru?"Невыплаченных продаж нет.":"No unpaid sales."}</div>}
  {data.items.map(item=><section key={item.community} className="card space-y-3">
   <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{item.name}</h3><p className="text-xs opacity-60">{ru?"Сообщество":"Community"}: {item.community} · {ru?"владелец":"owner"}: {item.owner}</p></div><span className="text-xs opacity-70">{ru?"Отдельно от выплат участникам":"Separate from member payouts"}</span></div>
   {item.details?<div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 text-sm space-y-1"><b>{ru?"Получатель":"Recipient"}: {item.details.recipientName}</b>
    {item.details.rubMethod==="sbp"?<p>{ru?"СБП":"SBP"}: {item.details.sbpPhone} · {item.details.bankName}</p>:<p>{ru?"Счёт":"Account"}: {item.details.account} · {item.details.bankName}</p>}
    {item.details.inn&&<p>{ru?"ИНН":"Tax ID"}: {item.details.inn}</p>}{item.details.usdcWallet&&<p className="break-all">Polygon USDC: {item.details.usdcWallet}</p>}</div>:<p className="rounded-xl bg-amber-500/10 p-3 text-sm">{ru?"Продавец ещё не сохранил реквизиты.":"The seller has not saved payout details."}</p>}
   <div className="grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-black/10 dark:border-white/10 p-3 space-y-2"><div className="text-xs opacity-70">RUB · {item.rubOrders} {ru?"заказов":"orders"}</div><div className="text-xl font-bold">{rub(item.rub)}</div>
    <button type="button" className="btn btn-primary w-full" disabled={busy===item.community+"rub"||item.rub<=0||!item.details||(item.details.rubMethod==="sbp"?!item.details.sbpPhone:!item.details.account)} onClick={()=>void pay(item,"rub")}>{ru?"Записать перевод в рублях":"Record RUB transfer"}</button></div>
    <div className="rounded-xl border border-black/10 dark:border-white/10 p-3 space-y-2"><div className="text-xs opacity-70">USDC · {item.usdcOrders} {ru?"заказов":"orders"}</div><div className="text-xl font-bold">{usdc(item.usdc)}</div>
    <button type="button" className="btn btn-primary w-full" disabled={busy===item.community+"usdc"||item.usdc<=0||!item.details||!item.details.usdcWallet} onClick={()=>void pay(item,"usdc")}>{ru?"Записать перевод USDC":"Record USDC transfer"}</button></div></div>
  </section>)}
 </div>;
}
export default function ShopPayoutsPage(){
 const {lang}=useApp();const ru=lang==="ru";const s=useSocial();const [admin,setAdmin]=useState<boolean|null>(null);
 useEffect(()=>{if(!s.token){setAdmin(null);return;}let alive=true;modMe(s.token).then(v=>{if(alive)setAdmin(v);}).catch(()=>{if(alive)setAdmin(false);});return()=>{alive=false;};},[s.token]);
 return <PageShell title={ru?"Выплаты продавцам":"Seller payouts"} intro={ru?"Продажи товаров и услуг: комиссия платформы 20%, доля продавца 80%.":"Product and service sales: 20% platform fee, 80% seller share."}>
  {!s.token?<LoginPrompt text={ru?"Войдите кошельком администратора.":"Sign in with the administrator wallet."}/>:admin===null?<p className="text-sm opacity-60">…</p>:!admin?<section className="card text-center text-sm">{ru?"Нет доступа.":"Access denied."}</section>:<><Link href="/admin/" className="text-sm underline">← {ru?"Модерация":"Moderation"}</Link><Report token={s.token}/></>}
 </PageShell>;
}