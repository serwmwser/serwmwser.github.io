"use client";
import type { ReactNode } from "react";

/** Сайты, ссылки на которые открываем в этой же вкладке (наши страницы и игры) */
const OWN_HOSTS = ["himeet.online", "www.himeet.online", "chessbet.lol", "www.chessbet.lol", "serwmwser.github.io"];
const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const GAME_KEYS = ["game", "room", "corr", "join"];

function split(raw: string): { url: string; tail: string } {
  const m = raw.match(/[).,;:!?»\]]+$/); // знаки в конце предложения не входят в ссылку
  return m ? { url: raw.slice(0, -m[0].length), tail: m[0] } : { url: raw, tail: "" };
}

/** Текст сообщения: ссылки на http/https становятся нажимаемыми, ссылка на игру выглядит как кнопка «Играть» */
export default function LinkedText({ text, ru }: { text: string; ru: boolean }) {
  const out: ReactNode[] = [];
  let last = 0, i = 0;
  for (const mt of text.matchAll(URL_RE)) {
    const at = mt.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const { url, tail } = split(mt[0]);
    let u: URL | null = null;
    try { u = new URL(url); } catch { /* не ссылка */ }
    if (!u || !/^https?:$/.test(u.protocol)) { out.push(mt[0]); last = at + mt[0].length; continue; }
    const own = OWN_HOSTS.includes(u.hostname.toLowerCase()) || (typeof location !== "undefined" && u.hostname === location.hostname);
    const game = own && GAME_KEYS.some((k) => u!.searchParams.has(k));
    if (game) {
      out.push(
        <a key={i++} href={url} className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-bold no-underline"
          style={{ background: "rgba(124,58,237,.9)", color: "#fff" }}>
          {"♟ "}{ru ? "Играть" : "Play"}
        </a>
      );
    } else {
      out.push(
        <a key={i++} href={url} {...(own ? {} : { target: "_blank", rel: "noopener noreferrer nofollow ugc" })}
          className="underline font-semibold" style={{ overflowWrap: "anywhere" }}>
          {url}
        </a>
      );
    }
    if (tail) out.push(tail);
    last = at + mt[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
