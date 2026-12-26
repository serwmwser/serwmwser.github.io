"use client";
// Автопубликация ролика из студии: YouTube (16:9) и Shorts, TikTok, Instagram, VK, Telegram, MAX, X, Pinterest (9:16).
// Ролик нужного формата собирается в браузере, загружается в медиахранилище HiMeet, а на площадки его отправляет сервер.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import { uploadVideoBlob } from "@/lib/attach";
import {
  cancelPublishJob, getPublishJobs, getPublishStatus, publishNow, schedulePublish,
  type PublishJob, type PublishRunResult, type PublishStatus, type PublishTargetId,
} from "@/lib/socialpublish";
import { exportError, exportProject } from "./render";
import { fmtSize } from "./meta";
import type { VideoProject } from "./types";

type AspectKey = "portrait" | "landscape";
const MAX_UPLOAD = 40 * 1024 * 1024;
const keyOf = (aspect: "9:16" | "16:9"): AspectKey => (aspect === "16:9" ? "landscape" : "portrait");

export default function SocialPublish({ project }: { project: VideoProject }) {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const [status, setStatus] = useState<PublishStatus | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [picked, setPicked] = useState<PublishTargetId[]>([]);
  const [title, setTitle] = useState(project.title);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "render" | "publish" | "schedule">("");
  const [progress, setProgress] = useState(0);
  const [rendering, setRendering] = useState("");
  const [uploaded, setUploaded] = useState<{ forProject: VideoProject; videos: Partial<Record<AspectKey, string>> } | null>(null);
  const [result, setResult] = useState<PublishRunResult | null>(null);
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const [when, setWhen] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const initedRef = useRef(false);
  const projectRef = useRef(project);
  projectRef.current = project;

  useEffect(() => { setTitle((t) => (t === "" || t === projectRef.current.title ? project.title : t)); }, [project.title]);
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const refreshJobs = useCallback(() => {
    if (!token) return;
    getPublishJobs(token).then(setJobs).catch(() => undefined);
  }, [token]);

  const load = useCallback(async () => {
    if (!token) { setStatus(null); return; }
    try {
      const s = await getPublishStatus(token);
      setStatus(s);
      setLoadErr("");
      if (!initedRef.current) {
        initedRef.current = true;
        const connected = new Set(s.platforms.filter((p) => p.connected && p.configured).map((p) => p.id));
        setPicked(s.targets.filter((t) => connected.has(t.platform)).map((t) => t.id));
      }
      refreshJobs();
    } catch (e) {
      setLoadErr((e as Error).message || (ru ? "Не удалось получить список площадок" : "Could not load platforms"));
    }
  }, [token, ru, refreshJobs]);

  useEffect(() => { void load(); }, [load]);

  const targets = status?.targets ?? [];
  const connected = useMemo(() => new Set((status?.platforms ?? []).filter((p) => p.connected && p.configured).map((p) => p.id)), [status]);
  const chosen = useMemo(() => targets.filter((t) => picked.includes(t.id) && connected.has(t.platform)), [targets, picked, connected]);
  const hasPortrait = chosen.some((t) => t.aspect === "9:16");
  const hasLandscape = chosen.some((t) => t.aspect === "16:9");
  const videosReady = uploaded?.forProject === project;
  const stale = (videosReady && ((hasPortrait && !uploaded?.videos.portrait) || (hasLandscape && !uploaded?.videos.landscape)));

  const toggle = (id: PublishTargetId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // Собрать ролик в нужных форматах и загрузить на сервер; повторный вызов докачивает только недостающий формат.
  const prepare = async (need: ("9:16" | "16:9")[]): Promise<Partial<Record<AspectKey, string>> | null> => {
    const pr = projectRef.current;
    if (!pr.source) { setErr(ru ? "Сначала запишите или загрузите видео в студии." : "Record or upload a video in the studio first."); return null; }
    if (!token) { setErr(ru ? "Войдите в HiMeet, чтобы публиковать." : "Sign in to HiMeet to publish."); return null; }
    const have: Partial<Record<AspectKey, string>> = uploaded?.forProject === pr ? { ...uploaded.videos } : {};
    const missing = need.filter((a) => !have[keyOf(a)]);
    if (!missing.length) return have;
    setErr("");
    setBusy("render");
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      for (const a of missing) {
        setRendering(a); setProgress(0);
        const r = await exportProject(pr, { aspect: a, signal: ac.signal, onProgress: setProgress, monitor: false });
        if (r.blob.size > MAX_UPLOAD) {
          setErr(ru ? `Ролик ${a} получился ${fmtSize(r.blob.size, true)} — больше лимита ${fmtSize(MAX_UPLOAD, true)}. Сократите длительность.` : `The ${a} video is ${fmtSize(r.blob.size, false)}, above the ${fmtSize(MAX_UPLOAD, false)} limit. Shorten it.`);
          return null;
        }
        const up = await uploadVideoBlob(token, r.blob);
        have[keyOf(a)] = up.path;
        setUploaded({ forProject: pr, videos: { ...have } });
      }
      return have;
    } catch (e) {
      setErr(exportError(e, ru));
      return null;
    } finally {
      abortRef.current = null; setRendering(""); setProgress(0); setBusy("");
    }
  };

  const needAspects = (): ("9:16" | "16:9")[] => {
    const out: ("9:16" | "16:9")[] = [];
    if (chosen.some((t) => t.aspect === "9:16")) out.push("9:16");
    if (chosen.some((t) => t.aspect === "16:9")) out.push("16:9");
    return out;
  };

  const requestFor = (videos: Partial<Record<AspectKey, string>>) => {
    const v: { portrait?: string; landscape?: string } = {};
    for (const a of needAspects()) { const k = keyOf(a); if (videos[k]) v[k] = videos[k]; }
    return {
      targets: chosen.map((t) => t.id),
      videos: v,
      title: (title.trim() || project.title.trim()).slice(0, 100) || (ru ? "Новый ролик" : "New video"),
      caption: project.caption,
      link: project.link.trim() || undefined,
    };
  };

  const doPublish = async () => {
    if (!token) return;
    if (!chosen.length) { setErr(ru ? "Выберите хотя бы одну подключённую площадку." : "Pick at least one connected platform."); return; }
    setResult(null);
    const videos = await prepare(needAspects());
    if (!videos) return;
    setBusy("publish");
    try {
      const r = await publishNow(token, requestFor(videos));
      setResult(r);
      const okCount = r.results.filter((x) => x.ok).length;
      toast(okCount === r.results.length ? (ru ? `Опубликовано на все площадки: ${okCount}` : `Published to all: ${okCount}`) : (ru ? `Опубликовано ${okCount} из ${r.results.length}` : `Published ${okCount} of ${r.results.length}`), okCount ? "ok" : "err");
    } catch (e) {
      setErr((e as Error).message || (ru ? "Не удалось опубликовать" : "Publishing failed"));
    } finally { setBusy(""); }
  };

  const doSchedule = async () => {
    if (!token) return;
    if (!chosen.length) { setErr(ru ? "Выберите хотя бы одну подключённую площадку." : "Pick at least one connected platform."); return; }
    const at = when ? new Date(when).getTime() : NaN;
    if (!Number.isFinite(at) || at < Date.now() + 60_000) { setErr(ru ? "Выберите время в будущем (не раньше чем через минуту)." : "Pick a future time (at least a minute ahead)."); return; }
    const videos = await prepare(needAspects());
    if (!videos) return;
    setBusy("schedule");
    try {
      const r = await schedulePublish(token, { ...requestFor(videos), at });
      toast(ru ? `Запланировано на ${new Date(r.at).toLocaleString()}` : `Scheduled for ${new Date(r.at).toLocaleString()}`, "ok");
      setWhen("");
      refreshJobs();
    } catch (e) {
      setErr((e as Error).message || (ru ? "Не удалось запланировать" : "Scheduling failed"));
    } finally { setBusy(""); }
  };

  // StarMaker не открывает API загрузки: собираем ролик 9:16 в браузере и отдаём файл для загрузки в приложении.
  const hasStarMaker = (status?.platforms ?? []).some((p) => p.id === "starmaker" && p.kind === "manual");
  const doStarMaker = async () => {
    const pr = projectRef.current;
    if (!pr.source) { setErr(ru ? "Сначала запишите или загрузите видео в студии." : "Record or upload a video in the studio first."); return; }
    setErr("");
    setBusy("render"); setRendering("9:16"); setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const r = await exportProject(pr, { aspect: "9:16", signal: ac.signal, onProgress: setProgress, monitor: false });
      const url = URL.createObjectURL(r.blob);
      const a = document.createElement("a");
      a.href = url; a.download = `himeet-starmaker-${pr.id.slice(0, 6)}.${r.ext}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      toast(ru ? "Файл для StarMaker сохранён" : "StarMaker file saved", "ok");
      window.open("https://www.starmakerstudios.com/", "_blank", "noopener,noreferrer");
    } catch (e) {
      setErr(exportError(e, ru));
    } finally { abortRef.current = null; setRendering(""); setProgress(0); setBusy(""); }
  };

  const cancelJob = async (id: string) => {
    if (!token) return;
    try { await cancelPublishJob(token, id); refreshJobs(); }
    catch (e) { toast((e as Error).message, "err"); }
  };

  const statusText = busy === "render" ? (rendering === "16:9" ? (ru ? "Собираем ролик 16:9" : "Rendering 16:9") : ru ? "Собираем ролик 9:16" : "Rendering 9:16") + ` · ${Math.round(progress * 100)}%`
    : busy === "publish" ? (ru ? "Публикуем на площадки…" : "Publishing…")
      : busy === "schedule" ? (ru ? "Планируем публикацию…" : "Scheduling…") : "";
  const pending = jobs.filter((j) => j.status === "pending");

  return (
    <div className="rounded-2xl border p-4">
      <h3 className="text-base font-bold">{ru ? "Автопубликация в соцсети" : "Auto-posting to social networks"}</h3>
      {!token ? (
        <p className="mt-2 text-sm opacity-70">{ru ? "Войдите в HiMeet — и здесь появится выбор площадок. Подключаются площадки во вкладке «Аккаунты»." : "Sign in to HiMeet to choose platforms here. Platforms are connected in the Accounts tab."}</p>
      ) : loadErr ? (
        <p role="alert" className="mt-2 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-sm">{loadErr}</p>
      ) : !status ? (
        <div className="mt-3 h-24 animate-pulse rounded-xl border bg-violet-500/5" role="status" aria-label={ru ? "Загрузка площадок" : "Loading platforms"} />
      ) : (
        <>
          <p className="mt-1 text-sm opacity-70">
            {ru ? "Ролик сам соберётся в нужном формате: 9:16 для Shorts, Reels и TikTok, 16:9 для YouTube. Сборка идёт в реальном времени — не переключайте вкладку." : "The clip is rendered in the right shape: 9:16 for Shorts, Reels and TikTok, 16:9 for YouTube. Rendering runs in real time — keep this tab in front."}
          </p>

          {connected.size === 0 ? (
            <p className="mt-3 rounded-xl border bg-violet-500/5 p-3 text-sm">
              {ru ? "Пока не подключено ни одной площадки." : "No platform is connected yet."}{" "}
              <a href={hrefForAppRoute("blogger-accounts")} className="font-semibold underline">{ru ? "Подключить в «Аккаунтах»" : "Connect in Accounts"}</a>
            </p>
          ) : (
            <fieldset className="mt-3">
              <legend className="text-sm font-semibold">{ru ? "Куда публиковать" : "Where to publish"}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {targets.filter((t) => t.platform !== "starmaker").map((t) => {
                  const on = connected.has(t.platform);
                  const platform = status.platforms.find((p) => p.id === t.platform);
                  return (
                    <label key={t.id} className={"flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm " + (on ? "cursor-pointer" : "opacity-45")}>
                      <input type="checkbox" disabled={!on || busy !== ""} checked={picked.includes(t.id) && on} onChange={() => toggle(t.id)} className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
                      <span className="shrink-0 rounded-md bg-slate-500/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">{t.aspect}</span>
                      {!on && <span className="sr-only">{platform?.connected ? (ru ? "не настроено" : "not configured") : (ru ? "не подключено" : "not connected")}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {connected.size > 0 && (
            <>
              <label className="mt-3 block text-sm font-semibold">{ru ? "Заголовок (для YouTube и других площадок)" : "Title (for YouTube and others)"}
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} disabled={busy !== ""} placeholder={project.title || (ru ? "Название ролика" : "Video title")} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-2.5 font-normal" />
              </label>
              <p className="mt-1 text-xs opacity-65">{ru ? "Описание и ссылка берутся из студии." : "The description and link are taken from the studio."}</p>
              {stale && busy === "" && (
                <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">{ru ? "Проект изменился после сборки — перед публикацией ролик будет пересобран." : "The project changed after rendering — the clip will be rendered again before publishing."}</p>
              )}
              {videosReady && !stale && busy === "" && (
                <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{ru ? "Ролик для соцсетей собран и загружен — можно публиковать." : "The social clip is rendered and uploaded — ready to publish."}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void doPublish()} disabled={busy !== "" || !chosen.length} className="btn btn-primary">{busy === "publish" ? (ru ? "Публикуем…" : "Publishing…") : (ru ? "🚀 Опубликовать сейчас" : "🚀 Publish now")}</button>
                {busy === "render" && <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-ghost">{ru ? "Отменить" : "Cancel"}</button>}
              </div>

              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-sm font-semibold">{ru ? "Или запланировать на" : "Or schedule for"}
                  <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} disabled={busy !== ""} className="mt-1 block rounded-xl border bg-transparent px-3 py-2.5 font-normal" />
                </label>
                <button type="button" onClick={() => void doSchedule()} disabled={busy !== "" || !chosen.length || !when} className="btn btn-ghost">{busy === "schedule" ? (ru ? "Планируем…" : "Scheduling…") : (ru ? "🕒 Запланировать" : "🕒 Schedule")}</button>
              </div>
            </>
          )}

          {statusText && (
            <div className="mt-3" role="status">
              <p className="text-sm font-semibold tabular-nums">{statusText}</p>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10" aria-hidden="true">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#2fce8c] transition-[width] duration-200" style={{ width: busy === "render" ? `${Math.round(progress * 100)}%` : "100%" }} />
              </div>
            </div>
          )}
          {err && <p role="alert" className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}

          {result && (
            <ul className="mt-3 space-y-2" aria-label={ru ? "Результаты публикации" : "Publishing results"}>
              {result.results.map((r) => (
                <li key={r.target} className={"rounded-xl border p-3 text-sm " + (r.ok ? "border-emerald-400/40 bg-emerald-500/10" : "border-red-400/40 bg-red-500/10")}>
                  <span className="font-semibold">{targets.find((t) => t.id === r.target)?.title || r.target}: {r.ok ? (ru ? "опубликовано" : "published") : (ru ? "ошибка" : "failed")}</span>
                  {r.ok && r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="ml-2 break-all underline">{ru ? "открыть" : "open"}</a>}
                  {!r.ok && <span className="mt-0.5 block break-words opacity-80">{r.message || r.error}</span>}
                </li>
              ))}
            </ul>
          )}

          {hasStarMaker && (
            <div className="mt-4 rounded-xl border bg-violet-500/5 p-3">
              <h4 className="text-sm font-bold">{ru ? "★ StarMaker: песни и онлайн-выступления" : "★ StarMaker: songs and live performances"}</h4>
              <p className="mt-1 text-xs leading-relaxed opacity-75">
                {ru ? "StarMaker не принимает загрузку через API. Студия соберёт ролик 9:16 в браузере и сохранит его файлом — загрузите файл в приложении StarMaker. Песню или голосовое сообщение создайте во вкладке «Музыка и сообщения» и скачайте там же." : "StarMaker does not accept uploads via an API. The studio renders a 9:16 clip in your browser and saves it as a file — upload it in the StarMaker app. Songs and voice messages are made in the Music & messages tab and downloaded there."}
              </p>
              <button type="button" onClick={() => void doStarMaker()} disabled={busy !== "" || !project.source} className="btn btn-ghost mt-2">
                {busy === "render" && rendering === "9:16" ? (ru ? "Готовим ролик…" : "Rendering…") : (ru ? "★ Подготовить для StarMaker" : "★ Prepare for StarMaker")}
              </button>
            </div>
          )}

          {pending.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-bold">{ru ? "Запланированные публикации" : "Scheduled posts"}</h4>
              <ul className="mt-2 space-y-2">
                {pending.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
                    <span className="min-w-0 flex-1 break-words"><span className="font-semibold tabular-nums">{new Date(j.at).toLocaleString()}</span> · {j.title || (ru ? "без названия" : "untitled")} · {j.targets.join(", ")}</span>
                    <button type="button" onClick={() => void cancelJob(j.id)} className="rounded-lg border px-2 py-1 text-xs font-semibold">{ru ? "Отменить" : "Cancel"}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
