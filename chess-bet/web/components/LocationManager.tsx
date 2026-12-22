"use client";

import { useEffect, useState } from "react";

type HiMeetLocation = { latitude: number; longitude: number; city?: string; country?: string; countryCode?: string; updatedAt: number };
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
  const value: HiMeetLocation = { latitude, longitude, updatedAt: Date.now() };
  try {
    const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
    if (response.ok) {
      const data = await response.json();
      value.city = data.city || data.locality || data.principalSubdivision;
      value.country = data.countryName;
      value.countryCode = String(data.countryCode || "").toUpperCase();
    }
  } catch { /* coordinates still work when reverse geocoding is unavailable */ }
  publishLocation(value);
  return value;
}
function requestLocation(): Promise<HiMeetLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("unsupported")); return; }
    navigator.geolocation.getCurrentPosition(
      async position => resolve(await resolveLocation(position.coords.latitude, position.coords.longitude)),
      error => reject(error),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 0 }
    );
  });
}

export function LocationSync() {
  useEffect(() => {
    let active = true;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        position => { if (active) void resolveLocation(position.coords.latitude, position.coords.longitude); },
        () => { /* Keep the last known location if permission is denied or unavailable. */ },
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 0 }
      );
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
      <p className="mb-3 text-sm opacity-75">{ru ? "HiMeet определяет местоположение при каждом открытии приложения, если браузер разрешил доступ. Последнее известное место сохраняется, если доступ запрещён." : "HiMeet checks your location whenever the app opens if your browser allows access. Your last known location is kept if access is denied."}</p>
      <div className="mb-3 rounded-xl bg-slate-100 p-3 text-sm dark:bg-white/5">
        {location ? <><strong>{[location.city, location.country].filter(Boolean).join(", ") || (ru ? "Местоположение определено" : "Location detected")}</strong><p className="mt-1 text-xs opacity-60">{ru ? "Обновлено: " : "Updated: "}{new Date(location.updatedAt).toLocaleString(lang || "en")}</p></> : <span>{ru ? "Местоположение ещё не определено" : "Location not detected yet"}</span>}
      </div>
      <button type="button" onClick={detect} disabled={busy} className="btn btn-primary">{busy ? (ru ? "Определяем…" : "Detecting…") : (ru ? "Определить местоположение" : "Detect my location")}</button>
      {error && <p role="status" className="mt-2 text-sm text-rose-600">{error}</p>}
      <p className="mt-2 text-xs opacity-60">{ru ? "Координаты используются для локальных функций и погоды. Браузер сам управляет разрешением и не позволяет сайту принудительно спрашивать его при каждом входе." : "Coordinates are used for local features and weather. Your browser controls permission prompts; websites cannot force a prompt on every visit."}</p>
    </section>
  );
}

export function getSavedHiMeetLocation(): HiMeetLocation | null { return readLocation(); }
export const HIMEET_LOCATION_EVENT = EVENT;
