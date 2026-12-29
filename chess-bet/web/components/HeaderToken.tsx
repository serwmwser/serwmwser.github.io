"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { profileUrl } from "@/lib/urls";

const shortToken = (micro: number, locale: string) => {
  const value = micro / 1e6;
  if (value >= 1000) return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  if (value >= 100) return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
};

/** Начисленные токены TCH в шапке: видны во всех разделах рядом с аватаром. */
export default function HeaderToken({ token, name }: { token: string; name: string }) {
  const { lang } = useApp();
  const [balance, setBalance] = useState<number | null>(null);
  const locale = lang === "ru" ? "ru-RU" : "en-US";

  useEffect(() => {
    if (!token) { setBalance(null); return; }
    const [wallet, tok] = token.split("|");
    let alive = true;
    const load = () => fetch(`${API_URL}/api/tch/me`, { cache: "no-store", headers: { authorization: `Bearer ${tok}`, "x-wallet": wallet } })
      .then((r) => r.json())
      .then((j) => { if (alive && j && j.ok) setBalance(Number(j.balance) || 0); })
      .catch(() => {});
    load();
    const timer = window.setInterval(load, 60_000);
    const events = ["hm-tch-sync", "cb-session", "hm-dm-sync"];
    const onSync = () => load();
    events.forEach((name) => window.addEventListener(name, onSync));
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      events.forEach((name) => window.removeEventListener(name, onSync));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [token]);

  if (!token || !name) return null;
  const value = shortToken(balance ?? 0, locale);
  return (
    <Link
      href={profileUrl(name) + "&tab=tch"}
      prefetch={false}
      className="hm-header-token"
      aria-label={(lang === "ru" ? "Заработано токенов TCH: " : "TCH tokens earned: ") + value}
      title={(lang === "ru" ? "Заработано токенов TCH" : "TCH tokens earned") + ": " + (balance ?? 0) / 1e6 + " TCH"}
    >
      <span className="hm-header-token-mark" aria-hidden="true">T</span>
      <span className="hm-header-token-value">{balance === null ? "…" : value}</span>
    </Link>
  );
}
