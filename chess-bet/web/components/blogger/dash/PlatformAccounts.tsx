"use client";
// Подключение площадок для автопубликации (вкладка «Аккаунты»): OAuth для YouTube/TikTok/Instagram/VK/X/Pinterest,
// канал бота для Telegram/MAX, выбор доски Pinterest. Запросы — lib/socialpublish.ts.

import { useCallback, useEffect, useState } from "react";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import {
  connectPublishPlatform, disconnectPublishPlatform, getPublishStatus, publishTokenFor, updatePublishTarget,
  type PublishPlatform, type PublishPlatformId, type PublishStatus,
} from "@/lib/socialpublish";

const ICONS: Record<PublishPlatformId, string> = {
  youtube: "▶", tiktok: "♪", instagram: "◉", vk: "vk", telegram: "✈", max: "M", x: "𝕏", pinterest: "P", twitch: "◈", starmaker: "★",
};

export default function PlatformAccounts() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const account = useActiveAccount();
  const [status, setStatus] = useState<PublishStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<PublishPlatformId | "">("");
  const [drafts, setDrafts] = useState<Partial<Record<PublishPlatformId, string>>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = useCallback(async () => {
    const token = await publishTokenFor(account);
    try {
      const s = await getPublishStatus(token || undefined);
      setStatus(s);
      setError("");
    } catch (e) {
      setError((e as Error).message || (ru ? "Не удалось загрузить площадки" : "Could not load platforms"));
    }
  }, [account, ru]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const result = q.get("publish");
    if (!result) return;
    if (result === "connected") setNotice({ ok: true, text: ru ? "Площадка подключена." : "Platform connected." });
    else setNotice({ ok: false, text: q.get("message") || (ru ? "Не удалось подключить площадку." : "Could not connect the platform.") });
    q.delete("publish"); q.delete("platform"); q.delete("message");
    const rest = q.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, [ru]);

  const tokenOrWarn = async () => {
    const token = await publishTokenFor(account);
    if (!token) setNotice({ ok: false, text: ru ? "Войдите в HiMeet, чтобы подключать площадки." : "Sign in to HiMeet to connect platforms." });
    return token;
  };

  const run = async (p: PublishPlatform, fn: (token: string) => Promise<void>) => {
    setBusy(p.id);
    try { await fn(await tokenOrWarn()); }
    catch (e) { setNotice({ ok: false, text: (e as Error).message || (ru ? "Ошибка" : "Error") }); }
    finally { setBusy(""); }
  };

  const connect = (p: PublishPlatform) => run(p, async (token) => {
    if (!token) return;
    const r = await connectPublishPlatform(token, p.id, drafts[p.id]?.trim());
    if (r.url) { window.location.href = r.url; return; }
    toast(ru ? `${p.title} подключён` : `${p.title} connected`, "ok");
    setNotice(null);
    await reload();
  });

  const saveTarget = (p: PublishPlatform) => run(p, async (token) => {
    if (!token) return;
    await updatePublishTarget(token, p.id, drafts[p.id]?.trim() || "");
    toast(ru ? "Сохранено" : "Saved", "ok");
    await reload();
  });

  const disconnect = (p: PublishPlatform) => run(p, async (token) => {
    if (!token) return;
    await disconnectPublishPlatform(token, p.id);
    await reload();
  });

  if (error) {
    return <p role="alert" className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-sm">{error}</p>;
  }
  if (!status) {
    return <div className="grid gap-3 sm:grid-cols-2" role="status" aria-live="polite">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl border bg-violet-500/5" />)}</div>;
  }
  if (status.signedIn === false) {
    return (
      <p className="rounded-xl border bg-violet-500/5 p-4 text-sm">
        {ru ? "Войдите в HiMeet (подпишите вход кошельком) — и здесь появятся площадки для автопубликации." : "Sign in to HiMeet (wallet signature) and the platforms for auto-posting will appear here."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {notice && (
        <p role="status" className={"rounded-xl border p-3 text-sm " + (notice.ok ? "border-emerald-400/50 bg-emerald-500/10" : "border-amber-400/50 bg-amber-500/10")}>{notice.text}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {status.platforms.map((p) => {
          const acc = p.account;
          const boards = acc?.boards || [];
          const current = drafts[p.id] ?? (p.kind === "target" ? (acc?.target || "") : "");
          const disabled = busy !== "" || !p.configured || p.kind === "unsupported" || p.kind === "manual";
          return (
            <article key={p.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-950">
              <header className="flex items-center gap-2">
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-700 text-base font-bold text-white">{ICONS[p.id]}</span>
                <h3 className="min-w-0 flex-1 truncate text-base font-extrabold">{p.title}</h3>
                <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold " + (p.connected ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : p.kind === "manual" ? "bg-sky-500/15 text-sky-800 dark:text-sky-300" : p.configured && p.kind !== "unsupported" ? "bg-slate-500/10 opacity-75" : "bg-amber-500/15 text-amber-800 dark:text-amber-300")}>
                  {p.connected ? (ru ? "Подключено" : "Connected") : p.kind === "manual" ? (ru ? "Через приложение" : "Via the app") : p.kind === "unsupported" ? (ru ? "Недоступно" : "Unavailable") : !p.configured ? (ru ? "Не настроено" : "Not configured") : (ru ? "Не подключено" : "Not connected")}
                </span>
              </header>

              {p.kind === "unsupported" && (
                <p className="text-xs leading-relaxed opacity-70">{ru ? "Twitch не принимает готовые видео через API — только прямые трансляции. Ролик для Twitch можно скачать из студии." : "Twitch does not accept uploaded videos via its API — live streams only. Download the clip from the studio for Twitch."}</p>
              )}
              {p.kind === "manual" && (
                <p className="text-xs leading-relaxed opacity-70">
                  {ru ? "У StarMaker нет публичного API загрузки, поэтому подключение аккаунта не нужно. В студии нажмите «Подготовить для StarMaker» — ролик 9:16 или песня сохранятся файлом, а вы загрузите его в приложении StarMaker." : "StarMaker has no public upload API, so no account connection is needed. In the studio press “Prepare for StarMaker” — the 9:16 clip or song is saved as a file for you to upload in the StarMaker app."}{" "}
                  <a href={hrefForAppRoute("blogger-publish")} className="font-semibold underline">{ru ? "Открыть студию" : "Open the studio"}</a>
                </p>
              )}
              {p.id === "youtube" && !p.connected && (
                <p className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-xs leading-relaxed">
                  {ru
                    ? <>Тестовый режим: чтобы подключить YouTube-канал, напишите владельцу HiMeet в личные сообщения — <a href="https://himeet.online/u/?name=bankir" target="_blank" rel="noopener noreferrer" className="font-semibold underline">himeet.online/u/?name=bankir</a> — и пришлите адрес своего Google-аккаунта (email). Владелец добавит вас в тестовые пользователи и подключит канал в тестовом режиме.</>
                    : <>Test mode: to connect a YouTube channel, send a direct message to the HiMeet owner at <a href="https://himeet.online/u/?name=bankir" target="_blank" rel="noopener noreferrer" className="font-semibold underline">himeet.online/u/?name=bankir</a> with the email address of your Google account. The owner will add you as a test user and connect the channel in test mode.</>}
                </p>
              )}

              {p.kind !== "unsupported" && !p.configured && (
                <p className="text-xs leading-relaxed opacity-70">{ru ? "Площадка ещё не подключена администратором HiMeet (нужны ключи приложения площадки на сервере)." : "Not enabled by the HiMeet admin yet (the platform's app keys are needed on the server)."}</p>
              )}

              {p.connected && acc && (
                <p className="min-w-0 break-words text-xs opacity-75">
                  {[acc.name, acc.targetLabel || acc.target].filter(Boolean).join(" · ")}
                </p>
              )}

              {p.connected && p.id === "pinterest" && boards.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label={ru ? "Доска Pinterest" : "Pinterest board"}
                    value={current || acc?.target || ""}
                    onChange={(e) => setDrafts((d) => ({ ...d, pinterest: e.target.value }))}
                    className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm"
                  >
                    {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                  <button type="button" disabled={disabled || current === (acc?.target || "")} onClick={() => saveTarget(p)} className="btn btn-primary rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50">{ru ? "Сохранить" : "Save"}</button>
                </div>
              )}

              {p.kind === "target" && p.configured && (
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label={p.targetHint || p.title}
                    value={current}
                    onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                    placeholder={p.targetHint || (ru ? "Канал" : "Channel")}
                    className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 text-sm"
                  />
                  <button type="button" disabled={disabled || !current.trim()} onClick={() => (p.connected ? saveTarget(p) : connect(p))} className="btn btn-primary rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50">
                    {p.connected ? (ru ? "Сохранить" : "Save") : (ru ? "Подключить" : "Connect")}
                  </button>
                </div>
              )}

              {p.configured && p.kind === "oauth" && (
                <button type="button" disabled={disabled} onClick={() => connect(p)} className="btn btn-primary self-start rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50">
                  {busy === p.id ? (ru ? "Подождите…" : "Please wait…") : p.connected ? (ru ? "Переподключить" : "Reconnect") : (ru ? "Подключить" : "Connect")}
                </button>
              )}

              {p.connected && (
                <button type="button" disabled={disabled} onClick={() => disconnect(p)} className="self-start rounded-lg px-1 py-1 text-xs font-semibold text-rose-700 underline-offset-2 hover:underline disabled:opacity-50 dark:text-rose-300">
                  {ru ? "Отключить" : "Disconnect"}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
