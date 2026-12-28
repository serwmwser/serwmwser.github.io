"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConnectButton } from "thirdweb/react";
import { clearNativeDiaryAlarms, isNativeDiaryApp, requestNativeDiaryAlarmAuthorization, syncNativeDiaryAlarms } from "@/lib/diaryNativeAlarms";
import { API_URL, chain, client } from "@/lib/config";
import { emailWallets } from "@/components/Header";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import StickerPicker from "@/components/diary/StickerPicker";
import TranslatableText from "@/components/TranslatableText";
import { ENTRY_STICKERS_KEY, SPHERE_STICKERS_KEY, loadStickerMap, normalizeSphereStickers, saveStickerMap, stickersForSphere } from "@/lib/diary/stickers";
import ru from "@/lib/diary/i18n/ru.json";
import en from "@/lib/diary/i18n/en.json";
import {
  DIARY_SYNC_EVENT, applyDiaryPending, diaryPendingOps, flushDiaryQueue, isNetworkError, isOfflineNow,
  queueCategories, queueEntryDelete, queueEntryPatch, queueEntrySave, queueSettings, readDiaryCache,
  resolveDiaryId, writeDiaryCache, type OfflineEntry,
} from "@/lib/diary/offline";

type Category = { key: string; title: string; icon: string; color: string; privacy: string; enabled: number };
type Tag = { id: string; name: string; color: string };
type Entry = {
  id: string; type: "note" | "task" | "event"; title: string; body_md: string;
  category_key: string; due_at: number | null; start_at: number | null; end_at: number | null;
  status: string; pinned: number; archived: number; updated_at: number; deleted_at?: number; tags?: Tag[]; attachments?: Attachment[];
};
type EntryVersion = { id: string; title: string; created_at: number };
type DiaryTool = { id: string; type: "timer" | "alarm"; label: string; fire_at?: number | null; duration_ms?: number | null; time_of_day?: string | null; repeat_daily?: number; tz?: string; next_fire_at?: number | null; enabled: number };
type DiaryAssistantTask = { title: string; due_at: number | null };
type DiaryAssistantMessage = { role: "user" | "assistant"; content: string };
type PomodoroSession = { id: string; mode: "focus" | "short_break" | "long_break"; status: "running" | "paused"; planned_seconds: number; elapsed_seconds: number; current_started_at: number | null; started_at: number; remaining_seconds?: number };
type Attachment = { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: number; url: string };
type View = "day" | "month" | "week" | "list";
type DiaryTab = "today" | "notes" | "calendar" | "voice" | "clock" | "settings";
type DiarySettings = { ui_lang: string; tz: string; week_start: number; clock_format: "12h" | "24h"; quiet_hours_json: string };
type SpeechResultItem = { transcript: string };
type SpeechResult = { isFinal: boolean; 0: SpeechResultItem };
type SpeechResultEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
type SpeechRecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type Dictionary = typeof ru;
const dictionaries: Record<"ru" | "en", Dictionary> = { ru, en };
const emoji: Record<string, string> = {
  health: "❤️", sport: "🏃", medicine: "💊", travel: "✈️", leisure: "🌴", finance: "💰",
  gifts: "🎁", investments: "📈", work: "💼", hobby: "🎨", holidays: "🎉", misc: "📌",
};

const defaultDiaryCategories: Category[] = [
  { key: "health", title: "Health", icon: "heart", color: "#35D07F", privacy: "sensitive", enabled: 1 },
  { key: "sport", title: "Sport", icon: "dumbbell", color: "#FF6B3D", privacy: "normal", enabled: 1 },
  { key: "medicine", title: "Medicine", icon: "pill", color: "#38BDF8", privacy: "sensitive", enabled: 1 },
  { key: "travel", title: "Travel", icon: "plane", color: "#22E3FF", privacy: "normal", enabled: 1 },
  { key: "leisure", title: "Leisure", icon: "palm", color: "#A78BFA", privacy: "normal", enabled: 1 },
  { key: "finance", title: "Finance", icon: "coins", color: "#8CFF5A", privacy: "sensitive", enabled: 1 },
  { key: "gifts", title: "Gifts", icon: "gift", color: "#FF3D9A", privacy: "normal", enabled: 1 },
  { key: "investments", title: "Investments", icon: "chart", color: "#FFB020", privacy: "sensitive", enabled: 1 },
  { key: "work", title: "Work", icon: "briefcase", color: "#6C4BFF", privacy: "normal", enabled: 1 },
  { key: "hobby", title: "Hobby", icon: "palette", color: "#F472B6", privacy: "normal", enabled: 1 },
  { key: "holidays", title: "Holidays", icon: "confetti", color: "#FF4D5E", privacy: "normal", enabled: 1 },
  { key: "misc", title: "Miscellaneous", icon: "inbox", color: "#94A3C9", privacy: "normal", enabled: 1 },
];

const MELODY_STORAGE_KEY = "himeet-diary-melody";
const TOOL_MELODY_STORAGE_KEY = "himeet-diary-tool-melodies";
const SOUND_STORAGE_KEY = "himeet-diary-sound-enabled";
const ALARM_RING_DURATION_MS = 90_000;
const MELODY_OPTIONS = [
  { id: "classic", ru: "Классика", en: "Classic" },
  { id: "dawn", ru: "Рассвет", en: "Dawn" },
  { id: "soft", ru: "Мягкая", en: "Soft" },
  { id: "bell", ru: "Колокольчик", en: "Bell" },
  { id: "pulse", ru: "Импульс", en: "Pulse" },
  { id: "signal", ru: "Громкий сигнал", en: "Loud signal" },
] as const;
type MelodyId = (typeof MELODY_OPTIONS)[number]["id"];
const MELODY_PATTERNS: Record<MelodyId, { wave: OscillatorType; gain: number; notes: [number, number, number][] }> = {
  classic: { wave: "sine", gain: 0.55, notes: [[880, 0, 0.14], [660, 0.19, 0.14], [880, 0.38, 0.14], [660, 0.57, 0.26]] },
  dawn: { wave: "sine", gain: 0.5, notes: [[523.25, 0, 0.18], [659.25, 0.2, 0.18], [783.99, 0.4, 0.18], [1046.5, 0.6, 0.36], [1318.51, 0.85, 0.4]] },
  soft: { wave: "triangle", gain: 0.5, notes: [[392, 0, 0.28], [493.88, 0.26, 0.28], [587.33, 0.52, 0.28], [783.99, 0.78, 0.42]] },
  bell: { wave: "sine", gain: 0.5, notes: [[1046.5, 0, 0.45], [1318.51, 0.22, 0.45], [1567.98, 0.44, 0.55], [1046.5, 0.82, 0.9]] },
  pulse: { wave: "square", gain: 0.35, notes: [[740, 0, 0.09], [740, 0.16, 0.09], [880, 0.32, 0.09], [988, 0.48, 0.09], [1175, 0.64, 0.24]] },
  signal: { wave: "sawtooth", gain: 0.32, notes: [[660, 0, 0.16], [880, 0.18, 0.16], [660, 0.36, 0.16], [880, 0.54, 0.3]] },
};
function isMelodyId(value: unknown): value is MelodyId {
  return typeof value === "string" && MELODY_OPTIONS.some(option => option.id === value);
}
function melodyLabel(id: MelodyId, isRu: boolean) {
  const option = MELODY_OPTIONS.find(item => item.id === id) || MELODY_OPTIONS[0];
  return isRu ? option.ru : option.en;
}
function melodyCycleMs(id: MelodyId) {
  const pattern = MELODY_PATTERNS[id] || MELODY_PATTERNS.classic;
  const length = Math.max(...pattern.notes.map(([, offset, duration]) => offset + duration));
  return Math.max(900, Math.round((length + 0.35) * 1000));
}
function playMelody(context: AudioContext, melodyId: MelodyId, destination: AudioNode = context.destination) {
  const pattern = MELODY_PATTERNS[melodyId] || MELODY_PATTERNS.classic;
  const base = context.currentTime + 0.02;
  for (const [frequency, offset, duration] of pattern.notes) {
    const start = base + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = pattern.wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(pattern.gain, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }
}

function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
function inputDate(value: number | null) {
  if (!value) return "";
  const d = new Date(value - new Date(value).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
function timestamp(value: string) {
  if (!value) return null;
  const n = new Date(value).getTime();
  return Number.isFinite(n) ? n : null;
}
function monthDays(date: Date, weekStart = 1) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const offset = (first.getDay() - weekStart + 7) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}
function weekDays(date: Date, weekStart = 1) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() - weekStart + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}
function when(entry: Entry) { return entry.start_at || entry.due_at || null; }
function safeTimezone(value: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return value; }
  catch { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
}
function nextAlarmTimestamp(time: string, tz: string, now: number) {
  const [hour, minute] = time.split(":").map(Number);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: safeTimezone(tz), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(now));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  let day = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
  for (let attempt = 0; attempt < 2; attempt++) {
    const target = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute);
    const localParts = new Intl.DateTimeFormat("en-US", { timeZone: safeTimezone(tz), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(target));
    const local = Object.fromEntries(localParts.map(part => [part.type, part.value]));
    const represented = Date.UTC(Number(local.year), Number(local.month) - 1, Number(local.day), Number(local.hour), Number(local.minute));
    const result = target - (represented - target);
    if (result > now) return result;
    day = new Date(day.getTime() + 86400000);
  }
  return Date.now() + 60000;
}
type DiaryTemplate = { id: string; label: string; category: string; type: "note" | "task" | "event"; titleKey: string; bodyKey: string };
const diaryTemplates: DiaryTemplate[] = [
  { id: "my-day", label: "templateMyDay", category: "misc", type: "note", titleKey: "templateMyDayTitle", bodyKey: "templateMyDayBody" },
  { id: "workout", label: "templateWorkout", category: "sport", type: "task", titleKey: "templateWorkoutTitle", bodyKey: "templateWorkoutBody" },
  { id: "shopping", label: "templateShopping", category: "misc", type: "task", titleKey: "templateShoppingTitle", bodyKey: "templateShoppingBody" },
  { id: "trip", label: "templateTrip", category: "travel", type: "event", titleKey: "templateTripTitle", bodyKey: "templateTripBody" },
  { id: "work-week", label: "templateWorkWeek", category: "work", type: "note", titleKey: "templateWorkWeekTitle", bodyKey: "templateWorkWeekBody" },
  { id: "expenses", label: "templateExpenses", category: "finance", type: "note", titleKey: "templateExpensesTitle", bodyKey: "templateExpensesBody" },
  { id: "medicine", label: "templateMedicine", category: "medicine", type: "note", titleKey: "templateMedicineTitle", bodyKey: "templateMedicineBody" },
  { id: "birthday", label: "templateBirthday", category: "holidays", type: "event", titleKey: "templateBirthdayTitle", bodyKey: "templateBirthdayBody" },
];

