"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";

type Owner = { addr: string; name: string; avatar: string };
type PublicItem = { id: string; owner: string; kind: "audio" | "video" | "photo"; slot: number; path: string; name: string; mime: string; bytes: number; updated: number };
type View = {
  status: "idle" | "loading" | "ready" | "notfound" | "error";
  owner?: Owner;
  items: PublicItem[];
  single?: PublicItem;
};

const ADDR_RE = /^0x[a-f0-9]{40}$/;
const mediaSrc = (item: PublicItem) => `${String(API_URL || "").replace(/\/$/, "")}${item.path}`;
const kindLabel = (kind: PublicItem["kind"], ru: boolean) => (kind === "audio" ? (ru ? "Аудио" : "Audio") : kind === "video" ? (ru ? "Видео" : "Video") : (ru ? "Фото" : "Photo"));
const SHARED_PATH_RE = /^\/media\/[a-f0-9]{20}\.(jpg|png|webp|mp3|wav|ogg|m4a|webm|webmv|mp4)$/;
const KIND_BY_EXT: Record<string, PublicItem["kind"]> = { jpg: "photo", png: "photo", webp: "photo", mp3: "audio", wav: "audio", ogg: "audio", m4a: "audio", webm: "audio", webmv: "video", mp4: "video" };
/** Запасной вариант для ссылок, созданных до обновления сервера: путь к файлу уже проверен регулярным выражением. */
function sharedFallback(owner: string, id: string, path: string, kind: string, name: string): PublicItem | undefined {
  if (!SHARED_PATH_RE.test(path)) return undefined;
  const ext = path.slice(path.lastIndexOf(".") + 1);
  const resolved = KIND_BY_EXT[ext];
  if (!resolved) return undefined;
  if ((kind === "audio" || kind === "video" || kind === "photo") && kind !== resolved) return undefined;
  return { id: id || "shared", owner, kind: resolved, slot: 0, path, name: name.slice(0, 120), mime: "", bytes: 0, updated: 0 };
}

function MediaBlock({ item, ru, large = false }: { item: PublicItem; ru: boolean; large?: boolean }) {
  const src = mediaSrc(item);
  const label = item.name || `${kindLabel(item.kind, ru)} ${item.slot}`;
  if (item.kind === "photo") {
    return <img src={src} alt={label} className={`w-full rounded-xl border border-[#E2DDD6] bg-[#EFECE5] object-contain ${large ? "max-h-[70vh]" : "max-h-64"}`} loading={large ? "eager" : "lazy"} />;
  }
  if (item.kind === "video") {
    return <video controls playsInline preload="metadata" src={src} className={`w-full rounded-xl bg-[#071A3A] ${large ? "max-h-[70vh]" : "max-h-64"}`} aria-label={label} />;
  }
  return <audio controls preload="metadata" src={src} className="w-full" aria-label={label} />;
}

