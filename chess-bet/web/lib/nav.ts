"use client";
// Переход внутри приложения без перезагрузки страницы: перезагрузка обрывает идущий звонок.
export type NavOpts = { replace?: boolean };
type Nav = (url: string, opts?: NavOpts) => void;
let nav: Nav | null = null;
export function setNavigator(fn: Nav | null) { nav = fn; }
export function goTo(url: string, opts?: NavOpts) {
  if (nav) { nav(url, opts); return; }
  const u = new URL(url, window.location.href);
  if (opts?.replace) window.location.replace(u.toString()); else window.location.assign(u.toString());
}
