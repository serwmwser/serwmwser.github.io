"use client";
import { useRef } from "react";
import { useApp } from "@/lib/ctx";
import { usePageTranslate } from "@/lib/pageTranslate";

export default function GlobalPageTranslate({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { lang } = useApp();
  usePageTranslate(rootRef, lang);
  return <div ref={rootRef} className="contents">{children}</div>;
}
