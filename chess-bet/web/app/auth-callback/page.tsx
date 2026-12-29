"use client";
import { useEffect, useState } from "react";

// Landing page for thirdweb OAuth in the Android app. The public https origin is required
// by thirdweb; the app then receives the query/fragment through its custom scheme.
export default function AuthCallbackPage() {
  const [href, setHref] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const search = window.location.search || "";
    const hash = window.location.hash || "";
    const suffix = `${search}${hash}`;
    if (!/(^|[?&])(authResult|authCookie|walletId)=/.test(suffix)) {
      setFailed(true);
      return;
    }
    const target = `online.himeet.app://auth${suffix}`;
    setHref(target);
    try {
      window.location.replace(target);
    } catch {
      setFailed(true);
    }
  }, []);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold">{failed ? "Не удалось вернуться в приложение" : "Возвращаемся в HiMeet…"}</h1>
      {href ? (
        <a href={href} className="rounded-xl bg-[#FFA05C] px-5 py-3 font-bold text-white">
          Открыть HiMeet
        </a>
      ) : null}
      <a href="/" className="text-sm underline opacity-70">На главную</a>
    </main>
  );
}
