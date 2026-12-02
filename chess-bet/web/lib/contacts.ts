"use client";
// Контакты мессенджера: добавить собеседника и больше не искать его по нику (хранится на сервере, видно на всех устройствах).
import { API_URL } from "./config";

export type Contact = { name: string; avatar: string; presence?: number; added: number };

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

export const getContacts = (token: string) => call<{ items: Contact[] }>("/api/contacts", token).then((r) => r.items);
export const setContact = (token: string, name: string, on: boolean) => call<unknown>("/api/contact", token, { name, on });
