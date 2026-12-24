"use client";

import { useEffect, useState } from "react";

type HiMeetLocation = { latitude: number; longitude: number; city?: string; region?: string; country?: string; countryCode?: string; source?: "gps" | "ip"; updatedAt: number };
const KEY = "himeet_location_v1";
const EVENT = "himeet-location-updated";
let locationRequestVersion = 0;

function readLocation(): HiMeetLocation | null {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) as HiMeetLocation : null; } catch { return null; }
}
function publishLocation(value: HiMeetLocation, requestVersion: number) {
  if (requestVersion !== locationRequestVersion) return;
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* storage may be disabled */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
}
async function resolveLocation(latitude: number, longitude: number, requestVersion: number): Promise<HiMeetLocation> {
  const value: HiMeetLocation = { latitude, longitude, source: "gps", updatedAt: Date.now() };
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
  } catch { /* use the IP lookup below only for approximate place labels */ }
  // Keep precise GPS coordinates, but recover place names from IP when
  // reverse geocoding fails or returns an incomplete locality.
  if (!value.city || !value.countryCode) {
    try {
      const approximate = await resolveIpLocation();
      value.city = value.city || approximate.city;
      value.region = value.region || approximate.region;
      value.country = value.country || approximate.country;
      value.countryCode = value.countryCode || approximate.countryCode;
    } catch { /* GPS coordinates remain useful without a resolved place name */ }
  }
  value.updatedAt = Date.now();
  publishLocation(value, requestVersion);
  return requestVersion === locationRequestVersion ? value : (readLocation() || value);
}
async function resolveIpLocation(): Promise<HiMeetLocation> {
  let data: any;
  try {
    const response = await fetch("https://ipwho.is/", {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("ip_location_unavailable");
    data = await response.json();
    if (data.success === false || !Number.isFinite(Number(data.latitude)) || !Number.isFinite(Number(data.longitude))) {
      throw new Error("ip_location_invalid");
    }
  } catch {
    const response = await fetch("https://ipapi.co/json/", {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("ip_location_unavailable");
    data = await response.json();
    if (!Number.isFinite(Number(data.latitude)) || !Number.isFinite(Number(data.longitude))) {
      throw new Error("ip_location_invalid");
    }
  }
  const value: HiMeetLocation = {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    city: data.city || "",
    region: data.region || "",
    country: data.country || data.country_name || "",
    countryCode: String(data.country_code || data.countryCode || "").toUpperCase(),
    source: "ip",
    updatedAt: Date.now(),
  };
  return value;
}
function requestLocation(): Promise<HiMeetLocation> {
  const requestVersion = ++locationRequestVersion;
  return new Promise((resolve, reject) => {
    const fallback = () => {
      void resolveIpLocation().then((value) => {
        if (requestVersion === locationRequestVersion) publishLocation(value, requestVersion);
        resolve(requestVersion === locationRequestVersion ? value : (readLocation() || value));
      }).catch(reject);
    };
    if (!navigator.geolocation) { fallback(); return; }
    navigator.geolocation.getCurrentPosition(
      position => { void resolveLocation(position.coords.latitude, position.coords.longitude, requestVersion).then(resolve).catch(reject); },
      fallback,
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 0 }
    );
  });
}

export async function refreshHiMeetLocation(): Promise<HiMeetLocation> {
  return requestLocation();
}

export function LocationSync() {
  useEffect(() => {
    // Resolve a fresh location on app startup so a previous VPN/IP position
    // is never silently kept after the network changes.
    void requestLocation().catch(() => undefined);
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
    try { setLocation(await refreshHiMeetLocation()); }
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
