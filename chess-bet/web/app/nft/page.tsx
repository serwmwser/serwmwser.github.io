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

      <section className="card space-y-3 text-sm" aria-label={ru ? "Создание NFT на Polygon" : "Create NFTs on Polygon"}>
        <h2 className="text-xl font-bold">{ru ? "Создавайте NFT из шахматных партий, изображений и GIF" : "Create NFTs from chess games, images and GIFs"}</h2>
        <p>{ru
          ? "HiMeet NFT Studio — веб-инструмент для создания цифровых коллекционных предметов в сети Polygon. Вы можете превратить ход собственной завершённой шахматной партии в NFT или выпустить NFT из своей картинки и GIF. Для токенов используется стандарт ERC-721, а файлы изображений сохраняются в IPFS."
          : "HiMeet NFT Studio is a web tool for creating digital collectibles on Polygon. Turn a move from your own completed chess game into an NFT, or mint an NFT from your own image or GIF. Tokens use the ERC-721 standard, while image files are stored on IPFS."}</p>
        <p>{ru
          ? "Студия подойдёт тем, кто ищет, как создать NFT на Polygon, выпустить NFT из изображения или GIF, либо сохранить шахматную партию в виде цифрового коллекционного объекта. Перед загрузкой убедитесь, что у вас есть права на используемый материал."
          : "The studio is designed for people looking to create an NFT on Polygon, mint an NFT from an image or GIF, or preserve a chess game as a digital collectible. Make sure you own or have permission to use the material you upload."}</p>
        <h3 className="font-semibold">{ru ? "Частые вопросы о NFT Studio" : "NFT Studio FAQ"}</h3>
        <div className="space-y-2">
          {(ru ? [
            ["Как создать NFT на Polygon?", "Выберите создание NFT из своей шахматной партии или загрузите собственное изображение либо GIF, укажите название и подтвердите права на материал. Для выпуска потребуется совместимый кошелёк и оплата сетевой комиссии."],
            ["Можно ли превратить шахматную партию в NFT?", "Да. Студия позволяет выбрать завершённую партию, в которой вы участвовали, и создать NFT на основе выбранного хода. Один ход можно использовать только один раз."],
            ["Можно ли создать NFT из картинки или GIF?", "Да. Вы можете загрузить собственное изображение или GIF размером до 10 МБ, если у вас есть необходимые права."],
            ["Какой стандарт и где хранятся файлы?", "NFT выпускаются по стандарту ERC-721 в сети Polygon. Файлы хранятся в IPFS."],
            ["Обязательно ли продавать NFT?", "Нет. Создание NFT не обязывает выставлять его на продажу. Публикация на OpenSea — дополнительная возможность."]
          ] : [
            ["How do I create an NFT on Polygon?", "Choose to create an NFT from your chess game or upload your own image or GIF, add a title and confirm you have the rights to the material. A compatible wallet and network fee are required to mint."],
            ["Can I turn a chess game into an NFT?", "Yes. Choose a completed game you participated in and create an NFT based on a selected move. Each move can be used only once."],
            ["Can I create an NFT from an image or GIF?", "Yes. You can upload your own image or GIF up to 10 MB, provided you have the necessary rights."],
            ["Which standard is used and where are files stored?", "NFTs are minted using ERC-721 on Polygon. Media files are stored on IPFS."],
            ["Do I have to sell my NFT?", "No. Minting does not require you to list an NFT for sale. Listing on OpenSea is optional."]
          ]).map(([q,a]) => <details key={q} className="rounded-xl border border-black/10 dark:border-white/10 p-3"><summary className="font-semibold cursor-pointer">{q}</summary><p className="mt-2 opacity-85">{a}</p></details>)}
        </div>
        <p><a className="underline" href="/crypto/">{ru ? "Криптосообщество HiMeet" : "HiMeet crypto community"}</a> · <a className="underline" href="/token/">{ru ? "Токен TCH" : "TCH token"}</a></p>
      </section>
      <nav className="card space-y-2" aria-label={ru ? "Другие разделы HiMeet" : "Explore more on HiMeet"}>
        <h2 className="text-lg font-bold">{ru ? "NFT Studio и сообщество HiMeet" : "NFT Studio and the HiMeet community"}</h2>
        <p className="text-sm opacity-85">{ru
          ? "Создавайте NFT на Polygon, обсуждайте Web3 с участниками сообщества и возвращайтесь к шахматным партиям, из которых можно сделать цифровые коллекционные предметы."
          : "Create NFTs on Polygon, discuss Web3 with the community and return to chess games that can become digital collectibles."}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="underline" href="/crypto/">{ru ? "Криптосообщество" : "Crypto community"}</a>
          <a className="underline" href="/communities/">{ru ? "Все сообщества" : "All communities"}</a>
          <a className="underline" href="/chess/">{ru ? "Онлайн-шахматы" : "Online chess"}</a>
          <a className="underline" href="/token/">{ru ? "Токен TCH" : "TCH token"}</a>
        </div>
      </nav>
    </PageShell>
  );
}
