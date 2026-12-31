import { Capacitor, registerPlugin } from "@capacitor/core";
import { API_URL } from "./config";

// Нативный плагин Android (mobile/plugins/call-push): FCM-токен для звонков при закрытом приложении.
interface HmCallPushPlugin {
  getToken(): Promise<{ token?: string | null }>;
  requestPermissions(): Promise<{ notifications?: string }>;
}

const HmCallPush = registerPlugin<HmCallPushPlugin>("HmCallPush");
const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

let last = "";
let current = "";
let watched = false;

function headers(tok: string) {
  const [wallet, t] = tok.split("|");
  return { "content-type": "application/json", authorization: `Bearer ${t || ""}`, "x-wallet": wallet || "" };
}

/** Сообщает серверу FCM-токен устройства. Без плагина (старый APK, веб, iOS) просто ничего не делает. */
export async function registerNativeCallPush(tok: string): Promise<void> {
  if (!tok || !isNativeAndroid()) return;
  if (!watched) {
    watched = true;
    // Токен мог обновиться, пока приложение было свернуто: перепроверяем при возврате на экран.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void registerNativeCallPush(current);
    });
  }
  current = tok;
  try {
    await HmCallPush.requestPermissions().catch(() => null);
    const { token } = await HmCallPush.getToken().catch(() => ({ token: null }));
    if (!token || token === last) return;
    const res = await fetch(`${API_URL}/api/push/fcm`, { method: "POST", headers: headers(tok), body: JSON.stringify({ token }) });
    if (res.ok) last = token;
  } catch {
    /* старый APK без плагина или нет сети — звонок в закрытом приложении просто выключен */
  }
}

/** Выход из аккаунта: это устройство больше не должно звонить за прежнего пользователя. */
export async function unregisterNativeCallPush(tok: string): Promise<void> {
  const t = last;
  last = "";
  if (!t || !tok || !isNativeAndroid()) return;
  try {
    await fetch(`${API_URL}/api/push/fcm_unregister`, { method: "POST", headers: headers(tok), body: JSON.stringify({ token: t }) });
  } catch {
    /* нет сети — токен всё равно очистится при следующем входе/выходе */
  }
}
