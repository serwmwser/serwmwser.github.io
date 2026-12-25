// HiMeet сервис-воркер: установка приложения, push-уведомления и офлайн-доступ к гостевому чату (/i/).
// Кэшируется только страница приглашения и неизменяемые файлы /_next/static/; остальное сайт берёт из сети, чтобы не залипали старые версии.
const CACHE = "hm-offline-v1";
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, ""); // "" на himeet.online

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((cache) => cache.add(BASE + "/")).catch(() => undefined));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith("hm-offline-") && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API и чужие домены не трогаем

  // Файлы сборки с хэшем в имени не меняются: берём из кэша, иначе из сети и запоминаем
  if (url.pathname.startsWith(BASE + "/_next/static/")) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) await cache.put(req, res.clone()).catch(() => {});
      return res;
    })());
    return;
  }

  // Главная HiMeet World: обновляем из сети, а при обрыве соединения показываем сохранённую страницу
  if (req.mode === "navigate" && url.pathname === BASE + "/") {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res && res.ok) await cache.put(BASE + "/", res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const hit = await cache.match(BASE + "/");
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  // Страница приглашения: сначала сеть (свежая версия), без сети отдаём сохранённую копию
  if (req.mode === "navigate" && url.pathname.startsWith(BASE + "/i")) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const key = BASE + "/i/";
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(key, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const hit = await cache.match(key);
        if (hit) return hit;
        throw err;
      }
    })());
  }
});

// HiMeet push: показ уведомлений о звонках и сообщениях
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { /* пустое уведомление */ }
  const isAlarm = !!d.alarm;
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || "HiMeet", {
      body: d.body || "", tag: d.tag || "hm", renotify: true, icon: "/icon-192.png", badge: "/icon-192.png",
      data: { url: d.url || "/", alarm: isAlarm },
      // Let the operating system use its normal notification sound; never force a silent alarm.
      silent: false,
      requireInteraction: isAlarm || !!d.call,
      vibrate: isAlarm ? [500, 250, 500, 250, 700] : d.call ? [300, 200, 300, 200, 300] : [100],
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
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cs) {
      try { await c.focus(); if ("navigate" in c) await c.navigate(url); return; } catch (_) { /* пробуем следующее окно */ }
    }
    await self.clients.openWindow(url);
  })());
});
