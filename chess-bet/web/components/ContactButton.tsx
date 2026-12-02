"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/ctx";
import { getContacts, setContact } from "@/lib/contacts";

/** Кнопка «В контакты» (☆ / ★ в контактах). Сама узнаёт, добавлен ли человек, и переключает состояние на сервере */
export default function ContactButton({ name, token, withLabel = false }: { name: string; token: string; withLabel?: boolean }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stop = false;
    setOn(null);
    if (!token) return;
    getContacts(token).then((l) => { if (!stop) setOn(l.some((c) => c.name.toLowerCase() === name.toLowerCase())); }).catch(() => { if (!stop) setOn(false); });
    return () => { stop = true; };
  }, [name, token]);

  if (!token || on === null) return null;
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const next = !on;
    try {
      await setContact(token, name, next);
      setOn(next);
      toast(next ? (ru ? `@${name} добавлен в контакты` : `@${name} added to contacts`) : (ru ? "Убрано из контактов" : "Removed from contacts"), "ok");
    } catch {
      toast(ru ? "Не удалось изменить контакты. Попробуйте позже." : "Could not update contacts. Try again later.", "err");
    } finally { setBusy(false); }
  };
  const label = on ? (ru ? "В контактах" : "In contacts") : (ru ? "В контакты" : "Add to contacts");
  return (
    <button type="button" onClick={() => void toggle()} disabled={busy} aria-pressed={on}
      title={on ? (ru ? "В контактах: нажмите, чтобы убрать" : "In contacts: click to remove") : (ru ? "Добавить в контакты, чтобы не искать по нику" : "Add to contacts so you don't have to search")}
      className={withLabel ? "btn btn-ghost !py-2" : ""}
      style={withLabel ? undefined : { fontSize: 17, lineHeight: 1, padding: "2px 6px", background: "none", border: 0, cursor: "pointer" }}>
      <span aria-hidden style={{ color: on ? "#f5b301" : "inherit", opacity: on ? 1 : 0.75 }}>{on ? "★" : "☆"}</span>{withLabel ? " " + label : ""}
      {!withLabel && <span className="sr-only">{label}</span>}
    </button>
  );
}
