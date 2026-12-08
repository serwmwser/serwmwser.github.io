"use client";
import { useEffect, useRef, useState } from "react";
import { createWallet } from "thirdweb/wallets";
import { useConnectModal } from "thirdweb/react";
import { wallets } from "./Header";
import { chain, client } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { getToken } from "@/lib/session";
import { LinkInfo, addLink, clearPendingLink, fetchLinks, getPendingLink, linkErr, removeLink, setPendingLink, paymentWalletChallenge, savePaymentWallet } from "@/lib/loginLinks";

const short = (a: string) => a.slice(0, 6) + "…" + a.slice(-4);

/** Блок «Входы в профиль»: один профиль открывается почтой, Google или кошельком.
 *  «Привязать другой вход»: запоминаем основной профиль, человек подключает второй способ,
 *  и после его входа этот блок (он остаётся на странице профиля) завершает привязку. */
export default function LinkLogin() {
  const { lang, dark, toast } = useApp();
  const { connect } = useConnectModal();
  const ru = lang === "ru";
  const { addr, token } = useSocial();
  const [info, setInfo] = useState<LinkInfo | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [walletBusy, setWalletBusy] = useState(false);
  const done = useRef("");

  const load = () => { if (token) fetchLinks(token).then(setInfo).catch(() => setInfo(null)); };
  useEffect(() => { setInfo(null); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token]);

  // Второй вход подключён: привязываем его к запомненному основному профилю
  useEffect(() => {
    const pend = getPendingLink();
    if (!token || !addr || !pend) return;
    if (token.split("|")[0] !== addr.toLowerCase()) return; // токен ещё от прошлого входа: ждём токен нового
    if (pend === addr.toLowerCase()) { clearPendingLink(); return; } // выбрали тот же вход
    const k = pend + ">" + addr.toLowerCase();
    if (done.current === k) return;
    done.current = k;
    setBusy(true);
    addLink(token, pend)
      .then(() => { clearPendingLink(); toast(ru ? "Вход привязан. Обновляем профиль…" : "Login linked. Reloading the profile…", "ok"); setTimeout(() => window.location.reload(), 900); })
      .catch((e) => { clearPendingLink(); const m = linkErr(e, ru); setNote(m); toast(m, "err"); })
      .finally(() => setBusy(false));
  }, [token, addr, ru, toast]);

  const start = async () => {
    if (!info) return;
    if (!getToken(info.main)) { setNote(ru ? "Сначала войдите в основной профиль тем способом, которым вы в него входили, и повторите." : "First sign in to the main profile the way you usually do, then retry."); return; }
    setNote("");
    setPendingLink(info.main);
    try { await connect({ client, chain, wallets, theme: dark ? "dark" : "light", size: "compact", title: "HiMeet" }); }
    catch { clearPendingLink(); /* окно закрыли */ }
  };

  const connectPaymentWallet = async (walletId: "io.metamask" | "walletConnect") => {
    if (!token || walletBusy) return;
    setWalletBusy(true);
    setNote("");
    const wallet = createWallet(walletId);
    try {
      const account = await wallet.connect({ client, chain });
      if (!account?.address || typeof account.signMessage !== "function") throw new Error("wallet_account_unavailable");
      const challenge = await paymentWalletChallenge(token, account.address);
      const signature = await account.signMessage({ message: challenge.message });
      await savePaymentWallet(token, account.address, signature);
      toast(ru ? "Платёжный кошелёк подтверждён и привязан к профилю" : "Payment wallet verified and linked to your profile", "ok");
      load();
    } catch (e) {
      const code = (e as Error)?.message || "error";
      const message = code === "wallet_in_use"
        ? (ru ? "Этот кошелёк уже привязан к другому профилю" : "This wallet is already linked to another profile")
        : code === "challenge_expired"
          ? (ru ? "Время подтверждения истекло. Повторите подключение" : "Verification expired. Please reconnect")
          : (ru ? "Не удалось подтвердить кошелёк: " + code : "Could not verify wallet: " + code);
      setNote(message);
      toast(message, "err");
    } finally {
      try { await wallet.disconnect(); } catch {}
      setWalletBusy(false);
    }
  };

  const drop = async (alt: string) => {
    if (!token || busy) return;
    setBusy(true);
    try { await removeLink(token, alt); load(); } catch (e) { setNote(linkErr(e, ru)); }
    setBusy(false);
  };

  if (!token) return null;
  return (
    <section className="card space-y-3" aria-label={ru ? "Входы в профиль" : "Profile logins"}>
      <h2 className="font-bold text-sm">🔗 {ru ? "Входы в профиль" : "Profile logins"}</h2>
      {info && (
        <ul className="text-xs space-y-1">
          <li>{ru ? "Основной вход" : "Main login"}: <span className="font-mono">{short(info.main)}</span>{info.current === info.main ? (ru ? " (вы сейчас здесь)" : " (you are here)") : ""}</li>
          {info.alts.map((a) => (
            <li key={a.addr} className="flex items-center gap-2">
              <span>{ru ? "Привязан" : "Linked"}: <span className="font-mono">{short(a.addr)}</span>{info.current === a.addr ? (ru ? " (вы сейчас здесь)" : " (you are here)") : ""}</span>
              <button type="button" disabled={busy} className="underline opacity-80" onClick={() => void drop(a.addr)}>{ru ? "отвязать" : "unlink"}</button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" disabled={busy || !info} className="btn btn-ghost !py-2" onClick={() => void start()}>
        ➕ {busy ? (ru ? "Привязываем…" : "Linking…") : (ru ? "Привязать другой вход" : "Link another login")}
      </button>
      <div className="rounded-xl border border-black/10 dark:border-white/10 p-3 space-y-2">
        <div className="text-xs font-semibold">{ru ? "Основной платёжный кошелёк" : "Primary payment wallet"}</div>
        <div className="text-xs break-all opacity-80">{info?.paymentWallet || (ru ? "Кошелёк ещё не подключён" : "No wallet connected yet")}</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={walletBusy || !info} className="btn btn-primary !py-2" onClick={() => void connectPaymentWallet("io.metamask")}>
            {walletBusy ? (ru ? "Подтверждение…" : "Verifying…") : (ru ? "Подключить MetaMask" : "Connect MetaMask")}
          </button>
          <button type="button" disabled={walletBusy || !info} className="btn btn-ghost !py-2" onClick={() => void connectPaymentWallet("walletConnect")}>
            {ru ? "Другой кошелёк" : "Other wallet"}
          </button>
        </div>
        <p className="text-xs opacity-70">{ru ? "Кошелёк привязывается к этому профилю отдельно от Telegram или Google. Подтвердите владение подписью. При оплате MetaMask снова запросит подтверждение транзакции USDC." : "The wallet is linked to this profile separately from Telegram or Google. Verify ownership with a signature. MetaMask will ask you to confirm each USDC payment."}</p>
      </div>
      {note && <p className="text-xs" role="status">{note}</p>}
      <div className="text-xs opacity-80 space-y-1">
        <p>{ru ? "Один профиль можно открывать разными способами: почтой, Google или крипто-кошельком. Привяжите второй способ, и друзья, сообщения и объявления будут одинаковыми при любом входе." : "One profile can be opened in different ways: email, Google or a crypto wallet. Link a second way and your friends, messages and ads will be the same whichever way you sign in."}</p>
        <p>{ru ? "Как привязать: 1) нажмите «Привязать другой вход»; 2) подключите второй способ (почта, Google или кошелёк) и подтвердите вход; 3) профиль привяжется сам, страница обновится." : "How to link: 1) tap “Link another login”; 2) connect the second way (email, Google or a wallet) and confirm; 3) the profile links itself and the page reloads."}</p>
        <p>{ru ? "Важно: привязать можно только вход, у которого ещё нет своего профиля с данными (ника, постов, друзей, сообщений, объявлений). Два заполненных профиля не объединяются, чтобы ничего не потерялось. Ставки и игры на деньги остаются на подключённом кошельке." : "Important: you can only link a login that has no profile data yet (nickname, posts, friends, messages, ads). Two filled profiles are not merged, so nothing is lost. Bets and money games stay on the connected wallet."}</p>
      </div>
    </section>
  );
}
