"use client";
// Кабинет партнёра книги и раздел администратора (выплаты). Серверные адреса: /api/book/partner, /api/book/payout, /api/book/admin*.
import { API_URL } from "./config";

export type Cur = "USDC" | "RUB";
export type Bal = { hold: number; available: number; requested: number; paid: number };
export type Commission = { id: number; orderId: number; level: number; amount: number; currency: Cur; status: string; created: number; releaseAt: number };
export type PayReq = { id: number; currency: Cur; amount: number; dest: string; status: string; created: number; doneAt: number; note: string };
export type PartnerData = {
  partner: { code: string } | null; admin: boolean; min: Record<Cur, number>;
  balances?: Record<Cur, Bal>; team?: number[]; commissions?: Commission[]; requests?: PayReq[];
};
export type AdminData = {
  requests: { id: number; addr: string; name: string | null; currency: Cur; amount: number; dest: string; created: number }[];
  sales: { currency: Cur; tier: string; n: number; sum: number }[];
  liabilities: { currency: Cur; status: string; sum: number }[];
  paidOut: { currency: Cur; sum: number }[];
};

async function call<T>(path: string, token: string, post?: unknown): Promise<T> {
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}${path}`, {
    method: post !== undefined ? "POST" : "GET",
    cache: "no-store",
    headers: {
      ...(post !== undefined ? { "content-type": "application/json" } : {}),
      ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}),
    },
    body: post !== undefined ? JSON.stringify(post) : undefined,
  });
  const j = (await r.json()) as { ok: boolean; error?: string } & T;
  if (!j.ok) throw new Error(j.error || "error");
  return j;
}

export const getPartner = (token: string) => call<PartnerData>("/api/book/partner", token);
export const requestPayout = (token: string, currency: Cur, dest: string) => call<{ id: number }>("/api/book/payout", token, { currency, dest });
export const getAdmin = (token: string) => call<AdminData>("/api/book/admin", token);
export const adminMark = (token: string, id: number, paid: boolean, note: string) => call<unknown>(`/api/book/admin/${paid ? "paid" : "reject"}`, token, { id, note });

export const fmtMoney = (n: number, c: Cur) => {
  if (c === "RUB") return (n / 100).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₽";
  return (n / 1e6).toFixed(3).replace(/0$/, "") + " USDC";
};

export const partnerError = (e: unknown, ru: boolean): string => {
  const m = String((e as Error)?.message || "error");
  const E: Record<string, [string, string]> = {
    auth: ["Войдите в аккаунт", "Please sign in"],
    below_min: ["Доступная сумма меньше минимальной выплаты", "The available amount is below the minimum payout"],
    already_requested: ["Заявка уже подана, дождитесь выплаты", "A request is already open, please wait for the payout"],
    bad_dest: ["Проверьте реквизиты: для USDC нужен адрес кошелька 0x…, для рублей телефон для СБП", "Check the details: USDC needs a 0x… wallet address, roubles need a phone number for SBP"],
    bad_currency: ["Неверная валюта", "Wrong currency"],
    slow_down: ["Слишком часто, подождите немного", "Too many requests, please wait"],
    forbidden: ["Нет доступа", "No access"],
    not_found: ["Заявка не найдена или уже обработана", "The request was not found or has already been handled"],
  };
  const v = E[m];
  return v ? (ru ? v[0] : v[1]) : ru ? "Не получилось, попробуйте ещё раз" : "Something went wrong, please try again";
};
