"use client";
// Яндекс РСЯ: автоматические блоки (код 20569342).
// Реклама грузится только если (1) посетитель принял cookie в плашке и (2) страница из белого списка (информационные страницы).
// Мессенджер, профили, звонки, админка, объявления, знакомства и магазин остаются без рекламы.
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { callsInProgress } from "@/lib/calls";

const PAGE_ID = "20569342";
const CONSENT_KEY = "chessbet.consent";
const ALLOWED = new Set([
  "/", "/faq", "/about", "/chess", "/crypto", "/nft", "/roadmap", "/token", "/whitepaper", "/tournaments",
  "/puzzles", "/language-exchange", "/chat-with-translation", "/correspondence-chess", "/find-friends", "/paid-communities", "/sell-digital-goods", "/free-classifieds", "/transparency",
]);
const LOCALE_PAGES = /^\/(en|ru|de|fr|es|pt)(\/token)?$/;
// Узлы, которые добавляет загрузчик РСЯ: по ним реклама убирается со страницы без перезагрузки
const AD_NODES = [
  'script[src*="yandex.ru/ads/"]', 'script[src*="yastatic.net/partner-code-bundles/"]', 'script[src*="yastatic.net/safeframe-bundles/"]',
  'iframe[src*="yandex"]', 'iframe[src*="adfox"]', 'iframe[src*="yastatic.net"]',
  '[id^="yandex_rtb"]', '[id^="yandex_ad"]', '[id^="adfox_"]', "[data-ap-slot]",
].join(",");
let loaded = false;
let stale = false; // реклама осталась на странице после ухода с публичной страницы

function scrub() {
  try { document.querySelectorAll(AD_NODES).forEach((n) => n.remove()); } catch { /* необязательно */ }
}

function hasConsent(): boolean {
  try { return localStorage.getItem(CONSENT_KEY) === "granted"; } catch { return false; }
}

function inject() {
  const a = document.createElement("script");
  a.src = "https://yandex.ru/ads/system/context.js";
  a.async = true;
  const b = document.createElement("script");
  b.src = "https://yandex.ru/ads/system/ap-loader.js";
  b.async = true;
  b.setAttribute("data-page-id", PAGE_ID);
  document.head.appendChild(a);
  document.head.appendChild(b);
}

export default function YandexAds() {
  const pathname = usePathname();
  useEffect(() => {
    const p = (pathname || "/").replace(/\/+$/, "") || "/";
    const ok = ALLOWED.has(p) || LOCALE_PAGES.test(p);
    // ушли с публичной страницы на служебную: перезагружаем, чтобы рекламные блоки исчезли.
    // Перезагрузка обрывает звонок, поэтому во время звонка только убираем блоки, а перезагружаем
    // при следующем переходе, когда звонка уже нет.
    if (stale || (loaded && !ok)) {
      scrub();
      if (!callsInProgress()) { window.location.reload(); return; }
      stale = true;
      return;
    }
    const run = () => {
      if (loaded || !ok || !hasConsent()) return;
      loaded = true;
      inject();
    };
    run();
    window.addEventListener("hm-consent", run);
    return () => window.removeEventListener("hm-consent", run);
  }, [pathname]);
  return null;
}
