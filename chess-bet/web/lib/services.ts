"use client";
// Услуги HiMeet (биржа): публикация объявления из Блогер-студии. Сервер: server/src/services.ts.
import { API_URL } from "./config";

export type ServiceKind = "service" | "task";

export type ServiceForm = {
  kind: ServiceKind;
  category: string;
  title: string;
  body: string;
  /** цена в USDC строкой, пусто — «по договорённости» */
  price: string;
  deadlineHours: number;
};

/** Категории из /services/ (web/app/services/page.tsx) — сервер принимает свои, поэтому список общий */
export const SERVICE_CATEGORIES = [
  "Дизайн", "Разработка", "Тексты и переводы", "Маркетинг", "Видео и аудио",
  "Консультации", "Обучение", "Администрирование", "Другое",
];

/** Сроки, которые принимает /api/services/save (deadline_hours) */
export const SERVICE_DEADLINES: [number, string, string][] = [
  [1, "1 час", "1 hour"], [3, "3 часа", "3 hours"], [6, "6 часов", "6 hours"], [12, "12 часов", "12 hours"],
  [24, "1 день", "1 day"], [48, "2 дня", "2 days"], [72, "3 дня", "3 days"], [120, "5 дней", "5 days"],
  [168, "1 неделя", "1 week"], [336, "2 недели", "2 weeks"], [504, "3 недели", "3 weeks"], [720, "30 дней", "30 days"],
];

export type ServiceDraft = {
  kind: ServiceKind;
  category: string;
  title: string;
  body: string;
  price: number | null;
  deadline_hours: number;
  photos?: string[];
  videoUrl?: string;
};

/** Проверка формы перед отправкой; null — пустые обязательные поля или цена не число. Правила те же, что у сервера (/api/services/save). */
export function parseServiceForm(f: ServiceForm): ServiceDraft | null {
  const category = f.category.trim();
  const title = f.title.trim().slice(0, 100);
  const body = f.body.trim().slice(0, 3000);
  if (category.length < 2 || title.length < 5 || body.length < 20) return null;
  const raw = f.price.trim().replace(",", ".");
  const price = raw === "" ? null : Number(raw);
  if (price !== null && (!Number.isFinite(price) || price <= 0 || price > 1e9)) return null;
  return { kind: f.kind, category, title, body, price, deadline_hours: f.deadlineHours };
}

export async function saveService(token: string, d: ServiceDraft): Promise<{ id: number }> {
  const [wallet, tok] = token.split("|");
  let r: Response;
  try {
    r = await fetch(`${API_URL}/api/services/save`, {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json", authorization: `Bearer ${tok || ""}`, "x-wallet": wallet || "" },
      body: JSON.stringify({ ...d, currency: "USDC" }),
    });
  } catch {
    throw new Error("network");
  }
  let j: { ok?: boolean; error?: string; id?: number } = {};
  try { j = (await r.json()) as typeof j; } catch { /* не JSON — считаем ошибкой */ }
  if (!j.ok || !j.id) throw new Error(j.error || `http_${r.status}`);
  return { id: j.id };
}
