"use client";

import { useMemo, useState } from "react";

type LocationValue = {
  latitude: number;
  longitude: number;
  city?: string;
  region?: string;
  country?: string;
  source?: "gps" | "ip";
};

type NearbyPlace = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  distance: number;
  address: string;
};

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type RouteSummary = {
  distance: number;
  duration: number;
};

const CATEGORY_FILTERS: Record<string, Array<{ key: string; value?: string }>> = {
  shops: [{ key: "shop" }],
  cafes: [{ key: "amenity", value: "cafe" }],
  pharmacies: [{ key: "amenity", value: "pharmacy" }],
  hospitals: [{ key: "amenity", value: "hospital" }],
  transport: [
    { key: "railway", value: "station" },
    { key: "public_transport", value: "station" },
    { key: "highway", value: "bus_stop" },
  ],
  fuel: [{ key: "amenity", value: "fuel" }],
  atms: [{ key: "amenity", value: "atm" }],
  attractions: [
    { key: "tourism", value: "attraction" },
    { key: "tourism", value: "museum" },
    { key: "historic" },
  ],
};

function distanceBetween(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function buildMapUrl(location: LocationValue, selected?: NearbyPlace): string {
  const points = selected
    ? [
        { lat: location.latitude, lon: location.longitude },
        { lat: selected.latitude, lon: selected.longitude },
      ]
    : [{ lat: location.latitude, lon: location.longitude }];
  const padding = 0.012;
  const west = Math.min(...points.map((point) => point.lon)) - padding;
  const south = Math.min(...points.map((point) => point.lat)) - padding;
  const east = Math.max(...points.map((point) => point.lon)) + padding;
  const north = Math.max(...points.map((point) => point.lat)) + padding;
  const marker = selected
    ? `${selected.latitude},${selected.longitude}`
    : `${location.latitude},${location.longitude}`;
  const params = new URLSearchParams({
    bbox: `${west},${south},${east},${north}`,
    layer: "mapnik",
    marker,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

function formatDistance(distance: number, ru: boolean): string {
  return distance < 1000
    ? `${Math.round(distance)} ${ru ? "м" : "m"}`
    : `${(distance / 1000).toFixed(1)} ${ru ? "км" : "km"}`;
}

function formatDuration(seconds: number, ru: boolean): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return ru ? `${minutes} мин` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return ru ? `${hours} ч ${remainder} мин` : `${hours} h ${remainder} min`;
}

export default function LocalNavigatorMap({
  location,
  lang,
  category,
}: {
  location: LocationValue;
  lang: string;
  category?: string;
}) {
  const ru = lang === "ru";
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<NearbyPlace | null>(null);
  const [route, setRoute] = useState<RouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const mapUrl = useMemo(() => buildMapUrl(location, selected || undefined), [location, selected]);

  const searchNearby = async () => {
    const filters = category ? CATEGORY_FILTERS[category] : undefined;
    if (!filters?.length) return;
    setLoading(true);
    setError("");
    setPlaces([]);
    setSelected(null);
    setRoute(null);
    setRouteError("");
    const selectors = filters
      .map(({ key, value }) => {
        const filter = value ? `[${key}=${value}]` : `[${key}]`;
        return [
          `node(around:5000,${location.latitude},${location.longitude})${filter};`,
          `way(around:5000,${location.latitude},${location.longitude})${filter};`,
          `relation(around:5000,${location.latitude},${location.longitude})${filter};`,
        ].join("");
      })
      .join("");
    const query = `[out:json][timeout:25];(${selectors});out center tags 40;`;
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { elements?: OverpassElement[] };
      const found = (Array.isArray(data.elements) ? data.elements : [])
        .map((element) => {
          const latitude = element.lat ?? element.center?.lat;
          const longitude = element.lon ?? element.center?.lon;
          if (typeof latitude !== "number" || typeof longitude !== "number") return null;
          const tags = element.tags || {};
          const address = [
            tags["addr:street"],
            tags["addr:housenumber"],
            tags["addr:city"],
          ].filter(Boolean).join(" ");
          return {
            id: `${element.type}-${element.id}`,
            name: tags.name || tags.brand || tags.operator || (ru ? "Без названия" : "Unnamed place"),
            latitude,
            longitude,
            distance: distanceBetween(location.latitude, location.longitude, latitude, longitude),
            address,
          } satisfies NearbyPlace;
        })
        .filter((place): place is NearbyPlace => place !== null)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 30);
      setPlaces(found);
      if (!found.length) setError(ru ? "Поблизости не найдено мест этой категории." : "No places in this category were found nearby.");
    } catch {
      setError(ru
        ? "Не удалось загрузить места. Попробуйте ещё раз позже."
        : "Could not load nearby places. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const buildRoute = async (place: NearbyPlace) => {
    setSelected(place);
    setRoute(null);
    setRouteError("");
    setRouteLoading(true);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${location.longitude},${location.latitude};${place.longitude},${place.latitude}?overview=false&steps=false`;
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error("route_unavailable");
      const data = (await response.json()) as {
        code?: string;
        routes?: Array<{ distance: number; duration: number }>;
      };
      const result = data.routes?.[0];
      if (data.code !== "Ok" || !result) throw new Error("route_unavailable");
      setRoute({ distance: result.distance, duration: result.duration });
    } catch {
      setRouteError(ru
        ? "Не удалось построить автомобильный маршрут. Попробуйте позже."
        : "Could not build a driving route. Please try again later.");
    } finally {
      setRouteLoading(false);
    }
  };

  return (
    <section className="mt-5 min-w-0 space-y-4">
      <div className="overflow-hidden rounded-2xl border border-violet-200/70 bg-white dark:border-violet-300/15 dark:bg-slate-950/40">
        <iframe
          key={mapUrl}
          title={ru ? "Карта HiMeet Local" : "HiMeet Local map"}
          src={mapUrl}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="block h-[320px] w-full border-0 sm:h-[420px]"
        />
      </div>
      <p className="text-right text-xs text-slate-500">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap</a>
      </p>
      {category && (
        <>
          <button
            type="button"
            onClick={() => void searchNearby()}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-50"
          >
            {loading ? (ru ? "Ищем рядом…" : "Searching nearby…") : (ru ? "Найти места рядом" : "Find places nearby")}
          </button>
          {error && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{error}</p>}
          {places.length > 0 && (
            <div className="grid gap-3">
              {places.map((place) => (
                <article key={place.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="break-words font-bold text-slate-900 dark:text-white">{place.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDistance(place.distance, ru)}{place.address ? ` · ${place.address}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void buildRoute(place)}
                    disabled={routeLoading}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-violet-300 px-4 py-2 text-sm font-bold text-violet-800 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-300/30 dark:text-violet-200 dark:hover:bg-white/5"
                  >
                    {routeLoading && selected?.id === place.id
                      ? (ru ? "Строим маршрут…" : "Building route…")
                      : (ru ? "Маршрут от меня" : "Route from me")}
                  </button>
                </article>
              ))}
            </div>
          )}
          {route && selected && (
            <div role="status" className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm dark:border-violet-300/20 dark:bg-violet-400/10">
              <strong className="text-slate-900 dark:text-white">{ru ? "Маршрут до " : "Route to "}{selected.name}</strong>
              <p className="mt-1 text-slate-700 dark:text-slate-200">
                {formatDistance(route.distance, ru)} · {formatDuration(route.duration, ru)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {ru ? "Автомобильный маршрут по данным OpenStreetMap / OSRM." : "Driving route based on OpenStreetMap / OSRM data."}
              </p>
            </div>
          )}
          {routeError && <p role="status" className="text-sm text-rose-600">{routeError}</p>}
        </>
      )}
    </section>
  );
}
