// HiMeet сервис-воркер: офлайн-оболочка приложения (дневник, заметки, календарь, чаты, шахматы), установка и push-уведомления.
// Страницы и статика кэшируются на устройстве; данные чатов и дневника хранит само приложение.
const CACHE = "himeet-static-v22";
const OLD_CACHE_PREFIXES = ["hm-offline-", "himeet-static-"];
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, ""); // "" на himeet.online
const CORE_PAGES = ["/", "/diary/", "/messages/", "/communities/", "/ads/", "/services/", "/dating/", "/play/", "/offline-games/", "/offline-services/", "/offline-services/media/", "/breathing/", "/chess/", "/online-diary/", "/settings/"];
const GAME_ASSETS = [
  "/games/core/registry.js", "/games/core/storage.js", "/games/core/i18n.js",
  "/games/core/player.js", "/games/core/helpers.js", "/games/core/player.css",
  "/games/locales/ru.json", "/games/locales/en.json",
  "/games/ttt/ai.js", "/games/ttt/game.js", "/games/ttt/style.css",
  "/games/g2048/game.js", "/games/g2048/style.css",
  "/games/snake/game.js", "/games/snake/style.css",
  "/games/minesweeper/game.js", "/games/minesweeper/style.css",
  "/games/puzzle15/game.js", "/games/puzzle15/style.css",
  "/games/checkers/game.js", "/games/checkers/style.css",
  "/games/sudoku/game.js", "/games/sudoku/style.css",
  "/games/reversi/game.js", "/games/reversi/style.css",
  "/games/battleship/game.js", "/games/battleship/style.css",
  "/games/tetris/game.js", "/games/tetris/style.css",
  "/games/bulls/game.js", "/games/bulls/style.css",
  "/games/hangman/game.js", "/games/hangman/style.css",
  "/games/solitaire/game.js", "/games/solitaire/style.css",
  "/games/arkanoid/game.js", "/games/arkanoid/style.css",
  "/games/ballsort/logic.js", "/games/ballsort/game.js", "/games/ballsort/style.css",
];
const WELLBEING_ASSETS = [
  "/offline-services/app.js", "/offline-services/audio.js", "/offline-services/breathing.js",
  "/offline-services/meditation.js", "/offline-services/exercises.js", "/offline-services/sounds.js",
  "/offline-services/storage.js", "/offline-services/i18n.js", "/offline-services/media.js", "/offline-services/mediashare.js", "/offline-services/style.css",
];
const CORE_ASSETS = [
  "/manifest.json", "/offline.html", "/stockfish.js", ...GAME_ASSETS, ...WELLBEING_ASSETS,
  "/favicon.ico", "/favicon-32.png", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/himeet-logo.svg",
];

const pageKey = (path) => `${BASE}${path.startsWith("/") ? path : `/${path}`}`;