/** Публичная страница ссылки на аудио, видео или фото из «Своих аудио, видео и фото». Работает без входа в аккаунт. */
export default function MediaViewerClient() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [view, setView] = useState<View>({ status: "idle", items: [] });
  const [query, setQuery] = useState<{ owner: string; id: string; fallback?: PublicItem } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const owner = (p.get("u") || "").toLowerCase();
    const id = p.get("id") || "";
    setQuery({ owner, id, fallback: sharedFallback(owner, id, p.get("p") || "", p.get("k") || "", p.get("n") || "") });
  }, []);

  useEffect(() => {
    if (!query) return;
    const fallbackView = (): View => ({
      status: "ready",
      owner: ADDR_RE.test(query.owner) ? { addr: query.owner, name: "", avatar: "" } : undefined,
      items: [],
      single: query.fallback,
    });
    if (!ADDR_RE.test(query.owner)) {
      if (query.fallback) setView(fallbackView());
      else setView({ status: "notfound", items: [] });
      return;
    }
    let cancelled = false;
    setView({ status: "loading", items: [] });
    (async () => {
      try {
        const q = `owner=${encodeURIComponent(query.owner)}${query.id ? `&id=${encodeURIComponent(query.id)}` : ""}`;
        const res = await fetch(`${String(API_URL || "").replace(/\/$/, "")}/api/offline-media/public?${q}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.status === 404 || res.status === 400) {
          if (query.fallback) setView(fallbackView());
          else setView({ status: "notfound", items: [] });
          return;
        }
        if (!res.ok || !data?.ok) { setView({ status: "error", items: [] }); return; }
        setView({
          status: "ready",
          owner: data.owner,
          items: Array.isArray(data.items) ? data.items : [],
          single: data.item || undefined,
        });
      } catch {
        if (!cancelled) setView({ status: "error", items: [] });
      }
    })();
    return () => { cancelled = true; };
  }, [query]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt(ru ? "Скопируйте ссылку:" : "Copy the link:", window.location.href); }
  };

  const ownerName = view.owner?.name || "";
  // Открыли раздел из меню (без ?u= и ?p=) — это личная медиатека, а не просмотр чужой ссылки.
  if (query && !query.owner && !query.fallback) return <OfflineServicesClient mode="media" />;

  return (
    <PageShell
      title={view.single ? (view.single.name || kindLabel(view.single.kind, ru)) : ru ? "Свои аудио, видео и фото" : "Audio, video and photos"}
      intro={ru
        ? "Материалы из профиля HiMeet, открытые по ссылке. Слушайте, смотрите и пересылайте ссылку дальше."
        : "Materials from a HiMeet profile shared by link. Listen, watch and forward the link."}
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <Link href="/" className="underline">HiMeet</Link> › <Link href="/offline-services/" className="underline">{ru ? "Офлайн-сервисы" : "Offline services"}</Link> › <span>{ru ? "Свои аудио, видео и фото" : "My audio, video and photos"}</span>
      </nav>

      {(view.status === "idle" || view.status === "loading") && (
        <p className="text-sm opacity-70">{ru ? "Загружаем материал…" : "Loading…"}</p>
      )}

      {view.status === "notfound" && (
        <section className="card space-y-3">
          <p>{ru ? "Ссылка не найдена. Возможно, файл удалили или ссылка неверна." : "Link not found. The file may have been deleted or the link is wrong."}</p>
          <Link href="/offline-services/media/" className="underline">{ru ? "Открыть «Свои аудио, видео и фото»" : "Open My audio, video and photos"}</Link>
        </section>
      )}

      {view.status === "error" && (
        <section className="card space-y-3">
          <p>{ru ? "Не удалось открыть ссылку. Проверьте интернет и обновите страницу." : "Could not open the link. Check the internet and reload the page."}</p>
          <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#FFA05C] px-4 py-2 text-sm font-semibold text-[#071A3A]">
            {ru ? "Обновить" : "Reload"}
          </button>
        </section>
      )}

      {view.status === "ready" && (
        <div className="space-y-4">
          {view.owner && (
            <p className="text-sm opacity-80">
              {ru ? "Профиль:" : "Profile:"} <strong>{ownerName || `${view.owner.addr.slice(0, 6)}…${view.owner.addr.slice(-4)}`}</strong>
            </p>
          )}

          {view.single ? (
            <section className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold break-words">{view.single.name || `${kindLabel(view.single.kind, ru)} ${view.single.slot}`}</h2>
                <span className="text-xs opacity-70">{kindLabel(view.single.kind, ru)}{view.single.slot > 0 ? ` · ${ru ? "слот" : "slot"} ${view.single.slot}` : ""}</span>
              </div>
              <MediaBlock item={view.single} ru={ru} large />
              <div className="flex flex-wrap gap-2">
                <a href={mediaSrc(view.single)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E2DDD6] bg-white px-4 py-2 text-sm font-semibold text-[#071A3A]">
                  {ru ? "Открыть файл" : "Open file"}
                </a>
                <button type="button" onClick={copy} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#FFA05C] px-4 py-2 text-sm font-semibold text-[#071A3A]">
                  {copied ? (ru ? "Ссылка скопирована" : "Link copied") : ru ? "Скопировать ссылку" : "Copy link"}
                </button>
                <Link href="/offline-services/media/" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E2DDD6] bg-white px-4 py-2 text-sm font-semibold text-[#071A3A]">
                  {ru ? "Все материалы профилей" : "All profile materials"}
                </Link>
              </div>
            </section>
          ) : view.items.length === 0 ? (
            <p className="card">{ru ? "В этом профиле пока нет открытых аудио, видео или фото." : "This profile has no shared audio, video or photos yet."}</p>
          ) : (
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {view.items.map((item) => (
                <article key={item.id} className="card flex min-w-0 flex-col gap-2">
                  <Link href={`/offline-services/media/?u=${encodeURIComponent(item.owner)}&id=${encodeURIComponent(item.id)}`} className="break-words text-sm font-semibold underline">
                    {item.name || `${kindLabel(item.kind, ru)} ${item.slot}`}
                  </Link>
                  <MediaBlock item={item} ru={ru} />
                </article>
              ))}
            </section>
          )}
        </div>
      )}
    </PageShell>
  );
}
