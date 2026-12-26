"use client";
// «Панель управления блогера» на телефоне. Телефон повернули боком — на body класс hm-dash-land
// (см. globals.css): меню разделов сайта и переключатель оболочки скрываются, шапка не липнет,
// недельная сетка помещается по ширине целиком. Вертикально — страница обычная, как на компьютере.

import { useEffect, type ReactNode } from "react";

const SIDEWAYS = "(orientation: landscape) and (max-height: 540px)";

export default function DashOrientation({ children }: { children: ReactNode }) {
  useEffect(() => {
    const mq = window.matchMedia(SIDEWAYS);
    const on = () => document.body.classList.toggle("hm-dash-land", mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => {
      mq.removeEventListener("change", on);
      document.body.classList.remove("hm-dash-land");
    };
  }, []);

  return <>{children}</>;
}
