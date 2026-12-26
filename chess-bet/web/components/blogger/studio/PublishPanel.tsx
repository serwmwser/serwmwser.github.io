"use client";
// Сборка ролика, скачивание и публикация: лента HiMeet, сообщество, «Услуги», личное сообщение или ссылка на файл; плюс шаринг в соцсети.
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { errText, useSocial } from "@/lib/social";
import { API_URL } from "@/lib/config";
import { uploadAudioBlob, uploadVideoBlob, AUDIO_MAX, VIDEO_MAX } from "@/lib/attach";
import { CPOST_MAX_TEXT, cpostError, saveCPost } from "@/lib/cposts";
import { MAIN_SLUG, communityUrl, listCommunities, myCommunities, type Community } from "@/lib/communities";
import { dmErr, dmSend } from "@/lib/dm";
import { parseServiceForm, saveService, type ServiceDraft, type ServiceForm } from "@/lib/services";
import { ROUTES, absoluteUrl, postUrl } from "@/lib/urls";
import { uploadImage } from "@/components/PostComposer";
import { exportAudio, exportError, exportProject, type ExportResult } from "./render";
import { fmtSize, fmtTime } from "./meta";
import { isAudioProject, type PublishedInfo, type VideoProject } from "./types";
import PublishTargets, { type TargetCommunity, type TargetDone, type TargetKind } from "./PublishTargets";
import SocialPublish from "./SocialPublish";

/** Черновик объявления для «Услуг» из описания ролика: дальше пользователь правит его в форме */
const serviceSeed = (p: VideoProject): ServiceForm => ({
  kind: "service",
  category: "Видео и аудио",
  title: p.title.trim().slice(0, 100),
  body: p.caption.trim().slice(0, 3000),
  price: "",
  deadlineHours: 24,
});

/** Текст ошибки публикации: коды сервера у каждого назначения свои */
const publishError = (e: unknown, target: TargetKind, ru: boolean, audioOnly: boolean, maxBytes: number): string => {
  const m = e instanceof Error ? e.message : "";
  if (m === "too_big") return ru ? `${audioOnly ? "Аудио больше" : "Ролик больше"} лимита ${fmtSize(maxBytes, true)}. Сократите длительность.` : `The ${audioOnly ? "audio is" : "video is"} above the ${fmtSize(maxBytes, false)} limit. Shorten it.`;
  if (m === "bad_audio") return ru ? "Сервер не принял аудиофайл. Пересоберите аудио." : "The server rejected the audio file. Render it again.";
  if (m === "bad_video") return ru ? "Сервер не принял видеофайл. Пересоберите ролик." : "The server rejected the video file. Render it again.";
  if (m === "auth") return ru ? "Сессия истекла — войдите в HiMeet заново." : "Your session expired — sign in to HiMeet again.";
  if (m === "network" || /^http_5\d\d$/.test(m)) return ru ? "Сервер HiMeet не ответил. Проверьте связь и попробуйте ещё раз." : "The HiMeet server did not answer. Check your connection and try again.";
  if (target === "dm") {
    if (m === "not_found") return ru ? "Ник не найден. Укажите имя из профиля HiMeet (например, bankir), без @." : "Nickname not found. Enter the name from the HiMeet profile (for example, bankir), without @.";
    return dmErr(e, ru);
  }
  if (target === "service") {
    if (m === "contacts_not_allowed") return ru ? "Сервер «Услуг» не пропускает ссылки, телефоны, e-mail и длинные числа в названии и описании. Уберите их — ссылка на файл добавится в объявление сама." : "The Services server rejects links, phone numbers, e-mail and long numbers in the title and description. Remove them — the file link is added automatically.";
    if (m === "fields") return ru ? "Заполните название (от 5 символов), описание (от 20 символов) и категорию." : "Fill in a title (5+ characters), a description (20+ characters) and a category.";
    if (m === "price") return ru ? "Цена должна быть числом больше нуля (в USDC) или пустой." : "The price must be a number above zero (in USDC) or empty.";
    if (m === "bad_url") return ru ? "Сервер «Услуг» не принял ссылку на файл — попробуйте вкладку «Ссылкой»." : "The Services server rejected the file link — try the \"As a link\" tab.";
    if (m === "bad_photos") return ru ? "Обложка не подошла серверу (нужен JPEG, PNG или WebP). Переснимите её или уберите." : "The server rejected the cover (JPEG, PNG or WebP needed). Retake it or remove it.";
    if (m === "forbidden") return ru ? "Сервер «Услуг» не принял вход: войдите в HiMeet заново (или аккаунт заблокирован)." : "The Services server rejected your sign-in: sign in to HiMeet again (or the account is blocked).";
    return errText(e, ru);
  }
  if (m === "forbidden") {
    return target === "community"
      ? (ru ? "Публиковать здесь могут только участники с действующим доступом. Выберите другое сообщество или общую ленту." : "Only members with active access can post here. Pick another community or the main feed.")
      : (ru ? "Сервер не принял публикацию в общую ленту. Чаще всего это значит, что сервер HiMeet ещё не обновлён, — попробуйте позже или вкладки «Сообщение» и «Ссылкой»." : "The server refused the post to the main feed. Most often the HiMeet server is not updated yet — try later or use the \"Message\" and \"As a link\" tabs.");
  }
  if (m === "empty") return ru ? "Добавьте описание или название — пост не может быть пустым." : "Add a description or a title — an empty post cannot be sent.";
  return cpostError(e, ru);
};