export default function DiaryClient({ embedded = false }: { embedded?: boolean } = {}) {
  const { lang } = useApp();
  const { addr, token, signIn, signedIn, busy: authBusy } = useSocial();
  const isRu = lang === "ru";
  const t = isRu ? dictionaries.ru : dictionaries.en;
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeTab, setActiveTab] = useState<DiaryTab>("today");
  const [settings, setSettings] = useState<DiarySettings>({ ui_lang: "en", tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", week_start: 1, clock_format: "24h", quiet_hours_json: "{}" });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [tools, setTools] = useState<DiaryTool[]>([]);
  const [toolsLoadedForToken, setToolsLoadedForToken] = useState("");
  const [pomodoroMode, setPomodoroMode] = useState<"focus" | "short_break" | "long_break">("focus");
  const [pomodoroActive, setPomodoroActive] = useState<PomodoroSession | null>(null);
  const [pomodoroTodayFocus, setPomodoroTodayFocus] = useState(0);
  const [pomodoroNow, setPomodoroNow] = useState(Date.now());
  const [pomodoroBusy, setPomodoroBusy] = useState(false);
  const pomodoroAutoCompleteRef = useRef("");
  const [pomodoroRecent, setPomodoroRecent] = useState<{id:string;mode:string;status:string;planned_seconds:number;elapsed_seconds:number;started_at:number;ended_at:number|null}[]>([]);
  const [timerLabel, setTimerLabel] = useState("");
  const [timerMinutes, setTimerMinutes] = useState("5");
  const [alarmLabel, setAlarmLabel] = useState("");
  const [alarmTime, setAlarmTime] = useState("07:00");
  const [alarmRepeats, setAlarmRepeats] = useState(true);
  const [selectedMelody, setSelectedMelody] = useState<MelodyId>("classic");
  const [timerMelody, setTimerMelody] = useState<MelodyId>("classic");
  const [alarmMelody, setAlarmMelody] = useState<MelodyId>("classic");
  const [toolMelodies, setToolMelodies] = useState<Record<string, MelodyId>>({});
  const selectedMelodyRef = useRef<MelodyId>("classic");
  const toolMelodiesRef = useRef<Record<string, MelodyId>>({});
  const [clockNow, setClockNow] = useState(Date.now());
  const [toolAlert, setToolAlert] = useState("");
  const firedToolsRef = useRef<Record<string, number>>({});
  const alarmNextRef = useRef<Record<string, number>>({});
  const audioContextRef = useRef<AudioContext | null>(null);
  const ringSessionRef = useRef<{ timerId: number; autoStopId: number; bus: GainNode } | null>(null);
  const [ringing, setRinging] = useState(false);
  const alertedTagsRef = useRef<Record<string, true>>({});
  const nativeAlarmSyncSignatureRef = useRef("");
  const nativePomodoroDueAtRef = useRef<{ id: string; dueAt: number; remaining: number; elapsed: number; observedAt: number } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundStatus, setSoundStatus] = useState("");
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceAiConsent, setVoiceAiConsent] = useState(false);
  const [voiceAiLoading, setVoiceAiLoading] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [voiceAiReply, setVoiceAiReply] = useState("");
  const [voiceAiHistory, setVoiceAiHistory] = useState<DiaryAssistantMessage[]>([]);
  const [voiceAiNote, setVoiceAiNote] = useState("");
  const [voiceAiTasks, setVoiceAiTasks] = useState<DiaryAssistantTask[]>([]);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatus, setPushStatus] = useState("");
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [trashEntries, setTrashEntries] = useState<Entry[]>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [trashLoading, setTrashLoading] = useState(false);
  const [tags, setTags] = useState<Tag[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("misc");
  const [kind, setKind] = useState<"note" | "task" | "event">("note");
  const [date, setDate] = useState("");
  const [editing, setEditing] = useState("");
  const [view, setView] = useState<View>("month");
  const [period, setPeriod] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [dayOpen, setDayOpen] = useState(false);
  const [showEmptyHours, setShowEmptyHours] = useState(false);
  const [dayComposerOpen, setDayComposerOpen] = useState(false);
  const [dayHour, setDayHour] = useState(9);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [pendingSync, setPendingSync] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSphereSettings, setShowSphereSettings] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [historyEntry, setHistoryEntry] = useState<Entry | null>(null);
  const [versions, setVersions] = useState<EntryVersion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [savedAttachments, setSavedAttachments] = useState<Attachment[]>([]);
  const [saveVoiceAudio, setSaveVoiceAudio] = useState(true);
  const [saveVoiceTranscript, setSaveVoiceTranscript] = useState(true);
  const transcriptBufferRef = useRef("");
  const captureTranscriptRef = useRef(false);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [entryStickers, setEntryStickers] = useState<Record<string, string>>({});
  const [sphereStickers, setSphereStickers] = useState<Record<string, string>>({});
  const [stickerDraft, setStickerDraft] = useState("");
  const [spherePickerOpen, setSpherePickerOpen] = useState(false);

  useEffect(() => {
    setEntryStickers(loadStickerMap(ENTRY_STICKERS_KEY));
    const storedSphereStickers = loadStickerMap(SPHERE_STICKERS_KEY);
    const normalized = normalizeSphereStickers(storedSphereStickers);
    setSphereStickers(normalized);
    if (Object.keys(normalized).length !== Object.keys(storedSphereStickers).length) {
      saveStickerMap(SPHERE_STICKERS_KEY, normalized);
    }
  }, []);

  useEffect(() => {
    const hasUnsavedWork = () => Boolean(
      title.trim() || body.trim() || pendingFiles.length || editing ||
      dayComposerOpen || recording || voiceListening || saving
    );
    const message = isRu
      ? "В Ежедневнике есть незавершённая запись или активный ввод. Переход может закрыть редактор. Продолжить?"
      : "The Diary has an unfinished entry or active input. Leaving may close the editor. Continue?";
    const beforeShellSwitch = (event: Event) => {
      if (hasUnsavedWork() && !window.confirm(message)) event.preventDefault();
    };
    const beforeDiaryNavigation = (event: MouseEvent) => {
      if (!hasUnsavedWork() || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("/") || href.startsWith("//")) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin ||
          (destination.pathname === window.location.pathname &&
           destination.search === window.location.search &&
           destination.hash === window.location.hash)) return;
      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("hm:before-shell-switch", beforeShellSwitch);
    window.addEventListener("click", beforeDiaryNavigation, true);
    return () => {
      window.removeEventListener("hm:before-shell-switch", beforeShellSwitch);
      window.removeEventListener("click", beforeDiaryNavigation, true);
    };
  }, [title, body, pendingFiles.length, editing, dayComposerOpen, recording, voiceListening, saving, isRu]);

  const headers = useMemo<HeadersInit>(() => {
    const [wallet, bearer] = token.split("|");
    const h: Record<string, string> = { "content-type": "application/json" };
    if (bearer) { h.authorization = "Bearer " + bearer; h["x-wallet"] = wallet; }
    return h;
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setOffline(isOfflineNow());
    setLoading(true);
    setToolsLoadedForToken("");
    setError("");
    const applyCache = (c: NonNullable<ReturnType<typeof readDiaryCache>>) => {
      const cached = c.entries as unknown as Entry[];
      setEntries(applyDiaryPending(token, cached));
      setCategories(Array.isArray(c.categories) && c.categories.length ? c.categories as Category[] : defaultDiaryCategories);
      setTags(Array.isArray(c.tags) ? c.tags as Tag[] : []);
      setTools(Array.isArray(c.tools) ? c.tools as DiaryTool[] : []);
      setToolsLoadedForToken(Array.isArray(c.tools) ? token : "");
      if (c.settings) {
        const sr = c.settings as Partial<DiarySettings> & Record<string, unknown>;
        setSettings({ ui_lang: sr.ui_lang || (isRu ? "ru" : "en"), tz: sr.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", week_start: Number(sr.week_start ?? 1), clock_format: sr.clock_format === "12h" ? "12h" : "24h", quiet_hours_json: sr.quiet_hours_json || "{}" });
      }
      setPendingSync(diaryPendingOps(token).length);
    };
    if (isOfflineNow()) {
      const cache = readDiaryCache(token);
      if (cache) applyCache(cache);
      else setError(isRu ? "Нет интернета. Откройте дневник один раз с сетью, чтобы он заработал офлайн." : "No internet. Open the diary once online so it works offline.");
      setLoading(false);
      return;
    }
    try {
      await flushDiaryQueue();
      const pendingOps = diaryPendingOps(token);
      const pendingCategories = pendingOps.some(op => op.op === "categories");
      const pendingSettings = pendingOps.some(op => op.op === "settings");
      const cache = readDiaryCache(token);
      const allEntries: Entry[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const response = await fetch(API_URL + "/api/diary/entries?limit=100&offset=" + offset, { headers, cache: "no-store" });
        const page = await response.json();
        if (!response.ok || !page.ok) throw new Error(page.error || "entries_load_failed");
        allEntries.push(...(page.entries || []));
        hasMore = Boolean(page.has_more);
        offset = Number(page.next_offset ?? offset + (page.entries || []).length);
        if (!page.entries?.length) hasMore = false;
      }
      const mergedEntries = applyDiaryPending(token, allEntries);
      setEntries(mergedEntries);

      // Optional panels load only after diary entries are already available.
      const optionalJson = async (request: Promise<Response>) => {
        try {
          const response = await request;
          const result = await response.json();
          return response.ok && result?.ok ? result : null;
        } catch {
          return null;
        }
      };
      const [categoryResult, tagResult, settingsResult, toolResult] = await Promise.all([
        optionalJson(fetch(API_URL + "/api/diary/categories", { headers, cache: "no-store" })),
        optionalJson(fetch(API_URL + "/api/diary/tags", { headers, cache: "no-store" })),
        optionalJson(fetch(API_URL + "/api/diary/settings?tz=" + encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), { headers, cache: "no-store" })),
        optionalJson(fetch(API_URL + "/api/diary/tools", { headers, cache: "no-store" })),
      ]);
      const serverCategories = categoryResult?.categories;
      const nextCategories: Category[] = pendingCategories && Array.isArray(cache?.categories) && cache.categories.length
        ? cache.categories as Category[]
        : (Array.isArray(serverCategories) && serverCategories.length ? serverCategories : defaultDiaryCategories);
      const nextTags: Tag[] = Array.isArray(tagResult?.tags) ? tagResult.tags : [];
      const nextTools: DiaryTool[] = Array.isArray(toolResult?.tools) ? toolResult.tools : [];
      setCategories(nextCategories);
      setTags(nextTags);
      setTools(nextTools);
      setToolsLoadedForToken(toolResult ? token : "");
      let nextSettings: DiarySettings | null = null;
      const sourceSettings = pendingSettings && cache?.settings ? cache.settings : settingsResult?.settings;
      if (sourceSettings) {
        const sr = sourceSettings as Partial<DiarySettings> & Record<string, unknown>;
        nextSettings = { ui_lang: sr.ui_lang || (isRu ? "ru" : "en"), tz: sr.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", week_start: Number(sr.week_start ?? 1), clock_format: sr.clock_format === "12h" ? "12h" : "24h", quiet_hours_json: sr.quiet_hours_json || "{}" };
        setSettings(nextSettings);
      }
      writeDiaryCache(token, {
        entries: mergedEntries as unknown as OfflineEntry[], categories: nextCategories, tags: nextTags, tools: nextTools,
        ...(nextSettings ? { settings: nextSettings as unknown as Record<string, unknown> } : {}),
      });
      setPendingSync(diaryPendingOps(token).length);
      setOffline(false);
    } catch (e) {
      const cache = readDiaryCache(token);
      if (cache && isNetworkError(e)) {
        applyCache(cache);
        setOffline(true);
        setError("");
      } else {
        setError((e as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }, [headers, token, isRu]);


  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refreshStatus = () => {
      setOffline(isOfflineNow());
      setPendingSync(token ? diaryPendingOps(token).length : 0);
    };
    const syncNow = (reload: boolean) => {
      if (isOfflineNow()) { refreshStatus(); return; }
      const hadPending = token ? diaryPendingOps(token).length > 0 : false;
      void flushDiaryQueue().then(() => {
        refreshStatus();
        if (token && (reload || hadPending)) void load();
      });
    };
    const onOnline = () => syncNow(true);
    const onOffline = () => refreshStatus();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(DIARY_SYNC_EVENT, refreshStatus);
    const timer = window.setInterval(() => syncNow(false), 30_000);
    refreshStatus();
    if (!isOfflineNow() && token && diaryPendingOps(token).length) syncNow(false);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(DIARY_SYNC_EVENT, refreshStatus);
      window.clearInterval(timer);
    };
  }, [token, load]);
  const getNativeDiaryAlarmSchedules = useCallback(() => {
    const now = Date.now();
    const alarmSchedules = tools.filter(tool => tool.type === "alarm" && tool.enabled === 1).map(tool => ({
      id: tool.id,
      label: tool.label || "HiMeet",
      enabled: true,
      nextFireAt: Number(tool.next_fire_at || tool.fire_at || 0),
      timeOfDay: String(tool.time_of_day || "00:00"),
      repeatDaily: Number(tool.repeat_daily || 0) === 1,
      timeZone: tool.tz || settings.tz || "UTC"
    }));
    const eventReminders = entries.filter(entry => !pushEnabled && entry.type === "event" && entry.status !== "cancelled" && entry.status !== "done" &&
      !entry.archived && entry.start_at && Number(entry.start_at) - 5 * 60_000 > now).map(entry => ({
      id: entry.id,
      label: isRu ? "Напоминание о событии" : "Calendar reminder",
      enabled: true,
      nextFireAt: Number(entry.start_at) - 5 * 60_000,
      timeOfDay: "00:00",
      repeatDaily: false,
      timeZone: settings.tz || "UTC"
    }));
    let pomodoroReminders: { id: string; label: string; enabled: boolean; nextFireAt: number; timeOfDay: string; repeatDaily: boolean; timeZone: string }[] = [];
    if (!pushEnabled && pomodoroActive?.status === "running" && Number(pomodoroActive.remaining_seconds || 0) > 0) {
      const remaining = Number(pomodoroActive.remaining_seconds || 0);
      const elapsed = Number(pomodoroActive.elapsed_seconds || 0);
      const observedAt = Number(pomodoroActive.current_started_at || now);
      const cached = nativePomodoroDueAtRef.current;
      const sameSession = cached?.id === pomodoroActive.id;
      const wallDelta = sameSession ? observedAt - cached.observedAt : 0;
      const elapsedDelta = sameSession ? elapsed - cached.elapsed : 0;
      const pausedGap = wallDelta - elapsedDelta * 1000;
      const resetDueAt = !sameSession || remaining > (cached?.remaining ?? remaining) + 1 || Math.abs(pausedGap) > 2_000;
      const dueAt = resetDueAt
        ? Math.ceil((observedAt + remaining * 1000) / 1000) * 1000
        : cached!.dueAt;
      nativePomodoroDueAtRef.current = { id: pomodoroActive.id, dueAt, remaining, elapsed, observedAt };
      pomodoroReminders = [{
        id: pomodoroActive.id,
        label: isRu ? "Завершение Pomodoro" : "Pomodoro session complete",
        enabled: true,
        nextFireAt: dueAt,
        timeOfDay: "00:00",
        repeatDaily: false,
        timeZone: settings.tz || "UTC"
      }];
    } else {
      nativePomodoroDueAtRef.current = null;
    }
    return [...alarmSchedules, ...eventReminders, ...pomodoroReminders].filter(alarm => alarm.nextFireAt > now);
  }, [tools, entries, settings.tz, isRu, pushEnabled, pomodoroActive]);

  useEffect(() => {
    if (!isNativeDiaryApp()) return;
    if (!token) {
      nativeAlarmSyncSignatureRef.current = "";
      void clearNativeDiaryAlarms().catch(() => undefined);
      setToolsLoadedForToken("");
      return;
    }
    if (toolsLoadedForToken !== token) {
      nativeAlarmSyncSignatureRef.current = "";
      void clearNativeDiaryAlarms().catch(() => undefined);
      return;
    }
    const alarms = getNativeDiaryAlarmSchedules();
    const signature = JSON.stringify(alarms.map(alarm => [alarm.id, alarm.label, alarm.nextFireAt, alarm.repeatDaily, alarm.timeOfDay, alarm.timeZone]));
    if (signature === nativeAlarmSyncSignatureRef.current) return;
    nativeAlarmSyncSignatureRef.current = signature;
    void syncNativeDiaryAlarms(alarms).then(result => {
      if (result?.authorizationRequired) {
        nativeAlarmSyncSignatureRef.current = "";
        setToolAlert(isRu
          ? "Для части будильников не хватает разрешения на уведомления. Проверьте настройки HiMeet в системе."
          : "Some alarms need notification permission. Check HiMeet system notification settings.");
      }
    }).catch(error => {
      nativeAlarmSyncSignatureRef.current = "";
      setToolAlert(isRu
        ? "Не удалось синхронизировать системный будильник. Проверьте разрешения устройства."
        : "Could not sync system alarms. Check device permissions.");
      console.error("Native diary alarm sync failed", error);
    });
  }, [getNativeDiaryAlarmSchedules, toolsLoadedForToken, token, isRu]);
  useEffect(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setVoiceListening(false);
    stopAssistantSpeech();
    setVoiceConsent(false); setVoiceAiConsent(false); setVoiceTranscript("");
    setVoiceAiHistory([]); setVoiceAiReply(""); setVoiceAiTasks([]); setVoiceAiNote("");
  }, [addr, token]);
  useEffect(() => {
    if (!token || activeTab !== "clock") return;
    void refreshPomodoro();
    const id = window.setInterval(() => void refreshPomodoro(), 10_000);
    return () => window.clearInterval(id);
  }, [token, headers, settings.tz, activeTab]);
  useEffect(() => {
    if (!pomodoroActive) return;
    const id = window.setInterval(() => setPomodoroNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [pomodoroActive?.id, pomodoroActive?.status]);
  useEffect(() => {
    if (!pomodoroActive) { pomodoroAutoCompleteRef.current = ""; return; }
    if (pomodoroActive.status !== "running") return;
    const elapsed = pomodoroActive.elapsed_seconds + Math.max(0, Math.floor((pomodoroNow - Number(pomodoroActive.current_started_at || pomodoroNow)) / 1000));
    if (elapsed >= pomodoroActive.planned_seconds && pomodoroAutoCompleteRef.current !== pomodoroActive.id) {
      pomodoroAutoCompleteRef.current = pomodoroActive.id;
      announceDiaryAlert("diary-pomodoro-" + pomodoroActive.id,
        pomodoroActive.mode === "focus" ? t.pomodoroWorkComplete : t.pomodoroBreakComplete,
        pomodoroActive.mode === "focus" ? t.pomodoroBreakStarting : t.pomodoroWorkStarting, true);
      void updatePomodoro("complete");
    }
  }, [pomodoroActive, pomodoroNow, soundEnabled, pushEnabled, t.pomodoroWorkComplete, t.pomodoroBreakComplete, t.pomodoroBreakStarting, t.pomodoroWorkStarting]);
  useEffect(() => {
    let alive = true;
    if (!token || !("Notification" in window) || Notification.permission !== "granted") {
      setPushEnabled(false); return () => { alive = false; };
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(registration => registration.pushManager.getSubscription()).then(async subscription => {
        if (!alive || !subscription) { if (alive) setPushEnabled(false); return; }
        const response = await fetch(API_URL + "/api/push/subscribe", { method: "POST", headers, body: JSON.stringify(subscription.toJSON()) });
        if (alive && response.ok) { setPushEnabled(true); setPushStatus(t.pushEnabled); }
        else if (alive) setPushEnabled(false);
      }).catch(() => { if (alive) setPushEnabled(false); });
    }
    return () => { alive = false; };
  }, [token, headers, t.pushEnabled]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tag?: string; title?: string; body?: string } | null;
      if (data?.type !== "himeet-diary-alert") return;
      const tag = data.tag || "diary-alert-" + Date.now();
      announceDiaryAlert(tag, data.title || "HiMeet", data.body || "", false, data.body || "", melodyForAlertTag(tag));
    };
    navigator.serviceWorker.addEventListener("message", onServiceWorkerMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onServiceWorkerMessage);
  }, [pushEnabled, soundEnabled]);

  useEffect(() => {
    if (isNativeDiaryApp() || !token || !entries.some(entry => entry.type === "event" && entry.start_at)) return;
    const checkEventReminders = () => {
      const now = Date.now();
      for (const entry of entries) {
        if (entry.type !== "event" || entry.status === "cancelled" || entry.status === "done" || entry.archived || !entry.start_at) continue;
        const startAt = Number(entry.start_at);
        const reminderAt = startAt - 5 * 60_000;
        if (now < reminderAt || now >= startAt) continue;
        const tag = "diary-event-" + entry.id + "-" + startAt;
        announceDiaryAlert(tag, t.calendarReminder, (entry.title || t.untitled) + " · " + t.calendarStartsInFive, true, t.calendarStartsInFive);
      }
    };
    checkEventReminders();
    const id = window.setInterval(checkEventReminders, 10_000);
    return () => window.clearInterval(id);
  }, [entries, token, pushEnabled, soundEnabled, t.calendarReminder, t.calendarStartsInFive, t.untitled]);

  useEffect(() => {
    if (activeTab !== "voice" && voiceListening && !recording && !captureTranscriptRef.current) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setVoiceListening(false);
    }
    if (activeTab !== "voice" && voiceSpeaking) stopAssistantSpeech();
  }, [activeTab, voiceListening, voiceSpeaking, recording]);

  useEffect(() => () => {
    const session = ringSessionRef.current;
    if (session) {
      window.clearInterval(session.timerId);
      window.clearTimeout(session.autoStopId);
      try { session.bus.disconnect(); } catch { /* already disconnected */ }
      ringSessionRef.current = null;
    }
    recognitionRef.current?.stop();
    streamRef.current?.getTracks().forEach(track => track.stop());
    void audioContextRef.current?.close();
  }, []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SOUND_STORAGE_KEY) === "1") setSoundEnabled(true);
      const stored = window.localStorage.getItem(MELODY_STORAGE_KEY);
      if (isMelodyId(stored)) {
        selectedMelodyRef.current = stored;
        setSelectedMelody(stored);
        setTimerMelody(stored);
        setAlarmMelody(stored);
      }
      const raw = window.localStorage.getItem(TOOL_MELODY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const next: Record<string, MelodyId> = {};
        Object.entries(parsed || {}).forEach(([key, value]) => { if (isMelodyId(value)) next[key] = value; });
        toolMelodiesRef.current = next;
        setToolMelodies(next);
      }
    } catch { /* sound preferences are optional */ }
  }, []);

  useEffect(() => {
    alarmNextRef.current = {};
  }, [settings.tz]);

  useEffect(() => {
    if (activeTab !== "clock" && tools.length === 0) return;
    const tick = () => {
      const now = Date.now();
      if (activeTab === "clock") setClockNow(now);
      for (const tool of tools) {
        const dueAt = tool.type === "timer"
          ? Number(tool.fire_at || 0)
          : (alarmNextRef.current[tool.id] ||= nextAlarmTimestamp(String(tool.time_of_day || "00:00"), tool.tz || settings.tz, now));
        if (!dueAt || dueAt > now || firedToolsRef.current[tool.id] === dueAt) continue;
        firedToolsRef.current[tool.id] = dueAt;
        const title = tool.type === "timer" ? t.timerFinished : t.alarmFired;
        const alertTag = (tool.type === "timer" ? "diary-timer-" : "diary-alarm-") + tool.id + "-" + dueAt;
        announceDiaryAlert(alertTag, title, tool.label, true, tool.label, toolMelodiesRef.current[tool.id] || selectedMelodyRef.current);

        if (tool.type === "alarm" && tool.repeat_daily) {
          alarmNextRef.current[tool.id] = nextAlarmTimestamp(String(tool.time_of_day || "00:00"), tool.tz || settings.tz, now + 60000);
        } else {
          void fetch(API_URL + "/api/diary/tools/" + tool.id, { method: "DELETE", headers }).catch(() => undefined);
          setTools(current => current.filter(item => item.id !== tool.id));
          if (tool.id in toolMelodiesRef.current) {
            const nextMelodies = { ...toolMelodiesRef.current };
            delete nextMelodies[tool.id];
            updateToolMelodies(nextMelodies);
          }
          delete alarmNextRef.current[tool.id];
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [tools, settings.tz, headers, t.timerFinished, t.alarmFired, activeTab, soundEnabled, pushEnabled]);



  function applyTemplate(template: DiaryTemplate) {
    setEditing("");
    setTitle(t[template.titleKey as keyof Dictionary] as string);
    setBody(t[template.bodyKey as keyof Dictionary] as string);
    setCategory(template.category); setKind(template.type); setDate(""); setTagIds([]); setStickerDraft("");
    setShowTemplates(false); setMessage("");
  }
  function updateEntrySticker(entryId: string, sticker: string) {
    setEntryStickers(current => {
      const next = { ...current };
      if (sticker) next[entryId] = sticker; else delete next[entryId];
      saveStickerMap(ENTRY_STICKERS_KEY, next);
      return next;
    });
  }
  function updateSphereSticker(categoryKey: string, sticker: string) {
    setSphereStickers(current => {
      const next = { ...current };
      if (sticker) next[categoryKey] = sticker; else delete next[categoryKey];
      saveStickerMap(SPHERE_STICKERS_KEY, next);
      return next;
    });
  }
  function clearEditor() {
    setEditing(""); setTitle(""); setBody(""); setKind("note"); setCategory("misc"); setDate(""); setTagIds([]); setPendingFiles([]); setSavedAttachments([]); setSaveVoiceAudio(true); setSaveVoiceTranscript(true); setStickerDraft("");
  }
  async function editEntry(entry: Entry) {
    setActiveTab("notes");
    setEditing(entry.id); setTitle(entry.title || ""); setBody(entry.body_md || ""); setStickerDraft(entryStickers[entry.id] || "");
    setKind(entry.type); setCategory(entry.category_key); setDate(inputDate(entry.start_at || entry.due_at));
    setTagIds((entry.tags || []).map(tag => tag.id));
    setSavedAttachments(entry.attachments || []);
    setPendingFiles([]);
    const realId = token ? resolveDiaryId(token, entry.id) : entry.id;
    if (!isOfflineNow() && !realId.startsWith("local-")) {
      try {
        const response = await fetch(API_URL + "/api/diary/entries/" + realId + "/attachments", { headers, cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "attachments_load_failed");
        setSavedAttachments(Array.isArray(result.attachments) ? result.attachments : []);
      } catch (error) {
        if (!isNetworkError(error)) setError((error as Error).message);
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function removeSavedAttachment(attachment: Attachment) {
    if (!editing) return;
    try {
      const response = await fetch(API_URL + attachment.url, { method: "DELETE", headers });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "attachment_delete_failed");
      setSavedAttachments(current => current.filter(item => item.id !== attachment.id));
      await load();
    } catch (error) { setError((error as Error).message); }
  }
  async function fileToBase64(file: File): Promise<string> {
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
      reader.onerror = () => reject(new Error("file_read_failed"));
      reader.readAsDataURL(file);
    });
  }
  async function uploadAttachment(entryId: string, file: File) {
    const data_base64 = await fileToBase64(file);
    const response = await fetch(API_URL + "/api/diary/entries/" + entryId + "/attachments", {
      method: "POST", headers, body: JSON.stringify({ file_name: file.name, mime_type: file.type || "application/octet-stream", data_base64 }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || "attachment_upload_failed");
  }
  function startCaptureRecognition() {
    if (!voiceConsent) { setError(t.voiceConsentRequired); return false; }
    const speechWindow = window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
    const Speech = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Speech) { setError(t.speechUnavailable); return false; }
    try {
      const recognition = new Speech();
      transcriptBufferRef.current = "";
      captureTranscriptRef.current = true;
      recognition.lang = isRu ? "ru-RU" : "en-US";
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onresult = (event: SpeechResultEvent) => {
        // Rebuild from the complete result list; never append browser revisions twice.
        transcriptBufferRef.current = Array.from({ length: event.results.length }, (_, index) => {
          const item = event.results[index];
          return item?.isFinal ? (item[0]?.transcript || "").trim() : "";
        }).filter(Boolean).join(" ").trim();
      };
      recognition.onerror = (event: { error: string }) => {
        setError(t.speechError + ": " + String(event.error || "unknown"));
      };
      recognition.onend = () => {
        setVoiceListening(false);
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (captureTranscriptRef.current) {
          captureTranscriptRef.current = false;
          const transcript = transcriptBufferRef.current.trim();
          if (transcript) setBody(current => current ? current + "\n" + transcript : transcript);
        }
        if (!saveVoiceAudio) setRecording(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setVoiceListening(true);
      return true;
    } catch (error) {
      captureTranscriptRef.current = false;
      setVoiceListening(false);
      setError((error as Error).message);
      return false;
    }
  }

  async function toggleRecording() {
    if (recording) {
      recognitionRef.current?.stop();
      if (recorderRef.current) recorderRef.current.stop();
      else if (!saveVoiceAudio) setRecording(false);
      return;
    }
    if (!saveVoiceAudio && !saveVoiceTranscript) { setError(t.voiceSaveModeRequired); return; }
    if (saveVoiceTranscript && !voiceConsent) { setError(t.voiceConsentRequired); return; }
    setError("");
    if (saveVoiceTranscript && !saveVoiceAudio) {
      if (startCaptureRecognition()) setRecording(true);
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("voice_unavailable");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (saveVoiceAudio && blob.size > 4 * 1024 * 1024) setError(t.fileTooLarge);
        else if (saveVoiceAudio && blob.size) setPendingFiles(current => [...current, new File([blob], "voice-note-" + Date.now() + ".webm", { type: blob.type })]);
        stream.getTracks().forEach(track => track.stop());
        streamRef.current = null; recorderRef.current = null; setRecording(false);
        if (saveVoiceTranscript && !recognitionRef.current) setVoiceListening(false);
      };
      recorderRef.current = recorder; recorder.start(); setRecording(true);
      if (saveVoiceTranscript) startCaptureRecognition();
    } catch (error) {
      streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null;
      setError((error as Error).message === "voice_unavailable" ? t.voiceUnavailable : (error as Error).message);
    }
  }
  async function saveEntry() {
    if (!token || (!title.trim() && !body.trim() && pendingFiles.length === 0 && savedAttachments.length === 0) || saving || recording || voiceListening) return;
    const at = timestamp(date);
    if (date && at === null) {
      setError(isRu ? "Проверьте дату и время записи." : "Check the entry date and time.");
      return;
    }
    setSaving(true); setError(""); setMessage("");
    const payload = {
      type: kind, title: title.trim(), body_md: body, category_key: category,
      lang: isRu ? "ru" : "en", tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      due_at: kind === "task" ? at : null, start_at: kind !== "task" ? at : null, tag_ids: tagIds,
    };
    const wasEditing = !!editing;
    const resolvedEditId = editing ? resolveDiaryId(token, editing) : "";
    const previousEntry = wasEditing ? entries.find(entry => entry.id === editing || entry.id === resolvedEditId) : undefined;
    const buildSavedEntry = (entryId: string): Entry => ({
      ...(previousEntry || {}),
      id: entryId,
      type: kind,
      title: title.trim(),
      body_md: body,
      category_key: category,
      due_at: kind === "task" ? at : null,
      start_at: kind !== "task" ? at : null,
      end_at: previousEntry?.end_at ?? null,
      status: previousEntry?.status || "open",
      pinned: previousEntry?.pinned || 0,
      archived: previousEntry?.archived || 0,
      updated_at: Date.now(),
      tags: tags.filter(tag => tagIds.includes(tag.id)),
      attachments: savedAttachments,
    });
    try {
      const editingLocal = wasEditing && resolvedEditId.startsWith("local-");
      let entryId = resolvedEditId;
      let offlineSaved = isOfflineNow() || editingLocal;
      if (!offlineSaved) {
        try {
          const response = await fetch(API_URL + (wasEditing ? "/api/diary/entries/" + resolvedEditId : "/api/diary/entries"), {
            method: wasEditing ? "PATCH" : "POST", headers, body: JSON.stringify(payload),
          });
          const result = await response.json();
          if (!response.ok || !result.ok) throw new Error(result.error || "save_failed");
          entryId = wasEditing ? resolvedEditId : String(result.id || "");
          if (!entryId) throw new Error("entry_id_missing");
          if (!wasEditing) setEditing(entryId);
        } catch (e) {
          if (!isNetworkError(e)) throw e;
          offlineSaved = true;
        }
      }
      if (offlineSaved) {
        if (pendingFiles.length > 0) throw new Error(isRu ? "Вложения нельзя загрузить без интернета. Сохраните запись без файлов или подключитесь к сети." : "Attachments cannot be uploaded offline. Save the entry without files or connect to the internet.");
        entryId = wasEditing ? resolvedEditId : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const localEntry = buildSavedEntry(entryId);
        queueEntrySave(token, { id: entryId, editingId: editing || undefined, payload, localEntry: localEntry as unknown as OfflineEntry });
        updateEntrySticker(entryId, stickerDraft);
        setEntries(current => wasEditing
          ? current.map(entry => entry.id === entryId ? { ...entry, ...localEntry } : entry)
          : [localEntry, ...current.filter(entry => entry.id !== entryId)]);
        clearEditor();
        setDayComposerOpen(false);
        setMessage(isRu ? "Сохранено на устройстве. Отправится, когда появится интернет." : "Saved on this device. It will sync when internet returns.");
        return;
      }
      updateEntrySticker(entryId, stickerDraft);
      for (const file of pendingFiles) {
        await uploadAttachment(entryId, file);
        setPendingFiles(current => current.filter(item => item !== file));
      }
      const savedEntry = buildSavedEntry(entryId);
      setEntries(current => wasEditing
        ? current.map(entry => entry.id === entryId ? { ...entry, ...savedEntry } : entry)
        : [savedEntry, ...current.filter(entry => entry.id !== entryId)]);
      clearEditor();
      setDayComposerOpen(false);
      setMessage(wasEditing ? t.updated : t.saved);
      await load();
    } catch (e) {
      const code = (e as Error).message;
      setError(code === "attachments_require_reupload"
        ? (isRu ? "Чтобы перенести запись в сферу с другим уровнем приватности, сначала удалите вложения. Затем смените сферу и загрузите файлы заново." : "To move this entry across privacy levels, first remove its attachments. Then change the sphere and upload the files again.")
        : code);
    }
    finally { setSaving(false); }
  }
  async function toggleSphere(categoryItem: Category) {
    if (!token) return;
    const previous = categories;
    const enabled = !Boolean(categoryItem.enabled);
    if (!enabled && previous.filter(item => Boolean(item.enabled)).length <= 1) {
      setError(t.keepOneSphere);
      return;
    }
    const next = previous.map(item => item.key === categoryItem.key ? { ...item, enabled: enabled ? 1 : 0 } : item);
    setCategories(next);
    if (!enabled && category === categoryItem.key) setCategory("misc");
    if (!enabled && filter === categoryItem.key) setFilter("all");
    setError("");
    const apiCategories = next.map(item => ({ key: item.key, enabled: Boolean(item.enabled) }));
    if (isOfflineNow()) {
      queueCategories(token, apiCategories);
      return;
    }
    try {
      const response = await fetch(API_URL + "/api/diary/categories", {
        method: "PUT", headers,
        body: JSON.stringify({ categories: apiCategories }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "categories_save_failed");
      writeDiaryCache(token, { categories: next });
    } catch (e) {
      if (isNetworkError(e)) {
        queueCategories(token, apiCategories);
        return;
      }
      setCategories(previous);
      setError((e as Error).message);
    }
  }

  async function createTimer() {
    const minutes = Number(timerMinutes);
    if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 10080) { setError(t.badTimerDuration); return; }
    try {
      const response = await fetch(API_URL + "/api/diary/tools", { method: "POST", headers, body: JSON.stringify({ type: "timer", label: timerLabel, duration_seconds: Math.round(minutes * 60) }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "timer_create_failed");
      setTools(current => [result.tool, ...current]);
      updateToolMelodies({ ...toolMelodiesRef.current, [result.tool.id]: timerMelody });
      setTimerLabel("");
    } catch (e) { setError((e as Error).message); }
  }
  async function createAlarm() {
    try {
      const response = await fetch(API_URL + "/api/diary/tools", { method: "POST", headers, body: JSON.stringify({ type: "alarm", label: alarmLabel, time_of_day: alarmTime, repeat_daily: alarmRepeats, tz: settings.tz }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "alarm_create_failed");
      setTools(current => [result.tool, ...current]);
      updateToolMelodies({ ...toolMelodiesRef.current, [result.tool.id]: alarmMelody });
      setAlarmLabel("");
    } catch (e) { setError((e as Error).message); }
  }
  async function deleteTool(tool: DiaryTool) {
    try {
      const response = await fetch(API_URL + "/api/diary/tools/" + tool.id, { method: "DELETE", headers });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "tool_delete_failed");
      setTools(current => current.filter(item => item.id !== tool.id));
      if (tool.id in toolMelodiesRef.current) {
        const nextMelodies = { ...toolMelodiesRef.current };
        delete nextMelodies[tool.id];
        updateToolMelodies(nextMelodies);
      }
    } catch (e) { setError((e as Error).message); }
  }

  async function enableNativeAlarms() {
    try {
      const status = await requestNativeDiaryAlarmAuthorization();
      if (status?.platform === "android" && status.exactAlarmAllowed === false) {
        setToolAlert(isRu ? "Разрешите точные будильники HiMeet в настройках Android, затем нажмите кнопку ещё раз." : "Allow HiMeet exact alarms in Android settings, then tap this button again.");
        return;
      }
      if (status?.platform === "android" && status.notificationsAllowed === false) {
        setToolAlert(isRu ? "Разрешите уведомления HiMeet в Android." : "Allow HiMeet notifications in Android.");
        return;
      }
      if (status?.platform === "ios" && status.alarmKitAvailable && status.alarmKitAuthorized === false) {
        setToolAlert(isRu ? "Разрешите будильники HiMeet в системном запросе iOS." : "Allow HiMeet alarms in the iOS system prompt.");
        return;
      }
      if (status?.platform === "ios" && !status.alarmKitAvailable && status.notificationsAllowed === false) {
        setToolAlert(isRu ? "Разрешите уведомления HiMeet в настройках iOS." : "Allow HiMeet notifications in iOS settings.");
        return;
      }
      const schedules = getNativeDiaryAlarmSchedules();
      const syncResult = await syncNativeDiaryAlarms(schedules);
      nativeAlarmSyncSignatureRef.current = syncResult?.authorizationRequired
        ? ""
        : JSON.stringify(schedules.map(alarm => [alarm.id, alarm.label, alarm.nextFireAt, alarm.repeatDaily, alarm.timeOfDay, alarm.timeZone]));
      setToolAlert(syncResult?.authorizationRequired
        ? (isRu ? "Для части будильников нужно разрешить уведомления в настройках устройства." : "Some alarms need notification permission in device settings.")
        : (isRu ? "Системные разрешения проверены, расписание будильников синхронизировано." : "System permissions checked and alarms synchronized."));
    } catch (e) {
      setToolAlert((e as Error).message);
    }
  }

  async function allowNotifications(startSound = true) {
    if (startSound) void enableDiarySound();
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushStatus(t.notificationsUnavailable); return;
    }
    setPushBusy(true); setPushStatus("");
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") throw new Error("permission");
      const keyResponse = await fetch(API_URL + "/api/push/key");
      const keyResult = await keyResponse.json();
      if (!keyResponse.ok || !keyResult.key) throw new Error("push_off");
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const key = String(keyResult.key).replace(/-/g, "+").replace(/_/g, "/");
        const raw = atob(key + "=".repeat((4 - key.length % 4) % 4));
        const applicationServerKey = Uint8Array.from(raw, char => char.charCodeAt(0)).buffer as ArrayBuffer;
        subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      }
      const response = await fetch(API_URL + "/api/push/subscribe", { method: "POST", headers, body: JSON.stringify(subscription.toJSON()) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "push_subscribe_failed");
      setPushEnabled(true); setPushStatus(t.pushEnabled);
    } catch (e) {
      setPushEnabled(false);
      const message = (e as Error).message;
      setPushStatus(message === "permission" ? t.notificationsDenied : message === "push_off" ? t.pushNotConfigured : t.pushSubscribeFailed);
    } finally { setPushBusy(false); }
  }

  function clearRingSession() {
    const session = ringSessionRef.current;
    if (!session) return;
    window.clearInterval(session.timerId);
    window.clearTimeout(session.autoStopId);
    try {
      const now = session.bus.context.currentTime;
      session.bus.gain.cancelScheduledValues(now);
      session.bus.gain.setValueAtTime(0, now);
      session.bus.disconnect();
    } catch { /* audio context may already be closed */ }
    ringSessionRef.current = null;
  }

  function stopRinging() {
    clearRingSession();
    setRinging(false);
  }

  function startRinging(melodyId: MelodyId) {
    if (isNativeDiaryApp()) return;
    const context = audioContextRef.current;
    if (!context || context.state !== "running") return;
    clearRingSession();
    const bus = context.createGain();
    bus.gain.value = 1;
    bus.connect(context.destination);
    const play = () => {
      if (context.state === "running") playMelody(context, melodyId, bus);
    };
    play();
    const timerId = window.setInterval(play, melodyCycleMs(melodyId));
    const autoStopId = window.setTimeout(() => {
      if (ringSessionRef.current?.bus === bus) stopRinging();
    }, ALARM_RING_DURATION_MS);
    ringSessionRef.current = { timerId, autoStopId, bus };
    setRinging(true);
  }

  async function previewDiaryMelody(melodyId: MelodyId = selectedMelody) {
    try {
      if (!("AudioContext" in window)) {
        setSoundStatus(t.soundUnavailable);
        return;
      }
      clearRingSession();
      setRinging(false);
      const context = audioContextRef.current || new AudioContext();
      audioContextRef.current = context;
      if (context.state === "suspended") await context.resume();
      if (context.state !== "running") throw new Error("audio_blocked");
      playMelody(context, melodyId);
      try { window.localStorage.setItem(SOUND_STORAGE_KEY, "1"); } catch { /* storage may be disabled */ }
      setSoundEnabled(true);
      setSoundStatus(t.soundEnabled);
    } catch {
      setSoundEnabled(false);
      setSoundStatus(t.soundBlocked);
    }
  }

  async function enableDiarySound() {
    await previewDiaryMelody(selectedMelody);
  }

  function updateToolMelodies(next: Record<string, MelodyId>) {
    toolMelodiesRef.current = next;
    setToolMelodies(next);
    try { window.localStorage.setItem(TOOL_MELODY_STORAGE_KEY, JSON.stringify(next)); } catch { /* storage may be disabled */ }
  }

  function changeMelody(melodyId: MelodyId, target: "global" | "timer" | "alarm") {
    if (target === "global") {
      selectedMelodyRef.current = melodyId;
      setSelectedMelody(melodyId);
      setTimerMelody(melodyId);
      setAlarmMelody(melodyId);
      try { window.localStorage.setItem(MELODY_STORAGE_KEY, melodyId); } catch { /* storage may be disabled */ }
      if (soundEnabled) void previewDiaryMelody(melodyId);
    } else if (target === "timer") {
      setTimerMelody(melodyId);
      if (soundEnabled) void previewDiaryMelody(melodyId);
    } else {
      setAlarmMelody(melodyId);
      if (soundEnabled) void previewDiaryMelody(melodyId);
    }
  }

  function melodyForAlertTag(tag: string) {
    const match = /^diary-(?:alarm|timer)-(.+)-\d+$/.exec(tag);
    if (match) {
      const own = toolMelodiesRef.current[match[1]];
      if (isMelodyId(own)) return own;
      if (tag.startsWith("diary-alarm-") || tag.startsWith("diary-timer-")) return selectedMelodyRef.current;
    }
    return undefined;
  }

  async function playDiaryAlertSound(melodyId: MelodyId = selectedMelodyRef.current) {
    if (isNativeDiaryApp() || !soundEnabled || !("AudioContext" in window)) return;
    try {
      const context = audioContextRef.current || new AudioContext();
      audioContextRef.current = context;
      if (context.state !== "running") await context.resume();
      if (context.state !== "running") return;
      startRinging(melodyId);
    } catch { /* audio remains blocked until the next user gesture */ }
  }

  function announceDiaryAlert(tag: string, title: string, body: string, showSystem = true, systemBody = body, melodyId?: MelodyId) {
    if (alertedTagsRef.current[tag]) return;
    alertedTagsRef.current[tag] = true;
    setToolAlert(title + ": " + body);
    void playDiaryAlertSound(melodyId);
    if (!pushEnabled && !isNativeDiaryApp() && "vibrate" in navigator) {
      try { navigator.vibrate([500, 250, 500]); } catch { /* vibration is device-dependent */ }
    }
    if (showSystem && !pushEnabled && "Notification" in window && Notification.permission === "granted" && !isNativeDiaryApp()) {
      try { new Notification(title, { body: systemBody, tag }); } catch { /* browser notification unavailable */ }
    }
  }

  async function disableBackgroundPush() {
    if (pushBusy) return;
    setPushBusy(true); setPushStatus("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch(API_URL + "/api/push/unsubscribe", { method: "POST", headers, body: JSON.stringify({ endpoint: subscription.endpoint }) });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error("unsubscribe_failed");
        await subscription.unsubscribe();
      }
      setPushEnabled(false); setPushStatus(t.pushDisabled);
    } catch { setPushStatus(t.pushSubscribeFailed); }
    finally { setPushBusy(false); }
  }

  async function refreshPomodoro() {
    if (!token) return;
    try {
      const response = await fetch(API_URL + "/api/diary/pomodoro?tz=" + encodeURIComponent(settings.tz), { headers });
      const result = await response.json();
      if (!response.ok || !result.ok) return;
      setPomodoroActive(result.active || null);
      setPomodoroTodayFocus(Number(result.today_focus_seconds || 0));
      setPomodoroRecent(Array.isArray(result.recent) ? result.recent : []);
    } catch { /* keep last known session while offline */ }
  }

  async function startPomodoro() {
    if (pomodoroBusy || pomodoroActive) return;
    const planned_seconds = pomodoroMode === "focus" ? 25 * 60 : pomodoroMode === "short_break" ? 5 * 60 : 15 * 60;
    setPomodoroBusy(true); setError("");
    try {
      const response = await fetch(API_URL + "/api/diary/pomodoro", { method: "POST", headers, body: JSON.stringify({ mode: pomodoroMode, planned_seconds }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "pomodoro_start_failed");
      await refreshPomodoro();
    } catch (e) { setError((e as Error).message); }
    finally { setPomodoroBusy(false); }
  }

  async function updatePomodoro(action: "pause" | "resume" | "complete" | "cancel") {
    if (!pomodoroActive || pomodoroBusy) return;
    setPomodoroBusy(true); setError("");
    try {
      const response = await fetch(API_URL + "/api/diary/pomodoro/" + pomodoroActive.id, { method: "PATCH", headers, body: JSON.stringify({ action }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "pomodoro_update_failed");
      await refreshPomodoro();
    } catch (e) { setError((e as Error).message); await refreshPomodoro(); }
    finally { setPomodoroBusy(false); }
  }



  async function saveSettings() {
    if (!token || settingsSaving) return;
    const tz = settings.tz.trim() || "UTC";
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); }
    catch { setError(t.badTimezone); return; }
    setSettings(current => ({ ...current, tz }));
    setSettingsSaving(true); setError(""); setMessage("");
    const body = { ui_lang: isRu ? "ru" : "en", tz, week_start: settings.week_start, clock_format: settings.clock_format };
    try {
      if (isOfflineNow()) {
        queueSettings(token, body);
        writeDiaryCache(token, { settings: body });
        setMessage(t.settingsSaved);
        return;
      }
      const response = await fetch(API_URL + "/api/diary/settings", {
        method: "PUT", headers,
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "settings_save_failed");
      writeDiaryCache(token, { settings: body });
      setMessage(t.settingsSaved);
    } catch (e) {
      if (isNetworkError(e)) {
        queueSettings(token, body);
        writeDiaryCache(token, { settings: body });
        setMessage(t.settingsSaved);
        return;
      }
      setError((e as Error).message);
    }
    finally { setSettingsSaving(false); }
  }

  function startVoiceRecognition() {
    captureTranscriptRef.current = false;
    if (!voiceConsent) { setError(t.voiceConsentRequired); return; }
    const speechWindow = window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
    const Speech = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Speech) { setError(t.speechUnavailable); return; }
    try {
      const recognition = new Speech();
      recognition.lang = isRu ? "ru-RU" : "en-US";
      recognition.continuous = true;
      recognition.interimResults = false;
      const previousTranscript = voiceTranscript.trim();
      recognition.onresult = (event: SpeechResultEvent) => {
        // The results list contains the complete current session. Rebuild it instead
        // of appending changed indexes, otherwise browser revisions can duplicate words.
        const finalText = Array.from({ length: event.results.length }, (_, index) => {
          const item = event.results[index];
          return item?.isFinal ? (item[0]?.transcript || "").trim() : "";
        }).filter(Boolean).join(" ").trim();
        if (finalText) setVoiceTranscript([previousTranscript, finalText].filter(Boolean).join("\n"));
      };
      recognition.onerror = (event: { error: string }) => { setError(t.speechError + ": " + String(event.error || "unknown")); setVoiceListening(false); };
      recognition.onend = () => { setVoiceListening(false); recognitionRef.current = null; };
      recognitionRef.current = recognition;
      recognition.start();
      setVoiceListening(true); setError("");
    } catch (e) { setVoiceListening(false); setError((e as Error).message); }
  }

  function stopVoiceRecognition() {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    captureTranscriptRef.current = false;
    setVoiceListening(false);
  }

  function useVoiceTranscript(asTask: boolean) {
    const text = voiceTranscript.trim();
    if (!text) return;
    setTitle(text.split("\n")[0].slice(0, 240));
    setBody(text);
    setKind(asTask ? "task" : "note");
    setCategory("misc");
    setDate("");
    setActiveTab("notes");
    setMessage(t.voiceDraftReady);
  }

  async function createTasksFromTranscript() {
    const lines = voiceTranscript.split(/\r?\n/).map(line => line.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
    if (!lines.length || !window.confirm(t.confirmCreateTasks.replace("{count}", String(lines.length)))) return;
    setSaving(true); setError(""); setMessage("");
    let created = 0;
    try {
      for (const line of lines) {
        const response = await fetch(API_URL + "/api/diary/entries", {
          method: "POST", headers,
          body: JSON.stringify({ type: "task", title: line.slice(0, 240), body_md: "", category_key: "misc", lang: isRu ? "ru" : "en", tz: Intl.DateTimeFormat().resolvedOptions().timeZone, due_at: null, start_at: null, tag_ids: [] }),
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "voice_task_create_failed");
        created++;
      }
      setMessage(t.voiceTasksCreated.replace("{count}", String(created)));
      setVoiceTranscript("");
      setActiveTab("notes");
      await load();
    } catch (e) {
      if (created > 0) {
        setVoiceTranscript(lines.slice(created).join("\n"));
        setError(t.voiceTasksPartial.replace("{count}", String(created)) + " " + (e as Error).message);
      } else setError((e as Error).message);
    }
    finally { setSaving(false); }
  }

  async function analyzeVoiceTranscript() {
    const text = voiceTranscript.trim();
    if (!text || !voiceAiConsent || voiceAiLoading) return;
    setVoiceAiLoading(true); setError(""); setVoiceAiReply(""); setVoiceAiTasks([]); setVoiceAiNote("");
    try {
      const response = await fetch(API_URL + "/api/diary/assistant", {
        method: "POST", headers,
        body: JSON.stringify({ text, lang: isRu ? "ru" : "en", tz: settings.tz, history: voiceAiHistory }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "diary_ai_unavailable");
      const reply = String(result.assistant?.reply || "");
      setVoiceAiReply(reply);
      setVoiceAiHistory(current => [...current, { role: "user" as const, content: text }, { role: "assistant" as const, content: reply }].slice(-8));
      setVoiceTranscript("");
      setVoiceAiTasks(Array.isArray(result.assistant?.tasks) ? result.assistant.tasks : []);
      setVoiceAiNote(String(result.assistant?.note || ""));
    } catch (e) {
      const message = (e as Error).message;
      setError(message === "diary_ai_rate_limited" ? t.aiRateLimited : t.aiUnavailable);
    } finally { setVoiceAiLoading(false); }
  }

  function clearVoiceConversation() {
    setVoiceAiHistory([]); setVoiceAiReply(""); setVoiceAiTasks([]); setVoiceAiNote(""); setVoiceTranscript("");
    stopAssistantSpeech();
  }

  function speakAssistantReply() {
    if (!voiceAiReply || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(voiceAiReply);
    utterance.lang = isRu ? "ru-RU" : "en-US";
    utterance.onend = () => setVoiceSpeaking(false);
    utterance.onerror = () => setVoiceSpeaking(false);
    setVoiceSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function stopAssistantSpeech() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceSpeaking(false);
  }

  async function createAssistantTasks() {
    if (!voiceAiTasks.length || saving) return;
    if (!window.confirm(t.confirmCreateTasks.replace("{count}", String(voiceAiTasks.length)))) return;
    setSaving(true); setError("");
    let created = 0;
    try {
      for (const task of voiceAiTasks) {
        const response = await fetch(API_URL + "/api/diary/entries", {
          method: "POST", headers,
          body: JSON.stringify({ type: "task", title: task.title, body_md: "", category_key: "misc", lang: isRu ? "ru" : "en", tz: settings.tz, due_at: task.due_at, start_at: null, tag_ids: [] }),
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "voice_task_create_failed");
        created++;
      }
      setVoiceAiTasks([]); setMessage(t.voiceTasksCreated.replace("{count}", String(created)));
      setActiveTab("notes"); await load();
    } catch (error) {
      if (created > 0) {
        setVoiceAiTasks(current => current.slice(created));
        setError(t.voiceTasksPartial.replace("{count}", String(created)));
      } else setError((error as Error).message);
    } finally { setSaving(false); }
  }

  function useAssistantNote() {
    const note = voiceAiNote.trim();
    if (!note) return;
    setEditing(""); setTagIds([]); setTitle(note.split("\n")[0].slice(0, 240)); setBody(note); setKind("note"); setCategory("misc"); setDate("");
    setActiveTab("notes"); setMessage(t.voiceDraftReady);
  }

  async function createTag() {
    const name = newTagName.trim();
    if (!name || !token) return;
    try {
      const response = await fetch(API_URL + "/api/diary/tags", { method: "POST", headers, body: JSON.stringify({ name }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "tag_create_failed");
      setNewTagName("");
      setTags(current => [...current, result.tag].sort((a, b) => a.name.localeCompare(b.name)));
      setTagIds(current => [...current, result.tag.id]);
    } catch (e) { setError((e as Error).message); }
  }
  async function editTag(tag: Tag) {
    const name = window.prompt(t.renameTag, tag.name);
    if (name === null || !name.trim()) return;
    try {
      const response = await fetch(API_URL + "/api/diary/tags/" + tag.id, { method: "PATCH", headers, body: JSON.stringify({ name: name.trim() }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "tag_update_failed");
      await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function deleteTag(tag: Tag) {
    if (!window.confirm(t.confirmDeleteTag)) return;
    try {
      const response = await fetch(API_URL + "/api/diary/tags/" + tag.id, { method: "DELETE", headers });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "tag_delete_failed");
      setTagIds(current => current.filter(id => id !== tag.id));
      if (tagFilter === tag.id) setTagFilter("");
      await load();
    } catch (e) { setError((e as Error).message); }
  }

  async function openHistory(entry: Entry) {
    if (!token) return;
    setActiveTab("notes");
    setHistoryEntry(entry); setVersions([]); setHistoryLoading(true); setError("");
    try {
      const response = await fetch(API_URL + "/api/diary/entries/" + entry.id + "/versions", { headers, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "history_load_failed");
      setVersions(result.versions || []);
    } catch (e) { setError((e as Error).message); }
    finally { setHistoryLoading(false); }
  }
  async function restoreVersion(version: EntryVersion) {
    if (!historyEntry || restoringVersion || !window.confirm(t.confirmRestore)) return;
    setRestoringVersion(version.id); setError(""); setMessage("");
    try {
      const response = await fetch(API_URL + "/api/diary/entries/" + historyEntry.id + "/restore/" + version.id, {
        method: "POST", headers,
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "restore_failed");
      if (editing === historyEntry.id) clearEditor();
      setHistoryEntry(null); setVersions([]);
      setMessage(t.versionRestored);
      await load();
    } catch (e) { setError((e as Error).message); }
    finally { setRestoringVersion(""); }
  }

  async function updateEntry(entry: Entry, patch: Record<string, unknown>) {
    if (!token) return;
    const realId = resolveDiaryId(token, entry.id);
    const localOnly = isOfflineNow() || realId.startsWith("local-");
    if (localOnly) {
      queueEntryPatch(token, realId, patch);
      setEntries(current => current.map(item => item.id === entry.id ? { ...item, ...patch } : item));
      return;
    }
    try {
      const response = await fetch(API_URL + "/api/diary/entries/" + realId, {
        method: "PATCH", headers, body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "update_failed");
      setEntries(current => current.map(item => item.id === entry.id ? { ...item, ...patch } : item));
      await load();
    } catch (e) {
      if (isNetworkError(e)) {
        queueEntryPatch(token, realId, patch);
        setEntries(current => current.map(item => item.id === entry.id ? { ...item, ...patch } : item));
        return;
      }
      setError((e as Error).message);
    }
  }
  async function deleteEntry(entry: Entry) {
    if (!window.confirm(t.confirmDelete) || !token) return;
    const realId = resolveDiaryId(token, entry.id);
    const localOnly = isOfflineNow() || realId.startsWith("local-");
    if (localOnly) {
      queueEntryDelete(token, realId);
      if (editing === entry.id || editing === realId) clearEditor();
      setEntries(current => current.filter(item => item.id !== entry.id));
      return;
    }
    try {
      const response = await fetch(API_URL + "/api/diary/entries/" + realId, { method: "DELETE", headers });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "delete_failed");
      if (editing === entry.id || editing === realId) clearEditor();
      await load();
    } catch (e) {
      if (isNetworkError(e)) {
        queueEntryDelete(token, realId);
        if (editing === entry.id || editing === realId) clearEditor();
        setEntries(current => current.filter(item => item.id !== entry.id));
        return;
      }
      setError((e as Error).message);
    }
  }

  async function loadTrash() {
    if (!token) return;
    setTrashLoading(true); setError("");
    try {
      const allDeleted: Entry[] = [];
      let offset = 0;
      let hasMore = true;
      while (hasMore) {
        const response = await fetch(API_URL + "/api/diary/trash?limit=100&offset=" + offset, { headers, cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "trash_load_failed");
        allDeleted.push(...(result.entries || []));
        hasMore = Boolean(result.has_more);
        offset = Number(result.next_offset ?? offset + (result.entries || []).length);
        if (!result.entries?.length) hasMore = false;
      }
      setTrashEntries(allDeleted);
    } catch (e) { setError((e as Error).message); }
    finally { setTrashLoading(false); }
  }
  async function restoreDeletedEntry(entry: Entry) {
    try {
      const response = await fetch(API_URL + "/api/diary/entries/" + entry.id + "/restore", { method: "POST", headers });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "restore_failed");
      setMessage(t.restoredFromTrash);
      await Promise.all([load(), loadTrash()]);
    } catch (e) { setError((e as Error).message); }
  }

  const filtered = useMemo(() => entries.filter(entry => {
    if (Boolean(entry.archived) !== showArchived) return false;
    if (filter !== "all" && entry.category_key !== filter) return false;
    if (tagFilter && !(entry.tags || []).some(tag => tag.id === tagFilter)) return false;
    const q = query.trim().toLocaleLowerCase();
    if (q && !(entry.title + " " + entry.body_md).toLocaleLowerCase().includes(q)) return false;
    const at = when(entry);
    if (view === "day") return at !== null && dateKey(new Date(at)) === selected;
    if (view === "week") {
      if (!at) return false;
      const days = weekDays(period, settings.week_start);
      const start = new Date(days[0].getFullYear(), days[0].getMonth(), days[0].getDate()).getTime();
      const end = new Date(days[6].getFullYear(), days[6].getMonth(), days[6].getDate() + 1).getTime();
      return at >= start && at < end;
    }
    if (view === "month") return !at || (new Date(at).getFullYear() === period.getFullYear() && new Date(at).getMonth() === period.getMonth());
    return true;
  }), [entries, filter, tagFilter, query, view, period, selected, showArchived, settings.week_start]);
  const notesFiltered = entries.filter(entry => {
    if (Boolean(entry.archived) !== showArchived) return false;
    if (filter !== "all" && entry.category_key !== filter) return false;
    if (tagFilter && !(entry.tags || []).some(tag => tag.id === tagFilter)) return false;
    const q = query.trim().toLocaleLowerCase();
    return !q || (entry.title + " " + entry.body_md).toLocaleLowerCase().includes(q);
  });
  const selectedEntries = filtered.filter(entry => when(entry) !== null && dateKey(new Date(when(entry)!)) === selected);
  const cells = view === "week" ? weekDays(period, settings.week_start) : monthDays(period, settings.week_start);
  const weekdayLabels = settings.week_start === 0 ? [...t.weekdays.slice(6), ...t.weekdays.slice(0, 6)] : settings.week_start === 6 ? [...t.weekdays.slice(5), ...t.weekdays.slice(0, 5)] : t.weekdays;
  const periodLabel = view === "day"
    ? fromKey(selected).toLocaleDateString(isRu ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : period.toLocaleDateString(isRu ? "ru-RU" : "en-US", { month: "long", year: "numeric" });
  const today = new Date();
  const todayId = dateKey(today);
  const todayEntries = entries.filter(entry => when(entry) !== null && dateKey(new Date(when(entry)!)) === todayId && !entry.archived);
  const overdueTasks = entries.filter(entry => entry.type === "task" && entry.status !== "done" && entry.due_at !== null && entry.due_at < today.getTime() && !entry.archived);
  const enabledCategories = categories.filter(item => Boolean(item.enabled));
  const selectableCategories = categories.filter(item => Boolean(item.enabled) || item.key === category);

  function shiftPeriod(delta: number) {
    if (view === "day") {
      const next = new Date(period.getFullYear(), period.getMonth(), period.getDate() + delta);
      setPeriod(next);
      setSelected(dateKey(next));
      return;
    }
    setPeriod(old => view === "week"
      ? new Date(old.getFullYear(), old.getMonth(), old.getDate() + delta * 7)
      : new Date(old.getFullYear(), old.getMonth() + delta, 1));
  }

  function openDay(key: string) {
    setSelected(key);
    setPeriod(fromKey(key));
    setShowEmptyHours(false);
    setDayComposerOpen(false);
    setDayOpen(true);
  }

  function startDayNote(hour: number) {
    const [year, month, day] = selected.split("-").map(Number);
    const dateAtHour = new Date(year, month - 1, day, hour, 0, 0, 0);
    clearEditor();
    setKind("note");
    setCategory("misc");
    setDate(inputDate(dateAtHour.getTime()));
    setDayHour(hour);
    setDayOpen(true);
    setDayComposerOpen(true);
    setError("");
  }

  if (!signedIn) return (
    <main className="diary-page mx-auto max-w-4xl px-4 py-12">
      <section className="diary-panel mx-auto max-w-xl rounded-3xl border p-8 text-center shadow-sm">
        <div className="mb-2 text-5xl">📔</div>
        {addr ? (
          <button onClick={() => signIn().catch(e => setError((e as Error).message))}
            disabled={authBusy} className="mt-6 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white disabled:opacity-50">
            {authBusy ? t.signingIn : t.signIn}
          </button>
        ) : (
          <div className="mt-6 flex justify-center">
            <ConnectButton
              client={client}
              chain={chain}
              wallets={emailWallets}
              autoConnect={{ timeout: 5000 }}
              connectButton={{ label: isRu ? "Войти через HiMeet" : "Sign in with HiMeet", style: { borderRadius: 12, minHeight: 48, padding: "0 24px", fontWeight: 700 } }}
              connectModal={{ size: "compact", title: "HiMeet" }}
            />
          </div>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      </section>
    </main>
  );

  const Root = embedded ? "div" : "main";
  return (
    <Root className={"diary-page w-full " + (embedded ? "" : "mx-auto max-w-7xl px-3 pt-5 pb-24 sm:px-6 sm:pt-6 md:pb-8")}>
      <nav aria-label={t.diaryNavigation} className={embedded
        ? "mb-5 flex gap-1 overflow-x-auto rounded-2xl border bg-transparent p-2"
        : "fixed inset-x-0 bottom-0 z-50 flex justify-around gap-1 border-t bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-2 shadow-lg backdrop-blur dark:bg-slate-950/95 md:static md:mb-5 md:justify-start md:rounded-2xl md:border md:bg-transparent md:p-2 md:shadow-none md:dark:bg-transparent"}>
        {(["today","notes","calendar","voice","clock","settings"] as DiaryTab[]).map(tab => <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-current={activeTab === tab ? "page" : undefined}
          className={"flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold sm:text-xs md:flex-row md:flex-none md:gap-2 md:px-4 " + (activeTab === tab ? "bg-violet-600 text-white" : "opacity-70 hover:bg-violet-500/10")}>
          <span aria-hidden="true">{({today:"☀️",notes:"📝",calendar:"📅",voice:"🎙️",clock:"⏱️",settings:"⚙️"} as Record<DiaryTab,string>)[tab]}</span>
          <span className="truncate">{t.nav[tab]}</span>
        </button>)}
      </nav>
      {!embedded && <div className="mb-5">
        <a href={hrefForAppRoute("blogger-dashboard")} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/5 px-4 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-500/10 dark:text-violet-200">
          <span aria-hidden="true">✍️</span>{isRu ? "Для блогеров" : "Blogger workspace"}<span aria-hidden="true">→</span>
        </a>
      </div>}

      {toolAlert && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/40 bg-violet-500/10 p-3 text-sm font-semibold"><span className="min-w-0 flex-1">{toolAlert}</span>{ringing && <button type="button" onClick={stopRinging} className="diary-primary min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-white">{t.stopAlarmSound}</button>}<button type="button" onClick={() => { stopRinging(); setToolAlert(""); }} className="min-h-11 rounded-lg border px-3 py-2 text-xs">{t.close}</button></div>}
      <section className={"diary-panel mb-5 rounded-2xl border p-4 sm:p-5 " + (activeTab === "today" ? "" : "hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.todayOverview}</p>
            <h2 className="mt-1 text-xl font-extrabold">{today.toLocaleDateString(isRu ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long" })}</h2>
          </div>
          <button type="button" onClick={() => openDay(todayId)} className="diary-primary rounded-full px-4 py-2.5 text-sm font-semibold text-white">{t.openToday}</button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Metric value={overdueTasks.length} label={t.overdue} />
          <Metric value={todayEntries.filter(entry => entry.type === "task" && entry.status !== "done" && (entry.due_at ?? Number.MAX_SAFE_INTEGER) >= today.getTime()).length} label={t.dueToday} />
          <Metric value={todayEntries.filter(entry => entry.type === "event").length} label={t.todayEvents} />
        </div>
        {todayEntries.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
          {todayEntries.slice(0, 4).map(entry => <button key={entry.id} type="button" onClick={() => editEntry(entry)} className="inline-flex min-h-11 max-w-full items-center gap-1.5 truncate rounded-full border px-3 py-1.5 text-xs" style={{ borderColor: (categories.find(c => c.key === entry.category_key)?.color || "#94A3B8") + "70", backgroundColor: (categories.find(c => c.key === entry.category_key)?.color || "#94A3B8") + "18" }}>
            {entryStickers[entry.id] && <span className="text-base leading-none" aria-hidden="true">{entryStickers[entry.id]}</span>}
            {when(entry) ? new Date(when(entry)!).toLocaleTimeString(isRu ? "ru-RU" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: settings.clock_format === "12h", timeZone: settings.tz }) + " · " : ""}{entry.title || t.untitled}
          </button>)}
        </div>}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 space-y-5">
          <section className={"diary-panel rounded-2xl border p-4 sm:p-5 " + (activeTab === "notes" ? "" : "hidden")}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{editing ? t.editEntry : t.newEntry}</h2>
              {editing && <button onClick={clearEditor} className="text-sm underline opacity-70">{t.cancelEdit}</button>}
            </div>
            <div className="mb-4">
              <button type="button" onClick={() => setShowTemplates(value => !value)} aria-expanded={showTemplates} className="rounded-xl border px-3 py-2 text-sm font-medium">
                {showTemplates ? "−" : "+"} {t.templates}
              </button>
              {showTemplates && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {diaryTemplates.map(template => <button key={template.id} type="button" onClick={() => applyTemplate(template)} className="min-w-0 rounded-xl border p-3 text-left text-sm hover:border-violet-500 hover:bg-violet-500/5">
                  <span className="block font-medium">{t[template.label as keyof Dictionary] as string}</span>
                  <span className="mt-1 block text-xs opacity-60">{t.spheres[template.category as keyof typeof t.spheres]}</span>
                </button>)}
              </div>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm"><span className="mb-1 block opacity-70">{t.entryType}</span>
                <select value={kind} onChange={e => setKind(e.target.value as "note" | "task" | "event")} className="w-full rounded-xl border bg-transparent px-3 py-3">
                  <option value="note">{t.note}</option><option value="task">{t.task}</option><option value="event">{t.event}</option>
                </select>
              </label>
              <label className="text-sm"><span className="mb-1 block opacity-70">{t.sphere}</span>
                <select value={category} onChange={e => setCategory(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-3">
                  {selectableCategories.map(c => <option key={c.key} value={c.key}>{sphereStickers[c.key] || emoji[c.key] || "📌"} {t.spheres[c.key as keyof typeof t.spheres] || c.title}</option>)}
                </select>
              </label>
            </div>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={240} placeholder={t.entryTitle} className="mt-3 w-full rounded-xl border bg-transparent px-3 py-3" />
            <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={40000} rows={4} placeholder={t.entryBody} className="mt-3 w-full resize-y rounded-xl border bg-transparent px-3 py-3" />
            <div className="mt-3 rounded-2xl border border-violet-500/20 bg-violet-500/[.03] p-3">
              <p className="mb-2 text-sm font-medium">{isRu ? "Наклейка" : "Sticker"}</p>
              <StickerPicker value={stickerDraft} onChange={setStickerDraft} />
            </div>
            <div className="diary-attachments mt-3 rounded-2xl border p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">{t.attachments}</p>
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold">{t.addFiles}<input type="file" multiple className="sr-only" accept="image/*,application/pdf,text/plain,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation,audio/*" onChange={e => { const selected = Array.from(e.target.files || []); const valid = selected.filter(file => file.size <= 4 * 1024 * 1024); if (valid.length !== selected.length) setError(t.fileTooLarge); setPendingFiles(current => [...current, ...valid]); e.currentTarget.value = ""; }} /></label>
                  <button type="button" onClick={() => void toggleRecording()} disabled={!recording && !saveVoiceAudio && !saveVoiceTranscript} className={"rounded-full px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 " + (recording ? "bg-rose-600" : "bg-violet-600")}>{recording ? t.stopRecording : t.recordVoice}</button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={saveVoiceAudio} disabled={recording} onChange={event => setSaveVoiceAudio(event.target.checked)} />{t.keepVoiceAudio}</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={saveVoiceTranscript} disabled={recording} onChange={event => { setSaveVoiceTranscript(event.target.checked); if (!event.target.checked) { recognitionRef.current?.stop(); captureTranscriptRef.current = false; } }} />{t.keepVoiceTranscript}</label>
              </div>
              {saveVoiceTranscript && <label className="mt-2 flex items-start gap-2 text-xs opacity-80"><input type="checkbox" checked={voiceConsent} onChange={event => { const allowed = event.target.checked; setVoiceConsent(allowed); if (!allowed) stopVoiceRecognition(); }} className="mt-0.5" /><span>{t.voiceConsent}</span></label>}
              {savedAttachments.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2">{savedAttachments.map(attachment => <div key={attachment.id} className="flex min-w-0 items-center gap-2 rounded-xl border p-2"><PrivateAttachment attachment={attachment} headers={headers} t={t} /><button type="button" onClick={() => void removeSavedAttachment(attachment)} className="shrink-0 rounded-lg border px-2 py-1 text-xs">{t.removeFile}</button></div>)}</div>}
              {pendingFiles.length > 0 && <ul className="mt-3 space-y-2">{pendingFiles.map((file, index) => <li key={file.name + file.lastModified + index} className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-violet-500/5 px-3 py-2 text-xs"><span className="min-w-0 truncate">{file.name} · {(file.size / 1024).toFixed(0)} KB</span><button type="button" onClick={() => setPendingFiles(current => current.filter(item => item !== file))} className="shrink-0 rounded-lg border px-2 py-1">{t.removeFile}</button></li>)}</ul>}
              <p className="mt-2 text-xs opacity-60">{t.attachmentHint}</p>
            </div>
            <div className="mt-3 rounded-xl border p-3">
              <p className="mb-2 text-sm font-medium">{t.tags}</p>
              {tags.length ? <div className="flex flex-wrap gap-2">{tags.map(tag => <label key={tag.id} className="flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs">
                <input type="checkbox" checked={tagIds.includes(tag.id)} onChange={e => setTagIds(current => e.target.checked ? [...current, tag.id] : current.filter(id => id !== tag.id))} />
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />{tag.name}
              </label>)}</div> : <p className="text-xs opacity-60">{t.noTags}</p>}
              <div className="mt-3 flex gap-2"><input value={newTagName} onChange={e => setNewTagName(e.target.value)} maxLength={40} placeholder={t.newTag} className="min-w-0 flex-1 rounded-lg border bg-transparent px-3 py-2 text-sm" />
                <button type="button" onClick={createTag} disabled={!newTagName.trim()} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">{t.addTag}</button></div>
            </div>
            <label className="mt-3 block max-w-sm text-sm"><span className="mb-1 block opacity-70">{t.dateTime}</span>
              <input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-3" />
            </label>
            {kind === "event" && <p className="mt-2 text-xs opacity-70">{t.calendarReminderHint}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={saveEntry} disabled={saving || recording || voiceListening || (!title.trim() && !body.trim() && pendingFiles.length === 0 && savedAttachments.length === 0)} className="diary-primary rounded-full px-5 py-3 font-semibold text-white disabled:opacity-50">
                {saving ? t.saving : editing ? t.saveChanges : t.save}
              </button>
              {!editing && <button onClick={clearEditor} className="rounded-xl border px-4 py-3 text-sm">{t.clear}</button>}
            </div>
          </section>

          <section className={"diary-panel rounded-2xl border p-4 sm:p-5 " + (activeTab === "notes" ? "" : "hidden")}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{t.myNotes}</h2>
              <button type="button" onClick={() => setShowArchived(value => !value)} className="rounded-lg border px-3 py-2 text-xs">{showArchived ? t.showActive : t.showArchived}</button>
            </div>
            <div className="mb-3 grid gap-2 sm:grid-cols-3">
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder={t.search} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm" />
              <select value={filter} onChange={event => setFilter(event.target.value)} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm">
                <option value="all">{t.allSpheres}</option>{categories.map(item => <option key={item.key} value={item.key}>{t.spheres[item.key as keyof typeof t.spheres] || item.title}</option>)}
              </select>
              <select value={tagFilter} onChange={event => setTagFilter(event.target.value)} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm">
                <option value="">{t.allTags}</option>{tags.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">{notesFiltered.length ? notesFiltered.map(entry => <EntryRow key={entry.id} token={token || ""} entry={entry} sticker={entryStickers[entry.id]} categories={categories} t={t} headers={headers} onEdit={editEntry} onDelete={deleteEntry} onHistory={openHistory}
              onToggle={done => updateEntry(entry, { status: done ? "done" : "open" })} onArchive={item => updateEntry(item, { archived: item.archived ? 0 : 1 })} />) : <p className="rounded-xl border p-5 text-sm opacity-60">{t.noEntries}</p>}</div>
          </section>

          {historyEntry && <section className={"diary-panel rounded-2xl border p-4 sm:p-5 " + (activeTab === "notes" ? "" : "hidden")}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><h2 className="font-semibold">{t.versionHistory}</h2><p className="text-sm opacity-60">{historyEntry.title || t.untitled}</p></div>
              <button onClick={() => { setHistoryEntry(null); setVersions([]); }} className="rounded-lg border px-3 py-2 text-sm">{t.close}</button>
            </div>
            {historyLoading ? <p className="text-sm opacity-60">{t.loading}</p> : versions.length ? <div className="space-y-2">
              {versions.map(version => <div key={version.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                <div className="min-w-0"><p className="break-words text-sm font-medium">{version.title || t.untitled}</p>
                  <time className="text-xs opacity-60" dateTime={new Date(version.created_at).toISOString()}>{new Date(version.created_at).toLocaleString(isRu ? "ru-RU" : "en-US")}</time>
                </div>
                <button onClick={() => restoreVersion(version)} disabled={!!restoringVersion} className="shrink-0 rounded-lg border px-3 py-2 text-xs disabled:opacity-50">
                  {restoringVersion === version.id ? t.restoring : t.restoreVersion}
                </button>
              </div>)}
            </div> : <p className="text-sm opacity-60">{t.noVersions}</p>}
          </section>}

          <section className={"diary-panel rounded-2xl border p-4 sm:p-5 " + (activeTab === "calendar" ? "" : "hidden")}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.planner}</p><h2 className="diary-period-title mt-1 text-2xl font-extrabold sm:text-3xl">{periodLabel}</h2></div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => shiftPeriod(-1)} aria-label={t.previous} className="rounded-lg border px-3 py-2">‹</button>
                <button onClick={() => { const now = new Date(); setPeriod(now); setSelected(dateKey(now)); setDayOpen(false); }} className="rounded-lg border px-3 py-2 text-sm">{t.today}</button>
                <button onClick={() => shiftPeriod(1)} aria-label={t.next} className="rounded-lg border px-3 py-2">›</button>
                <button onClick={() => setShowArchived(value => !value)} className="rounded-lg border px-3 py-2 text-sm">{showArchived ? t.showActive : t.showArchived}</button>
                <button onClick={() => { const next = !showTrash; setShowTrash(next); if (next) void loadTrash(); }} className="rounded-lg border px-3 py-2 text-sm">{showTrash ? t.hideTrash : t.trash}</button>
                <div className="flex flex-wrap rounded-lg border p-1">{(["day", "week", "month", "list"] as View[]).map(v =>
                  <button key={v} onClick={() => { setView(v); if (v === "day") setPeriod(fromKey(selected)); }} className={"rounded-md px-3 py-1.5 text-sm " + (view === v ? "bg-violet-600 text-white" : "opacity-70")}>{t.views[v]}</button>)}</div>
              </div>
            </div>
            {showTrash && <section className="mb-4 rounded-2xl border p-4">
              <div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-semibold">{t.trash}</h3>
                <span className="text-xs opacity-60">{t.trashRetention}</span></div>
              {trashLoading ? <p className="text-sm opacity-60">{t.loading}</p> : trashEntries.length ? <div className="space-y-2">
                {trashEntries.map(entry => <div key={entry.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                  <div className="min-w-0"><p className="break-words text-sm font-medium">{entry.title || t.untitled}</p>
                    <p className="text-xs opacity-60">{new Date(Number(entry.deleted_at || entry.updated_at)).toLocaleString(isRu ? "ru-RU" : "en-US")}</p></div>
                  <button type="button" onClick={() => void restoreDeletedEntry(entry)} className="shrink-0 rounded-lg border px-3 py-2 text-xs">{t.restoreFromTrash}</button>
                </div>)}
              </div> : <p className="text-sm opacity-60">{t.trashEmpty}</p>}
            </section>}
            <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm" />
              <select value={filter} onChange={e => setFilter(e.target.value)} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm">
                <option value="all">{t.allSpheres}</option>{categories.map(c => <option key={c.key} value={c.key}>{t.spheres[c.key as keyof typeof t.spheres] || c.title}</option>)}
              </select>
              <select value={tagFilter} onChange={e => setTagFilter(e.target.value)} className="min-w-0 rounded-xl border bg-transparent px-3 py-2.5 text-sm">
                <option value="">{t.allTags}</option>{tags.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
              </select>
            </div>

            {view === "day" ? <div className="space-y-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs opacity-60">{showEmptyHours ? (isRu ? "Показаны все часы дня" : "All hours are shown") : (isRu ? "Показаны только часы с записями" : "Only hours with entries are shown")}</p>
                <button type="button" onClick={() => setShowEmptyHours(value => !value)} className="rounded-lg border px-3 py-2 text-xs font-semibold">{showEmptyHours ? (isRu ? "Скрыть пустые часы" : "Hide empty hours") : (isRu ? "Показать все 24 часа" : "Show all 24 hours")}</button>
              </div>
              {selectedEntries.length === 0 && !showEmptyHours && <p className="rounded-xl border p-4 text-sm opacity-60">{t.noEntriesForDay}</p>}
              {Array.from({ length: 24 }, (_, hour) => {
                const hourEntries = selectedEntries.filter(entry => new Date(when(entry)!).getHours() === hour);
                if (!showEmptyHours && hourEntries.length === 0) return null;
                return <div key={hour} className="grid grid-cols-[58px_minmax(0,1fr)] gap-2 rounded-xl border p-2 sm:grid-cols-[72px_minmax(0,1fr)] sm:p-3">
                  <div className="pt-2 text-sm font-bold tabular-nums text-violet-600">{String(hour).padStart(2, "0")}:00</div>
                  <div className="min-w-0 space-y-2">
                    {hourEntries.length ? hourEntries.map(entry => <EntryRow key={entry.id} token={token || ""} entry={entry} sticker={entryStickers[entry.id]} categories={categories} t={t} headers={headers} onEdit={editEntry} onDelete={deleteEntry} onHistory={openHistory}
                      onToggle={done => updateEntry(entry, { status: done ? "done" : "open" })} onArchive={item => updateEntry(item, { archived: item.archived ? 0 : 1 })} />)
                      : <p className="py-2 text-xs opacity-40">{t.emptyHour}</p>}
                    <button type="button" onClick={() => startDayNote(hour)} className="rounded-lg border border-dashed border-violet-400/40 px-2.5 py-1.5 text-xs font-semibold text-violet-600 hover:bg-violet-500/5">+ {t.addDayNote}</button>
                  </div>
                </div>;
              })}
            </div> : view !== "list" ? <>
              <div className="space-y-1">
                <div className="grid grid-cols-7 gap-1">
                  {weekdayLabels.map(day => <div key={day} className="py-2 text-center text-xs font-semibold opacity-60">{day}</div>)}
                </div>
                <div className="diary-calendar-grid grid grid-cols-7 gap-1">
                {cells.map(day => {
                  const key = dateKey(day);
                  const dayEntries = filtered.filter(entry => when(entry) !== null && dateKey(new Date(when(entry)!)) === key);
                  const otherMonth = day.getMonth() !== period.getMonth();
                  return <button key={key} onClick={() => openDay(key)}
                    data-selected={selected === key}
                    data-today={key === dateKey(new Date())}
                    data-other-month={otherMonth && view === "month"}
                    data-has-entries={dayEntries.length > 0}
                    className={"diary-calendar-day h-[112px] min-h-0 min-w-0 overflow-hidden rounded-xl border p-1.5 text-left sm:h-[136px] sm:p-2 " + (selected === key ? "is-selected " : "") + (otherMonth && view === "month" ? "is-other-month" : "")}>
                    <span className="text-xs font-medium">{day.getDate()}</span>
                    <span className="mt-1 flex flex-col gap-1">{dayEntries.slice(0, 2).map(entry =>
                      <span key={entry.id} className="diary-calendar-entry block w-full min-w-0 truncate rounded px-1 py-0.5 text-left text-[10px]" style={{ backgroundColor: (categories.find(c => c.key === entry.category_key)?.color || "#94A3B8") + "25" }}>
                        {entryStickers[entry.id] ? entryStickers[entry.id] + " " : ""}{when(entry) ? new Date(when(entry)!).toLocaleTimeString(isRu ? "ru-RU" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: settings.clock_format === "12h", timeZone: settings.tz }) + " " : ""}{entry.type === "task" ? "☑ " : entry.type === "event" ? "◷ " : "• "}{entry.title || t.untitled}
                      </span>)}
                      {dayEntries.length > 2 && <span className="text-[10px] opacity-60">+{dayEntries.length - 2}</span>}</span>
                  </button>;
                })}
                </div>
              </div>

            </> : <div className="space-y-2">{filtered.length ? filtered.map(entry =>
              <EntryRow key={entry.id} token={token || ""} entry={entry} sticker={entryStickers[entry.id]} categories={categories} t={t} headers={headers} onEdit={editEntry} onDelete={deleteEntry} onHistory={openHistory}
                onToggle={done => updateEntry(entry, { status: done ? "done" : "open" })} onArchive={item => updateEntry(item, { archived: item.archived ? 0 : 1 })} />)
              : <p className="rounded-xl border p-5 text-sm opacity-60">{t.noEntries}</p>}</div>}
            {loading && <p className="mt-3 text-xs opacity-60">{t.loading}</p>}
          </section>
        </div>

        <aside className={"min-w-0 space-y-4 " + (activeTab === "notes" || activeTab === "calendar" || activeTab === "today" ? "" : "hidden")}>
          <section className="diary-panel rounded-2xl border p-4"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-semibold">{t.lifeSpheres}</h2>
            <button type="button" onClick={() => setShowSphereSettings(value => !value)} aria-expanded={showSphereSettings} className="text-xs underline opacity-70">{t.manageSpheres}</button></div>
            <div className="grid grid-cols-2 gap-2">{enabledCategories.map(c =>
              <button key={c.key} onClick={() => { setCategory(c.key); setFilter(c.key); }}
                style={category === c.key ? { borderColor: c.color, backgroundColor: c.color + "20" } : { borderColor: c.color + "45" }}
                className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border p-2 text-left text-sm transition hover:brightness-105">
                <span className="text-lg leading-none" aria-hidden="true">{sphereStickers[c.key] || emoji[c.key] || "📌"}</span><span className="truncate">{t.spheres[c.key as keyof typeof t.spheres] || c.title}</span>
              </button>)}</div>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={() => setSpherePickerOpen(value => !value)} aria-expanded={spherePickerOpen} className="text-xs font-semibold text-violet-700 underline dark:text-violet-200">{isRu ? "Наклейки для сфер" : "Sphere stickers"}</button>
            </div>
            {spherePickerOpen && <div className="mt-3 space-y-3 border-t pt-3">
              {enabledCategories.map(c => <div key={c.key} className="rounded-xl border border-violet-500/15 p-2">
                <p className="mb-2 flex items-center gap-2 text-sm font-medium"><span aria-hidden="true">{sphereStickers[c.key] || emoji[c.key] || "📌"}</span><span className="truncate">{t.spheres[c.key as keyof typeof t.spheres] || c.title}</span></p>
                <StickerPicker value={sphereStickers[c.key] || ""} onChange={sticker => updateSphereSticker(c.key, sticker)} stickers={stickersForSphere(c.key)} />
              </div>)}
            </div>}
            {showSphereSettings && <div className="mt-4 space-y-2 border-t pt-3">
              <p className="text-xs opacity-60">{t.sphereSettingsHint}</p>
              {categories.map(c => <label key={c.key} className="flex items-center justify-between gap-3 rounded-lg px-1 py-1.5 text-sm">
                <span className="flex min-w-0 items-center gap-2"><span>{sphereStickers[c.key] || emoji[c.key] || "📌"}</span><span className="truncate">{t.spheres[c.key as keyof typeof t.spheres] || c.title}</span></span>
                <input type="checkbox" checked={Boolean(c.enabled)} onChange={() => void toggleSphere(c)} aria-label={(t.spheres[c.key as keyof typeof t.spheres] || c.title) + ": " + t.enabled} className="h-4 w-4 shrink-0 accent-violet-600" />
              </label>)}
            </div>}
          </section>
          <section className="diary-panel rounded-2xl border p-4"><h2 className="mb-3 font-semibold">{t.manageTags}</h2>
            {tags.length ? <div className="space-y-2">{tags.map(tag => <div key={tag.id} className="flex min-w-0 items-center gap-2 text-sm">
              <button onClick={() => setTagFilter(tagFilter === tag.id ? "" : tag.id)} className={"min-w-0 flex-1 truncate rounded-lg border px-2 py-2 text-left " + (tagFilter === tag.id ? "border-violet-500 bg-violet-500/10" : "")}>
                <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />{tag.name}
              </button>
              <button onClick={() => editTag(tag)} aria-label={t.renameTag} className="rounded-lg border px-2 py-2 text-xs">{t.edit}</button>
              <button onClick={() => deleteTag(tag)} aria-label={t.delete} className="rounded-lg border px-2 py-2 text-xs">{t.delete}</button>
            </div>)}</div> : <p className="text-sm opacity-60">{t.noTags}</p>}
          </section>
          <section className="diary-panel rounded-2xl border p-4"><h2 className="mb-3 font-semibold">{t.summary}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Metric value={entries.length} label={t.totalEntries} />
              <Metric value={entries.filter(e => e.type === "task" && e.status !== "done").length} label={t.openTasks} />
              <Metric value={entries.filter(e => e.type === "task" && e.status === "done").length} label={t.completedTasks} />
              <Metric value={entries.filter(e => e.type === "event").length} label={t.events} />
            </div>
          </section>
        </aside>
      </div>
      {activeTab === "voice" && <section className="diary-panel mb-5 rounded-2xl border p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.nav.voice}</p>
        <h2 className="mt-1 text-2xl font-bold">{t.voiceAssistant}</h2>
        <p className="mt-2 text-sm opacity-70">{t.voicePrivacy}</p>
        <label className="mt-4 flex items-start gap-3 rounded-xl border p-3 text-sm">
          <input type="checkbox" checked={voiceConsent} onChange={event => { const allowed = event.target.checked; setVoiceConsent(allowed); if (!allowed) stopVoiceRecognition(); }} className="mt-1 h-4 w-4 accent-violet-600" />
          <span>{t.voiceConsent}</span>
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          {!voiceListening ? <button type="button" onClick={startVoiceRecognition} disabled={!voiceConsent} className="diary-primary rounded-full px-5 py-3 font-semibold text-white disabled:opacity-40">{t.startListening}</button>
            : <button type="button" onClick={stopVoiceRecognition} className="rounded-full bg-rose-600 px-5 py-3 font-semibold text-white">{t.stopListening}</button>}
          <button type="button" onClick={() => setVoiceTranscript("")} className="rounded-full border px-4 py-3 text-sm">{t.clear}</button>
        </div>
        <label className="mt-4 flex items-start gap-3 rounded-xl border p-3 text-sm">
          <input type="checkbox" checked={voiceAiConsent} onChange={event => setVoiceAiConsent(event.target.checked)} className="mt-1 h-4 w-4 accent-violet-600" />
          <span>{t.voiceAiConsent}</span>
        </label>
        <button type="button" onClick={() => void analyzeVoiceTranscript()} disabled={!voiceTranscript.trim() || !voiceAiConsent || voiceAiLoading} className="diary-primary mt-3 rounded-full px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">
          {voiceAiLoading ? t.aiThinking : t.askVoiceAi}
        </button>
        {voiceAiHistory.length > 0 && <div className="mt-4 space-y-2 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{t.voiceAssistant}</h3><button type="button" onClick={clearVoiceConversation} className="rounded-full border px-3 py-1.5 text-xs">{t.clearConversation}</button></div>
          {voiceAiHistory.map((item, index) => <div key={index} className={"rounded-lg p-3 text-sm whitespace-pre-wrap " + (item.role === "user" ? "bg-violet-500/10" : "bg-black/5 dark:bg-white/5")}><span className="mb-1 block text-xs font-semibold opacity-60">{item.role === "user" ? t.you : t.voiceAssistant}</span>{item.content}</div>)}
          <div className="flex gap-2"><button type="button" onClick={speakAssistantReply} className="rounded-full border px-3 py-2 text-xs">{t.listenToReply}</button>{voiceSpeaking && <button type="button" onClick={stopAssistantSpeech} className="rounded-full border px-3 py-2 text-xs">{t.stopSpeaking}</button>}</div>
        </div>}
        {voiceAiNote && <div className="mt-3 rounded-xl border p-4"><h3 className="font-semibold">{t.suggestedNote}</h3><p className="mt-2 whitespace-pre-wrap text-sm">{voiceAiNote}</p><button type="button" onClick={useAssistantNote} className="mt-3 rounded-full border px-4 py-2 text-sm">{t.useAssistantNote}</button></div>}
        {voiceAiTasks.length > 0 && <div className="mt-3 rounded-xl border p-4">
          <h3 className="font-semibold">{t.suggestedTasks} ({voiceAiTasks.length})</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">{voiceAiTasks.map((task, index) => <li key={index}>{task.title}{task.due_at ? <span className="ml-2 opacity-60">{new Date(task.due_at).toLocaleString(isRu ? "ru-RU" : "en-US")}</span> : null}</li>)}</ul>
          <button type="button" onClick={() => void createAssistantTasks()} disabled={saving} className="diary-primary mt-3 rounded-full px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{t.createSuggestedTasks}</button>
        </div>}
        <textarea value={voiceTranscript} onChange={event => setVoiceTranscript(event.target.value)} rows={8} placeholder={t.voicePlaceholder} className="mt-4 w-full rounded-xl border bg-transparent p-3 text-sm" />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => useVoiceTranscript(false)} disabled={!voiceTranscript.trim()} className="rounded-full border px-4 py-2.5 text-sm disabled:opacity-40">{t.makeVoiceNote}</button>
          <button type="button" onClick={() => useVoiceTranscript(true)} disabled={!voiceTranscript.trim()} className="rounded-full border px-4 py-2.5 text-sm disabled:opacity-40">{t.makeVoiceTask}</button>
          <button type="button" onClick={() => void createTasksFromTranscript()} disabled={!voiceTranscript.trim() || saving} className="rounded-full border px-4 py-2.5 text-sm disabled:opacity-40">{t.createTasksFromLines}</button>
        </div>
      </section>}
      {activeTab === "clock" && <section className="diary-panel mb-5 rounded-2xl border p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.nav.clock}</p>
        <h2 className="mt-1 text-2xl font-bold">{t.timers} & {t.alarms}</h2>
        <div className="mt-4 rounded-2xl border p-4 text-center">
          <p className="text-xs opacity-60">{settings.tz}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{new Intl.DateTimeFormat(isRu ? "ru-RU" : "en-US", { timeZone: safeTimezone(settings.tz), hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: settings.clock_format === "12h" }).format(new Date(clockNow))}</p>
          <p className="mt-1 text-sm opacity-60">{new Intl.DateTimeFormat(isRu ? "ru-RU" : "en-US", { timeZone: safeTimezone(settings.tz), dateStyle: "full" }).format(new Date(clockNow))}</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([{name:"Warsaw",zone:"Europe/Warsaw"},{name:"London",zone:"Europe/London"},{name:"New York",zone:"America/New_York"},{name:"Tokyo",zone:"Asia/Tokyo"}] as const).map(city => <div key={city.zone} className="rounded-xl border p-3 text-center">
            <p className="text-xs opacity-60">{city.name}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">{new Intl.DateTimeFormat("en-GB", { timeZone: city.zone, hour:"2-digit", minute:"2-digit", hour12:false }).format(new Date(clockNow))}</p>
          </div>)}
        </div>
        <section className="mt-5 rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">{t.pomodoro}</h3>
            <p className="mt-1 text-xs opacity-65">{t.pomodoroHint}</p>
            <p className="text-sm opacity-70">{t.pomodoroTodayFocus}: <strong className="tabular-nums">{Math.floor(pomodoroTodayFocus / 3600)}h {Math.floor((pomodoroTodayFocus % 3600) / 60)}m</strong></p>
          </div>
          {!pomodoroActive ? <>
            <div className="mt-3 flex flex-wrap gap-2">
              {([{value:"focus",label:t.pomodoroFocus},{value:"short_break",label:t.pomodoroShortBreak},{value:"long_break",label:t.pomodoroLongBreak}] as const).map(item => <button key={item.value} type="button" onClick={() => setPomodoroMode(item.value)} className={"rounded-full border px-3 py-2 text-sm " + (pomodoroMode === item.value ? "border-violet-500 bg-violet-500/10" : "")}>{item.label}</button>)}
            </div>
            <button type="button" onClick={() => void startPomodoro()} disabled={pomodoroBusy} className="diary-primary mt-3 rounded-full px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{pomodoroBusy ? t.saving : t.pomodoroStart}</button>
          </> : <>
            <p className="mt-3 text-sm opacity-70">{t.pomodoroActive} · {pomodoroActive.mode === "focus" ? t.pomodoroFocus : pomodoroActive.mode === "short_break" ? t.pomodoroShortBreak : t.pomodoroLongBreak}</p>
            <p className="mt-1 text-center text-5xl font-bold tabular-nums">{formatRemaining(Math.max(0, pomodoroActive.planned_seconds - pomodoroActive.elapsed_seconds - (pomodoroActive.status === "running" ? Math.max(0, Math.floor((pomodoroNow - Number(pomodoroActive.current_started_at || pomodoroNow)) / 1000)) : 0)) * 1000)}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {pomodoroActive.status === "running" ? <button type="button" onClick={() => void updatePomodoro("pause")} disabled={pomodoroBusy} className="rounded-full border px-4 py-2 text-sm">{t.pomodoroPause}</button> : <button type="button" onClick={() => void updatePomodoro("resume")} disabled={pomodoroBusy} className="rounded-full border px-4 py-2 text-sm">{t.pomodoroResume}</button>}
              <button type="button" onClick={() => void updatePomodoro("complete")} disabled={pomodoroBusy} className="diary-primary rounded-full px-4 py-2 text-sm font-semibold text-white">{t.pomodoroComplete}</button>
              <button type="button" onClick={() => void updatePomodoro("cancel")} disabled={pomodoroBusy} className="rounded-full border px-4 py-2 text-sm">{t.pomodoroCancel}</button>
            </div>
          </>}
          <div className="mt-4 border-t pt-3">
            <h4 className="text-sm font-semibold">{t.pomodoroRecent}</h4>
            {pomodoroRecent.length ? <ul className="mt-2 space-y-1 text-xs opacity-70">{pomodoroRecent.slice(0,5).map(session => <li key={session.id}>{session.mode === "focus" ? t.pomodoroFocus : session.mode === "short_break" ? t.pomodoroShortBreak : t.pomodoroLongBreak} · {Math.floor(session.elapsed_seconds / 60)} min · {new Date(session.started_at).toLocaleDateString(isRu ? "ru-RU" : "en-US")}</li>)}</ul> : <p className="mt-2 text-xs opacity-60">{t.pomodoroNoSessions}</p>}
          </div>
        </section>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border p-4">
            <h3 className="font-semibold">{t.timers}</h3>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.timerLabel}</span>
              <input value={timerLabel} onChange={event => setTimerLabel(event.target.value)} maxLength={80} className="w-full rounded-xl border bg-transparent px-3 py-2.5" placeholder={t.timers} />
            </label>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.timerMinutes}</span>
              <input type="number" min="0.1" max="10080" step="0.1" value={timerMinutes} onChange={event => setTimerMinutes(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5" />
            </label>
            <div className="mt-2 flex flex-wrap gap-2">{[25,5,15].map(minutes => <button key={minutes} type="button" onClick={() => setTimerMinutes(String(minutes))} className="rounded-full border px-3 py-1.5 text-xs">{minutes} min</button>)}</div>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.melody}</span>
              <select value={timerMelody} onChange={event => changeMelody(event.target.value as MelodyId, "timer")} className="w-full rounded-xl border bg-transparent px-3 py-2.5">
                {MELODY_OPTIONS.map(option => <option key={option.id} value={option.id}>{melodyLabel(option.id, isRu)}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void createTimer()} className="diary-primary mt-3 rounded-full px-4 py-2.5 text-sm font-semibold text-white">{t.startTimer}</button>
            <h4 className="mt-5 text-sm font-semibold">{t.activeTimers}</h4>
            <div className="mt-2 space-y-2">{tools.filter(tool => tool.type === "timer").map(tool => <div key={tool.id} className="flex items-center justify-between gap-3 rounded-xl border p-3">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{tool.label}</p><p className="text-lg font-bold tabular-nums">{formatRemaining(Number(tool.fire_at || 0) - clockNow)}</p><p className="text-xs opacity-60">{t.melody}: {melodyLabel(toolMelodies[tool.id] || selectedMelody, isRu)}</p></div>
              <button type="button" onClick={() => void deleteTool(tool)} className="rounded-lg border px-3 py-2 text-xs">{t.stopTimer}</button>
            </div>)}
            {!tools.some(tool => tool.type === "timer") && <p className="text-xs opacity-60">{t.noTimers}</p>}</div>
          </section>
          <section className="rounded-2xl border p-4">
            <h3 className="font-semibold">{t.alarms}</h3>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.alarmLabel}</span>
              <input value={alarmLabel} onChange={event => setAlarmLabel(event.target.value)} maxLength={80} className="w-full rounded-xl border bg-transparent px-3 py-2.5" placeholder={t.alarms} />
            </label>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.alarmTime}</span>
              <input type="time" value={alarmTime} onChange={event => setAlarmTime(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5" />
            </label>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={alarmRepeats} onChange={event => setAlarmRepeats(event.target.checked)} className="h-4 w-4 accent-violet-600" />{t.repeatDaily}</label>
            <label className="mt-3 block text-sm"><span className="mb-1 block opacity-70">{t.melody}</span>
              <select value={alarmMelody} onChange={event => changeMelody(event.target.value as MelodyId, "alarm")} className="w-full rounded-xl border bg-transparent px-3 py-2.5">
                {MELODY_OPTIONS.map(option => <option key={option.id} value={option.id}>{melodyLabel(option.id, isRu)}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void createAlarm()} className="diary-primary mt-3 rounded-full px-4 py-2.5 text-sm font-semibold text-white">{t.addAlarm}</button>
            {isNativeDiaryApp() && <button type="button" onClick={() => void enableNativeAlarms()} className="mt-2 rounded-full border px-4 py-2 text-sm font-semibold">
              {isRu ? "Разрешить системный будильник" : "Enable system alarms"}
            </button>}
            <h4 className="mt-5 text-sm font-semibold">{t.activeAlarms}</h4>
            <div className="mt-2 space-y-2">{tools.filter(tool => tool.type === "alarm").map(tool => <div key={tool.id} className="flex items-center justify-between gap-3 rounded-xl border p-3">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{tool.label}</p><p className="text-lg font-bold tabular-nums">{tool.time_of_day} <span className="text-xs font-normal opacity-60">{tool.repeat_daily ? t.daily : t.once}</span></p><p className="text-xs opacity-60">{t.melody}: {melodyLabel(toolMelodies[tool.id] || selectedMelody, isRu)}</p></div>
              <button type="button" onClick={() => void deleteTool(tool)} className="rounded-lg border px-3 py-2 text-xs">{t.deleteAlarm}</button>
            </div>)}
            {!tools.some(tool => tool.type === "alarm") && <p className="text-xs opacity-60">{t.noAlarms}</p>}</div>
          </section>
        </div>
        <div className="mt-4 rounded-xl border p-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => {
              if (soundEnabled) { void previewDiaryMelody(selectedMelody); return; }
              void enableDiarySound();
              if (!pushEnabled) void allowNotifications(false);
            }} className="rounded-full border px-4 py-2 text-sm">{soundEnabled ? t.soundEnabled : t.enableSoundAlerts}</button>
            <button type="button" onClick={() => void (pushEnabled ? disableBackgroundPush() : allowNotifications())} disabled={pushBusy} className="rounded-full border px-4 py-2 text-sm disabled:opacity-50">{pushBusy ? t.saving : pushEnabled ? t.disableBackgroundPush : t.enableBackgroundPush}</button>
          </div>
          <label className="mt-3 block max-w-xs text-sm"><span className="mb-1 block opacity-70">{t.melody}</span>
            <select value={selectedMelody} onChange={event => changeMelody(event.target.value as MelodyId, "global")} className="w-full rounded-xl border bg-transparent px-3 py-2.5">
              {MELODY_OPTIONS.map(option => <option key={option.id} value={option.id}>{melodyLabel(option.id, isRu)}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => void previewDiaryMelody(selectedMelody)} className="mt-2 rounded-full border px-4 py-2 text-sm">{t.playMelody}</button>
          <p className="mt-2 text-xs opacity-60">{soundStatus || (!soundEnabled ? t.soundPermissionHint : t.soundEnabled)}</p>
          <p className="mt-1 text-xs opacity-60">{t.melodyHint}</p>
          <p className="mt-1 text-xs opacity-60">{pushStatus || t.pushPermissionHint}</p>
          <p className="mt-1 text-xs opacity-60">{t.alarmLimitNotice}</p>
        </div>
      </section>}
      {activeTab === "settings" && <section className="diary-panel mb-5 max-w-2xl rounded-2xl border p-4 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.nav.settings}</p>
        <h2 className="mt-1 text-2xl font-bold">{t.diarySettings}</h2>
        <label className="mt-4 block text-sm"><span className="mb-1 block opacity-70">{t.timezone}</span>
          <input value={settings.tz} onChange={event => setSettings(current => ({ ...current, tz: event.target.value }))} placeholder="Europe/Warsaw" className="w-full rounded-xl border bg-transparent px-3 py-3" />
        </label>
        <label className="mt-4 block text-sm"><span className="mb-1 block opacity-70">{t.weekStart}</span>
          <select value={settings.week_start} onChange={event => setSettings(current => ({ ...current, week_start: Number(event.target.value) }))} className="w-full rounded-xl border bg-transparent px-3 py-3">
            <option value={1}>{t.monday}</option><option value={0}>{t.sunday}</option><option value={6}>{t.saturday}</option>
          </select>
        </label>
        <label className="mt-4 block text-sm"><span className="mb-1 block opacity-70">{t.clockFormat}</span>
          <select value={settings.clock_format} onChange={event => setSettings(current => ({ ...current, clock_format: event.target.value as "12h" | "24h" }))} className="w-full rounded-xl border bg-transparent px-3 py-3">
            <option value="24h">24h</option><option value="12h">12h</option>
          </select>
        </label>
        <button type="button" onClick={saveSettings} disabled={settingsSaving} className="diary-primary mt-5 rounded-full px-5 py-3 font-semibold text-white disabled:opacity-50">{settingsSaving ? t.saving : t.saveSettings}</button>
      </section>}
      {dayOpen && <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) { setDayOpen(false); setDayComposerOpen(false); } }}>
        <section role="dialog" aria-modal="true" aria-labelledby="diary-day-title" className="diary-panel my-auto w-full max-w-3xl rounded-3xl border p-4 shadow-2xl sm:p-6">
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-[.16em] text-violet-500">{t.dayView}</p>
              <h2 id="diary-day-title" className="mt-1 text-xl font-extrabold sm:text-2xl">{fromKey(selected).toLocaleDateString(isRu ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
              <p className="mt-1 text-xs opacity-60">{t.fullDayTimeline}</p>
            </div>
            <button type="button" onClick={() => { setDayOpen(false); setDayComposerOpen(false); }} className="rounded-xl border px-3 py-2 text-sm">{t.backToCalendar}</button>
          </header>
          {dayComposerOpen && <section className="mb-4 rounded-2xl border border-violet-400/40 bg-violet-500/5 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-semibold">{t.newEntry} · {String(dayHour).padStart(2, "0")}:00</h3>
              <button type="button" onClick={() => { setDayComposerOpen(false); clearEditor(); }} className="text-sm underline opacity-70">{t.cancelEdit}</button></div>
            <label className="mb-2 block text-sm"><span className="mb-1 block opacity-70">{t.entryType}</span>
              <select value={kind} onChange={event => setKind(event.target.value as "note" | "task" | "event")} className="w-full rounded-xl border bg-transparent px-3 py-2.5">
                <option value="note">{t.note}</option><option value="task">{t.task}</option><option value="event">{t.event}</option>
              </select>
            </label>
            <label className="mb-2 block text-sm"><span className="mb-1 block opacity-70">{t.sphere}</span>
              <select value={category} onChange={event => setCategory(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5">
                {selectableCategories.map(item => <option key={item.key} value={item.key}>{emoji[item.key] || "📌"} {t.spheres[item.key as keyof typeof t.spheres] || item.title}</option>)}
              </select>
            </label>
            <label className="mb-2 block text-sm"><span className="mb-1 block opacity-70">{t.dateTime}</span>
              <input type="datetime-local" value={date} onChange={event => setDate(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2.5" />
            </label>
            <input value={title} onChange={event => setTitle(event.target.value)} maxLength={240} placeholder={t.entryTitle} className="mb-2 w-full rounded-xl border bg-transparent px-3 py-3" />
            <textarea value={body} onChange={event => setBody(event.target.value)} maxLength={40000} rows={3} placeholder={t.entryBody} className="w-full resize-y rounded-xl border bg-transparent px-3 py-3" />
            <div className="mt-3 rounded-2xl border border-violet-500/20 bg-violet-500/[.03] p-3">
              <p className="mb-2 text-sm font-medium">{isRu ? "Наклейка" : "Sticker"}</p>
              <StickerPicker value={stickerDraft} onChange={setStickerDraft} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold">{t.addFiles}<input type="file" multiple className="sr-only" accept="image/*,application/pdf,text/plain,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation,audio/*" onChange={event => { const chosen = Array.from(event.target.files || []); const valid = chosen.filter(file => file.size <= 4 * 1024 * 1024); if (valid.length !== chosen.length) setError(t.fileTooLarge); setPendingFiles(current => [...current, ...valid]); event.currentTarget.value = ""; }} /></label>
              <button type="button" onClick={() => void toggleRecording()} disabled={!recording && !saveVoiceAudio && !saveVoiceTranscript} className={"rounded-full px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 " + (recording ? "bg-rose-600" : "bg-violet-600")}>{recording ? t.stopRecording : t.recordVoice}</button>
              <button type="button" onClick={saveEntry} disabled={saving || recording || voiceListening || (!title.trim() && !body.trim() && pendingFiles.length === 0 && savedAttachments.length === 0)} className="diary-primary rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? t.saving : t.save}</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={saveVoiceAudio} disabled={recording} onChange={event => setSaveVoiceAudio(event.target.checked)} />{t.keepVoiceAudio}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={saveVoiceTranscript} disabled={recording} onChange={event => { setSaveVoiceTranscript(event.target.checked); if (!event.target.checked) { recognitionRef.current?.stop(); captureTranscriptRef.current = false; } }} />{t.keepVoiceTranscript}</label>
            </div>
            {saveVoiceTranscript && <label className="mt-2 flex items-start gap-2 text-xs opacity-80"><input type="checkbox" checked={voiceConsent} onChange={event => { const allowed = event.target.checked; setVoiceConsent(allowed); if (!allowed) stopVoiceRecognition(); }} className="mt-0.5" /><span>{t.voiceConsent}</span></label>}
            {pendingFiles.length > 0 && <ul className="mt-3 space-y-1 text-xs">{pendingFiles.map((file, index) => <li key={file.name + file.lastModified + index} className="flex items-center justify-between gap-2"><span className="min-w-0 truncate">{file.name}</span><button type="button" onClick={() => setPendingFiles(current => current.filter(item => item !== file))} className="shrink-0 underline">{t.removeFile}</button></li>)}</ul>}
            <p className="mt-2 text-xs opacity-60">{t.attachmentHint}</p>
          </section>}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs opacity-60">{showEmptyHours ? (isRu ? "Показаны все часы дня" : "All hours are shown") : (isRu ? "Показаны только часы с записями" : "Only hours with entries are shown")}</p>
            <button type="button" onClick={() => setShowEmptyHours(value => !value)} className="rounded-lg border px-3 py-2 text-xs font-semibold">{showEmptyHours ? (isRu ? "Скрыть пустые часы" : "Hide empty hours") : (isRu ? "Показать все 24 часа" : "Show all 24 hours")}</button>
          </div>
          <div className="space-y-2">
            {Array.from({ length: 24 }, (_, hour) => {
              const hourEntries = selectedEntries.filter(entry => new Date(when(entry)!).getHours() === hour);
              if (!showEmptyHours && hourEntries.length === 0) return null;
              return <div key={hour} className="grid grid-cols-[58px_minmax(0,1fr)] gap-2 rounded-xl border p-2 sm:grid-cols-[72px_minmax(0,1fr)] sm:p-3">
                <div className="pt-2 text-sm font-bold tabular-nums text-violet-600">{String(hour).padStart(2, "0")}:00</div>
                <div className="min-w-0 space-y-2">
                  {hourEntries.length ? hourEntries.map(entry => <EntryRow key={entry.id} token={token || ""} entry={entry} sticker={entryStickers[entry.id]} categories={categories} t={t} headers={headers} onEdit={item => { setDayOpen(false); editEntry(item); }} onDelete={deleteEntry} onHistory={openHistory}
                    onToggle={done => updateEntry(entry, { status: done ? "done" : "open" })} onArchive={item => updateEntry(item, { archived: item.archived ? 0 : 1 })} />)
                    : <p className="py-2 text-xs opacity-40">{t.emptyHour}</p>}
                  <button type="button" onClick={() => startDayNote(hour)} className="rounded-lg border border-dashed border-violet-400/40 px-2.5 py-1.5 text-xs font-semibold text-violet-600 hover:bg-violet-500/5">+ {t.addDayNote}</button>
                </div>
              </div>;
            })}
          </div>
        </section>
      </div>}
      {(offline || pendingSync > 0) && <p role="status" className="mt-5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm font-medium">
        {offline
          ? (isRu ? "Нет интернета. Дневник, заметки и календарь работают на устройстве; изменения отправятся, когда сеть вернётся." : "No internet. The diary, notes and calendar work on this device; changes will sync when the network returns.")
          : (isRu ? "Синхронизация дневника…" : "Syncing the diary…")}
        {pendingSync > 0 ? (isRu ? ` Ожидают отправки: ${pendingSync}.` : ` Pending: ${pendingSync}.`) : ""}
      </p>}
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-500/40 p-3 text-sm text-red-600">{t.error}: {error}</p>}
      {message && <p role="status" className="mt-5 rounded-xl border border-violet-500/40 p-3 text-sm text-violet-700">{message}</p>}
    </Root>
  );
}

function formatRemaining(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
}
function Metric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl bg-black/[.035] p-3 dark:bg-white/[.05]"><div className="text-2xl font-bold">{value}</div><div className="text-xs opacity-60">{label}</div></div>;
}
function PrivateAttachment({ attachment, headers, t }: { attachment: Attachment; headers: HeadersInit; t: Dictionary }) {
  const [src, setSrc] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  async function loadAttachment() {
    if (src || loading) return;
    setLoading(true);
    try {
      const response = await fetch(API_URL + attachment.url, { headers, cache: "no-store" });
      if (!response.ok) throw new Error("attachment_load_failed");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
      if (!attachment.mime_type.startsWith("audio/")) {
        const link = document.createElement("a");
        link.href = objectUrl; link.download = attachment.file_name; link.click();
      }
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }
  if (failed) return <span className="rounded-full border px-3 py-2 text-xs opacity-60">{attachment.file_name}</span>;
  if (attachment.mime_type.startsWith("audio/") && src) return <audio className="max-w-full" controls preload="none" src={src} aria-label={attachment.file_name} />;
  return src
    ? <a className="rounded-full border border-violet-300/50 bg-violet-500/5 px-3 py-2 text-xs font-semibold text-violet-700 dark:text-violet-200" href={src} download={attachment.file_name}>{attachment.file_name} · {(attachment.size_bytes / 1024).toFixed(0)} KB</a>
    : <button type="button" onClick={() => void loadAttachment()} disabled={loading} className="rounded-full border border-violet-300/50 bg-violet-500/5 px-3 py-2 text-xs font-semibold text-violet-700 disabled:opacity-50 dark:text-violet-200">{loading ? t.loading : attachment.file_name + " · " + (attachment.size_bytes / 1024).toFixed(0) + " KB"}</button>;
}

function EntryRow({ entry, sticker, categories, t, headers, token, onEdit, onDelete, onToggle, onHistory, onArchive }: {
  entry: Entry; sticker?: string; categories: Category[]; t: Dictionary; headers: HeadersInit; token: string; onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void; onToggle: (done: boolean) => void; onHistory: (entry: Entry) => void;
  onArchive: (entry: Entry) => void;
}) {
  const cat = categories.find(c => c.key === entry.category_key);
  const at = when(entry);
  return <article className="diary-entry-card flex min-w-0 flex-col items-stretch gap-3 rounded-2xl border p-3 sm:flex-row sm:items-start sm:gap-3">
    <div className="flex min-w-0 flex-1 items-start gap-3">
      {entry.type === "task" && <input type="checkbox" checked={entry.status === "done"} onChange={e => onToggle(e.target.checked)}
        aria-label={t.markDone} className="mt-1 h-4 w-4 shrink-0 accent-violet-600" />}
      <div className="diary-entry-copy min-w-0 w-full flex-1 break-words">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs opacity-60">
          <span>{emoji[entry.category_key] || "📌"} {cat ? (t.spheres[entry.category_key as keyof typeof t.spheres] || cat.title) : entry.category_key}</span>
          <span>·</span><span>{entry.type === "task" ? t.task : entry.type === "event" ? t.event : t.note}</span>
          {at && <><span>·</span><time dateTime={new Date(at).toISOString()}>{new Date(at).toLocaleString()}</time></>}
        </div>
        <h3 className={"diary-entry-title block w-full text-left break-words font-semibold " + (entry.status === "done" ? "line-through opacity-55" : "")}>
          {sticker && <span className="mr-1.5 text-xl leading-none" aria-hidden="true">{sticker}</span>}{entry.title || t.untitled}
        </h3>
        {entry.body_md && <TranslatableText text={entry.body_md} token={token} className="mt-1 w-full text-left" textClassName="diary-entry-body text-sm opacity-75" />}
        {!!entry.tags?.length && <div className="mt-2 flex flex-wrap gap-1.5">{entry.tags.map(tag => <span key={tag.id} className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: tag.color, color: tag.color }}>{tag.name}</span>)}</div>}
        {!!entry.attachments?.length && <div className="mt-3 flex flex-wrap items-center gap-2">{entry.attachments.map(attachment => <PrivateAttachment key={attachment.id} attachment={attachment} headers={headers} t={t} />)}</div>}
      </div>
    </div>
    <div className="flex w-full max-w-none shrink-0 flex-wrap content-start justify-start gap-1 sm:w-auto sm:max-w-none sm:justify-end">
      <button onClick={() => onArchive(entry)} aria-label={entry.archived ? t.unarchive : t.archive} className="rounded-lg border px-2 py-1 text-xs">{entry.archived ? t.unarchive : t.archive}</button>
      <button onClick={() => onHistory(entry)} aria-label={t.versionHistory} className="rounded-lg border px-2 py-1 text-xs">{t.history}</button>
      <button onClick={() => onEdit(entry)} aria-label={t.edit} className="rounded-lg border px-2 py-1 text-xs">{t.edit}</button>
      <button onClick={() => onDelete(entry)} aria-label={t.delete} className="rounded-lg border px-2 py-1 text-xs">{t.delete}</button>
    </div>
  </article>;
}
