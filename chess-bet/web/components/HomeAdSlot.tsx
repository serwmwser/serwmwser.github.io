type HomeAdSlotProps = {
  placement: "left-top" | "center-feed" | "right-sidebar";
  lang: string;
  imageSrc?: string;
  href?: string;
  title?: string;
  description?: string;
};

export default function HomeAdSlot({ placement, lang, imageSrc, href, title, description }: HomeAdSlotProps) {
  const ru = lang === "ru";
  const content = (
    <div className="flex min-h-24 items-center gap-3 rounded-2xl border border-dashed border-violet-300 bg-violet-50/60 p-3 transition hover:border-violet-400 dark:border-violet-300/20 dark:bg-violet-400/5">
      {imageSrc ? <img src={imageSrc} alt="" className="h-16 w-20 shrink-0 rounded-xl object-cover" loading="lazy" /> : <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-2xl dark:bg-violet-400/10">📣</div>}
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[.14em] text-violet-600 dark:text-violet-300">{ru ? "Реклама" : "Advertisement"}</p>
        <p className="mt-1 truncate text-sm font-extrabold text-slate-800 dark:text-white">{title || (ru ? "Рекламное место" : "Ad placement")}</p>
        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{description || (ru ? "Здесь можно разместить баннер или предложение партнёра." : "A partner banner or promotion can be placed here.")}</p>
      </div>
    </div>
  );
  return (
    <div data-ad-slot={placement} aria-label={ru ? "Рекламный блок" : "Advertisement slot"}>
      {href ? <a href={href} target="_blank" rel="sponsored noopener noreferrer">{content}</a> : content}
    </div>
  );
}
