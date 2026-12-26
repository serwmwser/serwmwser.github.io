"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { absoluteUrl, postUrl, profileUrl } from "@/lib/urls";
import { editPost, errText, like, removePost, type SPost } from "@/lib/social";
import { targetLang, translateError, translateText } from "@/lib/translate";
import { isMediaVideo, videoEmbed } from "@/lib/cposts";
import Avatar, { mediaUrl } from "./Avatar";
import ShareMenu from "./ShareMenu";
import ReportButton from "./ReportButton";

const ago = (t: number, ru: boolean) => {
  const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return ru ? `${s} с` : `${s}s`;
  if (s < 3600) return ru ? `${Math.floor(s / 60)} мин` : `${Math.floor(s / 60)}m`;
  if (s < 86400) return ru ? `${Math.floor(s / 3600)} ч` : `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return ru ? `${Math.floor(s / 86400)} д` : `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString(ru ? "ru-RU" : "en-US", { day: "numeric", month: "short" });
};

/** Короткая подпись ссылки: домен без www */
function linkHost(u: string): string {
  try { return new URL(u).hostname.replace(/^www\./, "") + (new URL(u).pathname.length > 1 ? new URL(u).pathname : ""); } catch { return u; }
}

/** Карточка поста: автор, текст, фото, видео или ссылка (YouTube/Vimeo/RuTube — плеером), время, лайк, «Поделиться», «Изменить» и «Удалить» (у своих постов) */
export default function PostCard({ post, token, myName, onGone }: { post: SPost; token: string; myName?: string; onGone?: (id: number) => void }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [liked, setLiked] = useState(post.liked);
  const [n, setN] = useState(post.likes);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState(post.text);
  const [edited, setEdited] = useState(post.edited > 0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [translated, setTranslated] = useState<{ text: string; show: boolean } | null>(null);
  const [translating, setTranslating] = useState(false);
  const translationRequest = useRef(0);
  useEffect(() => {
    translationRequest.current += 1;
    setTranslated(null);
    setTranslating(false);
  }, [lang, text, post.id]);
  const mine = !!myName && myName.toLowerCase() === post.user.name.toLowerCase();
  const vids = post.media.filter(isMediaVideo);
  const pics = post.media.filter((m) => !isMediaVideo(m));
  const embed = post.link ? videoEmbed(post.link) : null;
  const link = absoluteUrl(postUrl(post.id));
  const shareText = (text ? text.slice(0, 100) + (text.length > 100 ? "…" : "") + " — " : "") + "Rook Club";

  const toggleTranslation = async () => {
    if (translating) return;
    if (translated) { setTranslated({ ...translated, show: !translated.show }); return; }
    const request = ++translationRequest.current;
    setTranslating(true);
    try {
      const result = await translateText(token, text, targetLang(lang));
      if (request !== translationRequest.current) return;
      if (result.same) {
        toast(ru ? "Пост уже на вашем языке" : "The post is already in your language", "info");
        return;
      }
      setTranslated({ text: result.text, show: true });
    } catch (e) {
      if (request === translationRequest.current) toast(translateError((e as Error).message, ru), "err");
    } finally {
      if (request === translationRequest.current) setTranslating(false);
    }
  };

  const toggleLike = async () => {
    if (!token) { toast(errText(new Error("auth"), ru), "err"); return; }
    if (busy) return;
    setBusy(true);
    const on = !liked;
    setLiked(on); setN((x) => x + (on ? 1 : -1)); // сразу показываем результат
    try { const r = await like(token, post.id, on); setLiked(r.liked); setN(r.likes); }
    catch (e) { setLiked(!on); setN((x) => x + (on ? -1 : 1)); toast(errText(e, ru), "err"); }
    finally { setBusy(false); }
  };
  const del = async () => {
    if (!window.confirm(ru ? "Удалить этот пост?" : "Delete this post?")) return;
    try { await removePost(token, post.id); onGone?.(post.id); } catch (e) { toast(errText(e, ru), "err"); }
  };
  const startEdit = () => { setDraft(text); setEditing(true); };
  const saveEdit = async () => {
    setBusy(true);
    try {
      const p = await editPost(token, post.id, draft.trim());
      setText(p.text); setEdited(p.edited > 0); setEditing(false);
      toast(ru ? "Пост сохранён" : "Post saved", "ok");
    } catch (e) { toast(errText(e, ru), "err"); }
    finally { setBusy(false); }
  };

  return (
    <article className="hm-post-card card flex gap-3">
      <Link href={profileUrl(post.user.name)} aria-label={post.user.name}><Avatar name={post.user.name} src={post.user.avatar} /></Link>
      <div className="min-w-0 flex-1">
        <div className="hm-post-author flex items-baseline gap-2 text-sm">
          <Link href={profileUrl(post.user.name)} className="font-bold truncate hover:underline">@{post.user.name}</Link>
          <Link href={postUrl(post.id)} className="opacity-60 shrink-0 hover:underline">· {ago(post.created, ru)}</Link>
          {edited && <span className="opacity-50 text-xs shrink-0">{ru ? "изменено" : "edited"}</span>}
        </div>

        {editing ? (
          <div className="mt-1 space-y-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 500))} rows={4} maxLength={500} autoFocus
              className="w-full rounded-xl border px-3 py-2 bg-transparent outline-none" aria-label={ru ? "Текст поста" : "Post text"} />
            <div className="flex items-center gap-2">
              <span className="text-xs opacity-60">{500 - draft.length}</span>
              <button type="button" className="btn btn-ghost !py-1.5 ms-auto" onClick={() => setEditing(false)}>{ru ? "Отмена" : "Cancel"}</button>
              <button type="button" className="btn btn-primary !py-1.5" disabled={busy} onClick={saveEdit}>{busy ? "…" : ru ? "Сохранить" : "Save"}</button>
            </div>
          </div>
        ) : (
          text && <p className="mt-1 whitespace-pre-wrap break-words">{translated?.show ? translated.text : text}</p>
        )}

        {pics.length > 0 && (
          <div className={`hm-post-media mt-3 grid gap-2 ${pics.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {pics.map((m) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={m} src={mediaUrl(m)} alt="" loading="lazy" className="hm-post-media-image w-full rounded-xl object-cover max-h-96" />
            ))}
          </div>
        )}
        {vids.map((m) => (
          <video key={m} src={mediaUrl(m)} controls playsInline preload="metadata" className="hm-post-media-video mt-3 w-full rounded-xl bg-black max-h-[70vh]" />
        ))}
        {post.link && (embed ? (
          <div className="hm-post-link mt-3 relative aspect-video w-full overflow-hidden rounded-xl bg-black">
            <iframe src={embed} title={ru ? "Видео" : "Video"} loading="lazy" allowFullScreen
              allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
              className="absolute inset-0 h-full w-full border-0" />
          </div>
        ) : (
          <a href={post.link} target="_blank" rel="noopener noreferrer nofollow ugc"
            className="hm-post-link mt-3 inline-flex max-w-full items-center gap-1 rounded-xl bg-violet-100 px-3 py-2 text-sm font-semibold text-violet-800 dark:bg-violet-500/25 dark:text-violet-200">
            <span aria-hidden>🔗</span> <span className="truncate">{linkHost(post.link)}</span>
          </a>
        ))}

        <div className="hm-post-actions mt-3 flex items-center gap-4 text-sm relative">
          <button type="button" onClick={toggleLike} aria-pressed={liked} className="flex items-center gap-1" style={{ color: liked ? "#e0245e" : undefined, opacity: liked ? 1 : 0.7 }}>
            <span aria-hidden>{liked ? "♥" : "♡"}</span> {n > 0 ? n : ""}
            <span className="sr-only">{ru ? "Нравится" : "Like"}</span>
          </button>
          <Link href={postUrl(post.id)} className="flex items-center gap-1 opacity-70 hover:opacity-100" aria-label={ru ? "Комментарии" : "Comments"}>
            <span aria-hidden>💬</span> {post.comments ? post.comments : ""}
          </Link>
          <ShareMenu url={link} text={shareText} />
          {!editing && !!text && <button type="button" onClick={() => void toggleTranslation()} disabled={translating} className="opacity-70 hover:opacity-100 disabled:opacity-40">
            🌐 {translating ? "…" : translated?.show ? (ru ? "оригинал" : "original") : (ru ? "перевести" : "translate")}
          </button>}
          {mine && !editing && <button type="button" onClick={startEdit} className="opacity-70 hover:opacity-100">✎ {ru ? "Изменить" : "Edit"}</button>}
          {mine && <button type="button" onClick={del} className="ms-auto text-xs opacity-60 hover:opacity-100">{ru ? "Удалить" : "Delete"}</button>}
          {!mine && <span className="ms-auto"><ReportButton kind="post" id={post.id} token={token} /></span>}
        </div>
      </div>
    </article>
  );
}
