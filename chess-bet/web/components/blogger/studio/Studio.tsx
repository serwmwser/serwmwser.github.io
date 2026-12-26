"use client";
// Мини-студия блогера: ролик до 1 минуты, 15 минут или 3 часов либо аудио (песня, подкаст, голосовое сообщение) до 3 часов:
// запись/загрузка, монтаж (склейка отрезков, титры, картинки, звуковые дорожки, ссылки, обложка), сборка на устройстве и публикация. Черновики лежат в IndexedDB браузера.
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import Recorder from "./Recorder";
import Preview, { type PreviewHandle } from "./Preview";
import PublishPanel from "./PublishPanel";
import AiPanel from "./AiPanel";
import { AudiosPanel, CaptionPanel, ClipsPanel, CoverPanel, FramePanel, ImagesPanel, LinksPanel, SourcePanel, TextsPanel } from "./EditPanels";
import { LIMITS, clipLength, isAudioProject, limitOf, newProject, withSource, type ProjectKind, type ProjectLimit, type SourceVideo, type VideoProject } from "./types";
import { fmtTime, isVideoFile, loadVideoMeta } from "./meta";
import { listProjects, removeProject, saveProject, storageError } from "./db";

const TABS = [
  { id: "source", t: "Исходник", icon: "🎥" },
  { id: "trim", t: "Отрезки", icon: "✂" },
  { id: "frame", t: "Кадр", icon: "▭" },
  { id: "texts", t: "Титры", icon: "Aa" },
  { id: "images", t: "Картинки", icon: "🖼" },
  { id: "voice", t: "Звук", icon: "🎙" },
  { id: "links", t: "Ссылки", icon: "🔗" },
  { id: "cover", t: "Обложка", icon: "📸" },
  { id: "caption", t: "Описание", icon: "📝" },
  { id: "ai", t: "ИИ", icon: "✨" },
  { id: "schedule", t: "Расписание", icon: "🗓" },
  { id: "publish", t: "Публикация", icon: "🚀" },
] as const;
type TabId = (typeof TABS)[number]["id"];
// у аудио-проекта нет видео-дорожки: остаются звук, описание, ИИ, расписание и публикация
const AUDIO_TABS: readonly TabId[] = ["voice", "caption", "ai", "schedule", "publish"];

const limitLabel = (l: ProjectLimit, ru: boolean) =>
  l === 60 ? (ru ? "до 1 минуты" : "up to 1 min") : l === 900 ? (ru ? "до 15 минут" : "up to 15 min") : (ru ? "до 3 часов" : "up to 3 hours");

const openDate = (ms: number, ru: boolean) =>
  new Date(ms).toLocaleDateString(ru ? "ru-RU" : "en-GB", { day: "numeric", month: "short" });

const projectLabel = (p: VideoProject, ru: boolean) =>
  p.title.trim() || (ru ? "Без названия" : "Untitled");

function projectMeta(p: VideoProject, ru: boolean) {
  const bits = [openDate(p.updatedAt, ru)];
  if (p.source || isAudioProject(p)) bits.push(fmtTime(clipLength(p)));
  if (p.kind === "audio") bits.push(ru ? "аудио" : "audio");
  else bits.push(p.aspect);
  return bits.join(" · ");
}