async function cachePageAssets(cache, pageUrl) {
  let response;
  try { response = await fetch(pageUrl, { cache: "reload" }); } catch (_) { return; }
  if (!response || !response.ok) return;
  const copy = response.clone();
  const html = await copy.text().catch(() => "");
  await cache.put(pageUrl, response).catch(() => undefined);
  if (!html) return;
  const urls = new Set();
  const add = (raw, base) => {
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:") || raw.startsWith("javascript:")) return;
    try {
      const u = new URL(raw, base);
      if (u.origin === self.location.origin && (u.pathname.startsWith(BASE + "/_next/") || /\.(?:js|css|woff2?|png|svg|ico|jpg|jpeg|webp|json)$/i.test(u.pathname))) {
        u.hash = "";
        urls.add(u.href);
      }
    } catch (_) { /* некорректный URL */ }
  };
  html.replace(/(?:src|href)=["']([^"']+)["']/g, (_m, raw) => { add(raw, pageUrl); return _m; });
  await Promise.all(Array.from(urls).map(async (assetUrl) => {
    try {
      if (await cache.match(assetUrl)) return;
      const res = await fetch(assetUrl);
      if (!res || !res.ok) return;
      const copyRes = res.clone();
      await cache.put(assetUrl, res).catch(() => undefined);
      if (/\.css$/i.test(new URL(assetUrl).pathname)) {
        const css = await copyRes.text().catch(() => "");
        const refs = [];
        css.replace(/url\(([^)]+)\)/g, (_m, raw) => { refs.push(raw.trim().replace(/^["']|["']$/g, "")); return _m; });
        await Promise.all(refs.map(async (raw) => {
          try {
            const u = new URL(raw, assetUrl);
            if (u.origin !== self.location.origin) return;
            if (await cache.match(u.href)) return;
            const r = await fetch(u.href);
            if (r && r.ok) await cache.put(u.href, r.clone()).catch(() => undefined);
          } catch (_) { /* шрифт не загрузился */ }
        }));
      }
    } catch (_) { /* один файл не блокирует установку */ }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const pages = CORE_PAGES.map(pageKey);
    await Promise.allSettled(pages.map((url) => cachePageAssets(cache, url)));
    await Promise.allSettled(CORE_ASSETS.map(async (path) => {
      const url = pageKey(path);
      try {
        if (await cache.match(url)) return;
        const res = await fetch(url);
        if (res && res.ok) await cache.put(url, res.clone());
      } catch (_) { /* необязательный файл */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => OLD_CACHE_PREFIXES.some((p) => k.startsWith(p)) && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

function normalizeNavigationKey(url) {
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return `${url.origin}${path}`;
}

async function networkFirstPage(event, request) {
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  const key = normalizeNavigationKey(url);
  let network;
  try {
    network = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4500)),
    ]);
  } catch (_) {
    network = null;
  }
  if (network && network.ok) {
    await cache.put(key, network.clone()).catch(() => undefined);
    return network;
  }
  if (network && !network.ok && network.status !== 404) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const hit = (await cache.match(key)) || (await cache.match(pageKey("/"))) || (await cache.match(pageKey("/diary/")));
  if (hit) {
    if (!network) {
      // Обновляем копию в фоне, если сеть всё-таки появилась.
      event.waitUntil(fetch(request).then(async (res) => {
        if (res && res.ok) {
          const c = await caches.open(CACHE);
          await c.put(key, res.clone()).catch(() => undefined);
        }
      }).catch(() => undefined));
    }
    return hit;
  }
  const offline = await cache.match(pageKey("/offline.html"));
  if (offline) return offline;
  return new Response(
    `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HiMeet — офлайн</title><body style="font-family:system-ui;padding:32px;background:#071A3A;color:#fff"><h1>HiMeet</h1><p>Нет подключения к интернету. Откройте приложение ещё раз после первого онлайн-запуска — дневник, заметки, календарь, чаты и шахматы с компьютером будут доступны без сети.</p><p><a href="${pageKey("/diary/")}" style="color:#FFA05C">Ежедневник</a> · <a href="${pageKey("/")}" style="color:#FFA05C">На главную</a></p></body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res && res.ok) await cache.put(request, res.clone()).catch(() => undefined);
    return res;
  } catch (err) {
    const fallback = await cache.match(request, { ignoreSearch: true });
    if (fallback) return fallback;
    throw err;
  }
}

async function networkFirstRsc(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res && res.ok) await cache.put(request, res.clone()).catch(() => undefined);
    return res;
  } catch (err) {
    const hit = (await cache.match(request, { ignoreSearch: true })) || (await cache.match(request));
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  const update = fetch(request).then(async (res) => {
    if (res && res.ok) await cache.put(request, res.clone()).catch(() => undefined);
    return res;
  });
  if (hit) {
    update.catch(() => undefined);
    return hit;
  }
  return update;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API и чужие домены не трогаем
  if (url.pathname.startsWith(BASE + "/api/") || url.pathname === BASE + "/session") return;
  // APK и другие файлы для скачивания отдаём напрямую из сети: перехват service worker ломает загрузку в Chrome.
  if (url.pathname.startsWith(BASE + "/downloads/") || /\.(?:apk|aab|zip|pdf)$/i.test(url.pathname)) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(event, req));
    return;
  }
  // RSC-ответы Next.js меняются при каждом релизе: свежий ответ из сети, кэш только для офлайна.
  if (req.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirstRsc(req));
    return;
  }
  if (url.pathname.startsWith(BASE + "/_next/static/") || /\.(?:js|css|woff2?|ttf|otf|png|svg|ico|jpg|jpeg|webp|wasm|json)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }
  event.respondWith(staleWhileRevalidate(req));
});

// Кнопка «Отключить звук» у звонка: если приложение закрыто, вкладки нет и отклонить вызов на сервере некому.
// Тогда service worker сам не показывает повторные push этого звонка три минуты; в конце придёт «Пропущенный звонок».
const CALL_MUTE_CACHE = "himeet-call-mute";
const CALL_MUTE_MS = 180_000;
async function mutedCalls() {
  try {
    const cache = await caches.open(CALL_MUTE_CACHE);
    const res = await cache.match("/__call-mute__");
    const o = res ? await res.json() : {};
    const now = Date.now(), out = {};
    for (const k of Object.keys(o || {})) if (Number(o[k]) > now) out[k] = Number(o[k]);
    return out;
  } catch (_) { return {}; }
}
async function setCallMuted(tag, muted) {
  if (!tag) return;
  try {
    const o = await mutedCalls();
    if (muted) o[tag] = Date.now() + CALL_MUTE_MS; else delete o[tag];
    const cache = await caches.open(CALL_MUTE_CACHE);
    await cache.put("/__call-mute__", new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } }));
  } catch (_) { /* без сохранения */ }
}

// HiMeet push: показ уведомлений о звонках и сообщениях
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { /* пустое уведомление */ }
  const isAlarm = !!d.alarm;
  e.waitUntil((async () => {
    // Звук звонка уже выключили кнопкой (приложение закрыто, вкладки нет) — повторный push не показываем.
    if (d.call && d.tag && Object.prototype.hasOwnProperty.call(await mutedCalls(), d.tag)) return;
    await self.registration.showNotification(d.title || "HiMeet", {
      body: d.body || "", tag: d.tag || "hm", renotify: true, icon: "/icon-192.png", badge: "/icon-192.png",
      data: { url: d.url || "/", alarm: isAlarm, call: !!d.call, tag: d.tag || "hm", title: d.title || "HiMeet", body: d.body || "" },
      // Let the operating system use its normal notification sound; never force a silent alarm.
      silent: false,
      requireInteraction: isAlarm || !!d.call,
      vibrate: isAlarm ? [500, 250, 500, 250, 700] : d.call ? [500, 250, 500, 250, 500] : [100],
      // Входящий звонок, как и будильник, приходит с кнопкой «Отключить звук»; повторные push с тем же tag снова звонят.
      actions: isAlarm || d.call ? [{ action: "stop", title: "Отключить звук" }] : [],
      timestamp: Date.now(),
    });
    if (isAlarm) {
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const target = clients.find(client => client.focused) || clients[0];
      if (target) target.postMessage({
        type: "himeet-diary-alert",
        tag: d.tag || "hm",
        title: d.title || "HiMeet",
        body: d.body || "",
      });
    }
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  if (e.action === "stop") {
    e.waitUntil((async () => {
      const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // У звонка своя кнопка: вкладка отклоняет вызов и выключает сигнал; у будильника — только звук.
      const msg = { type: data.call ? "himeet-call-stop" : "himeet-alarm-stop", tag: data.tag || "" };
      // Если вкладка открыта, она отклонит вызов; если нет — хотя бы не показываем повторы этого звонка.
      if (data.call && data.tag) await setCallMuted(data.tag, true);
      cs.forEach(client => { try { client.postMessage(msg); } catch (_) { /* окно закрыто */ } });
    })());
    return;
  }
  let url = data.url || "/";
  if (data.alarm) {
    try {
      const target = new URL(url, self.location.origin);
      target.searchParams.set("alarm", "1");
      if (data.tag) target.searchParams.set("tag", data.tag);
      if (data.title) target.searchParams.set("title", data.title);
      if (data.body) target.searchParams.set("body", data.body);
      url = target.pathname + target.search + target.hash;
    } catch (_) { /* оставляем исходный адрес */ }
  }
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const alarmTag = data.tag || "";
    for (const c of cs) {
      try {
        await c.focus();
        // Будильник не перезагружает открытую вкладку: иначе пропадает активный звонок.
        if (data.alarm) {
          try { c.postMessage({ type: "himeet-diary-alert", tag: alarmTag, title: data.title || "HiMeet", body: data.body || "" }); } catch (_) { /* сообщение не доставлено */ }
          return;
        }
        if ("navigate" in c) await c.navigate(url);
        return;
      } catch (_) { /* пробуем следующее окно */ }
    }
    await self.clients.openWindow(url);
  })());
});
// Уведомление будильника для вкладки, которая звучит, пока открыта: его показывает сама вкладка,
// когда её свернули или переключились на другое приложение, — с кнопкой «Отключить звук».
self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "himeet-local-alarm-show") {
    e.waitUntil((async () => {
      // Если этот будильник уже висит в уведомлениях (push или локальное), второе не показываем.
      const key = d.alarmTag || d.tag || "";
      const existing = await self.registration.getNotifications();
      if (key && existing.some((n) => {
        const notifTag = (n.data && n.data.tag) || n.tag || "";
        return notifTag === key || notifTag === "himeet-local-" + key;
      })) return;
      await self.registration.showNotification(d.title || "HiMeet", {
        body: d.body || "", tag: d.tag || "himeet-local-alarm", renotify: true,
        icon: "/icon-192.png", badge: "/icon-192.png",
        data: { url: "/diary/", alarm: true, local: true, tag: d.alarmTag || "", title: d.title || "HiMeet", body: d.body || "" },
        // Звук издаёт сама вкладка, поэтому системный звук уведомления выключен.
        silent: true,
        requireInteraction: true,
        vibrate: [500, 250, 500, 250, 700],
        actions: [{ action: "stop", title: "Отключить звук" }],
        timestamp: Date.now(),
      });
    })());
    return;
  }
  if (d.type === "himeet-local-alarm-hide") {
    e.waitUntil((async () => {
      const list = await self.registration.getNotifications({ tag: d.tag || "himeet-local-alarm" });
      list.forEach((n) => n.close());
    })());
    return;
  }
  if (d.type === "himeet-call-ring-show") {
    // Вкладка звонит сама, а это уведомление входящего звонка (с кнопкой «Отключить звук») для свёрнутого приложения.
    // tag тот же, что у push сервера (call-<id>), поэтому два уведомления не появляются.
    e.waitUntil((async () => {
      const tag = d.tag || "himeet-call";
      await self.registration.showNotification(d.title || "📞 HiMeet", {
        body: d.body || "Входящий звонок / Incoming call", tag, renotify: false,
        icon: "/icon-192.png", badge: "/icon-192.png",
        data: { url: "/messages/", call: true, local: true, tag, title: d.title || "📞 HiMeet", body: d.body || "" },
        // Звук издаёт сама вкладка, поэтому системный звук уведомления выключен.
        silent: true,
        requireInteraction: true,
        vibrate: [500, 250, 500, 250, 500],
        actions: [{ action: "stop", title: "Отключить звук" }],
        timestamp: Date.now(),
      });
    })());
    return;
  }
  if (d.type === "himeet-call-hide") {
    // Звонок принят, отклонён или завершён — убираем его уведомление (в том числе пришедшее через push).
    e.waitUntil((async () => {
      const list = await self.registration.getNotifications();
      list.forEach((n) => {
        const data = n.data || {};
        if (!data.call) return;
        if (!d.tag || data.tag === d.tag) n.close();
      });
      if (d.tag) await setCallMuted(d.tag, false);
    })());
    return;
  }
  if (d.type === "himeet-alarm-stop") {
    // Звук выключили в открытом приложении — убираем системное уведомление этого будильника.
    e.waitUntil((async () => {
      const list = await self.registration.getNotifications();
      list.forEach((n) => {
        const data = n.data || {};
        if (!data.alarm) return;
        if (!d.tag || data.tag === d.tag || data.tag === "himeet-local-" + d.tag) n.close();
      });
    })());
  }
});
