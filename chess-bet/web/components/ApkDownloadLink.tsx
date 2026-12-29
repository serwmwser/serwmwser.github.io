"use client";
import { useEffect, useRef, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { isNativeApp } from "@/lib/nativeAuth";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { busyLabel?: string };

/**
 * APK link that always starts a browser download on Android Chrome (and desktop):
 * same-origin fetch -> Blob -> <a download="himeet.apk">. A plain navigation to an
 * APK URL can be swallowed by Chrome/WebView instead of saving the file.
 * Inside the native app the click is left to Capacitor (_system opens the browser).
 */
export async function saveApk(href = "/downloads/himeet.apk"): Promise<boolean> {
  if (typeof fetch !== "function" || typeof URL.createObjectURL !== "function") return false;
  try {
    const sep = href.includes("?") ? "&" : "?";
    const res = await fetch(`${href}${sep}dl=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "himeet.apk";
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  } catch {
    return false;
  }
}

export default function ApkDownloadLink({ href = "/downloads/himeet.apk", busyLabel, children, onClick, autoStart, ...rest }: Props & { autoStart?: boolean }) {
  const [busy, setBusy] = useState(false);
  const autoDone = useRef(false);
  useEffect(() => {
    if (!autoStart || autoDone.current) return;
    autoDone.current = true;
    setBusy(true);
    void saveApk(href).then((ok) => { if (!ok) window.location.href = href; }).finally(() => setBusy(false));
  }, [autoStart, href]);
  const start = async (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (isNativeApp()) return;
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await saveApk(href);
    if (!ok) window.location.href = href;
    setBusy(false);
  };
  return (
    <a href={href} download="himeet.apk" type="application/vnd.android.package-archive" onClick={start} {...rest}>
      {busy && busyLabel ? busyLabel : children}
    </a>
  );
}