export default function Studio() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";

  const [projects, setProjects] = useState<VideoProject[] | null>(null);
  const [project, setProject] = useState<VideoProject | null>(null);
  const [tab, setTab] = useState<TabId>("source");
  const [recording, setRecording] = useState(false);
  const [srcBusy, setSrcBusy] = useState(false);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");
  const [armed, setArmed] = useState("");
  const [newKind, setNewKind] = useState<ProjectKind>("video");
  const [newLimit, setNewLimit] = useState<ProjectLimit>(60);
  const previewRef = useRef<PreviewHandle | null>(null);
  const curRef = useRef<VideoProject | null>(null);
  curRef.current = project;

  // список черновиков из IndexedDB
  useEffect(() => {
    let dead = false;
    listProjects()
      .then((l) => { if (!dead) setProjects([...l].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))); })
      .catch((e) => { if (!dead) { setProjects([]); setErr(storageError(e, ru)); } });
    return () => { dead = true; };
  }, [ru]);

  // автосохранение черновика (с задержкой, чтобы не писать на диск на каждый сдвиг ползунка)
  useEffect(() => {
    if (!project) return;
    setSaved("saving");
    const id = window.setTimeout(async () => {
      try {
        await saveProject(project);
        setSaved("saved");
        setErr("");
        setProjects((l) => (l ? [project, ...l.filter((p) => p.id !== project.id)] : l));
      } catch (e) {
        setSaved("error");
        setErr(storageError(e, ru));
      }
    }, 500);
    return () => clearTimeout(id);
  }, [project, ru]);

  // уход со страницы не должен терять последние правки
  useEffect(() => () => {
    const p = curRef.current;
    if (p) void saveProject(p).catch(() => undefined);
  }, []);

  const flushSave = useCallback(async () => {
    const p = curRef.current;
    if (p) { try { await saveProject(p); } catch { /* покажем при следующей попытке */ } }
  }, []);

  const patch = useCallback((p: Partial<VideoProject>) => {
    setProject((cur) => (cur ? { ...cur, ...p, updatedAt: Date.now() } : cur));
  }, []);

  const openProject = async (p: VideoProject) => {
    await flushSave();
    setArmed("");
    setProject(p);
    setTab(p.source ? "trim" : "source");
  };

  const leave = async () => {
    await flushSave();
    setArmed("");
    setProject(null);
    setTab("source");
  };

  const createNew = (startRecording = false, init: { kind?: ProjectKind; limit?: ProjectLimit } = {}) => {
    const kind = init.kind ?? newKind;
    setArmed("");
    setErr("");
    setProject(newProject(Date.now(), { kind, limit: init.limit ?? newLimit }));
    setTab(kind === "audio" ? "voice" : "source");
    if (startRecording && kind === "video") setRecording(true);
  };

  const deleteProject = async (id: string) => {
    if (armed !== id) { setArmed(id); return; }
    setArmed("");
    try {
      await removeProject(id);
      setProjects((l) => (l ? l.filter((p) => p.id !== id) : l));
      if (curRef.current?.id === id) setProject(null);
    } catch {
      toast(ru ? "Не удалось удалить черновик." : "Could not delete the draft.", "err");
    }
  };

  /** Принять готовое видео (файл с диска или запись с камеры) как исходник проекта */
  const acceptSource = async (file: Blob, name: string, known?: { duration: number; width: number; height: number }) => {
    if (!curRef.current) return;
    setSrcBusy(true);
    try {
      const meta = known ?? (await loadVideoMeta(file));
      if (!(meta.duration > 0)) throw new Error("bad_video");
      const src: SourceVideo = { blob: file, name, duration: meta.duration, width: meta.width, height: meta.height };
      setProject((p) => (p ? withSource(p, src) : p));
      setTab("trim");
      toast(ru ? "Видео добавлено — выберите отрезки на таймлайне." : "Video added — pick segments on the timeline.", "ok");
    } catch {
      toast(ru ? "Не удалось прочитать видео. Попробуйте MP4 (H.264) или WebM." : "Could not read the video. Try MP4 (H.264) or WebM.", "err");
    } finally {
      setSrcBusy(false);
    }
  };

  const onSourceFile = (f: File) => {
    if (!isVideoFile(f)) { toast(ru ? "Нужен видеофайл: MP4, WebM или MOV." : "Pick a video file: MP4, WebM or MOV.", "err"); return; }
    void acceptSource(f, f.name || (ru ? "видео" : "video"));
  };

  const onRecorded = (blob: Blob, meta: { duration: number; width: number; height: number }) => {
    setRecording(false);
    const ext = /mp4/i.test(blob.type) ? "mp4" : "webm";
    const mime = blob.type || "video/webm";
    const file = new File([blob], `${ru ? "запись-с-камеры" : "camera-recording"}.${ext}`, { type: mime });
    void acceptSource(file, file.name, meta);
  };

  const clearSource = () => {
    const ok = typeof window === "undefined" || window.confirm(ru ? "Убрать исходник? Отрезки, титры, картинки, ссылки и звуковые дорожки сбросятся." : "Remove the source? Segments, text, stickers, links and audio tracks will reset.");
    if (!ok) return;
    previewRef.current?.seek(0);
    patch({ source: null, clips: [], texts: [], images: [], links: [], audios: [], scheduledAt: null });
    setTab("source");
  };

  const onCoverCapture = async () => {
    const b = previewRef.current ? await previewRef.current.capture() : null;
    if (!b) { toast(ru ? "Кадр ещё не готов — дождитесь загрузки превью." : "The frame is not ready yet — wait for the preview to load.", "err"); return; }
    patch({ cover: b });
    toast(ru ? "Обложка взята из кадра превью." : "Cover taken from the preview frame.", "ok");
  };

  const onCoverFile = (f: File) => {
    if (!(f.type || "").startsWith("image/")) { toast(ru ? "Нужна картинка: JPG, PNG или WebP." : "Pick an image: JPG, PNG or WebP.", "err"); return; }
    patch({ cover: f });
    toast(ru ? "Обложка загружена." : "Cover uploaded.", "ok");
  };

  const statusLine =
    saved === "saving" ? (ru ? "Сохраняем черновик…" : "Saving draft…")
      : saved === "saved" ? (ru ? "Черновик сохранён в этом браузере" : "Draft saved in this browser")
        : saved === "error" ? (ru ? "Черновик не сохранён" : "Draft not saved")
          : "";

  if (!project) {
    const list = projects ?? [];
    return (
      <div className="space-y-4">
        {err && <p role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm">{err}</p>}
        {recording && (
          <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4">
            <Recorder ru={ru} max={newLimit} onCancel={() => setRecording(false)} onDone={onRecordedToNew} />
          </div>
        )}
        <div className="rounded-2xl border p-5 sm:p-6">
          <h3 className="text-lg font-extrabold sm:text-xl">{ru ? "Блогер-студия" : "Blogger Studio"}</h3>
          <p className="mt-2 max-w-2xl text-sm opacity-75">
            {ru
              ? "Создайте ролик до 1 минуты, до 15 минут или до 3 часов — либо песню, подкаст или голосовое сообщение до 3 часов. Добавьте титры, картинки и озвучку, соберите файл на своём устройстве и опубликуйте его. Черновики хранятся только в этом браузере."
              : "Create a video of up to 1 minute, 15 minutes or 3 hours — or a song, podcast or voice message of up to 3 hours. Add text, stickers and audio tracks, render the file on your device and publish it. Drafts are stored in this browser only."}
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={ru ? "Что создаём" : "What to create"}>
            {(["video", "audio"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={newKind === k} onClick={() => setNewKind(k)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${newKind === k ? "bg-emerald-500 text-white" : "bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"}`}>
                {k === "video" ? (ru ? "🎬 Видео" : "🎬 Video") : (ru ? "🎵 Музыка и сообщения" : "🎵 Music and messages")}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={ru ? "Длительность" : "Duration"}>
            {LIMITS.map((l) => (
              <button key={l} type="button" aria-pressed={newLimit === l} onClick={() => setNewLimit(l)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${newLimit === l ? "bg-sky-500 text-white" : "bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"}`}>
                {limitLabel(l, ru)}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {newKind === "video" && (
              <button type="button" onClick={() => createNew(true, { kind: "video", limit: newLimit })} className="btn btn-primary">🎥 {ru ? "Записать с камеры" : "Record with camera"}</button>
            )}
            <button type="button" onClick={() => createNew(false, { kind: newKind, limit: newLimit })} className="btn btn-ghost">
              ＋ {newKind === "audio" ? (ru ? "Создать аудио" : "Create audio") : (ru ? "Создать видео из файла" : "Create video from a file")}
            </button>
          </div>
        </div>
        <div>
          <h4 className="mb-2 text-sm font-bold opacity-75">{ru ? "Мои черновики" : "My drafts"}</h4>
          {projects === null ? (
            <p className="text-sm opacity-60" role="status">{ru ? "Загружаем черновики…" : "Loading drafts…"}</p>
          ) : list.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-5 text-sm opacity-70">{ru ? "Черновиков пока нет. Начните с записи с камеры или загрузите готовое видео." : "No drafts yet. Start by recording with the camera or upload a ready video."}</p>
          ) : (
            <ul className="space-y-2">
              {list.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-2xl border p-2">
                  <button type="button" onClick={() => void openProject(p)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left hover:bg-black/5 dark:hover:bg-white/5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-black/10 text-lg">{p.kind === "audio" ? "🎵" : p.source ? "🎬" : "📄"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{projectLabel(p, ru)}</span>
                      <span className="block text-xs tabular-nums opacity-65">{projectMeta(p, ru)}</span>
                    </span>
                    {p.published && <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{ru ? "Опубликован" : "Published"}</span>}
                  </button>
                  <button type="button" onClick={() => void deleteProject(p.id)} className={`btn px-3 py-2 text-xs ${armed === p.id ? "btn-danger" : "btn-ghost"}`} aria-label={ru ? "Удалить черновик" : "Delete draft"}>
                    {armed === p.id ? (ru ? "Точно удалить?" : "Delete for sure?") : "✕"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {recording && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4">
          <Recorder ru={ru} max={limitOf(project)} onCancel={() => setRecording(false)} onDone={onRecorded} />
        </div>
      )}
      {err && <p role="alert" className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm">{err}</p>}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border p-3">
        <button type="button" onClick={() => void leave()} className="btn btn-ghost px-3 py-2 text-xs">← {ru ? "Проекты" : "Projects"}</button>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold sm:text-lg">{projectLabel(project, ru)}</h3>
          <p className="text-xs opacity-65" role="status">{statusLine}</p>
        </div>
        {project.kind === "video" && (
          <button type="button" onClick={() => createNew(true, { kind: "video", limit: project.limit })} className="btn btn-primary px-3 py-2 text-xs">🎥 {ru ? "Записать" : "Record"}</button>
        )}
        <button type="button" onClick={() => createNew(false, { kind: project.kind, limit: project.limit })} className="btn btn-ghost px-3 py-2 text-xs">＋ {ru ? "Новый" : "New"}</button>
        <button type="button" onClick={() => void deleteProject(project.id)} className={`btn px-3 py-2 text-xs ${armed === project.id ? "btn-danger" : "btn-ghost"}`}>
          {armed === project.id ? (ru ? "Точно удалить?" : "Delete for sure?") : "✕"}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <div className="min-w-0 space-y-3 lg:sticky lg:top-4 lg:self-start">
          <Preview project={project} ru={ru} handleRef={previewRef} />
          <p className="text-center text-xs opacity-60">
            {project.kind === "audio"
              ? (ru ? `Аудио ${fmtTime(clipLength(project))} · ${limitLabel(limitOf(project), ru)}` : `Audio ${fmtTime(clipLength(project))} · ${limitLabel(limitOf(project), ru)}`)
              : project.source
                ? (ru ? `Ролик ${fmtTime(clipLength(project))} · ${limitLabel(limitOf(project), ru)} · кадр ${project.aspect}` : `Clip ${fmtTime(clipLength(project))} · ${limitLabel(limitOf(project), ru)} · frame ${project.aspect}`)
                : (ru ? `Пока нет исходника · ${limitLabel(limitOf(project), ru)}` : `No source yet · ${limitLabel(limitOf(project), ru)}`)}
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <div role="tablist" aria-label={ru ? "Разделы монтажа" : "Editing tabs"} className="flex flex-wrap gap-1.5">
            {(isAudioProject(project) ? TABS.filter((t) => AUDIO_TABS.includes(t.id)) : TABS).map((t) => (
              <button key={t.id} type="button" role="tab" id={`studio-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="studio-panel"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${tab === t.id ? "bg-emerald-500 text-white" : "bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"}`}>
                <span aria-hidden="true" className="mr-1">{t.icon}</span>{ru ? t.t : ({ Исходник: "Source", Отрезки: "Clips", Кадр: "Frame", Титры: "Text", Картинки: "Images", Звук: "Audio", Ссылки: "Links", Расписание: "Schedule", Обложка: "Cover", Описание: "Caption", ИИ: "AI", Публикация: "Publish" } as Record<string, string>)[t.t]}
              </button>
            ))}
          </div>
          <div id="studio-panel" role="tabpanel" aria-labelledby={`studio-tab-${tab}`} className="rounded-2xl border p-4">
            {tab === "source" && (
              <>
                <SourcePanel project={project} ru={ru} loading={srcBusy} onRecord={() => setRecording(true)} onFile={onSourceFile} />
                {project.source && (
                  <div className="mt-3">
                    <button type="button" onClick={clearSource} className="btn btn-ghost px-3 py-2 text-xs">✕ {ru ? "Убрать исходник" : "Remove source"}</button>
                  </div>
                )}
              </>
            )}
            {tab === "trim" && <ClipsPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "frame" && <FramePanel project={project} ru={ru} onPatch={patch} />}
            {tab === "texts" && <TextsPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "images" && <ImagesPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "voice" && <AudiosPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "links" && <LinksPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "schedule" && (
              <>
                <CaptionPanel project={project} ru={ru} onPatch={patch} scheduleOnly />
                <p className="mt-3 text-xs opacity-65">{ru ? "Дата публикации запоминается в черновике и в панели «Публикация»: ролик встанет в расписание сообщества, когда вы нажмёте «Опубликовать». Напомним о нём в «Еженедельнике»." : "The publish date is saved in the draft and used by the Publish panel: the video is scheduled in the community when you press Publish. It shows in the Weekly planner."}</p>
              </>
            )}
            {tab === "cover" && <CoverPanel project={project} ru={ru} busy={false} onCapture={() => void onCoverCapture()} onFile={onCoverFile} onClear={() => patch({ cover: null })} />}
            {tab === "caption" && <CaptionPanel project={project} ru={ru} onPatch={patch} />}
            {tab === "ai" && <AiPanel project={project} onPatch={patch} />}
            {tab === "publish" && (
              <PublishPanel project={project} onPublished={(info) => {
                patch({ published: info });
                toast(ru ? "Ролик опубликован в сообществе HiMeet." : "The video is published to the HiMeet community.", "ok");
              }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // Запись с камеры со стартового экрана: создаём новый проект и сразу кладём запись в него
  function onRecordedToNew(blob: Blob, meta: { duration: number; width: number; height: number }) {
    setRecording(false);
    const ext = /mp4/i.test(blob.type) ? "mp4" : "webm";
    const file = new File([blob], `${ru ? "запись-с-камеры" : "camera-recording"}.${ext}`, { type: blob.type || "video/webm" });
    setSrcBusy(true);
    void loadVideoMeta(file).then((m) => {
      const good = meta.duration > 0 ? meta : m;
      if (!(good.duration > 0)) throw new Error("bad_video");
      const src: SourceVideo = { blob: file, name: file.name, duration: good.duration, width: good.width, height: good.height };
      setProject(withSource(newProject(), src));
      setTab("trim");
      toast(ru ? "Видео добавлено — выберите отрезки на таймлайне." : "Video added — pick segments on the timeline.", "ok");
    }).catch(() => {
      toast(ru ? "Не удалось прочитать запись." : "Could not read the recording.", "err");
    }).finally(() => setSrcBusy(false));
  }
}
