import { Capacitor, CapacitorHttp, registerPlugin } from "@capacitor/core";

// Android WebView runs the exported site from https://localhost. thirdweb rejects that
// origin for embedded-wallet/OAuth, so native requests present the public site origin.
export const SITE_ORIGIN = "https://himeet.online";
export const NATIVE_AUTH_CALLBACK = `${SITE_ORIGIN}/auth-callback/`;
export const NATIVE_AUTH_SCHEME = "online.himeet.app://auth";

interface HmAuthPlugin {
  open(options: { url: string }): Promise<void>;
  setCallAudio(options: { speaker?: boolean; volume?: number; reset?: boolean }): Promise<void>;
}
const HmAuth = registerPlugin<HmAuthPlugin>("HmAuth");

export function isNativeApp(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Native call audio route and stream volume; null outside the Android app. */
export function nativeCallAudio(options: { speaker?: boolean; volume?: number; reset?: boolean }): Promise<void> | null {
  if (!isNativeApp()) return null;
  try {
    return HmAuth.setCallAudio(options);
  } catch {
    return null;
  }
}

function needsNativeFetch(url: string): boolean {
  try {
    const u = new URL(url, window.location.href);
    if (u.origin === window.location.origin) return false;
    return /(^|\.)thirdweb\.com$/i.test(u.hostname) || u.hostname === "api.himeet.online";
  } catch {
    return false;
  }
}

let fetchPatched = false;
function patchFetch(): void {
  if (fetchPatched || typeof window === "undefined") return;
  fetchPatched = true;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let request: Request;
    try {
      request = new Request(input, init);
    } catch {
      return originalFetch(input, init);
    }
    if (!needsNativeFetch(request.url)) return originalFetch(input, init);

    const method = request.method.toUpperCase();
    const body = method === "GET" || method === "HEAD" ? undefined : await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => { headers[key] = value; });
    headers.Origin = SITE_ORIGIN;
    headers.Referer = `${SITE_ORIGIN}/`;
    try {
      delete headers["sec-fetch-mode"];
      delete headers["sec-fetch-site"];
      delete headers["sec-fetch-dest"];
    } catch { /* ignore */ }

    const res = await CapacitorHttp.request({
      url: request.url,
      method,
      headers,
      data: body,
      responseType: "text",
    });
    const responseHeaders = new Headers();
    Object.entries(res.headers || {}).forEach(([k, v]) => {
      if (k && v != null) responseHeaders.set(k, String(v));
    });
    const noBody = method === "HEAD" || res.status === 204 || res.status === 304;
    let responseBody: string | null = null;
    if (!noBody) {
      if (typeof res.data === "string") responseBody = res.data;
      else if (res.data == null) responseBody = "";
      else responseBody = JSON.stringify(res.data);
    }
    return new Response(responseBody, { status: res.status, statusText: "", headers: responseHeaders });
  };
}

function isThirdwebLogin(url: string): boolean {
  try {
    const u = new URL(url);
    return /(^|\.)thirdweb\.com$/i.test(u.hostname) && /\/api\/[^/]+\/login\//i.test(u.pathname);
  } catch {
    return false;
  }
}

// External crypto wallets open through their universal links or custom schemes. HmAuth.open
// accepts only thirdweb and these wallet hosts/schemes (see mobile/native/android/HmAuthPlugin.java).
const WALLET_SCHEME_RE = /^(metamask|wc|trust|coinbase|cbwallet|bitkeep|okx|tp|tokenpocket|phantom|rainbow|imtoken|zerion|safe|gnosis|zilpay|alphawallet|bitget|onekey|exodus):/i;
const WALLET_HOST_RE = /(^|\.)(metamask\.app\.link|metamask\.io|coinbase\.com|trustwallet\.com|walletconnect\.com|walletconnect\.org|go\.cb-w\.com|okx\.com|bitget\.com|phantom\.app|rainbow\.me|exodus\.com)$/i;

function isWalletLaunchUrl(href: string): boolean {
  if (WALLET_SCHEME_RE.test(href)) return true;
  try {
    const u = new URL(href, window.location.href);
    return (u.protocol === "https:" || u.protocol === "http:") && WALLET_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

function openInSystem(url: string): Promise<void> {
  try {
    return HmAuth.open({ url }).catch(() => {
      try { window.location.href = url; } catch { /* ignore */ }
    });
  } catch {
    try { window.location.href = url; } catch { /* ignore */ }
    return Promise.resolve();
  }
}

function popupStub(href: string): Window {
  // thirdweb polls a popup Window and waits for a postMessage; real login/wallet opening
  // happens outside the WebView.
  const stub = {
    closed: false,
    close() { this.closed = true; },
    focus() {},
    blur() {},
    postMessage() {},
    location: { href },
  };
  return stub as unknown as Window;
}

let bridgePatched = false;
let loginPending = false;
function patchWindowOpen(): void {
  if (bridgePatched || typeof window === "undefined") return;
  bridgePatched = true;
  const originalOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string): Window | null => {
    const href = typeof url === "string" ? url : url?.toString() || "";
    const login = Boolean(href) && isThirdwebLogin(href);
    const wallet = Boolean(href) && !login && isWalletLaunchUrl(href);
    if (!login && !wallet) return originalOpen(url as string, target, features);
    if (login) {
      // thirdweb's redirect mode opens the browser, waits 5 s and then starts popup auth.
      // Open the system browser only once per page load, and keep the popup as a stub.
      if (!loginPending) {
        loginPending = true;
        HmAuth.open({ url: href }).catch(() => {
          loginPending = false;
          try { window.location.href = href; } catch { /* ignore */ }
        });
      }
    } else {
      void openInSystem(href);
    }
    return popupStub(href);
  }) as typeof window.open;
}

let anchorsPatched = false;
function patchWalletAnchors(): void {
  if (anchorsPatched || typeof document === "undefined") return;
  anchorsPatched = true;
  // thirdweb's openWindow() creates a detached <a target="_blank"> and clicks it instead of
  // calling window.open; catch those clicks before the WebView navigates away from the app.
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as Element | null;
    const anchor = target && typeof target.closest === "function" ? target.closest("a[href]") as HTMLAnchorElement | null : null;
    if (!anchor) return;
    const href = anchor.getAttribute("href") || "";
    if (!href || (!isThirdwebLogin(href) && !isWalletLaunchUrl(href))) return;
    event.preventDefault();
    event.stopPropagation();
    void openInSystem(href);
  }, true);
}

export function installNativeAuthBridge(): void {
  if (!isNativeApp()) return;
  patchFetch();
  patchWindowOpen();
  patchWalletAnchors();
}

export function buildAuthReturnUrl(search: string, hash: string): string {
  const suffix = `${search || ""}${hash || ""}`;
  return `${NATIVE_AUTH_SCHEME}${suffix}`;
}

export function isNativeAuthReturn(search: string, hash: string): boolean {
  return /(^|[?&])(authResult|authCookie|walletId)=/.test(`${search}${hash}`);
}
