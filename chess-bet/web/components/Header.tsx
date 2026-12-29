"use client";
import Link from "next/link";
import { ConnectButton, useActiveAccount, useWalletDetailsModal } from "thirdweb/react";
import { createWallet, inAppWallet } from "thirdweb/wallets";
import { chain, client } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { profileUrl } from "@/lib/urls";
import MusicToggle from "./MusicToggle";
import LanguagePicker from "./LanguagePicker";
import { GearIcon, MoonIcon, SunIcon, WalletIcon } from "./HeaderIcons";
import GlobalSearch from "./GlobalSearch";
import NotificationBell from "./NotificationBell";
import HeaderToken from "./HeaderToken";
import HeaderMobileMenu from "./HeaderMobileMenu";
import Avatar from "./Avatar";
import { isNativeApp, NATIVE_AUTH_CALLBACK } from "@/lib/nativeAuth";

const inAppOptions: ("email" | "google" | "apple" | "telegram" | "passkey")[] = ["email", "google", "apple", "telegram", "passkey"];
const inAppAuth = isNativeApp()
  ? { options: inAppOptions, mode: "window" as const, redirectUrl: NATIVE_AUTH_CALLBACK }
  : { options: inAppOptions };

const allWallets = [
  inAppWallet({ auth: inAppAuth }),
  createWallet("io.metamask"),
  createWallet("com.coinbase.wallet"),
  createWallet("com.trustwallet.app"),
  createWallet("walletConnect"),
];

export const emailWallets = [allWallets[0]];
// Social login (including Telegram Mini App) remains active; expose external wallets for payment signing too.
export const wallets = allWallets;

export default function Header() {
  const { lang, dark, toggleDark } = useApp();
  const ru = lang === "ru";
  const account = useActiveAccount();
  const detailsModal = useWalletDetailsModal();
  const social = useSocial();
  const me = social.me;
  const address = account?.address || "";
  const shortWallet = address ? `${address.slice(0, 4)}…${address.slice(-3)}` : "…";

  // Своя кнопка кошелька в шапке заменяет стандартную кнопку thirdweb, поэтому окно с балансом и выходом открываем сами.
  const openWalletDetails = () => {
    try {
      detailsModal.open({
        client,
        chains: [chain],
        theme: dark ? "dark" : "light",
        locale: ru ? "ru_RU" : "en_US",
        onDisconnect: () => social.signOut(),
        footer: ({ close }) => (
          <div style={{ padding: "0 16px 16px" }}>
            <button
              type="button"
              onClick={() => { social.signOut(); close(); }}
              style={{
                width: "100%", minHeight: 44, borderRadius: 12, cursor: "pointer", fontSize: 14, fontWeight: 700,
                background: dark ? "#0B2757" : "#FFFFFF", color: dark ? "#FFFFFF" : "#071A3A",
                border: dark ? "1px solid rgba(255,255,255,.22)" : "1px solid #E2DDD6",
              }}
            >
              {ru ? "Выйти из профиля" : "Sign out"}
            </button>
          </div>
        ),
      });
    } catch { /* кошелёк ещё не подключён */ }
  };

  return (
    <header className="hm-header sticky top-0 z-40" data-pt>
      <div className={"hm-header-inner mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-5" + (me ? " has-profile" : "")}>
        <Link href="/" prefetch={false} className="hm-brand me-auto flex min-w-0 items-center gap-3" aria-label="HiMeet home">
          <span className="hm-brand-mark" aria-hidden="true"><img src="/himeet-logo.svg" alt="" width={42} height={42} /></span>
          <span className="min-w-0">
            <span className="block text-lg font-black leading-tight tracking-tight" data-notr translate="no">HiMeet</span>
            <span className="hidden max-w-[18rem] truncate text-[11px] font-medium xl:block">
              {ru ? "Ваше пространство для общения и сообществ" : "Your space for people and communities"}
            </span>
          </span>
        </Link>

        <GlobalSearch />

        <div className="hm-header-actions">
          <NotificationBell token={social.token} />
          <HeaderToken token={social.token} name={me?.name || ""} />
          {me && (
            <Link href={profileUrl(me.name)} prefetch={false} className="hm-header-avatar" aria-label={ru ? "Мой профиль" : "My profile"} title={`@${me.name}`}>
              <Avatar name={me.name} src={me.avatar} size={36} />
            </Link>
          )}

          <div className="hm-header-desktop-tools">
            <LanguagePicker />
            <Link href="/settings/" prefetch={false} className="hm-icon-button hm-settings-shortcut" aria-label={ru ? "Настройки" : "Settings"} title={ru ? "Настройки" : "Settings"}><GearIcon /></Link>
            <button
              type="button"
              onClick={toggleDark}
              aria-label={ru ? "Переключить тему" : "Toggle theme"}
              title={ru ? "Переключить тему" : "Toggle theme"}
              aria-pressed={dark}
              className="hm-icon-button hm-theme-toggle"
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </button>
            <span className="hm-music-wrap">
              <MusicToggle />
            </span>
          </div>

          <span className="hm-header-wallet" data-notr translate="no">
            <ConnectButton
              client={client}
              chain={chain}
              wallets={wallets}
              autoConnect={{ timeout: 15000 }}
              theme={dark ? "dark" : "light"}
              connectButton={{
                label: ru ? "Войти" : "Connect",
                className: "hm-wallet-button",
                style: { borderRadius: 12, height: 36, minWidth: 0, padding: "0 10px", fontSize: 12, fontWeight: 700, backgroundColor: "#ffa05c", color: "#fff", border: "1px solid #ffa05c", boxShadow: "none", whiteSpace: "nowrap" },
              }}
              detailsButton={{
                render: () => (
                  <button type="button" onClick={openWalletDetails} className="hm-icon-button hm-wallet-button" aria-label={address ? `Wallet ${address}` : "Wallet"} title={address || undefined}>
                    <WalletIcon width={16} height={16} />
                    <span className="hm-wallet-address">{shortWallet}</span>
                  </button>
                ),
              }}
              connectModal={{ size: "compact", title: "HiMeet" }}
            />
          </span>

          <HeaderMobileMenu />
        </div>
      </div>
    </header>
  );
}