export default function PublishPanel({ project, onPublished }: { project: VideoProject; onPublished: (info: PublishedInfo) => void }) {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const audioOnly = isAudioProject(project);
  const mainName = ru ? "HiMeet — общая лента" : "HiMeet — main feed";
  const [target, setTarget] = useState<TargetKind>("feed");
  const [comms, setComms] = useState<TargetCommunity[]>([]);
  const [commsLoading, setCommsLoading] = useState(false);
  const [commsError, setCommsError] = useState(false);
  const [slug, setSlug] = useState("");
  const [service, setService] = useState<ServiceForm>(() => serviceSeed(project));
  const [dmTo, setDmTo] = useState("");
  const [dmText, setDmText] = useState("");
  const [done, setDone] = useState<TargetDone | null>(null);
  const [busy, setBusy] = useState<"" | "build" | "publish">("");
  const [progress, setProgress] = useState(0);
  const [built, setBuilt] = useState<{ res: ExportResult; forProject: VideoProject } | null>(null);
  const [uploaded, setUploaded] = useState<{ res: ExportResult; path: string; thumb: string } | null>(null);
  const [err, setErr] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const caption = project.caption.slice(0, CPOST_MAX_TEXT);
  const published = project.published;
  // аудио-проекту исходное видео не нужно: собираем его из дорожек вкладки «Звук»
  const canBuild = audioOnly ? project.audios.length > 0 : !!project.source;
  const maxBytes = audioOnly ? AUDIO_MAX : VIDEO_MAX;

  // сообщества для выбора: свои (можно публиковать) и остальные активные (видны серым, пока не вступишь)
  useEffect(() => {
    if (!token) { setComms([]); setCommsError(false); setCommsLoading(false); return; }
    let alive = true;
    setCommsLoading(true);
    setCommsError(false);
    void (async () => {
      const [mine, all] = await Promise.allSettled([myCommunities(token), listCommunities(token)]);
      if (!alive) return;
      if (mine.status === "rejected" && all.status === "rejected") { setComms([]); setCommsError(true); setCommsLoading(false); return; }
      const map = new Map<string, Community>();
      if (all.status === "fulfilled") for (const c of all.value) map.set(c.slug, c);
      if (mine.status === "fulfilled") for (const c of mine.value) map.set(c.slug, c);
      const list: TargetCommunity[] = [...map.values()]
        .filter((c) => c.slug !== MAIN_SLUG && !c.paused)
        .map((c) => ({ slug: c.slug, name: c.name, role: c.role || "", state: c.state || "", ok: c.state === "member" || !!c.role }))
        .sort((a, b) => Number(b.ok) - Number(a.ok) || a.name.localeCompare(b.name));
      setComms(list);
      setCommsLoading(false);
    })();
    return () => { alive = false; };
  }, [token]);

  // по умолчанию выбираем первое сообщество, где публиковать можно
  useEffect(() => {
    const free = comms.filter((c) => c.ok);
    if (free.length && !free.some((c) => c.slug === slug)) setSlug(free[0].slug);
  }, [comms, slug]);

  // ушли с панели (закрыли проект) — прерываем сборку
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  // собранный ролик годится, только пока проект не менялся (объект проекта заменяется при каждой правке)
  const res = built && built.forProject === project ? built.res : null;

  const build = async (): Promise<ExportResult | null> => {
    if (!project.source && !audioOnly) { setErr(ru ? "Сначала запишите или загрузите видео." : "Record or upload a video first."); return null; }
    setErr("");
    setBusy("build");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const r = await (audioOnly ? exportAudio : exportProject)(project, { onProgress: setProgress, signal: ac.signal, monitor: true });
      setBuilt({ res: r, forProject: project });
      setUploaded(null);
      return r;
    } catch (e) {
      setErr(exportError(e, ru));
      return null;
    } finally {
      abortRef.current = null;
      setBusy("");
    }
  };

  /** Загрузка файла (+ обложки) на сервер; тот же собранный файл повторно не загружаем */
  const ensureUpload = async (r: ExportResult, t: string): Promise<{ path: string; thumb: string }> => {
    if (uploaded && uploaded.res === r) return uploaded;
    const up = audioOnly ? await uploadAudioBlob(t, r.blob) : await uploadVideoBlob(t, r.blob);
    let thumb = "";
    if (project.cover && !audioOnly) {
      try { thumb = await uploadImage(t, new File([project.cover], "cover.jpg", { type: project.cover.type || "image/jpeg" })); }
      catch { thumb = ""; } // без обложки пост всё равно опубликуется
    }
    const u = { res: r, path: up.path, thumb };
    setUploaded(u);
    return u;
  };

  const download = (r: ExportResult) => {
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `himeet-${audioOnly ? "audio" : "short"}-${project.id.slice(0, 6)}.${r.ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const shareFile = async (r: ExportResult) => {
    const file = new File([r.blob], `himeet-${audioOnly ? "audio" : "short"}-${project.id.slice(0, 6)}.${r.ext}`, { type: r.mime || (audioOnly ? "audio/webm" : r.ext === "mp4" ? "video/mp4" : "video/webm") });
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
    toast(audioOnly ? (ru ? "Аудио скачано — загрузите его в приложении соцсети" : "Audio saved — upload it in the social app") : (ru ? "Ролик скачан — загрузите его в приложении соцсети" : "Video saved — upload it in the social app"), "ok");
  };

  const copyCaption = async () => {
    const text = caption || project.title || "";
    if (!text) { toast(ru ? "Сначала напишите описание" : "Write a description first", "err"); return; }
    try { await navigator.clipboard.writeText(text); toast(ru ? "Описание скопировано" : "Description copied", "ok"); }
    catch { toast(ru ? "Браузер не дал скопировать — выделите текст вручную" : "The browser blocked copying — select the text manually", "err"); }
  };

  const publish = async () => {
    if (!token) { setErr(ru ? "Войдите в HiMeet, чтобы публиковать." : "Sign in to HiMeet to publish."); return; }
    let dest: TargetCommunity | null = null;
    if (target === "community") {
      dest = comms.find((c) => c.slug === slug && c.ok) || null;
      if (!dest) { setErr(ru ? "Выберите сообщество, в котором вы состоите, — или опубликуйте в общую ленту HiMeet." : "Pick a community you are a member of — or publish to the main HiMeet feed."); return; }
    }
    let draft: ServiceDraft | null = null;
    if (target === "service") {
      draft = parseServiceForm(service);
      if (!draft) { setErr(ru ? "Для «Услуг» заполните название (от 5 символов), описание (от 20 символов) и категорию; цена — пусто или число больше нуля." : "For Services fill in a title (5+ characters), a description (20+ characters) and a category; the price is empty or a number above zero."); return; }
    }
    const to = dmTo.trim().replace(/^@/, "");
    if (target === "dm" && !to) { setErr(ru ? "Укажите ник получателя в HiMeet — например, bankir." : "Enter the recipient's HiMeet nickname — for example, bankir."); return; }
    setErr("");
    setDone(null);
    let r = res;
    if (!r) { r = await build(); if (!r) return; }
    if (r.blob.size > maxBytes) {
      setErr(ru ? `${audioOnly ? "Аудио получилось" : "Ролик получился"} ${fmtSize(r.blob.size, true)} — это больше лимита ${fmtSize(maxBytes, true)}. Сократите длительность.` : `The ${audioOnly ? "audio" : "video"} is ${fmtSize(r.blob.size, false)}, above the ${fmtSize(maxBytes, false)} limit. Shorten it.`);
      return;
    }
    setBusy("publish");
    try {
      const u = await ensureUpload(r, token);
      const fileUrl = `${API_URL}${u.path}`;
      const text = caption.trim() || project.title.trim() || (ru ? "Мой новый ролик в HiMeet" : "My new video on HiMeet");
      if (target === "feed" || target === "community") {
        const toSlug = target === "feed" ? MAIN_SLUG : dest!.slug;
        const name = target === "feed" ? mainName : dest!.name;
        const post = await saveCPost(token, { community: toSlug, text: caption.trim(), photos: [], video: u.path, link: "", thumb: u.thumb || undefined });
        onPublished({ community: toSlug, communityName: name, postId: post.id, video: u.path, at: Date.now() });
        toast(audioOnly ? (ru ? "Аудио опубликовано" : "Audio published") : (ru ? "Ролик опубликован" : "Video published"), "ok");
        setDone({ kind: target, title: `${ru ? "Опубликовано" : "Published"}: ${name}`, url: absoluteUrl(postUrl(post.id)), community: toSlug });
      } else if (target === "service" && draft) {
        const saved = await saveService(token, { ...draft, photos: u.thumb ? [u.thumb] : undefined, videoUrl: fileUrl });
        toast(ru ? "Объявление опубликовано в «Услугах»" : "The listing is published in Services", "ok");
        setDone({ kind: "service", title: ru ? "Объявление опубликовано в «Услугах»" : "Listing published in Services", url: absoluteUrl(`${ROUTES.services}?id=${saved.id}`), note: ru ? "Покупатели оплачивают заказ в USDC через сделку HiMeet, переписка — там же." : "Buyers pay in USDC through a HiMeet deal; the chat is there too." });
      } else if (target === "dm") {
        const head = (dmText.trim() || text).slice(0, Math.max(0, 900 - fileUrl.length - 1));
        await dmSend(token, to, `${head ? `${head}\n` : ""}${fileUrl}`.slice(0, 1000));
        toast(ru ? "Сообщение отправлено" : "Message sent", "ok");
        setDone({ kind: "dm", title: ru ? `Сообщение отправлено: ${to}` : `Message sent to ${to}`, url: fileUrl, note: ru ? "Переписка — в разделе «Сообщения» HiMeet." : "The chat is in HiMeet Messages." });
      } else {
        toast(ru ? "Ссылка на файл готова" : "File link is ready", "ok");
        setDone({ kind: "link", title: audioOnly ? (ru ? "Ссылка на аудио готова" : "Audio link is ready") : (ru ? "Ссылка на ролик готова" : "Video link is ready"), url: fileUrl, note: ru ? "Ссылка ведёт прямо на файл в хранилище HiMeet." : "The link points straight to the file in HiMeet storage." });
      }
    } catch (e) {
      setErr(publishError(e, target, ru, audioOnly, maxBytes));
    } finally { setBusy(""); }
  };

  const shareText = (caption.trim() || project.title || (ru ? "Мой новый ролик в HiMeet" : "My new video on HiMeet")).slice(0, 400);
  const oldShareUrl = communityUrl(published?.community || MAIN_SLUG);
  const oldTg = `https://t.me/share/url?url=${encodeURIComponent(oldShareUrl)}&text=${encodeURIComponent(shareText)}`;
  const oldVk = `https://vk.com/share.php?url=${encodeURIComponent(oldShareUrl)}&title=${encodeURIComponent(shareText)}`;

  const status = useMemo(() => {
    if (busy === "build") return `${ru ? (audioOnly ? "Собираем аудио" : "Собираем ролик") : audioOnly ? "Rendering audio" : "Rendering video"} · ${Math.round(progress * 100)}%`;
    if (busy === "publish") return audioOnly ? (ru ? "Загружаем аудио в HiMeet…" : "Uploading the audio to HiMeet…") : (ru ? "Загружаем ролик в HiMeet…" : "Uploading the video to HiMeet…");
    return "";
  }, [busy, progress, ru, audioOnly]);

  return (
    <div className="space-y-4">
      <p className="text-sm opacity-70">
        {audioOnly
          ? (ru ? "Аудио собирается прямо в браузере: дорожки вкладки «Звук» сводятся в один файл. Сборка идёт в реальном времени, поэтому не переключайте вкладку, пока идёт процесс." : "Audio is rendered right in your browser: the tracks from the Audio tab are mixed into one file. Rendering runs in real time, so keep this tab in front until it finishes.")
          : (ru ? "Ролик собирается прямо в браузере: то же, что вы видите в превью, плюс озвучка. Сборка идёт в реальном времени, поэтому не переключайте вкладку, пока идёт процесс." : "The video is rendered right in your browser: what you see in the preview plus the voiceover. Rendering runs in real time, so keep this tab in front until it finishes.")}
      </p>

      <div className="rounded-2xl border p-4">
        <div className="flex flex-wrap items-center gap-2">
          {busy === "build" ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-ghost">{ru ? "Отменить сборку" : "Cancel render"}</button>
          ) : (
            <button type="button" onClick={() => { void build(); }} disabled={!canBuild || busy !== ""} className="btn btn-primary">
              {res ? (ru ? "↻ Пересобрать" : "↻ Render again") : audioOnly ? (ru ? "🎵 Собрать аудио" : "🎵 Render audio") : (ru ? "🎬 Собрать ролик" : "🎬 Render video")}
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
            <span className="font-semibold">{audioOnly ? (ru ? "Аудио готово:" : "Audio is ready:") : (ru ? "Ролик готов:" : "Video is ready:")}</span>{" "}
            <span className="tabular-nums">{fmtTime(res.duration)} · {res.ext.toUpperCase()} · {fmtSize(res.blob.size, ru)}</span>
            {res.blob.size > maxBytes && <span className="mt-1 block text-red-600 dark:text-red-400">{ru ? `Больше лимита публикации (${fmtSize(maxBytes, true)}): скачать можно, опубликовать — нет. Сократите длительность.` : `Above the publishing limit (${fmtSize(maxBytes, false)}): you can download it but not publish it. Shorten it.`}</span>}
          </p>
        )}
        {err && <p role="alert" className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      </div>

      <PublishTargets
        signedIn={!!token}
        audioOnly={audioOnly}
        target={target}
        onTarget={(t) => { setTarget(t); setErr(""); setDone(null); }}
        communities={comms}
        communitiesLoading={commsLoading}
        communitiesError={commsError}
        slug={slug}
        onSlug={setSlug}
        service={service}
        onService={(patch) => setService((s) => ({ ...s, ...patch }))}
        dmTo={dmTo}
        onDmTo={setDmTo}
        dmText={dmText}
        onDmText={setDmText}
        canPublish={canBuild}
        busy={busy}
        published={!!published}
        done={done}
        err={err}
        onPublish={() => { void publish(); }}
      />

      {published && !done && (
        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm">
          <p className="font-semibold">{ru ? "Опубликовано ранее" : "Published earlier"}: {published.communityName}</p>
          <p className="mt-1 text-xs opacity-70">{new Date(published.at).toLocaleString()}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={absoluteUrl(postUrl(published.postId))} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Открыть пост" : "Open post"}</a>
            <a href={communityUrl(published.community)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Открыть сообщество" : "Open community"}</a>
            <a href={oldTg} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">Telegram</a>
            <a href={oldVk} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">ВКонтакте</a>
          </div>
        </div>
      )}

      {/* автопубликация в соцсети работает с видео; аудио-проект публикуется в HiMeet и скачивается файлом */}
      {!audioOnly && <SocialPublish project={project} />}
    </div>
  );
}
