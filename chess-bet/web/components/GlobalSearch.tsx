"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { SearchIcon } from "./HeaderIcons";

/** Единая строка поиска в шапке: работает в любом разделе и открывает общий поиск HiMeet. */
export default function GlobalSearch() {
  const router = useRouter();
  const { lang } = useApp();
  const ru = lang === "ru";
  const [q, setQ] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/search/?q=${encodeURIComponent(term)}` : "/search/");
  };

  return (
    <form className="hm-global-search" role="search" onSubmit={submit}>
      <SearchIcon className="hm-global-search-icon" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={ru ? "Поиск по HiMeet" : "Search HiMeet"}
        placeholder={ru ? "Поиск…" : "Search…"}
        maxLength={80}
        enterKeyHint="search"
      />
    </form>
  );
}
