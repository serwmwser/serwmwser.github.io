import type { Metadata } from "next";

// Личный кабинет: не индексируем.
export const metadata: Metadata = { title: { absolute: "Partner dashboard | HiMeet" }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
