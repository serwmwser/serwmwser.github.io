// Локальные аудио и видео для упражнений: файлы хранятся только в IndexedDB на устройстве.
const DB_NAME = "himeet-wellbeing-media";
const STORE = "files";
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("indexeddb-unsupported"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("indexeddb-open-failed"));
  });
}

function runTransaction(db, mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    try {
      const request = operation(store);
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error || new Error("indexeddb-request-failed"));
    } catch (error) {
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error("indexeddb-transaction-failed"));
    tx.onabort = () => reject(tx.error || new Error("indexeddb-aborted"));
  });
}

export async function saveMedia(id, file) {
  if (!file || !file.size) throw new Error("empty-file");
  const db = await openDb();
  try {
    const record = {
      id,
      name: String(file.name || "file").slice(0, 160),
      type: String(file.type || ""),
      size: file.size,
      updatedAt: Date.now(),
      blob: file,
    };
    await runTransaction(db, "readwrite", (store) => store.put(record));
    return record;
  } finally {
    db.close();
  }
}

export async function loadMedia(id) {
  const db = await openDb();
  try {
    const record = await runTransaction(db, "readonly", (store) => store.get(id));
    if (!record || !record.blob || !record.blob.size) return null;
    return record;
  } finally {
    db.close();
  }
}

export async function removeMedia(id) {
  const db = await openDb();
  try {
    await runTransaction(db, "readwrite", (store) => store.delete(id));
  } finally {
    db.close();
  }
}
