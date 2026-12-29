// Настройки и история сессий «Офлайн-сервисов» хранятся только на устройстве (localStorage).
const SETTINGS_KEY = "himeet.wellbeing.settings.v1";
const HISTORY_KEY = "himeet.wellbeing.history.v1";
const MAX_HISTORY = 100;

const DEFAULT_SETTINGS = {
  duration: 180,
  sound: true,
  vibration: true,
  volume: 0.7,
  meditationDuration: 300,
  ambient: "ocean",
  sleepTimer: 0,
  eyeMode: "full",
  eyeSpeed: "normal",
  backBackground: "chimes",
};

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* хранилище недоступно */ }
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
}

export function saveSettings(patch) {
  const next = { ...loadSettings(), ...patch };
  write(SETTINGS_KEY, next);
  return next;
}

export function loadHistory() {
  const rows = read(HISTORY_KEY, []);
  return Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object").slice(0, MAX_HISTORY) : [];
}

const HISTORY_KINDS = new Set(["breathing", "meditation", "eyes", "back"]);

export function addHistory(entry) {
  const rows = loadHistory();
  const row = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    kind: HISTORY_KINDS.has(entry.kind) ? entry.kind : "breathing",
    label: String(entry.label || "").slice(0, 120),
    seconds: Math.max(0, Math.round(Number(entry.seconds) || 0)),
    completed: Boolean(entry.completed),
  };
  rows.unshift(row);
  write(HISTORY_KEY, rows.slice(0, MAX_HISTORY));
  return row;
}

export function clearHistory() {
  write(HISTORY_KEY, []);
}
