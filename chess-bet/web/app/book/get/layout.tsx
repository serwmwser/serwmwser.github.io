import type { Metadata } from "next";

// Ссылка на скачивание личная: не индексируем.
export const metadata: Metadata = { title: { absolute: "Download your book | HiMeet" }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
