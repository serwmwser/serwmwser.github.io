// «Свои аудио, видео и фото»: 10 слотов каждого типа в профиле. Файлы хранятся на сервере,
// публичная ссылка ведёт на /offline-services/media/?u=<адрес>&id=<id>; пересылка в HiMeet — через черновик чата.
const KINDS = [
  { kind: "audio", title: "mediaGroupAudio", accept: "audio/*,.mp3,.wav,.ogg,.m4a,.webm" },
  { kind: "video", title: "mediaGroupVideo", accept: "video/mp4,video/webm,.mp4,.webm" },
  { kind: "photo", title: "mediaGroupPhoto", accept: "image/*" },
];
const SLOTS = 10;
const SITE = "https://himeet.online";
const PLAYBACK_KEY = "himeet.wellbeing.mediaLibraryPlayback.v1";
const SEEK_PATHS = {
  "-30": '<path d="M12,5V1L7,6l5,5V7c3.31,0,6,2.69,6,6s-2.69,6-6,6s-6-2.69-6-6H4c0,4.42,3.58,8,8,8s8-3.58,8-8S16.42,5,12,5z"/><path d="M9.56,13.49h0.45c0.21,0,0.37-0.05,0.48-0.16s0.16-0.25,0.16-0.43c0-0.08-0.01-0.15-0.04-0.22s-0.06-0.12-0.11-0.17 s-0.11-0.09-0.18-0.11s-0.16-0.04-0.25-0.04c-0.08,0-0.15,0.01-0.22,0.03s-0.13,0.05-0.18,0.1s-0.09,0.09-0.12,0.15 s-0.05,0.13-0.05,0.2H8.65c0-0.18,0.04-0.34,0.11-0.48s0.17-0.27,0.3-0.37s0.27-0.18,0.44-0.23s0.35-0.08,0.54-0.08 c0.21,0,0.41,0.03,0.59,0.08s0.33,0.13,0.46,0.23s0.23,0.23,0.3,0.38s0.11,0.33,0.11,0.53c0,0.09-0.01,0.18-0.04,0.27 s-0.07,0.17-0.13,0.25s-0.12,0.15-0.2,0.22s-0.17,0.12-0.28,0.17c0.24,0.09,0.42,0.21,0.54,0.39s0.18,0.38,0.18,0.61 c0,0.2-0.04,0.38-0.12,0.53s-0.18,0.29-0.32,0.39s-0.29,0.19-0.48,0.24s-0.38,0.08-0.6,0.08c-0.18,0-0.36-0.02-0.53-0.07 s-0.33-0.12-0.46-0.23s-0.25-0.23-0.33-0.38s-0.12-0.34-0.12-0.55h0.85c0,0.08,0.02,0.15,0.05,0.22s0.07,0.12,0.13,0.17 s0.12,0.09,0.2,0.11s0.16,0.04,0.25,0.04c0.1,0,0.19-0.01,0.27-0.04s0.15-0.07,0.2-0.12s0.1-0.11,0.13-0.18s0.04-0.15,0.04-0.24 c0-0.11-0.02-0.21-0.05-0.29s-0.08-0.15-0.14-0.2s-0.13-0.09-0.22-0.11s-0.18-0.04-0.29-0.04H9.56V13.49z"/><path d="M15.3,14.24c0,0.32-0.03,0.6-0.1,0.82s-0.17,0.42-0.29,0.57s-0.28,0.26-0.45,0.33s-0.37,0.1-0.59,0.1 s-0.41-0.03-0.59-0.1s-0.33-0.18-0.46-0.33s-0.23-0.34-0.3-0.57s-0.11-0.5-0.11-0.82V13.5c0-0.32,0.03-0.6,0.1-0.82 s0.17-0.42,0.29-0.57s0.28-0.26,0.45-0.33s0.37-0.1,0.59-0.1s0.41,0.03,0.59,0.1s0.33,0.18,0.46,0.33s0.23,0.34,0.3,0.57 s0.11,0.5,0.11,0.82V14.24z M14.45,13.38c0-0.19-0.01-0.35-0.04-0.48c-0.03-0.13-0.07-0.23-0.12-0.31s-0.11-0.14-0.19-0.17 s-0.16-0.05-0.25-0.05s-0.18,0.02-0.25,0.05s-0.14,0.09-0.19,0.17s-0.09,0.18-0.12,0.31s-0.04,0.29-0.04,0.48v0.97 c0,0.19,0.01,0.35,0.04,0.48s0.07,0.24,0.12,0.32s0.11,0.14,0.19,0.17s0.16,0.05,0.25,0.05s0.18-0.02,0.25-0.05 s0.14-0.09,0.19-0.17s0.09-0.19,0.11-0.32c0.03-0.13,0.04-0.29,0.04-0.48V13.38z"/>',
  "-5": '<path d="M12,5V1L7,6l5,5V7c3.31,0,6,2.69,6,6s-2.69,6-6,6s-6-2.69-6-6H4c0,4.42,3.58,8,8,8s8-3.58,8-8S16.42,5,12,5z"/><path d="M10.69,13.9l0.25-2.17h2.39v0.71h-1.7l-0.11,0.92c0.03-0.02,0.07-0.03,0.11-0.05s0.09-0.04,0.15-0.05 s0.12-0.03,0.18-0.04s0.13-0.02,0.2-0.02c0.21,0,0.39,0.03,0.55,0.1s0.3,0.16,0.41,0.28s0.2,0.27,0.25,0.45s0.09,0.38,0.09,0.6 c0,0.19-0.03,0.37-0.09,0.54s-0.15,0.32-0.27,0.45s-0.27,0.24-0.45,0.31s-0.39,0.12-0.64,0.12c-0.18,0-0.36-0.03-0.53-0.08 s-0.32-0.14-0.46-0.24s-0.24-0.24-0.32-0.39s-0.13-0.33-0.13-0.53h0.84c0.02,0.18,0.08,0.32,0.19,0.41s0.25,0.15,0.42,0.15 c0.11,0,0.2-0.02,0.27-0.06s0.14-0.1,0.18-0.17s0.08-0.15,0.11-0.25s0.03-0.2,0.03-0.31s-0.01-0.21-0.04-0.31 s-0.07-0.17-0.13-0.24s-0.13-0.12-0.21-0.15s-0.19-0.05-0.3-0.05c-0.08,0-0.15,0.01-0.2,0.02s-0.11,0.03-0.15,0.05 s-0.08,0.05-0.12,0.07s-0.07,0.06-0.1,0.09L10.69,13.9z"/>',
  "5": '<path d="M18,13c0,3.31-2.69,6-6,6s-6-2.69-6-6s2.69-6,6-6v4l5-5l-5-5v4c-4.42,0-8,3.58-8,8c0,4.42,3.58,8,8,8c4.42,0,8-3.58,8-8 H18z"/><path d="M12.03,15.38c-0.44,0-0.58-0.31-0.6-0.56h-0.84c0.03,0.85,0.79,1.25,1.44,1.25c0.93,0,1.44-0.63,1.44-1.43 c0-1.33-0.97-1.44-1.3-1.44c-0.2,0-0.43,0.05-0.64,0.16l0.11-0.92h1.7v-0.71h-2.39l-0.25,2.17l0.67,0.17 c0.13-0.13,0.28-0.23,0.57-0.23c0.4,0,0.69,0.23,0.69,0.75C12.62,14.64,12.65,15.38,12.03,15.38z"/>',
  "30": '<path d="M18,13c0,3.31-2.69,6-6,6s-6-2.69-6-6s2.69-6,6-6v4l5-5l-5-5v4c-4.42,0-8,3.58-8,8c0,4.42,3.58,8,8,8s8-3.58,8-8H18z"/><path d="M10.06,15.38c-0.29,0-0.62-0.17-0.62-0.54H8.59c0,0.97,0.9,1.23,1.45,1.23c0.87,0,1.51-0.46,1.51-1.25 c0-0.66-0.45-0.9-0.71-1c0.11-0.05,0.65-0.32,0.65-0.92c0-0.21-0.05-1.22-1.44-1.22c-0.62,0-1.4,0.35-1.4,1.16h0.85 c0-0.34,0.31-0.48,0.57-0.48c0.59,0,0.58,0.5,0.58,0.54c0,0.52-0.41,0.59-0.63,0.59H9.56v0.66h0.45c0.65,0,0.7,0.42,0.7,0.64 C10.71,15.11,10.5,15.38,10.06,15.38z"/><path d="M13.85,11.68c-0.14,0-1.44-0.08-1.44,1.82v0.74c0,1.9,1.31,1.82,1.44,1.82c0.14,0,1.44,0.09,1.44-1.82V13.5 C15.3,11.59,13.99,11.68,13.85,11.68z M14.45,14.35c0,0.77-0.21,1.03-0.59,1.03c-0.38,0-0.6-0.26-0.6-1.03v-0.97 c0-0.75,0.22-1.01,0.59-1.01c0.38,0,0.6,0.26,0.6,1.01V14.35z"/>',
};
function readPlayback() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYBACK_KEY) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function writePlayback(store) {
  try { localStorage.setItem(PLAYBACK_KEY, JSON.stringify(store)); } catch { /* нет хранилища */ }
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function joinApi(base, path) {
  return `${String(base || "").replace(/\/$/, "")}${path}`;
}

async function shrinkPhoto(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("bad"); }
  try {
    let max = 1600;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext("2d");
      if (!g) throw new Error("bad");
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      g.drawImage(bitmap, 0, 0, w, h);
      for (const q of [0.86, 0.72, 0.58]) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", q));
        if (blob && blob.size <= 1_800_000) return blob;
      }
      max = Math.max(480, Math.round(max * 0.65));
    }
  } finally { try { bitmap.close?.(); } catch { /* нет close */ } }
  throw new Error("too_big");
}

