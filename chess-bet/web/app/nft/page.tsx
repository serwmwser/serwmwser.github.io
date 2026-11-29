"use client";
import { useState } from "react";
import NftStudio from "@/components/NftStudio";
import NftArtStudio from "@/components/NftArtStudio";
import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";
import { openSeaCollection } from "@/lib/nft";
import { ART_ADDRESS } from "@/lib/art";

type Tab = "game" | "file";

/** Отдельная страница студии NFT со своим адресом /nft/: NFT из партии и NFT из своего файла */
export default function NftPage() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [tab, setTab] = useState<Tab>("game");

  const gameSteps = ru
    ? ["Сыграйте партию на токены и дождитесь её окончания.", "Откройте студию и выберите свою партию и нужный ход.", "Подберите фигуру, настроение и фон: получится 960 вариантов на каждый ход.", "Создайте NFT и при желании выставьте его на продажу на OpenSea."]
    : ["Play a staked game and wait until it finishes.", "Open the studio and pick your game and the move you like.", "Choose a piece, a mood and a background: 960 variants for every move.", "Mint the NFT and, if you want, list it for sale on OpenSea."];
  const fileSteps = ru
    ? ["Выберите свою картинку или GIF (до 10 МБ).", "Дайте название и отметьте, что у вас есть права на изображение.", "Создайте NFT: файл сохранится в IPFS, а NFT появится в вашем кошельке.", "При желании выставьте его на продажу на OpenSea."]
    : ["Choose your own image or GIF (up to 10 MB).", "Give it a title and confirm you have the rights to the image.", "Mint the NFT: the file is stored on IPFS and the NFT lands in your wallet.", "If you like, list it for sale on OpenSea."];
  const steps = tab === "game" ? gameSteps : fileSteps;

  const tabs: { id: Tab; label: string }[] = [
    { id: "game", label: ru ? "♟ Из партии" : "♟ From a game" },
    { id: "file", label: ru ? "🖼 Из файла" : "🖼 From a file" },
  ];

  return (
    <PageShell
      title={ru ? "Студия NFT" : "NFT Studio"}
      intro={ru
        ? "Создавайте NFT двумя способами: из лучшего хода вашей партии или из любой своей картинки и GIF."
        : "Mint NFTs two ways: from the best move of your game, or from any of your own images and GIFs."}
    >
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label={ru ? "Способ создания NFT" : "How to create an NFT"}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={"btn !py-3 " + (tab === t.id ? "btn-primary" : "btn-ghost")}
          >{t.label}</button>
        ))}
      </div>

      {tab === "game" ? <NftStudio /> : <NftArtStudio />}

      <section className="card space-y-2 text-sm">
        <h2 className="text-lg font-bold">{ru ? "Как это работает" : "How it works"}</h2>
        <ol className="list-decimal ps-5 space-y-1 opacity-85">{steps.map((x) => <li key={x}>{x}</li>)}</ol>
        <ul className="list-disc ps-5 space-y-1 opacity-85">
          <li>{ru ? "Стандарт ERC-721 в сети Polygon, роялти создателю 5% (ERC-2981)." : "ERC-721 standard on the Polygon network, 5% creator royalties (ERC-2981)."}</li>
          {tab === "game" ? (
            <>
              <li>{ru ? "Каждый ход партии можно превратить в NFT только один раз." : "Each move of a game can become an NFT only once."}</li>
              <li>{ru ? "Создать NFT можно только из партии, в которой вы играли." : "You can only mint NFTs from games you played yourself."}</li>
            </>
          ) : (
            <>
              <li>{ru ? "Загружайте только свои работы или то, на что у вас есть права. Нарушающие права и запрещённые материалы мы скрываем на сайте." : "Upload only your own work or material you have rights to. Infringing or prohibited content is hidden on the site."}</li>
              <li>{ru ? "Файл хранится в IPFS и не зависит от нашего сайта." : "The file is stored on IPFS and does not depend on our site."}</li>
            </>
          )}
        </ul>
        <a className="underline" href={openSeaCollection()} target="_blank" rel="noopener noreferrer">{ru ? "Коллекция партий на OpenSea" : "View the games collection on OpenSea"}</a>
        {tab === "file" && ART_ADDRESS && (
          <a className="ms-4 underline" href={`https://opensea.io/assets/matic/${ART_ADDRESS}`} target="_blank" rel="noopener noreferrer">{ru ? "Коллекция файлов на OpenSea" : "View the files collection on OpenSea"}</a>
        )}
      </section>
    </PageShell>
  );
}
