"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import LoginPrompt from "./LoginPrompt";
import { useApp } from "@/lib/ctx";
import { API_URL, chain, client } from "@/lib/config";
import { useActiveAccount, useSendTransaction } from "thirdweb/react";
import { getContract, prepareContractCall, waitForReceipt } from "thirdweb";
import { ROUTES } from "@/lib/urls";

type Row = { id: string; kind?: string; micro: number; secs: number; created: number; peer: string };
type ClaimInfo = { micro: number; amount: string; deadline: number; signature: string; pool: string };
type Data = {
  wallet?: string;
  claim?: { enabled: boolean; min: number; pending: ClaimInfo | null };
  ref?: { pct: number; counted: number; total: number; t2: number; t3: number };
  balance: number; today: { secs: number; micro: number }; log: Row[];
  rules: { perHourEach: number; minSecs: number; userDaySecs: number; pairDaySecs: number; game?: number; gameDayMax?: number; post?: number; postDayMax?: number };
};

/** 1 микро = 0,000001 TCH */
const fmt = (micro: number) => (micro / 1e6).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
const mins = (secs: number) => Math.floor(secs / 60);

/** Раздел «TCH» в профиле: токены за звонки. Токены хранятся на сайте, вывод на кошелёк появится позже. */
export default function TchPanel({ token }: { token: string }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const account = useActiveAccount();
  const { mutateAsync: send } = useSendTransaction();

  useEffect(() => {
    if (!token) return;
    const [wallet, tok] = token.split("|");
    let alive = true;
    fetch(`${API_URL}/api/tch/me`, { cache: "no-store", headers: { authorization: `Bearer ${tok}`, "x-wallet": wallet } })
      .then((r) => r.json())
      .then((j) => { if (!alive) return; if (j.ok) setD(j as Data); else setErr(true); })
      .catch(() => { if (alive) setErr(true); });
    return () => { alive = false; };
  }, [token, tick]);

  /** Вывод на кошелёк: сервер подписывает заявку, пользователь отправляет её в контракт (газ платит он, в POL) */
  async function withdraw() {
    if (busy || !token) return;
    const [wallet, tok] = token.split("|");
    setMsg("");
    if (!account) { setMsg(ru ? "Подключите кошелёк." : "Connect your wallet."); return; }
    const target = (d?.wallet || wallet).toLowerCase(); // кошелёк основного профиля (может отличаться от кошелька входа)
    if (account.address.toLowerCase() !== target) {
      setMsg(ru ? `Вывод идёт на кошелёк вашего профиля ${target.slice(0, 6)}…${target.slice(-4)}. Войдите тем способом, которым создан профиль (например Google), или подключите этот кошелёк.` : `Withdrawals go to your profile wallet ${target.slice(0, 6)}…${target.slice(-4)}. Sign in the way your profile was created (e.g. Google) or connect that wallet.`);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`${API_URL}/api/tch/claim`, { method: "POST", headers: { authorization: `Bearer ${tok}`, "x-wallet": wallet } });
      const j = await r.json();
      if (!j.ok) {
        const e = String(j.error || "");
        setMsg(e === "min" ? (ru ? "Минимум для вывода: 1 TCH." : "Minimum withdrawal: 1 TCH.")
          : e === "too_new" ? (ru ? "Вывод доступен, когда профилю больше суток." : "Withdrawal opens once your profile is a day old.")
          : e === "disabled" ? (ru ? "Вывод пока выключен." : "Withdrawals are not enabled yet.")
          : e === "slow_down" ? (ru ? "Подождите несколько секунд и повторите." : "Wait a few seconds and try again.")
          : (ru ? "Не удалось подготовить вывод. Попробуйте позже." : "Could not prepare the withdrawal. Try again later."));
        return;
      }
      const tx = prepareContractCall({
        contract: getContract({ client, chain, address: j.pool }),
        method: "function claim(uint256 amount, uint256 deadline, bytes signature)",
        params: [BigInt(j.amount), BigInt(j.deadline), j.signature],
      });
      const sent = await send(tx);
      await waitForReceipt(sent);
      setMsg(ru ? "Готово: TCH отправлены на ваш кошелёк." : "Done: TCH were sent to your wallet.");
    } catch (e) {
      const t = String((e as Error)?.message || e).toLowerCase();
      setMsg(/reject|denied|cancel/.test(t)
        ? (ru ? "Вы отменили транзакцию. Нажмите кнопку ещё раз в течение часа, токены не потеряны." : "Transaction cancelled. Press the button again within an hour; your tokens are safe.")
        : (ru ? "Не удалось отправить транзакцию. Проверьте, что на кошельке есть немного POL для комиссии, и повторите." : "The transaction failed. Make sure your wallet has a little POL for gas and try again."));
    } finally {
      setBusy(false);
      setTick((n) => n + 1);
    }
  }

  if (!token) return <LoginPrompt text={ru ? "Чтобы видеть токены TCH, войдите на сайт." : "Sign in to see your TCH tokens."} />;
  if (err) return <p className="card text-center opacity-70">{ru ? "Не удалось загрузить баланс. Попробуйте позже." : "Could not load your balance. Please try again later."}</p>;
  if (!d) return <p className="text-center opacity-60">…</p>;

  const r = d.rules;
  return (
    <div className="space-y-3">
      <section className="card text-center space-y-1">
        <div className="text-sm opacity-70">{ru ? "Ваши токены TCH" : "Your TCH tokens"}</div>
        <div className="text-4xl font-extrabold" style={{ color: "#d4a017" }}>{fmt(d.balance)}</div>
        <div className="text-xs opacity-70">
          {ru ? `За последние 24 часа: +${fmt(d.today.micro)} TCH, ${mins(d.today.secs)} мин разговоров` : `Last 24 hours: +${fmt(d.today.micro)} TCH, ${mins(d.today.secs)} min of calls`}
        </div>
      </section>

      {d.claim?.enabled && (
        <section className="card space-y-2 text-center text-sm">
          {d.claim.pending ? (
            <>
              <div>{ru ? `Заявка на вывод ${fmt(d.claim.pending.micro)} TCH ждёт, пока вы заберёте её в кошельке (действует час).` : `A withdrawal of ${fmt(d.claim.pending.micro)} TCH is waiting for you to claim it in your wallet (valid for an hour).`}</div>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={withdraw}>{busy ? "…" : (ru ? "Забрать TCH" : "Claim TCH")}</button>
            </>
          ) : d.balance >= d.claim.min ? (
            <>
              <div>{ru ? `Можно вывести ${fmt(d.balance)} TCH на ваш кошелёк. Комиссию сети платите вы (немного POL).` : `You can withdraw ${fmt(d.balance)} TCH to your wallet. You pay the network fee (a little POL).`}</div>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={withdraw}>{busy ? "…" : (ru ? "Вывести TCH" : "Withdraw TCH")}</button>
            </>
          ) : (
            <div className="opacity-70">{ru ? `Вывод на кошелёк от ${fmt(d.claim.min)} TCH.` : `Withdrawals start from ${fmt(d.claim.min)} TCH.`}</div>
          )}
          {msg && <div className="text-xs opacity-80" role="status">{msg}</div>}
        </section>
      )}

      {d.ref && (
        <section className="card space-y-1 text-sm">
          <div className="font-semibold">{ru ? "Бонус за приглашённых друзей" : "Bonus for invited friends"}</div>
          <div>
            {ru
              ? `Сейчас ${d.ref.pct}% от всех наград TCH ваших друзей начисляется вам сверху, друзья ничего не теряют.`
              : `Right now ${d.ref.pct}% of all TCH rewards your friends earn is credited to you on top; friends lose nothing.`}
          </div>
          <div className="opacity-80">
            {ru
              ? `Учтено друзей: ${d.ref.counted} (друг учитывается после первой награды). От ${d.ref.t2} друзей бонус 20%, от ${d.ref.t3} друзей 30%. Получено бонусов: ${fmt(d.ref.total)} TCH.`
              : `Friends counted: ${d.ref.counted} (a friend counts after their first reward). 20% from ${d.ref.t2} friends, 30% from ${d.ref.t3} friends. Bonuses received: ${fmt(d.ref.total)} TCH.`}
          </div>
          <div className="text-xs opacity-60">{ru ? "Пригласить друга: ваша ссылка-приглашение в разделе «Заработок»." : "To invite a friend, use your invite link in the Earn section."}</div>
        </section>
      )}

      <section className="card space-y-2 text-sm">
        <h2 className="font-bold">{ru ? "Как это работает" : "How it works"}</h2>
        <ul className="list-disc ps-5 space-y-1 opacity-90">
          <li>{ru ? `За разговор из профиля вы получаете ${fmt(r.perHourEach)} TCH за каждый час (собеседник столько же).` : `Each hour of a call earns you ${fmt(r.perHourEach)} TCH (your partner gets the same).`}</li>
          <li>{ru ? `Считаются звонки от ${mins(r.minSecs)} мин; не больше ${mins(r.userDaySecs) / 60} ч в сутки на человека и ${mins(r.pairDaySecs) / 60} ч в сутки с одним собеседником.` : `Calls of at least ${mins(r.minSecs)} min count; up to ${mins(r.userDaySecs) / 60} h per day per person and ${mins(r.pairDaySecs) / 60} h per day with one partner.`}</li>
          {r.game ? <li>{ru ? `Бесплатная партия с живым соперником (от 10 ходов): +${fmt(r.game)} TCH каждому, до ${r.gameDayMax} партий в сутки.` : `A free game against a real opponent (10+ moves): +${fmt(r.game)} TCH each, up to ${r.gameDayMax} games a day.`}</li> : null}
          {r.post ? <li>{ru ? `Пост в ленте от 30 символов: +${fmt(r.post)} TCH, до ${r.postDayMax} постов в сутки.` : `A feed post of 30+ characters: +${fmt(r.post)} TCH, up to ${r.postDayMax} posts a day.`}</li> : null}
          <li>{ru ? "Профиль должен существовать минимум сутки. Звонки между собственными аккаунтами не начисляются." : "Your profile must be at least a day old. Calls between your own accounts earn nothing."}</li>
          <li>{ru ? "Токены хранятся на сайте; вывод на кошелёк открывается от 1 TCH, когда он включён." : "Tokens are kept on the site; withdrawal to a wallet opens from 1 TCH when enabled."}</li>
        </ul>
        <p className="text-xs opacity-60">{ru ? "TCH не гарантирует дохода и не является инвестицией. Подробности: " : "TCH does not guarantee income and is not an investment. Details: "}<Link href={ROUTES.token} className="underline">{ru ? "страница токена" : "token page"}</Link></p>
      </section>

      <section className="space-y-2">
        <h2 className="font-bold px-1">{ru ? "Последние начисления" : "Recent rewards"}</h2>
        {d.log.length === 0 && <p className="card text-center opacity-70">{ru ? "Пока нет начислений. Позвоните другу, сыграйте партию или напишите пост." : "No rewards yet. Call a friend, play a game or write a post."}</p>}
        {d.log.map((x) => (
          <div key={x.id} className="card !py-3 flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <div className="truncate">
                {x.kind === "game" ? (ru ? "Партия с" : "Game with") : x.kind === "post" ? (ru ? "Пост в ленте" : "Feed post") : x.kind === "ref" ? (ru ? "Бонус за друга" : "Friend bonus") : (ru ? "Звонок с" : "Call with")}
                {x.kind === "post" ? "" : " @" + (x.peer || "?")}
              </div>
              <div className="text-xs opacity-60">{new Date(x.created).toLocaleString(ru ? "ru-RU" : "en-US")}{(!x.kind || x.kind === "call") ? " · " + mins(x.secs) + " " + (ru ? "мин" : "min") : ""}</div>
            </div>
            <b className="shrink-0" style={{ color: "#d4a017" }}>+{fmt(x.micro)}</b>
          </div>
        ))}
      </section>
    </div>
  );
}
