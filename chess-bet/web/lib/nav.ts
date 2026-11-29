"use client";
// Переход внутри приложения без перезагрузки страницы: перезагрузка обрывает идущий звонок.
type Nav = (url: string) => void;
let nav: Nav | null = null;
export function setNavigator(fn: Nav | null) { nav = fn; }
export function goTo(url: string) {
  if (nav) nav(url); else window.location.assign(url);
}
