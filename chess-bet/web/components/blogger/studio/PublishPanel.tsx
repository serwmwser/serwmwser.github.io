"use client";
// Сборка ролика, скачивание, публикация в сообщество HiMeet и шаринг в соцсети.
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { uploadVideoBlob, VIDEO_MAX } from "@/lib/attach";
import { CPOST_MAX_TEXT, cpostError, saveCPost } from "@/lib/cposts";
import { MAIN_SLUG, communityUrl, myCommunities } from "@/lib/communities";
import { uploadImage } from "@/components/PostComposer";
import { exportError, exportProject, type ExportResult } from "./render";
import { fmtSize, fmtTime } from "./meta";
import { clipLength, type PublishedInfo, type VideoProject } from "./types";

export default function PublishPanel({ project, onPublished }: { project: VideoProject; onPublished: (info: PublishedInfo) => void }) {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const mainName = ru ? "HiMeet — общая лента" : "HiMeet — main feed";
  const [comms, setComms] = useState<{ slug: string; name: string }[]>([{ slug: MAIN_SLUG, name: mainName }]);
  const [slug, setSlug] = useState(MAIN_SLUG);
  const [busy, setBusy] = useState<"" | "build" | "publish">("");
  const [progress, setProgress] = useState(0);
  const [built, setBuilt] = useState<{ res: ExportResult; forProject: VideoProject } | null>(null);
  const [err, setErr] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const total = clipLength(project);
  const caption = project.caption.slice(0, CPOST_MAX_TEXT);
  const published = project.published;

  useEffect(() => {
    if (!token) return;
    let alive = true;
    myCommunities(token).then((items) => {
      if (!alive) return;
      const mine = items.filter((c) => c.state === "member" || c.role).map((c) => ({ slug: c.slug, name: c.name }));
      setComms([{ slug: MAIN_SLUG, name: mainName }, ...mine.filter((c) => c.slug !== MAIN_SLUG)]);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [token, mainName]);

  // ушли с панели (закрыли проект) — прерываем сборку
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  // собранный ролик годится, только пока проект не менялся (объект проекта заменяется при каждой правке)
  const res = built && built.forProject === project ? built.res : null;

  const build = async (): Promise<ExportResult | null> => {
    if (!project.source) { setErr(ru ? "Сначала запишите или загрузите видео." : "Record or upload a video first."); return null; }
    setErr("");
    setBusy("build");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const r = await exportProject(project, { onProgress: setProgress, signal: ac.signal, monitor: true });
      setBuilt({ res: r, forProject: project });
      return r;
    } catch (e) {
      setErr(exportError(e, ru));
      return null;
    } finally {
      abortRef.current = null;
      setBusy("");
    }
  };

  const download = (r: ExportResult) => {
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `himeet-short-${project.id.slice(0, 6)}.${r.ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const shareFile = async (r: ExportResult) => {
    const file = new File([r.blob], `himeet-short-${project.id.slice(0, 6)}.${r.ext}`, { type: r.mime || (r.ext === "mp4" ? "video/mp4" : "video/webm") });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: project.title || "HiMeet", text: caption });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
      }
    }
    download(r);
    toast(ru ? "Ролик скачан — загрузите его в приложении соцсети" : "Video saved — upload it in the social app", "ok");
  };

  const copyCaption = async () => {
    const text = caption || project.title || "";
    if (!text) { toast(ru ? "Сначала напишите описание" : "Write a description first", "err"); return; }
    try { await navigator.clipboard.writeText(text); toast(ru ? "Описание скопировано" : "Description copied", "ok"); }
    catch { toast(ru ? "Браузер не дал скопировать — выделите текст вручную" : "The browser blocked copying — select the text manually", "err"); }
  };

  const publish = async () => {
    if (!token) { setErr(ru ? "Войдите в HiMeet, чтобы публиковать." : "Sign in to HiMeet to publish."); return; }
    setErr("");
    let r = res;
    if (!r) { r = await build(); if (!r) return; }
    if (r.blob.size > VIDEO_MAX) {
      setErr(ru ? `Ролик получился ${fmtSize(r.blob.size, true)} — это больше лимита ${fmtSize(VIDEO_MAX, true)}. Сократите длительность.` : `The video is ${fmtSize(r.blob.size, false)}, above the ${fmtSize(VIDEO_MAX, false)} limit. Shorten it.`);
      return;
    }
    setBusy("publish");
    try {
      const up = await uploadVideoBlob(token, r.blob);
      let thumb = "";
      if (project.cover) {
        try { thumb = await uploadImage(token, new File([project.cover], "cover.jpg", { type: project.cover.type || "image/jpeg" })); }
        catch { thumb = ""; } // без обложки пост всё равно опубликуется
      }
      const post = await saveCPost(token, { community: slug, text: caption.trim(), photos: [], video: up.path, link: "", thumb: thumb || undefined });
      const name = comms.find((c) => c.slug === slug)?.name || slug;
      onPublished({ community: slug, communityName: name, postId: post.id, video: up.path, at: Date.now() });
      toast(ru ? "Ролик опубликован" : "Video published", "ok");
    } catch (e) {
      const m = (e as Error)?.message || "";
      setErr(
        m === "too_big" ? (ru ? `Ролик больше лимита ${fmtSize(VIDEO_MAX, true)}. Сократите длительность.` : `The video is above the ${fmtSize(VIDEO_MAX, false)} limit. Shorten it.`)
          : m === "bad_video" ? (ru ? "Сервер не принял видеофайл. Пересоберите ролик." : "The server rejected the video file. Render it again.")
            : m === "empty" ? (ru ? "Добавьте описание или название — пост не может быть пустым." : "Add a description or title — an empty post cannot be sent.")
              : cpostError(e, ru),
      );
    } finally { setBusy(""); }
  };

  const shareUrl = communityUrl(published?.community || slug);
  const shareText = (caption.trim() || project.title || (ru ? "Мой новый ролик в HiMeet" : "My new video on HiMeet")).slice(0, 400);
  const tgShare = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const vkShare = `https://vk.com/share.php?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareText)}`;

  const status = useMemo(() => {
    if (busy === "build") return `${ru ? "Собираем ролик" : "Rendering video"} · ${Math.round(progress * 100)}%`;
    if (busy === "publish") return ru ? "Загружаем ролик в HiMeet…" : "Uploading the video to HiMeet…";
    return "";
  }, [busy, progress, ru]);

  return (
    <div className="space-y-4">
      <p className="text-sm opacity-70">
        {ru
          ? "Ролик собирается прямо в браузере: то же, что вы видите в превью, плюс озвучка. Сборка идёт в реальном времени, поэтому не переключайте вкладку, пока идёт процесс."
          : "The video is rendered right in your browser: what you see in the preview plus the voiceover. Rendering runs in real time, so keep this tab in front until it finishes."}
      </p>

      <div className="rounded-2xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          {busy === "build" ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-ghost">{ru ? "Отменить сборку" : "Cancel render"}</button>
          ) : (
            <button type="button" onClick={() => { void build(); }} disabled={!project.source || busy !== ""} className="btn btn-primary">
              {res ? (ru ? "↻ Пересобрать" : "↻ Render again") : (ru ? "🎬 Собрать ролик" : "🎬 Render video")}
            </button>
          )}
          <button type="button" onClick={() => res && download(res)} disabled={!res || busy !== ""} className="btn btn-ghost">{ru ? "⬇ Скачать файл" : "⬇ Download file"}</button>
          <button type="button" onClick={() => res && void shareFile(res)} disabled={!res || busy !== ""} className="btn btn-ghost">{ru ? "Отправить в приложение…" : "Share to app…"}</button>
          <button type="button" onClick={() => void copyCaption()} disabled={busy !== ""} className="btn btn-ghost">{ru ? "Скопировать описание" : "Copy description"}</button>
        </div>

        {status && (
          <div className="mt-3" role="status">
            <p className="text-sm font-semibold tabular-nums">{status}</p>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10" aria-hidden="true">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#2fce8c] transition-[width] duration-200" style={{ width: busy === "publish" ? "100%" : `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}

        {res && (
          <p className="mt-3 text-sm">
            <span className="font-semibold">{ru ? "Ролик готов:" : "Video is ready:"}</span>{" "}
            <span className="tabular-nums">{fmtTime(res.duration)} · {res.ext.toUpperCase()} · {fmtSize(res.blob.size, ru)}</span>
            {res.blob.size > VIDEO_MAX && <span className="mt-1 block text-red-600 dark:text-red-400">{ru ? `Больше лимита публикации (${fmtSize(VIDEO_MAX, true)}): скачать можно, опубликовать — нет. Сократите длительность.` : `Above the publishing limit (${fmtSize(VIDEO_MAX, false)}): you can download it but not publish it. Shorten it.`}</span>}
          </p>
        )}
        {err && <p role="alert" className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      </div>

      <div className="rounded-2xl border p-4">
        <h3 className="text-base font-bold">{ru ? "Публикация в HiMeet" : "Publish to HiMeet"}</h3>
        <label className="mt-3 block text-sm font-semibold">
          {ru ? "Куда публиковать" : "Where to publish"}
          <select value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy !== ""} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal">
            {comms.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <p className="mt-2 text-xs opacity-65">
          {ru
            ? "Ролик появится постом в ленте выбранного сообщества (в общей ленте HiMeet публиковать может любой вошедший). В закрытые сообщества — только если вы их участник."
            : "The video appears as a post in the chosen community feed (any signed-in user can post to the main HiMeet feed). In closed communities — only if you are a member."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void publish()} disabled={busy !== "" || !project.source} className="btn btn-primary">
            {published ? (ru ? "Опубликовать ещё раз" : "Publish again") : (ru ? "Опубликовать в HiMeet" : "Publish to HiMeet")}
          </button>
          {published && <span className="text-xs opacity-70">{ru ? "Повторная публикация создаст новый пост." : "Publishing again creates a new post."}</span>}
        </div>

        {published && (
          <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm">
            <p className="font-semibold">{ru ? "Опубликовано" : "Published"}: {published.communityName}</p>
            <p className="mt-1 text-xs opacity-70">{new Date(published.at).toLocaleString()}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={communityUrl(published.community)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Открыть сообщество" : "Open community"}</a>
              <a href={tgShare} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">Telegram</a>
              <a href={vkShare} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">ВКонтакте</a>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border p-4">
        <h3 className="text-base font-bold">{ru ? "YouTube, TikTok, Instagram, VK" : "YouTube, TikTok, Instagram, VK"}</h3>
        <p className="mt-1 text-sm opacity-70">
          {ru
            ? "Автопубликация в эти площадки пока не подключена. Скачайте готовый ролик, скопируйте описание и загрузите в приложение или студию платформы. Ролик уже в нужном формате (9:16 для Shorts, Reels и TikTok, 16:9 для YouTube)."
            : "Auto-posting to these platforms is not connected yet. Download the finished video, copy the description and upload it in the platform's app or studio. The video is already in the right shape (9:16 for Shorts, Reels and TikTok, 16:9 for YouTube)."}
        </p>
        {res && !published && (
          <p className="mt-2 text-xs opacity-60">{ru ? "Ссылка для шаринга появится после публикации в HiMeet." : "The share link appears after publishing to HiMeet."}</p>
        )}
      </div>
    </div>
  );
}
