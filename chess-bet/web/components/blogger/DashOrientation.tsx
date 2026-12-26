"use client";
// «Панель управления блогера» на телефоне (вся страница целиком: шапка, меню сайта, панель).
// Телефон вертикально — страница обычная, как на компьютере: вкладки лентой, недельная сетка листается вбок.
// Телефон повернули боком — страница сама переходит в горизонтальный режим (body.hm-dash-land, см. globals.css):
// меню разделов сайта скрывается, шапка не липнет, недельная сетка помещается целиком.
// Кнопка «Горизонтально» под описанием панели — запасной переключатель: пока телефон вертикально, она поворачивает
// всю страницу на 90° (body.hm-dash-rot). Поворот телефона сбрасывает кнопку и сам выбирает положение.

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type DashOrientation = {
  /** идёт ли горизонтальный режим (телефон боком или нажата кнопка) */
  landscape: boolean;
  /** телефон вертикально, страница повёрнута кнопкой на 90° */
  rotated: boolean;
  /** телефон в вертикальном положении — кнопку «Горизонтально» есть смысл показывать */
  canTurn: boolean;
  toggle: () => void;
};

const Ctx = createContext<DashOrientation>({ landscape: false, rotated: false, canTurn: false, toggle: () => {} });
export const useDashOrientation = () => useContext(Ctx);

const PORTRAIT = "(orientation: portrait) and (max-width: 640px)";
const SIDEWAYS = "(orientation: landscape) and (max-height: 540px)";

type PhonePose = "portrait" | "sideways" | "other";

export default function DashOrientation({ children }: { children: ReactNode }) {
  const [pose, setPose] = useState<PhonePose>("other");
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    const portrait = window.matchMedia(PORTRAIT);
    const sideways = window.matchMedia(SIDEWAYS);
    const on = () => {
      setPose(portrait.matches ? "portrait" : sideways.matches ? "sideways" : "other");
      setTurned(false);
    };
    on();
    portrait.addEventListener("change", on);
    sideways.addEventListener("change", on);
    return () => {
      portrait.removeEventListener("change", on);
      sideways.removeEventListener("change", on);
    };
  }, []);

  const rotated = pose === "portrait" && turned;
  const landscape = pose === "sideways" || rotated;

  useEffect(() => {
    const { classList } = document.body;
    classList.toggle("hm-dash-on", true);
    classList.toggle("hm-dash-land", landscape);
    classList.toggle("hm-dash-rot", rotated);
    return () => classList.remove("hm-dash-on", "hm-dash-land", "hm-dash-rot");
  }, [landscape, rotated]);

  const toggle = useCallback(() => setTurned((v) => !v), []);

  return (
    <Ctx.Provider value={{ landscape, rotated, canTurn: pose === "portrait", toggle }}>
      <div className="hm-dash-window">
        <div className="hm-dash-stage">{children}</div>
      </div>
    </Ctx.Provider>
  );
}
