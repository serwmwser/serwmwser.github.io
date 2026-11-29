"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import {
  ART_DESCR_MAX, ART_MAX_BYTES, ART_NAME_MAX, ArtStep, artEnabled, artOpenSea,
  checkArtFile, listMyArt, MyArt, readArtFee, useArt,
} from "@/lib/art";

/** Студия «NFT из файла»: человек выбирает свою картинку или GIF, даёт название и создаёт NFT (файл хранится в IPFS). */
export default function NftArtStudio() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const me = useActiveAccount()?.address;
  const { mintArt } = useArt();

  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [name, setName] = useState("");
  const [descr, setDescr] = useState("");
  const [rights, setRights] = useState(false);
  const [step, setStep] = useState<ArtStep>("idle");
  const [fee, setFee] = useState(1);
  const [done, setDone] = useState<{ token: number | null } | null>(null);
  const [mine, setMine] = useState<MyArt[] | null>(null);
  const busy = step !== "idle";

  useEffect(() => { readArtFee().then((x) => setFee(Number(x) / 1e6)).catch(() => { /* остаётся 1 USDC */ }); }, []);

  // предпросмотр выбранного файла (освобождаем память, когда файл меняется)
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const loadMine = useCallback(async () => {
    if (!me || !artEnabled) { setMine(null); return; }
    try { setMine(await listMyArt(me)); } catch { setMine([]); }
  }, [me]);
  useEffect(() => { void loadMine(); }, [loadMine]);

  const err = (code: string) => {
    const m: Record<string, [string, string]> = {
      empty: ["Файл пустой", "The file is empty"],
      size: [`Файл больше ${ART_MAX_BYTES / 1024 / 1024} МБ`, `The file is larger than ${ART_MAX_BYTES / 1024 / 1024} MB`],
      type: ["Подходят только картинки PNG, JPG, GIF и WebP", "Only PNG, JPG, GIF and WebP images are supported"],
      name: ["Введите название", "Enter a title"],
      upload: ["Не удалось загрузить файл в IPFS. Попробуйте ещё раз", "Could not upload the file to IPFS. Try again"],
      art_off: ["Студия ещё не запущена", "The studio is not live yet"],
    };
    return (m[code] || [""])[ru ? 0 : 1] || "";
  };

  const pick = async (f: File | null) => {
    if (!f) return;
    const bad = await checkArtFile(f);
    if (bad) { toast(err(bad), "err"); if (fileRef.current) fileRef.current.value = ""; return; }
    setFile(f); setDone(null);
    if (!name) setName(f.name.replace(/\.[^.]+$/, "").slice(0, ART_NAME_MAX));
  };

  const create = async () => {
    if (!file || busy) return;
    try {
      const token = await mintArt(file, name, descr, setStep);
      setDone({ token });
      setFile(null); setName(""); setDescr(""); setRights(false);
      if (fileRef.current) fileRef.current.value = "";
      toast(ru ? "NFT создан" : "NFT created", "ok");
      void loadMine();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      const known = err(msg);
      if (known) toast(known, "err");
      else if (/reject|denied|cancel/i.test(msg)) toast(ru ? "Вы отменили операцию в кошельке" : "You cancelled the wallet request", "info");
      else if (/insufficient|exceeds balance|funds/i.test(msg)) toast(ru ? "Не хватает USDC или POL для комиссии сети" : "Not enough USDC or POL for the network fee", "err");
      else toast(ru ? "Не удалось создать NFT. Попробуйте ещё раз" : "Could not create the NFT. Try again", "err");
    } finally { setStep("idle"); }
  };

  if (!artEnabled) {
    return (
      <div className="card text-center space-y-2">
        <div className="text-3xl">🖼</div>
        <div className="font-bold">{ru ? "NFT из вашего файла" : "NFT from your own file"}</div>
        <div className="text-sm opacity-70">{ru ? "Раздел скоро откроется: можно будет создать NFT из любой своей картинки или GIF." : "Coming soon: you will be able to mint an NFT from any of your images or GIFs."}</div>
      </div>
    );
  }
  if (!me) {
    return (
      <div className="card text-center space-y-2">
        <div className="text-3xl">🖼</div>
        <div className="font-bold">{ru ? "NFT из вашего файла" : "NFT from your own file"}</div>
        <div className="text-sm opacity-70">{ru ? "Подключите кошелёк, чтобы создать NFT из своей картинки." : "Connect your wallet to mint an NFT from your image."}</div>
      </div>
    );
  }

  const stepText = step === "upload" ? (ru ? "Загружаем файл в IPFS…" : "Uploading to IPFS…")
    : step === "approve" ? (ru ? `Разрешите списание ${fee} USDC в кошельке…` : `Allow ${fee} USDC in your wallet…`)
    : step === "confirm" ? (ru ? "Подтвердите создание NFT в кошельке…" : "Confirm the NFT in your wallet…") : "";
  const can = !!file && !!name.trim() && rights && !busy;

  return (
    <div className="space-y-4">
      <section className="card space-y-4">
        <h2 className="text-lg font-bold">🖼 {ru ? "Создать NFT из файла" : "Create an NFT from a file"}</h2>

        <div className="space-y-2">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => void pick(e.target.files?.[0] ?? null)} disabled={busy} />
          {preview ? (
            <div className="space-y-2">
              <img src={preview} alt={ru ? "Предпросмотр" : "Preview"} className="mx-auto max-h-80 w-full rounded-2xl bg-black/5 object-contain dark:bg-white/5" />
              <div className="text-xs opacity-60 text-center">{file?.name} · {file ? (file.size / 1024 / 1024).toFixed(2) : 0} {ru ? "МБ" : "MB"}</div>
              <button type="button" className="btn btn-ghost w-full" disabled={busy} onClick={() => fileRef.current?.click()}>{ru ? "Выбрать другой файл" : "Choose another file"}</button>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="grid w-full place-items-center gap-1 rounded-2xl border-2 border-dashed border-black/20 px-4 py-10 text-center dark:border-white/25">
              <span className="text-4xl">📁</span>
              <span className="font-bold">{ru ? "Выбрать картинку или GIF" : "Choose an image or GIF"}</span>
              <span className="text-xs opacity-60">PNG, JPG, GIF, WebP · {ru ? "до" : "up to"} {ART_MAX_BYTES / 1024 / 1024} {ru ? "МБ" : "MB"}</span>
            </button>
          )}
        </div>

        <label className="block space-y-1">
          <span className="text-sm font-semibold">{ru ? "Название" : "Title"}</span>
          <input className="input w-full" value={name} maxLength={ART_NAME_MAX} disabled={busy} onChange={(e) => setName(e.target.value)} placeholder={ru ? "Например: Закат над морем" : "e.g. Sunset over the sea"} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{ru ? "Описание (необязательно)" : "Description (optional)"}</span>
          <textarea className="input w-full" rows={3} value={descr} maxLength={ART_DESCR_MAX} disabled={busy} onChange={(e) => setDescr(e.target.value)} />
        </label>

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={rights} disabled={busy} onChange={(e) => setRights(e.target.checked)} />
          <span>{ru
            ? "Я автор этого изображения или имею право его использовать, оно не нарушает чужие авторские права и не содержит запрещённых материалов (18+, насилия, чужих брендов и персонажей)."
            : "I created this image or have the right to use it. It does not infringe anyone's copyright and contains no prohibited material (18+, violence, third-party brands or characters)."}</span>
        </label>

        <div className="rounded-xl bg-black/5 p-3 text-xs opacity-80 dark:bg-white/5">
          {ru
            ? `Создание стоит ${fee} USDC и небольшую комиссию сети в POL. Файл хранится в IPFS, а NFT появится в вашем кошельке. С каждой перепродажи вы получаете роялти 5%.`
            : `Minting costs ${fee} USDC plus a small network fee in POL. The file is stored on IPFS and the NFT lands in your wallet. You earn 5% royalties on every resale.`}
        </div>

        <button type="button" className="btn btn-primary w-full" disabled={!can} onClick={() => void create()}>
          {busy ? stepText : (ru ? `Создать NFT за ${fee} USDC` : `Create NFT for ${fee} USDC`)}
        </button>

        {done && (
          <div className="rounded-xl bg-emerald-500/10 p-3 text-sm">
            ✅ {ru ? "NFT создан" : "NFT created"}{done.token ? ` #${done.token}` : ""}.{" "}
            {done.token ? <a className="underline" href={artOpenSea(done.token)} target="_blank" rel="noopener noreferrer">{ru ? "Открыть на OpenSea" : "Open on OpenSea"}</a> : null}
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{ru ? "Мои NFT из файлов" : "My file NFTs"}</h2>
          <button type="button" onClick={() => void loadMine()} className="text-xs underline opacity-70">{ru ? "Обновить" : "Refresh"}</button>
        </div>
        {mine === null && <p className="text-sm opacity-60">…</p>}
        {mine !== null && mine.length === 0 && <p className="text-sm opacity-70">{ru ? "Пока нет NFT. Создайте первый выше." : "No NFTs yet. Create your first one above."}</p>}
        {mine !== null && mine.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {mine.map((n) => (
              <div key={n.id} className="space-y-2 rounded-2xl bg-black/5 p-2 dark:bg-white/5">
                {n.image
                  ? <img src={n.image} alt={n.name} className="aspect-square w-full rounded-xl object-cover" />
                  : <div className="grid aspect-square w-full place-items-center rounded-xl bg-black/10 text-3xl dark:bg-white/10">🖼</div>}
                <div className="text-xs">
                  <div className="truncate font-bold">{n.name}</div>
                  <a className="underline opacity-70" href={artOpenSea(n.id)} target="_blank" rel="noopener noreferrer">{ru ? "Продать на OpenSea" : "Sell on OpenSea"}</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
