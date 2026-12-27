"use client";

import { STICKERS } from "@/lib/diary/stickers";

// Picture-only sticker grid: no captions or English names, 44px tap targets.
export default function StickerPicker({ value, onChange, stickers = STICKERS }: { value: string; onChange: (value: string) => void; stickers?: readonly string[] }) {
  return (
    <div role="group" aria-label="Наклейки" className="flex flex-wrap gap-1.5">
      {stickers.map((sticker) => (
        <button
          key={sticker}
          type="button"
          aria-label="Наклейка"
          aria-pressed={value === sticker}
          onClick={() => onChange(value === sticker ? "" : sticker)}
          className={
            "grid h-11 w-11 place-items-center rounded-xl border text-2xl leading-none transition hover:scale-105 " +
            (value === sticker ? "border-violet-600 bg-violet-500/15 ring-2 ring-violet-500" : "border-violet-500/20 bg-violet-500/[.04]")
          }
        >
          <span aria-hidden="true">{sticker}</span>
        </button>
      ))}
      {value && (
        <button type="button" aria-label="Убрать наклейку" onClick={() => onChange("")}
          className="grid h-11 w-11 place-items-center rounded-xl border border-dashed text-lg opacity-70 hover:opacity-100">
          ✕
        </button>
      )}
    </div>
  );
}
