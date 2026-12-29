import { Capacitor, CapacitorHttp, registerPlugin } from "@capacitor/core";

// Android WebView runs the exported site from https://localhost. thirdweb rejects that
// origin for embedded-wallet/OAuth, so native requests present the public site origin.
export const SITE_ORIGIN = "https://himeet.online";
export const NATIVE_AUTH_CALLBACK = `${SITE_ORIGIN}/auth-callback/`;
export const NATIVE_AUTH_SCHEME = "online.himeet.app://auth";

interface HmAuthPlugin {
  open(options: { url: string }): Promise<void>;
}
const HmAuth = registerPlugin<HmAuthPlugin>("HmAuth");

export function isNativeApp(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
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

let bridgePatched = false;
let loginPending = false;
function patchWindowOpen(): void {
  if (bridgePatched || typeof window === "undefined") return;
  bridgePatched = true;
  const originalOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string): Window | null => {
    const href = typeof url === "string" ? url : url?.toString() || "";
    if (!href || !isThirdwebLogin(href)) return originalOpen(url as string, target, features);
    // thirdweb's redirect mode opens the browser, waits 5 s and then starts popup auth.
    // Open the system browser only once per page load, and keep the popup as a stub.
    if (!loginPending) {
      loginPending = true;
      HmAuth.open({ url: href }).catch(() => {
        loginPending = false;
        try { window.location.href = href; } catch { /* ignore */ }
      });
    }
    // thirdweb polls a popup Window and waits for a postMessage; the real login completes
    // in the system browser and returns through online.himeet.app://auth.
    const stub = {
      closed: false,
      close() { this.closed = true; },
      focus() {},
      blur() {},
      postMessage() {},
      location: { href },
    };
    return stub as unknown as Window;
  }) as typeof window.open;
}

export function installNativeAuthBridge(): void {
  if (!isNativeApp()) return;
  patchFetch();
  patchWindowOpen();
}

export function buildAuthReturnUrl(search: string, hash: string): string {
  const suffix = `${search || ""}${hash || ""}`;
  return `${NATIVE_AUTH_SCHEME}${suffix}`;
}

export function isNativeAuthReturn(search: string, hash: string): boolean {
  return /(^|[?&])(authResult|authCookie|walletId)=/.test(`${search}${hash}`);
}