export function mountMediaLibrary(host, opts = {}) {
  const { t, token = "", profile = "", profileKey = "", apiBase = "", basePath = "", onSignIn = null } = opts;
  const root = document.createElement("div");
  root.className = "hm-wb-media-lib";
  host.replaceChildren(root);

  // token из useSocial упакован как «адрес|токен»; серверу нужны отдельные заголовки x-wallet и Bearer.
  const rawToken = String(token || "");
  const tokenSep = rawToken.indexOf("|");
  const authWallet = (tokenSep > 0 ? rawToken.slice(0, tokenSep) : String(profileKey || "")).toLowerCase();
  const authBearer = tokenSep > 0 ? rawToken.slice(tokenSep + 1) : rawToken;
  const authHeaders = () => ({ authorization: `Bearer ${authBearer}`, "x-wallet": authWallet });
  const state = { loading: true, error: "", items: new Map(), status: "", statusError: false, busy: null };
  const playback = readPlayback();
  const playbackClock = new Map();
  let alive = true;

  const ownerOf = (item) => item?.owner || profileKey;
  const mediaSrc = (item) => joinApi(apiBase, item.path);
  // p/k/n — запасной путь для публичной страницы: старый сервер отдаёт 404, если профиль не найден в users.
  const shareUrl = (item) => {
    const parts = [`u=${encodeURIComponent(ownerOf(item))}`, `id=${encodeURIComponent(item.id)}`];
    if (item.path) parts.push(`p=${encodeURIComponent(item.path)}`);
    if (item.kind) parts.push(`k=${encodeURIComponent(item.kind)}`);
    if (item.name) parts.push(`n=${encodeURIComponent(item.name)}`);
    return `${SITE}/offline-services/media/?${parts.join("&")}`;
  };
  const playbackKey = (item) => `${ownerOf(item)}:${item.id}`;
  function savePlayback(item, el) {
    if (!item || !el) return;
    const time = Number(el.currentTime);
    if (!Number.isFinite(time)) return;
    playback[playbackKey(item)] = { time: el.ended ? 0 : Math.max(0, time), paused: !!el.paused, updated: Date.now() };
    writePlayback(playback);
  }
  function savePlaybackThrottled(item, el) {
    const now = Date.now();
    const key = playbackKey(item);
    if (now - (playbackClock.get(key) || 0) < 900) return;
    playbackClock.set(key, now);
    savePlayback(item, el);
  }
  function mediaElFor(item) {
    if (!item) return null;
    return Array.from(root.querySelectorAll("audio[data-ml-media],video[data-ml-media]"))
      .find((el) => el.dataset.mlMedia === item.id) || null;
  }
  function flushPlayback() {
    root.querySelectorAll("audio[data-ml-media],video[data-ml-media]").forEach((el) => {
      const item = findItem(el.dataset.mlMedia);
      if (item) savePlayback(item, el);
    });
  }
  function restorePlayback() {
    root.querySelectorAll("audio[data-ml-media],video[data-ml-media]").forEach((el) => {
      const item = findItem(el.dataset.mlMedia);
      const saved = item ? playback[playbackKey(item)] : null;
      if (!saved) return;
      const savedTime = Math.max(0, Number(saved.time) || 0);
      if (!(savedTime > 0) && !saved.paused) return;
      const apply = () => {
        try {
          const d = Number(el.duration);
          const max = Number.isFinite(d) && d > 0 ? Math.max(0, d - 0.25) : savedTime;
          el.currentTime = Math.min(savedTime, max);
        } catch { /* метаданные ещё не готовы */ }
        if (saved.paused) { try { el.pause(); } catch { /* noop */ } }
      };
      if (el.readyState >= 1) apply();
      else el.addEventListener("loadedmetadata", apply, { once: true });
    });
  }
  function seekItem(item, delta) {
    const el = mediaElFor(item);
    if (!el) return;
    const d = Number(el.duration);
    let target = Math.max(0, (Number(el.currentTime) || 0) + Number(delta || 0));
    if (Number.isFinite(d) && d > 0) target = Math.min(target, Math.max(0, d - 0.05));
    try { el.currentTime = target; } catch { /* noop */ }
    savePlayback(item, el);
  }

  function errorText(code) {
    if (code === "auth") return t.mediaAuthError;
    if (code === "too_big") return t.mediaTooBigServer;
    if (code === "slow_down") return t.mediaSlow;
    if (code === "network") return t.mediaNetwork;
    if (code === "bad_photo") return t.mediaBadPhoto;
    if (code && (code.startsWith("bad_") || code === "empty")) return t.mediaBadType;
    return t.mediaLoadError;
  }

  function statusNode() { return root.querySelector("[data-ml-status]"); }
  function setStatus(text, isError = false) {
    state.status = text || ""; state.statusError = !!isError;
    const el = statusNode();
    if (!el) return;
    el.hidden = !state.status;
    el.textContent = state.status;
    el.classList.toggle("is-error", state.statusError);
  }

  function seekIcon(delta) {
    return `<svg class="hm-wb-seek-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">${SEEK_PATHS[String(delta)] || ""}</svg>`;
  }

  function preview(item) {
    const src = esc(mediaSrc(item));
    if (item.kind === "photo") {
      return `<a class="hm-wb-library-preview" href="${src}" target="_blank" rel="noopener"><img class="hm-wb-media-el" loading="lazy" alt="${esc(item.name || t.mediaGroupPhoto)}" src="${src}"></a>`;
    }
    if (item.kind === "video") {
      return `<video class="hm-wb-media-el" data-ml-media="${esc(item.id)}" controls playsinline preload="metadata" src="${src}"></video>`;
    }
    return `<audio class="hm-wb-media-el" data-ml-media="${esc(item.id)}" controls preload="metadata" src="${src}"></audio>`;
  }

  function card(kind, slot) {
    const key = `${kind}:${slot}`;
    const item = state.items.get(key);
    const busy = state.busy === key;
    const title = `${t[KINDS.find((k) => k.kind === kind).title]} ${slot}`;
    const accept = KINDS.find((k) => k.kind === kind).accept;
    const picker = `<label class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn hm-wb-library-pick${busy ? " is-busy" : ""}">
      <span>${item ? t.mediaReplace : t.mediaUpload}</span>
      <input type="file" accept="${accept}" data-ml-file data-kind="${kind}" data-slot="${slot}"${busy ? " disabled" : ""} aria-label="${esc(title)} — ${esc(item ? t.mediaReplace : t.mediaUpload)}">
    </label>`;
    const seekBtn = (delta, label) => `<button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-seek-btn" data-ml-seek="${delta}" data-id="${esc(item.id)}" title="${esc(label)}" aria-label="${esc(label)}">${seekIcon(delta)}</button>`;
    const seek = item && item.kind !== "photo" ? `<div class="hm-wb-library-actions hm-wb-library-seek" role="group" aria-label="${esc(t.mediaSeekBackFast)} / ${esc(t.mediaSeekForwardFast)}">
        ${seekBtn("-30", t.mediaSeekBackFast)}
        ${seekBtn("-5", t.mediaSeekBackSlow)}
        ${seekBtn("5", t.mediaSeekForwardSlow)}
        ${seekBtn("30", t.mediaSeekForwardFast)}
      </div>` : "";
    const actions = item ? `<div class="hm-wb-library-actions">
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-action="share" data-id="${esc(item.id)}">${t.mediaShare}</button>
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-action="forward" data-id="${esc(item.id)}">${t.mediaForward}</button>
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-action="delete" data-id="${esc(item.id)}">${t.mediaDelete}</button>
      </div>` : "";
    return `<article class="hm-wb-library-card${item ? "" : " is-empty"}" data-ml-card="${key}">
      <div class="hm-wb-library-head">
        <h4>${esc(title)}</h4>
        <small>${esc(item ? (item.name || `${item.kind} ${item.slot}`) : t.mediaSlotEmpty)}</small>
      </div>
      ${item ? preview(item) : ""}
      ${seek}
      <div class="hm-wb-library-actions">${picker}</div>
      ${busy ? `<p class="hm-wb-library-busy">${esc(t.mediaUploading)}</p>` : ""}
      ${actions}
    </article>`;
  }

  function groups() {
    return KINDS.map(({ kind, title }) => `<section class="hm-wb-library-group" aria-label="${esc(t[title])}">
      <h3>${esc(t[title])}</h3>
      <div class="hm-wb-library-grid">${Array.from({ length: SLOTS }, (_, i) => card(kind, i + 1)).join("")}</div>
    </section>`).join("");
  }

  function render() {
    if (!alive) return;
    if (!token) {
      const signIn = typeof onSignIn === "function";
      root.innerHTML = `<div class="hm-wb-panel hm-wb-library">
        <div class="hm-wb-head"><h3>${esc(t.mediaLibraryTitle)}</h3><p class="hm-wb-hint">${esc(t.mediaLibraryHint)}</p></div>
        <div class="hm-wb-library-state"><p>${esc(t.mediaProfileRequired)}</p>
          ${signIn
            ? `<button type="button" class="hm-wb-btn" data-ml-signin>${esc(t.mediaSignIn)}</button>`
            : `<a class="hm-wb-btn" href="${esc(`${basePath}/settings/`)}">${esc(t.mediaSignIn)}</a>`}
        </div>
      </div>`;
      return;
    }
    const status = `<p class="hm-wb-status hm-wb-library-status${state.statusError ? " is-error" : ""}" data-ml-status role="status" aria-live="polite"${state.status ? "" : " hidden"}>${esc(state.status)}</p>`;
    let body;
    if (state.loading) {
      body = `<div class="hm-wb-library-state"><p>${esc(t.mediaLoading)}</p></div>`;
    } else if (state.error) {
      const isAuth = state.error === "auth";
      const button = isAuth && typeof onSignIn === "function"
        ? `<button type="button" class="hm-wb-btn" data-ml-signin>${esc(t.mediaSignIn)}</button>`
        : (isAuth ? `<a class="hm-wb-btn" href="${esc(`${basePath}/settings/`)}">${esc(t.mediaSignIn)}</a>` : `<button type="button" class="hm-wb-btn" data-ml-retry>${esc(t.mediaRetry)}</button>`);
      body = `<div class="hm-wb-library-state"><p>${esc(errorText(state.error))}</p>${button}</div>`;
    } else {
      body = groups();
    }
    root.innerHTML = `<div class="hm-wb-panel hm-wb-library">
      <div class="hm-wb-head">
        <h3>${esc(t.mediaLibraryTitle)}</h3>
        <p class="hm-wb-hint">${esc(t.mediaLibraryHint)}</p>
        <p class="hm-wb-library-owner">${esc(t.mediaConnectedAs)}: <strong>${esc(profile || profileKey.slice(0, 6) + "…" + profileKey.slice(-4))}</strong></p>
      </div>
      ${status}
      ${body}
    </div>`;
    if (!state.loading && !state.error) restorePlayback();
  }

  async function parse(res) {
    try { return await res.json(); } catch { return { ok: false, error: `http_${res.status}` }; }
  }

  async function load() {
    if (!token) { state.loading = false; render(); return; }
    state.loading = true; state.error = ""; render();
    try {
      const res = await fetch(joinApi(apiBase, "/api/offline-media"), { headers: authHeaders(), cache: "no-store" });
      const data = await parse(res);
      if (!alive) return;
      if (res.status === 401 || res.status === 403) state.error = "auth";
      else if (!res.ok || !data?.ok) state.error = res.status >= 500 ? "network" : (data?.error || "load");
      else {
        state.items = new Map((data.items || []).map((it) => [`${it.kind}:${it.slot}`, it]));
      }
    } catch { if (alive) state.error = "network"; }
    state.loading = false;
    render();
  }

  async function upload(kind, slot, file) {
    const key = `${kind}:${slot}`;
    if (state.busy) return;
    state.busy = key; setStatus(t.mediaUploading); render();
    try {
      let blob = file;
      if (kind === "photo") {
        try { blob = await shrinkPhoto(file); } catch { throw new Error("bad_photo"); }
      }
      const q = `kind=${encodeURIComponent(kind)}&slot=${slot}&name=${encodeURIComponent(file.name || "")}`;
      const res = await fetch(joinApi(apiBase, `/api/offline-media?${q}`), {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/octet-stream" },
        body: blob,
      });
      const data = await parse(res);
      if (!alive) return;
      if (res.ok && data?.ok && data.item) {
        const previous = state.items.get(key);
        if (previous) { delete playback[playbackKey(previous)]; writePlayback(playback); }
        state.items.set(key, data.item);
        state.busy = null;
        state.status = t.mediaUploaded; state.statusError = false;
        render();
        return;
      }
      const code = res.status === 413 ? "too_big" : res.status === 401 ? "auth" : (data?.error || `http_${res.status}`);
      state.busy = null;
      state.status = errorText(code); state.statusError = true;
      render();
    } catch (e) {
      if (!alive) return;
      state.busy = null;
      const code = e.message === "bad_photo" ? "bad_photo" : e.message === "too_big" ? "too_big" : "network";
      state.status = errorText(code); state.statusError = true;
      render();
    }
  }

  function findItem(id) {
    for (const item of state.items.values()) if (item.id === id) return item;
    return null;
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { try { window.prompt(t.mediaCopyPrompt, text); return true; } catch { return false; } }
  }

  async function shareItem(item) {
    const url = shareUrl(item);
    const title = item.name || `${t.mediaGroupPhoto} ${item.slot}`;
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title, text: `${t.mediaShareText} ${title}`, url }); setStatus(t.mediaShared); return; }
      catch (e) { if (e?.name === "AbortError") return; }
    }
    if (await copyText(url)) setStatus(t.mediaLinkCopied);
  }

  function forwardItem(item) {
    const url = shareUrl(item);
    const text = `${t.mediaShareText} ${item.name ? `«${item.name}» ` : ""}${url}`.slice(0, 1000);
    try { sessionStorage.setItem("cb_share_draft", JSON.stringify({ text, t: Date.now() })); } catch { /* без хранилища */ }
    window.location.assign(`${basePath}/u/?tab=chat&share=1`);
  }

  async function deleteItem(item) {
    if (typeof window.confirm === "function" && !window.confirm(t.mediaDeleteConfirm)) return;
    state.busy = "delete"; setStatus(t.mediaDeleting); render();
    try {
      const res = await fetch(joinApi(apiBase, `/api/offline-media?id=${encodeURIComponent(item.id)}`), {
        method: "DELETE", headers: authHeaders(),
      });
      const data = await parse(res);
      if (!alive) return;
      state.busy = null;
      if (res.ok && data?.ok) {
        state.items.delete(`${item.kind}:${item.slot}`);
        delete playback[playbackKey(item)];
        writePlayback(playback);
        state.status = t.mediaDeleted; state.statusError = false;
        render();
      } else { state.status = errorText(res.status === 401 ? "auth" : (data?.error || "network")); state.statusError = true; render(); }
    } catch { if (alive) { state.busy = null; state.status = errorText("network"); state.statusError = true; render(); } }
  }

  async function onClick(e) {
    const seekBtn = e.target.closest?.("[data-ml-seek]");
    if (seekBtn) {
      const item = findItem(seekBtn.dataset.id);
      if (item) seekItem(item, Number(seekBtn.dataset.mlSeek));
      return;
    }
    const btn = e.target.closest?.("[data-ml-action],[data-ml-signin],[data-ml-retry]");
    if (!btn) return;
    if (btn.hasAttribute("data-ml-signin")) {
      if (typeof onSignIn === "function") {
        try { await onSignIn(); } catch { window.location.assign(`${basePath}/settings/`); }
      } else window.location.assign(`${basePath}/settings/`);
      return;
    }
    if (btn.hasAttribute("data-ml-retry")) { load(); return; }
    const item = findItem(btn.dataset.id);
    if (!item) return;
    const action = btn.dataset.mlAction;
    if (action === "share") await shareItem(item);
    else if (action === "forward") forwardItem(item);
    else if (action === "delete") await deleteItem(item);
  }

  function onChange(e) {
    const input = e.target.closest?.("[data-ml-file]");
    const file = input?.files?.[0];
    if (!input || !file) return;
    const kind = input.dataset.kind;
    const slot = Number(input.dataset.slot);
    if (!KINDS.some((k) => k.kind === kind) || !Number.isInteger(slot)) return;
    upload(kind, slot, file);
  }

  function onMediaEvent(e) {
    const el = e.target;
    if (!el || !el.matches?.("audio[data-ml-media],video[data-ml-media]")) return;
    const item = findItem(el.dataset.mlMedia);
    if (!item) return;
    if (e.type === "timeupdate") savePlaybackThrottled(item, el);
    else savePlayback(item, el);
  }
  const onPageHide = () => flushPlayback();
  const onVisibilityHidden = () => { if (document.visibilityState === "hidden") flushPlayback(); };
  window.addEventListener("pagehide", onPageHide);
  document.addEventListener("visibilitychange", onVisibilityHidden);
  root.addEventListener("click", onClick);
  root.addEventListener("change", onChange);
  for (const type of ["timeupdate", "play", "pause", "seeked", "ended"]) root.addEventListener(type, onMediaEvent, true);
  render();
  load();

  return {
    destroy() {
      flushPlayback();
      alive = false;
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityHidden);
      root.removeEventListener("click", onClick);
      root.removeEventListener("change", onChange);
      for (const type of ["timeupdate", "play", "pause", "seeked", "ended"]) root.removeEventListener(type, onMediaEvent, true);
      host.replaceChildren();
    },
  };
}
