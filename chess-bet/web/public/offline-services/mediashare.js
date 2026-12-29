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

  const authHeaders = () => ({ authorization: `Bearer ${token}`, "x-wallet": profileKey });
  const state = { loading: true, error: "", items: new Map(), status: "", statusError: false, busy: null };
  const playback = readPlayback();
  const playbackClock = new Map();
  let alive = true;

  const ownerOf = (item) => item?.owner || profileKey;
  const mediaSrc = (item) => joinApi(apiBase, item.path);
  const shareUrl = (item) => `${SITE}/offline-services/media/?u=${encodeURIComponent(ownerOf(item))}&id=${encodeURIComponent(item.id)}`;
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
    const seek = item && item.kind !== "photo" ? `<div class="hm-wb-library-actions hm-wb-library-seek" role="group" aria-label="${esc(t.mediaSeekBackFast)} / ${esc(t.mediaSeekForwardFast)}">
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-seek="-30" data-id="${esc(item.id)}">${esc(t.mediaSeekBackFast)}</button>
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-seek="-5" data-id="${esc(item.id)}">${esc(t.mediaSeekBackSlow)}</button>
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-seek="5" data-id="${esc(item.id)}">${esc(t.mediaSeekForwardSlow)}</button>
        <button type="button" class="hm-wb-btn hm-wb-btn-secondary hm-wb-media-btn" data-ml-seek="30" data-id="${esc(item.id)}">${esc(t.mediaSeekForwardFast)}</button>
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
