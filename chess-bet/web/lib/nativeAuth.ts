"use client";
import { Capacitor, registerPlugin } from "@capacitor/core";

type HmAuthPlugin = { open(options: { url: string }): Promise<void> };
const HmAuth = registerPlugin<HmAuthPlugin>("HmAuth");

export const NATIVE_AUTH_REDIRECT = "online.himeet.app://auth";

export function isNativeApp(): boolean {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
}

let installed = false;

// В Android-приложении всплывающие окна OAuth не работают, а Google и Telegram блокируют вход во встроенном WebView.
// Открываем адрес входа thirdweb в системном браузере; приложение получает результат по deep-link online.himeet.app://auth
// и загружает его в WebView как обычный адрес сайта (MainActivity). В обычном браузере ничего не перехватываем.
export function installNativeAuthBridge(): void {
  if (installed || typeof window === "undefined" || !isNativeApp()) return;
  installed = true;
  const originalOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = typeof url === "string" ? url : url ? url.toString() : "";
    let decoded = href;
    try { decoded = decodeURIComponent(href); } catch { /* оставляем исходный адрес */ }
    const isThirdwebLogin = /^https:\/\/embedded-wallet\.thirdweb\.com\/api\/[^/]+\/login\//.test(href);
    if (isThirdwebLogin) {
      // Режим "window" передаёт redirectUrl и state — это первая попытка входа. Повторный popup-вызов без них игнорируем.
      if (decoded.includes("redirectUrl=") && decoded.includes("state=")) {
        void HmAuth.open({ url: href }).catch(() => { /* старая сборка без плагина */ });
      }
      return null;
    }
    return originalOpen(url as string | URL | undefined, target, features);
  }) as typeof window.open;
}
