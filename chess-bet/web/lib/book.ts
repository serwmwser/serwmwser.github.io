"use client";
// Покупка цифровой книги: цены, оплата USDC (английская версия) и ЮKassa (русская), одноразовая ссылка на скачивание, «мои покупки».
import { API_URL } from "./config";

export type BookConfig = {
  prices: { USDC: { list: number; partner: number }; RUB: { list: number; partner: number } };
  usdc: { enabled: boolean; wallet: string; chainId: number; tokens: string[]; confirmations: number };
  rub: { enabled: boolean };
};
export type BookOrder = { id: number; lang: string; tier: string; status: string; created: number; token: string | null; left: number };
export type BookInfo = { left: number; langs: string[]; lang: string };

async function call<T>(path: string, token = "", post?: unknown): Promise<T> {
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

export const getBookConfig = () => call<BookConfig>("/api/book/config");
export const claimUsdc = (token: string, tx: string, ref: string, lang?: string) => call<{ token: string; tier: string }>("/api/book/usdc", token, { tx, ref, lang });
export const createRubPayment = (token: string, tier: "full" | "partner", ref: string, lang?: string) => call<{ order: number; url: string }>("/api/book/yk_create", token, { tier, ref, lang });
export const checkRubPayment = (token: string, order: number) => call<{ status: string; paid: boolean; token: string | null; tier: string }>(`/api/book/yk_check?order=${order}`, token);
export const myBook = (token: string) => call<{ partner: { code: string } | null; orders: BookOrder[] }>("/api/book/mine", token);
export const bookInfo = (t: string) => call<BookInfo>(`/api/book/get?token=${encodeURIComponent(t)}`);
export const bookDownloadUrl = (t: string, lang: string) => `${API_URL}/api/book/get?token=${encodeURIComponent(t)}&go=1&lang=${encodeURIComponent(lang)}`;

export const bookError = (e: unknown, ru: boolean): string => {
  const m = String((e as Error)?.message || "error");
  const E: Record<string, [string, string]> = {
    auth: ["Войдите в аккаунт, чтобы купить книгу", "Please sign in to buy the book"],
    usdc_disabled: ["Оплата USDC пока недоступна", "USDC payment is not available yet"],
    rub_disabled: ["Оплата в рублях пока недоступна", "Payment in roubles is not available yet"],
    bad_tx: ["Хэш транзакции выглядит неверно: он начинается с 0x и имеет 66 знаков", "The transaction hash looks wrong: it starts with 0x and has 66 characters"],
    tx_pending: ["Транзакция ещё не найдена в сети, подождите минуту", "The transaction is not on the network yet, wait a minute"],
    tx_confirming: ["Транзакция ждёт подтверждений, это занимает 1-2 минуты", "The transaction is waiting for confirmations, it takes 1-2 minutes"],
    tx_failed: ["Транзакция в сети не прошла", "The transaction failed on the network"],
    no_transfer: ["В этой транзакции нет перевода USDC с вашего кошелька на нужный адрес", "This transaction has no USDC transfer from your wallet to the right address"],
    amount_too_low: ["Сумма меньше партнёрской цены", "The amount is below the partner price"],
    tx_used: ["Эта транзакция уже использована", "This transaction has already been used"],
    slow_down: ["Слишком часто, подождите немного", "Too many requests, please wait"],
    used: ["Эта ссылка уже использована", "This link has already been used"],
    refunded: ["Покупка возвращена, ссылка не действует", "This purchase was refunded, the link no longer works"],
    not_found: ["Ссылка не найдена", "Link not found"],
    bad_token: ["Ссылка неверная", "The link is not valid"],
    file_missing: ["Файл книги временно недоступен, попробуйте позже", "The book file is temporarily unavailable, try again later"],
    provider_error: ["Платёжный сервис не ответил, попробуйте через минуту", "The payment provider did not respond, try again in a minute"],
  };
  const v = E[m];
  return v ? (ru ? v[0] : v[1]) : ru ? "Не получилось, попробуйте ещё раз" : "Something went wrong, please try again";
};
