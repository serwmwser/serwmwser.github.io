// Safe localStorage wrapper for offline games.
// Every value is stored as { version, data }; broken or outdated records are reset.
const PREFIX = "himeet.games.";
const SCHEMA_VERSION = 1;

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.version !== SCHEMA_VERSION) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.data === undefined ? null : parsed.data;
  } catch {
    try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
    return null;
  }
}

function write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ version: SCHEMA_VERSION, data }));
    return true;
  } catch {
    return false;
  }
}

function remove(key) {
  try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
}

export const storage = {
  versions: Object.freeze({ schema: SCHEMA_VERSION }),
  stateKey: (id) => `${PREFIX}${id}.state`,
  recordsKey: (id) => `${PREFIX}${id}.records`,
  settingsKey: `${PREFIX}settings`,

  loadState(id) { return read(this.stateKey(id)); },
  saveState(id, data) { return write(this.stateKey(id), data); },
  clearState(id) { remove(this.stateKey(id)); },

  loadRecords(id) {
    const data = read(this.recordsKey(id));
    return data && typeof data === "object" ? data : {};
  },
  saveRecords(id, data) { return write(this.recordsKey(id), data); },
  clearRecords(id) { remove(this.recordsKey(id)); },

  loadSettings() {
    const data = read(this.settingsKey);
    return data && typeof data === "object" ? data : {};
  },
  saveSettings(patch) {
    const next = { ...this.loadSettings(), ...(patch || {}) };
    write(this.settingsKey, next);
    return next;
  },
};
