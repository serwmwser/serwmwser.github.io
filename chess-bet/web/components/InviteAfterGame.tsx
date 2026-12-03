"use client";
// «Пригласить друзей» после партии: ссылка ведёт в чат с вами без регистрации (/i/?u=ник) и сама является реферальной.
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { buildInviteLink } from "@/lib/invite-link";
import { useSocial } from "@/lib/social";
import ShareMenu from "./ShareMenu";

export default function InviteAfterGame({ className = "" }: { className?: string }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const account = useActiveAccount();
  const { me } = useSocial();
  const origin = typeof location !== "undefined" ? location.origin : "https://himeet.online";
  const addr = account ? account.address.toLowerCase() : "";
  const url = me?.name ? buildInviteLink(origin, me.name) : addr ? origin + "/i/?ref=" + addr : origin + "/";
  const text = ru
    ? "Сыграем партию в шахматы на HiMeet? Чат сам переводит на любой язык, установка не нужна:"
    : "Fancy a chess game on HiMeet? The chat translates itself, no install needed:";
  return (
    <div className={"space-y-1 " + className}>
      <ShareMenu url={url} text={text} label={ru ? "Пригласить друзей" : "Invite friends"} className="btn btn-primary w-full" />
      <div className="text-[11px] opacity-70">{ru ? "Друг откроет ссылку и сразу окажется в чате с вами." : "Your friend opens the link and lands straight in a chat with you."}</div>
    </div>
  );
}
