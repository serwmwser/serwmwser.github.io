"use client";

import { useEffect, useState } from "react";

type HiMeetLocation = { latitude: number; longitude: number; city?: string; region?: string; country?: string; countryCode?: string; source?: "gps" | "ip"; updatedAt: number };
const KEY = "himeet_location_v1";
const EVENT = "himeet-location-updated";

function readLocation(): HiMeetLocation | null {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) as HiMeetLocation : null; } catch { return null; }
}
function publishLocation(value: HiMeetLocation) {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* storage may be disabled */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
}
async function resolveLocation(latitude: number, longitude: number): Promise<HiMeetLocation> {
  const value: HiMeetLocation = { latitude, longitude, source: "gps", updatedAt: Date.now() };
  publishLocation(value);
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
      { signal: AbortSignal.timeout(6000), cache: "no-store" }
    );
    if (response.ok) {
      const data = await response.json();
      value.city = data.city || data.locality || data.localityInfo?.administrative?.[2]?.name || "";
      value.region = data.principalSubdivision || "";
      value.country = data.countryName || "";
      value.countryCode = String(data.countryCode || "").toUpperCase();
    }
  } catch { /* keep GPS coordinates when reverse geocoding is unavailable */ }
  if (!value.city || !value.countryCode) {
    try {
      const fallbackResponse = await fetch("https://ipwho.is/", {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      });
      if (fallbackResponse.ok) {
        const fallback = await fallbackResponse.json();
        if (fallback.success !== false) {
          if (!value.city) value.city = fallback.city || "";
          if (!value.region) value.region = fallback.region || "";
          if (!value.country) value.country = fallback.country || "";
          if (!value.countryCode) value.countryCode = String(fallback.country_code || "").toUpperCase();
        }
      }
    } catch { /* precise coordinates remain usable without place labels */ }
  }
  value.updatedAt = Date.now();
  publishLocation(value);
  return value;
}
async function resolveIpLocation(): Promise<HiMeetLocation> {
  const response = await fetch("https://ipwho.is/", {
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("ip_location_unavailable");
  const data = await response.json();
  if (data.success === false || !Number.isFinite(Number(data.latitude)) || !Number.isFinite(Number(data.longitude))) {
    throw new Error("ip_location_invalid");
  }
  const value: HiMeetLocation = {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    city: data.city || "",
    region: data.region || "",
    country: data.country || "",
    countryCode: String(data.country_code || "").toUpperCase(),
    source: "ip",
    updatedAt: Date.now(),
  };
  publishLocation(value);
  return value;
}
function requestLocation(): Promise<HiMeetLocation> {
  return new Promise((resolve, reject) => {
    const fallback = () => {
      void resolveIpLocation().then(resolve).catch(reject);
    };
    if (!navigator.geolocation) { fallback(); return; }
    navigator.geolocation.getCurrentPosition(
      position => { void resolveLocation(position.coords.latitude, position.coords.longitude).then(resolve).catch(reject); },
      fallback,
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 0 }
    );
  });
}

export function LocationSync() {
  useEffect(() => {
    let active = true;
    const fallbackToNetworkLocation = async () => {
      const saved = readLocation();
      if (saved?.source === "gps" && Date.now() - saved.updatedAt < 12 * 60 * 60 * 1000) return;
      try {
        await resolveIpLocation();
      } catch {
        /* Keep the last saved location if both GPS and network lookup fail. */
      }
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        position => {
          if (active) void resolveLocation(position.coords.latitude, position.coords.longitude).catch(() => undefined);
        },
        () => { if (active) void fallbackToNetworkLocation(); },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 }
      );
    } else {
      void fallbackToNetworkLocation();
    }
    return () => { active = false; };
  }, []);
  return null;
}

export function LocationSettings({ lang }: { lang: string }) {
  const ru = lang === "ru";
  const [location, setLocation] = useState<HiMeetLocation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setLocation(readLocation());
    const update = (event: Event) => setLocation((event as CustomEvent<HiMeetLocation>).detail);
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  const detect = async () => {
    setBusy(true); setError("");
    try { setLocation(await requestLocation()); }
    catch (e) {
      const code = (e as GeolocationPositionError)?.code;
      setError(code === 1
        ? (ru ? "Доступ запрещён. Разрешите геолокацию в настройках браузера." : "Location access is blocked. Allow it in your browser settings.")
        : (ru ? "Не удалось определить местоположение. Проверьте GPS и разрешения." : "Could not detect your location. Check GPS and permissions."));
    } finally { setBusy(false); }
  };
  return (
    <section className="hm-settings-section">
      <h2><span aria-hidden="true">📍</span>{ru ? "Местоположение" : "Location"}</h2>
      <p className="mb-3 text-sm opacity-75">{ru ? "HiMeet автоматически определяет местоположение. При разрешении браузера используются точные координаты; если доступ запрещён, определяется примерный регион по IP." : "HiMeet detects your location automatically. With browser permission it uses precise coordinates; otherwise it estimates your region from your IP address."}</p>
      <div className="mb-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-white/5">
        {location ? <><strong>{[location.city, location.region, location.country].filter(Boolean).join(", ") || (ru ? "Местоположение определено" : "Location detected")}</strong><p className="mt-1 text-xs opacity-60">{location.source === "ip" ? (ru ? "Приблизительно по интернет-подключению · " : "Approximate network location · ") : ""}{ru ? "Обновлено: " : "Updated: "}{new Date(location.updatedAt).toLocaleString(lang || "en")}</p></> : <span>{ru ? "Местоположение ещё не определено" : "Location not detected yet"}</span>}
      </div>
      <button type="button" onClick={detect} disabled={busy} className="btn btn-primary">{busy ? (ru ? "Определяем…" : "Detecting…") : (ru ? "Определить местоположение" : "Detect my location")}</button>
      {error && <p role="status" className="mt-2 text-sm text-rose-600">{error}</p>}
      <p className="mt-2 text-xs opacity-60">{ru ? "Определение по IP приблизительное: публичный IP передаётся сервису ipwho.is для поиска региона. Точное местоположение доступно только после разрешения геолокации браузера." : "IP-based detection is approximate: your public IP is sent to ipwho.is to estimate your region. Precise location is available only when browser geolocation is allowed."}</p>
    </section>
  );
}

export function getSavedHiMeetLocation(): HiMeetLocation | null { return readLocation(); }
export const HIMEET_LOCATION_EVENT = EVENT;
