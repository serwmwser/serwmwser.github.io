"use client";
// Под постом сообщества: лайк и комментарии. Ставить лайки и писать комментарии могут участники (canAct), читать комментарии могут все, кто видит пост.
import { useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useApp } from "@/lib/ctx";
import MessageTranslation from "@/components/MessageTranslation";
import { profileUrl } from "@/lib/urls";
import { addCComment, cpostError, deleteCComment, likeCPost, listCComments, type CComment, type CPost } from "@/lib/cposts";

export default function CPostActions({ p, canAct, token }: { p: CPost; canAct: boolean; token: string }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [likes, setLikes] = useState(p.likes || 0);
  const [liked, setLiked] = useState(!!p.liked);
  const [count, setCount] = useState(p.comments || 0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CComment[] | null>(null);
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const need = () => toast(token ? (ru ? "Вступите в сообщество, чтобы участвовать" : "Join the community to take part") : (ru ? "Войдите в аккаунт" : "Please sign in"), "info");

  const like = async () => {
    if (!canAct) { need(); return; }
    try { const r = await likeCPost(token, p.id); setLiked(r.liked); setLikes(r.likes); } catch (e) { toast(cpostError(e, ru), "err"); }
  };
  const load = (after = 0) => {
    listCComments(p.id, token, after).then((r) => { setItems((a) => (after && a ? [...a, ...r.comments] : r.comments)); setMore(r.more); }).catch((e) => toast(cpostError(e, ru), "err"));
  };
  const toggle = () => { const n = !open; setOpen(n); if (n && items === null) load(); };
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    try {
      const r = await addCComment(token, p.id, t);
      setItems((a) => [...(a || []), r.comment]); setCount(r.count); setText("");
    } catch (e) { toast(cpostError(e, ru), "err"); } finally { setBusy(false); }
  };
  const remove = async (c: CComment) => {
    if (!window.confirm(ru ? "Удалить комментарий?" : "Delete this comment?")) return;
    try { const r = await deleteCComment(token, c.id); setItems((a) => (a || []).filter((x) => x.id !== c.id)); setCount(r.count); } catch (e) { toast(cpostError(e, ru), "err"); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 border-t border-black/10 dark:border-white/15 pt-2 text-sm">
        <button type="button" onClick={() => void like()} aria-pressed={liked} className={"btn btn-ghost !py-1 !px-3 !text-xs" + (liked ? " font-extrabold" : "")}>
          {liked ? "❤️" : "🤍"} {likes}
        </button>
        <button type="button" onClick={toggle} aria-expanded={open} className="btn btn-ghost !py-1 !px-3 !text-xs">
          💬 {count} {ru ? "комментариев" : "comments"}
        </button>
      </div>
      {open && (
        <div className="space-y-2">
          {items === null && <p className="text-xs opacity-60">…</p>}
          {items && items.length === 0 && <p className="text-xs opacity-70">{ru ? "Комментариев пока нет." : "No comments yet."}</p>}
          {(items || []).map((c) => (
            <div key={c.id} className="flex gap-2">
              <Avatar name={c.name} src={c.avatar} size={28} />
              <div className="min-w-0 flex-1 rounded-xl bg-black/5 dark:bg-white/10 px-3 py-2">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <Link href={profileUrl(c.name)} className="font-semibold underline-offset-2 hover:underline">@{c.name}</Link>
                  <span className="opacity-60">{new Date(c.created).toLocaleDateString(ru ? "ru-RU" : "en-GB", { day: "numeric", month: "short" })}</span>
                  {c.canDelete && <button type="button" className="ml-auto underline opacity-70" onClick={() => void remove(c)}>{ru ? "Удалить" : "Delete"}</button>}
                </div>
                {c.mine ? <p className="whitespace-pre-wrap break-words text-sm">{c.text}</p> : <div className="text-sm"><MessageTranslation text={c.text} token={token} /></div>}
              </div>
            </div>
          ))}
          {more && items && items.length > 0 && <button type="button" className="text-xs underline" onClick={() => load(items[items.length - 1].id)}>{ru ? "Показать ещё" : "Show more"}</button>}
          {canAct ? (
            <div className="flex gap-2">
              <input className="w-full rounded-xl border border-black/15 dark:border-white/20 bg-transparent px-3 py-2 text-sm" value={text} maxLength={500} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                placeholder={ru ? "Написать комментарий…" : "Write a comment…"} aria-label={ru ? "Комментарий" : "Comment"} />
              <button type="button" className="btn btn-primary !py-2" disabled={busy || !text.trim()} onClick={() => void send()}>{busy ? "…" : ru ? "Отправить" : "Send"}</button>
            </div>
          ) : (
            <p className="text-xs opacity-70">{ru ? "Комментировать могут участники сообщества." : "Only community members can comment."}</p>
          )}
        </div>
      )}
    </div>
  );
}
