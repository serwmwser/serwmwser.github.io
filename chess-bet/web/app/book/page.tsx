"use client";
// Страница продажи цифровой книги «Вкусно и сытно. Похудей за 30 дней» (RU) / «The Magic of Healthy Eating» (EN).
// Русская версия платит рублями через ЮKassa, английская USDC в сети Polygon. После оплаты выдаётся одноразовая ссылка на скачивание.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { ConnectButton } from "thirdweb/react";
import { chain, client } from "@/lib/config";
import { wallets } from "@/components/Header";
import { checkRubPayment, claimUsdc, createRubPayment, getBookConfig, bookError, myBook, type BookConfig, type BookOrder } from "@/lib/book";

const T = {
  ru: {
    h1: "Вкусно и сытно: 5 меню питания на 30 дней и 120 рецептов", sub: "Практичная цифровая книга о здоровом питании: 5 готовых планов питания на 30 дней, 120 рецептов с калорийностью и КБЖУ, пошаговым приготовлением и недельными списками покупок. Выберите подходящее меню и планируйте разнообразные завтраки, обеды, ужины и перекусы без голодовок.",
    badges: ["PDF-книга", "120 рецептов", "5 меню на 30 дней", "Списки покупок"],
    howH: "Как работает книга", how: "Рядом с каждым блюдом в меню стоит номер рецепта, например №102. Нажмите на номер, и книга сразу откроет страницу этого рецепта: ингредиенты, пошаговое приготовление, совет и КБЖУ на порцию. Назад возвращает кнопка «К указателю». В книге есть кликабельное содержание и закладки. Это цифровая книга: бумажной версии нет, файл читается на телефоне, планшете и компьютере.",
    insideH: "Что внутри", inside: ["5 меню на 30 дней: кето, низкоуглеводное, средиземноморское, интервальное 16/8 и ПП-классика", "120 рецептов: завтрак, обед, перекус, ужин и десерт, с белками, жирами, углеводами и калориями на порцию", "Списки покупок по неделям для каждого меню", "Подсказки по размеру порций и структуре дня", "Новогоднее оформление, русская и английская версии"],
    whyH: "Чем удобна", why: ["Меню без голодовок: регулярное питание, а не сокращение еды", "Готовые списки покупок экономят время и деньги", "Простые рецепты: 5-25 минут, обычные продукты", "Можно выбрать меню под свой образ жизни и менять блюда одного типа местами", "Читается с телефона, печатать ничего не нужно"],
    giftH: "Хороший подарок", gift: "Подарите книгу себе к Новому году или близким, которые хотят питаться регулярно и вкусно. Подарок получается сразу: купили и отправили ссылку.",
    dlH: "Скачивание", dl: "Книгу можно скачать по ссылке один раз. Сохраните файл на устройство и сделайте копию. Если дарите, отправьте ссылку получателю и не скачивайте сами. Если загрузка оборвалась, попытка не сгорает.",
    accessH: "Где найти книгу после оплаты", access: "После успешной оплаты книга автоматически появится в вашем профиле HiMeet → «Мои покупки». Откройте профиль, перейдите в раздел «Мои покупки» и нажмите «Скачать». Повторно оплачивать книгу не нужно.", backApp: "Вернуться в HiMeet",
    pricesH: "Выберите цену", partnerT: "Партнёрская цена", partnerD: "Вы покупаете книгу вдвое дешевле и становитесь партнёром: получаете личную ссылку и комиссию за оплаченные покупки по ней.",
    regularT: "Обычная цена", regularD: "Только книга. Партнёрского статуса и личной ссылки нет.",
    buyPartner: "Купить как партнёр", buyRegular: "Купить за обычную цену", soon: "Оплата скоро будет доступна", signin: "Подключённый кошелёк ещё не авторизован для покупок. Подтвердите вход.", signInBtn: "Подтвердить вход", signingIn: "Подтверждаем вход…",
    partH: "Партнёрская программа", partP: "Партнёр получает комиссию с оплаченных покупок книги по своей ссылке: 5 уровней, всего 50% от цены. За регистрацию и за привлечение людей без покупки книги ничего не платится.",
    lvl: ["Уровень 1: прямой партнёр", "Уровень 2", "Уровень 3", "Уровень 4", "Уровень 5"], pct: ["30%", "10%", "5%", "3%", "2%"],
    partW: "Комиссия подтверждается через 7 дней после оплаты (срок возврата) и выплачивается раз в неделю по понедельникам. Если на уровне нет партнёра, эта доля остаётся организатору. При возврате покупки комиссия отменяется.",
    partE: (a: string, c: string, d: string) => `Пример арифметики, не обещание дохода: чтобы вернуть ${a}, нужно, например, 2 покупки по обычной цене по вашей ссылке (по ${c}) или 4 покупки по партнёрской (по ${d}). Многие партнёры не получают ни одной продажи.`,
    samplesH: "Страницы книги", warn: "Книга носит информационный характер и не заменяет консультацию врача или диетолога. Результат зависит от вашего здоровья, образа жизни и активности, конкретного снижения веса мы не обещаем. Перед сменой питания проконсультируйтесь с врачом, особенно при беременности, хронических заболеваниях, диабете и расстройствах пищевого поведения. Книга не предназначена для детей и подростков.",
    payH: "Оплата USDC", payS: ["Откройте свой кошелёк", "Отправьте ровно", "в сети Polygon на адрес", "с кошелька, под которым вы вошли:", "Вставьте хэш транзакции", "Проверить оплату"], hashPh: "0x… хэш транзакции",
    waiting: "Ждём подтверждений…", okH: "Готово: книга ваша", okP: "Ссылка на скачивание (работает один раз). Скопируйте и сохраните её:", copy: "Копировать", copied: "Скопировано", open: "Открыть страницу скачивания",
    mineH: "Мои покупки", partnerLink: "Ваша партнёрская ссылка", left: "осталось скачиваний", checking: "Проверяем оплату…", cancel: "Закрыть",
  },
  en: {
    h1: "30-Day Healthy Eating Plan: 5 Meal Plans and 120 Recipes", sub: "A practical digital healthy eating guide with 5 ready-to-use 30-day meal plans, 120 recipes with calories and nutrition information, step-by-step instructions, and weekly grocery lists. Choose a plan that fits your routine and make breakfasts, lunches, dinners, and snacks easier to organise without crash dieting.",
    badges: ["PDF book", "120 recipes", "5 plans for 30 days", "Shopping lists"],
    howH: "How the book works", how: "Next to every dish in the plan you will find a recipe number, for example №102. Tap the number and the book jumps straight to that recipe: ingredients, step-by-step method, a tip and macros per serving. A \"Back to index\" button takes you back. The book also has a clickable contents page and bookmarks. This is a digital book: there is no printed copy, and the file reads on your phone, tablet or computer.",
    insideH: "What is inside", inside: ["5 meal plans for 30 days: keto, low-carb, Mediterranean, intermittent 16/8 and balanced classic", "120 recipes: breakfast, lunch, snack, dinner and dessert, with protein, fat, carbs and calories per serving", "Weekly shopping lists for every plan", "Tips on portion size and the structure of the day", "A festive New Year design, in Russian, English and Spanish"],
    whyH: "Why you will like it", why: ["Plans without starving: regular meals rather than eating less", "Ready shopping lists save time and money", "Simple recipes: 5-25 minutes, everyday ingredients", "Pick the plan that fits your lifestyle and swap dishes of the same type", "Reads on your phone, nothing to print"],
    giftH: "A great gift", gift: "Treat yourself for the New Year or give it to friends and family who want to eat regularly and well. The gift is instant: buy it and send the link.",
    dlH: "Download", dl: "You can download the book once with the link. Save the file to your device and make a backup copy. If you are giving it as a gift, send the link to the recipient and do not download it yourself. If a download is interrupted, the attempt is not used up.",
    accessH: "Where to find your book after payment", access: "After successful payment, the book will automatically appear in your HiMeet profile → “My purchases”. Open your profile, go to “My purchases” and select “Download”. You do not need to pay again.", backApp: "Return to HiMeet",
    pricesH: "Choose your price", partnerT: "Partner price", partnerD: "You buy the book at half price and become a partner: you get a personal link and a commission on paid purchases made through it.",
    regularT: "Regular price", regularD: "The book only. No partner status and no personal link.",
    buyPartner: "Buy as a partner", buyRegular: "Buy at the regular price", soon: "Payment will be available soon", signin: "Your connected wallet is not yet authorised for purchases. Confirm sign-in.", signInBtn: "Confirm sign-in", signingIn: "Signing in…",
    partH: "Partner programme", partP: "A partner earns a commission on paid purchases of the book made through their link: 5 levels, 50% of the price in total. Nothing is paid for registrations or for bringing in people who do not buy the book.",
    lvl: ["Level 1: direct partner", "Level 2", "Level 3", "Level 4", "Level 5"], pct: ["30%", "10%", "5%", "3%", "2%"],
    partW: "A commission is confirmed 7 days after payment (the refund period) and paid out once a week on Mondays. If a level has no partner, that share stays with the organiser. If a purchase is refunded, the commission is cancelled.",
    partE: (a: string, c: string, d: string) => `An example of the arithmetic, not a promise of income: to earn back ${a} you would need, for instance, 2 regular-price purchases through your link (${c} each) or 4 partner-price purchases (${d} each). Many partners make no sales at all.`,
    samplesH: "Pages of the book", warn: "This book is for information only and does not replace advice from a doctor or dietitian. Results depend on your health, lifestyle and activity, and we do not promise any specific weight loss. Before changing your diet, consult a doctor, especially if you are pregnant or breastfeeding, have a chronic condition, diabetes, or have had an eating disorder. This book is not intended for children or teenagers.",
    payH: "Pay with USDC", payS: ["Open your wallet", "Send exactly", "on the Polygon network to the address", "from the wallet you are signed in with:", "Paste the transaction hash", "Check payment"], hashPh: "0x… transaction hash",
    waiting: "Waiting for confirmations…", okH: "Done: the book is yours", okP: "Your download link (works once). Copy and keep it:", copy: "Copy", copied: "Copied", open: "Open the download page",
    mineH: "My purchases", partnerLink: "Your partner link", left: "downloads left", checking: "Checking your payment…", cancel: "Close",
  },
  es: {
    h1: "Sabroso y saciante: 5 menús para 30 días y 120 recetas", sub: "Guía digital de alimentación saludable con 5 menús listos de 30 días, 120 recetas con calorías y valores nutricionales, instrucciones paso a paso y listas de compra semanales. Elige el menú que encaja con tu rutina y organiza desayunos, comidas, cenas y snacks sin dietas extremas.",
    badges: ["Libro PDF", "120 recetas", "5 menús de 30 días", "Listas de compra"],
    howH: "Cómo funciona el libro", how: "Junto a cada plato del menú hay un número de receta, por ejemplo Nº102. Toca el número y el libro te lleva directamente a esa receta: ingredientes, preparación paso a paso, un consejo y los valores nutricionales por porción. El botón «Volver al índice» te devuelve al menú. El libro también tiene un contenido con enlaces y marcadores. Es un libro digital: no hay copia impresa, y el archivo se lee en el móvil, la tableta o el ordenador.",
    insideH: "Qué incluye", inside: ["5 menús de 30 días: keto, low carb, mediterráneo, ayuno intermitente 16/8 y clásico equilibrado", "120 recetas: desayuno, comida, snack, cena y postre, con proteínas, grasas, carbohidratos y calorías por porción", "Listas de compra semanales para cada menú", "Consejos sobre el tamaño de las porciones y la estructura del día", "Un diseño festivo de Año Nuevo, en ruso, inglés y español"],
    whyH: "Por qué te gustará", why: ["Menús sin pasar hambre: comidas regulares en lugar de comer menos", "Las listas de compra ya preparadas ahorran tiempo y dinero", "Recetas sencillas: 5–25 minutos, ingredientes de todos los días", "Elige el menú que encaja con tu estilo de vida e intercambia platos del mismo tipo", "Se lee en el móvil, no hay nada que imprimir"],
    giftH: "Un gran regalo", gift: "Regálate el libro para Año Nuevo o dáselo a amigos y familiares que quieran comer con regularidad y rico. El regalo es instantáneo: lo compras y envías el enlace.",
    dlH: "Descarga", dl: "Puedes descargar el libro una vez con el enlace. Guarda el archivo en tu dispositivo y haz una copia de seguridad. Si lo regalas, envía el enlace al destinatario y no lo descargues tú. Si una descarga se interrumpe, el intento no se gasta.",
    accessH: "Dónde encontrar tu libro tras el pago", access: "Tras el pago, el libro aparecerá automáticamente en tu perfil de HiMeet → «Mis compras». Abre tu perfil, ve a «Mis compras» y elige «Descargar». No hace falta pagar de nuevo.", backApp: "Volver a HiMeet",
    pricesH: "Elige tu precio", partnerT: "Precio de socio", partnerD: "Compras el libro a mitad de precio y te conviertes en socio: recibes un enlace personal y una comisión por las compras pagadas a través de él.",
    regularT: "Precio normal", regularD: "Solo el libro. Sin estatus de socio ni enlace personal.",
    buyPartner: "Comprar como socio", buyRegular: "Comprar al precio normal", soon: "El pago estará disponible pronto", signin: "Tu cartera conectada aún no está autorizada para comprar. Confirma el inicio de sesión.", signInBtn: "Confirmar inicio de sesión", signingIn: "Iniciando sesión…",
    partH: "Programa de socios", partP: "Un socio gana una comisión por las compras pagadas del libro hechas con su enlace: 5 niveles, 50% del precio en total. No se paga nada por registros ni por traer a personas que no compran el libro.",
    lvl: ["Nivel 1: socio directo", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5"], pct: ["30%", "10%", "5%", "3%", "2%"],
    partW: "La comisión se confirma 7 días después del pago (plazo de devolución) y se paga una vez por semana, los lunes. Si un nivel no tiene socio, esa parte se queda con el organizador. Si una compra se reembolsa, la comisión se cancela.",
    partE: (a: string, c: string, d: string) => `Ejemplo de cálculo, no una promesa de ingresos: para recuperar ${a} necesitarías, por ejemplo, 2 compras a precio normal a través de tu enlace (${c} cada una) o 4 compras a precio de socio (${d} cada una). Muchos socios no hacen ninguna venta.`,
    samplesH: "Páginas del libro", warn: "Este libro es informativo y no sustituye la consulta con un médico o nutricionista. El resultado depende de tu salud, tu estilo de vida y tu actividad, y no prometemos una pérdida de peso concreta. Antes de cambiar tu alimentación, consulta con un médico, sobre todo si estás embarazada o en periodo de lactancia, tienes una enfermedad crónica, diabetes o has tenido un trastorno de la conducta alimentaria. Este libro no está dirigido a niños ni adolescentes.",
    payH: "Pagar con USDC", payS: ["Abre tu cartera", "Envía exactamente", "en la red Polygon a la dirección", "desde la cartera con la que has iniciado sesión:", "Pega el hash de la transacción", "Comprobar pago"], hashPh: "0x… hash de la transacción",
    waiting: "Esperando confirmaciones…", okH: "Listo: el libro es tuyo", okP: "Tu enlace de descarga (funciona una vez). Cópialo y guárdalo:", copy: "Copiar", copied: "Copiado", open: "Abrir la página de descarga",
    mineH: "Mis compras", partnerLink: "Tu enlace de socio", left: "descargas restantes", checking: "Comprobando tu pago…", cancel: "Cerrar",
  },
};

const usd = (n: number) => (n / 1e6).toFixed(2) + " USDC";
const rub = (n: number) => (n / 100).toLocaleString("ru-RU", { maximumFractionDigits: 0 }) + " ₽";
const REF_KEY = "hm.bookref";
const PENDING_BOOK_KEY = "hm.book.pending-payment";
const short = (a: string) => a.slice(0, 6) + "…" + a.slice(-4);
const IMG = ["cover", "menu", "list", "recipe"];

export default function BookPage() {
  const { lang, toast } = useApp();
  const { token, addr, signIn, busy: authBusy } = useSocial();
  const pathname = usePathname();
  const pathLang = pathname?.startsWith("/book/ru") ? "ru" : pathname?.startsWith("/book/es") ? "es" : null;
  const [pl, setPl] = useState<"ru" | "en" | "es" | null>(pathLang);
  const [curSel, setCurSel] = useState<"RUB" | "USDC" | null>(null);
  const ru = (pl ?? lang) === "ru";
  const rubMode = curSel ? curSel === "RUB" : ru;
  const lg: "ru" | "en" | "es" = (pl ?? lang) === "ru" ? "ru" : (pl ?? lang) === "es" ? "es" : "en";
  const t = T[lg];
  const L = lg;
  const [cfg, setCfg] = useState<BookConfig | null>(null);
  const [pay, setPay] = useState<"full" | "partner" | null>(null);
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [doneTier, setDoneTier] = useState<"full" | "partner" | null>(null);
  const [paymentRetry, setPaymentRetry] = useState(0);
  const [mine, setMine] = useState<{ partner: { code: string } | null; orders: BookOrder[] } | null>(null);
  const [copied, setCopied] = useState("");
  const ref = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://himeet.online";
  const wallet = token ? token.split("|")[0] : "";
  const getUrl = (tk: string) => `${origin}/book/get/?t=${tk}`;
  const partnerUrl = (code: string) => `${origin}/book/?ref=${code}`;

  // реферальный код из ссылки ?ref=… запоминаем на 30 дней
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("ref") || "";
      if (/^[a-f0-9]{4,10}$/i.test(q)) localStorage.setItem(REF_KEY, JSON.stringify({ c: q.toLowerCase(), t: Date.now() }));
      const s = JSON.parse(localStorage.getItem(REF_KEY) || "null") as { c: string; t: number } | null;
      if (s && Date.now() - s.t < 30 * 86400000) ref.current = s.c;
    } catch { /* без хранилища просто без кода */ }
    getBookConfig().then(setCfg).catch(() => setCfg(null));
    try {
      const sp = new URLSearchParams(window.location.search);
      const l = sp.get("lang");
      if (l === "ru" || l === "en" || l === "es") setPl(l);
      const p = (sp.get("pay") || "").toLowerCase();
      if (p === "usdc") setCurSel("USDC"); else if (p === "rub") setCurSel("RUB");
    } catch { /* без параметров */ }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, []);

  const loadMine = () => { if (token) myBook(token).then(setMine).catch(() => setMine(null)); };
  useEffect(() => { loadMine(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [token, done]);

  // Возврат из ЮKassa: проверяем заказ по сохранённой авторизации даже если кошелёк ещё не подключился.
  // Временная ошибка API не должна обрывать восстановление уже оплаченной покупки.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("order")) || 0;
    if (!id) return;
    let pending: { order: number; token: string; tier: "full" | "partner"; created: number } | null = null;
    try {
      const raw = localStorage.getItem(PENDING_BOOK_KEY);
      pending = raw ? JSON.parse(raw) : null;
    } catch { pending = null; }
    const savedToken = pending?.order === id && Date.now() - pending.created < 24 * 60 * 60 * 1000 ? pending.token : "";
    const authToken = token || savedToken;
    if (!authToken) {
      setInfo(ru ? "Не найдена сохранённая авторизация покупки. Войдите в тот же аккаунт и нажмите «Проверить оплату»." : "The saved purchase session was not found. Sign in to the same account and select “Check payment”.");
      return;
    }
    let n = 0;
    let cancelled = false;
    const retryMessage = ru
      ? "Платёж пока не подтверждён. Если деньги списаны, нажмите «Проверить оплату» ещё раз."
      : "Payment has not been confirmed yet. If you were charged, select “Check payment” again.";
    const tick = () => {
      checkRubPayment(authToken, id).then((r) => {
        if (cancelled) return;
        if (r.paid && r.token) {
          setInfo("");
          setDone(r.token);
          setDoneTier(r.tier === "partner" ? "partner" : "full");
          try { localStorage.removeItem(PENDING_BOOK_KEY); } catch { /* storage may be unavailable */ }
          return;
        }
        if (++n < 40) {
          setInfo(t.checking);
          timer.current = setTimeout(tick, 3000);
        } else {
          setInfo(retryMessage);
        }
      }).catch(() => {
        if (cancelled) return;
        if (++n < 40) {
          setInfo(t.checking);
          timer.current = setTimeout(tick, 3000);
        } else {
          setInfo(retryMessage);
        }
      });
    };
    setInfo(t.checking);
    tick();
    return () => { cancelled = true; if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, paymentRetry]);

  const prices = cfg ? (rubMode ? { list: rub(cfg.prices.RUB.list), partner: rub(cfg.prices.RUB.partner), listN: cfg.prices.RUB.list, partnerN: cfg.prices.RUB.partner } : { list: usd(cfg.prices.USDC.list), partner: usd(cfg.prices.USDC.partner), listN: cfg.prices.USDC.list, partnerN: cfg.prices.USDC.partner }) : null;
  const enabled = !!cfg && (rubMode ? cfg.rub.enabled : cfg.usdc.enabled);

  const buy = async (tier: "full" | "partner") => {
    if (!token) { toast(t.signin, "info"); return; }
    if (rubMode) {
      setBusy(true);
      try {
        const r = await createRubPayment(token, tier, ref.current, L);
        if (r.url) {
          try { localStorage.setItem(PENDING_BOOK_KEY, JSON.stringify({ order: r.order, token, tier, created: Date.now() })); } catch { /* payment can proceed without local storage */ }
          window.location.href = r.url;
        }
      } catch (e) { toast(bookError(e, ru), "err"); }
      setBusy(false);
    } else { setPay(tier); setHash(""); setInfo(""); }
  };

  const claim = async (attempt = 0) => {
    if (!token) { toast(t.signin, "info"); return; }
    setBusy(true);
    try {
      const r = await claimUsdc(token, hash.trim(), ref.current, L);
      setBusy(false); setInfo(""); setDone(r.token); setDoneTier(r.tier === "partner" ? "partner" : "full"); setPay(null);
    } catch (e) {
      const m = String((e as Error)?.message);
      if ((m === "tx_pending" || m === "tx_confirming") && attempt < 12) {
        setInfo(t.waiting);
        timer.current = setTimeout(() => claim(attempt + 1), 10000);
        return;
      }
      setBusy(false); setInfo(""); toast(bookError(e, ru), "err");
    }
  };

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(""), 1500); }).catch(() => undefined);
  };

  const exA = prices ? (rubMode ? rub(cfg!.prices.RUB.partner) : usd(cfg!.prices.USDC.partner)) : "";
  const exC = prices ? (rubMode ? rub(Math.floor((cfg!.prices.RUB.list * 3000) / 10000)) : usd(Math.floor((cfg!.prices.USDC.list * 3000) / 10000))) : "";
  const exD = prices ? (rubMode ? rub(Math.floor((cfg!.prices.RUB.partner * 3000) / 10000)) : usd(Math.floor((cfg!.prices.USDC.partner * 3000) / 10000))) : "";

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-black/10 px-3 py-2 text-sm dark:border-white/15">
        <span className="font-semibold">HiMeet</span>
        <Link href="/" className="btn btn-ghost inline-flex">{t.backApp}</Link>
      </div>
      <section className="grid items-center gap-6 md:grid-cols-[260px_1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/book/${L}-cover.jpg`} alt={t.h1} className="mx-auto w-full max-w-[260px] rounded-2xl shadow-xl" />
        <div className="space-y-3">
          <h1 className="text-3xl font-extrabold leading-tight">{t.h1}</h1>
          <p className="opacity-80">{t.sub}</p>
          <div className="flex flex-wrap gap-2">{t.badges.map((b) => <span key={b} className="rounded-full border border-black/15 px-3 py-1 text-xs font-semibold dark:border-white/20">{b}</span>)}</div>
        </div>
      </section>

      <nav aria-label={ru ? "Разделы HiMeet" : "HiMeet sections"} className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/communities/" className="underline underline-offset-2">{ru ? "Сообщества HiMeet" : "HiMeet communities"}</Link>
        <Link href="/" className="underline underline-offset-2">{ru ? "Главная HiMeet" : "HiMeet home"}</Link>
      </nav>

      {done && (
        <section className="card space-y-3 border-2 border-emerald-500/60">
          <h2 className="text-xl font-bold">{t.okH}</h2>
          <p className="text-sm opacity-80">{t.okP}</p>
          <code className="block break-all rounded-lg bg-black/5 p-2 text-xs dark:bg-white/10">{getUrl(done)}</code>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => copy(getUrl(done), "link")}>{copied === "link" ? t.copied : t.copy}</button>
            <Link href={`/book/get/?t=${done}`} className="btn btn-primary">{t.open}</Link>
            <Link href="/" className="btn btn-ghost">{t.backApp}</Link>
            {doneTier === "partner" && <Link href="/book/partner/" className="btn btn-ghost">{ru ? "Кабинет партнёра" : "Partner dashboard"}</Link>}
          </div>
        </section>
      )}
      {Number(new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("order")) > 0 && !done && (
        <section className="card space-y-3 border-2 border-amber-500/40">
          <h2 className="text-lg font-bold">{ru ? "Восстановление оплаченной покупки" : "Recover your paid purchase"}</h2>
          <p className="text-sm opacity-80">
            {ru
              ? "Чтобы проверить заказ, войдите под тем же кошельком, с которого оформляли покупку. Для этого подключите его и подтвердите вход."
              : "To check this order, sign in with the same wallet used for the purchase. Connect that wallet and confirm sign-in."}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <ConnectButton
              client={client}
              chain={chain}
              wallets={wallets}
              autoConnect={{ timeout: 5000 }}
              connectButton={{ label: ru ? "Подключить кошелёк / Войти" : "Connect wallet / Sign in", style: { borderRadius: 13, height: 44, padding: "0 16px", fontSize: 13, fontWeight: 700 } }}
              detailsButton={{ style: { borderRadius: 13, height: 44, padding: "0 12px", fontSize: 13 } }}
              connectModal={{ size: "compact", title: "HiMeet" }}
            />
            {addr && !token && (
              <button type="button" className="btn btn-primary" disabled={authBusy} onClick={async () => {
                try { await signIn(); setPaymentRetry((v) => v + 1); }
                catch (e) { toast(bookError(e, ru), "err"); }
              }}>
                {authBusy ? t.signingIn : ru ? "Подтвердить вход" : "Confirm sign-in"}
              </button>
            )}
          </div>
          {addr && <p className="text-xs opacity-70">{ru ? "Подключённый кошелёк:" : "Connected wallet:"} <b className="break-all">{addr}</b></p>}
          {token && (
            <div className="space-y-2">
              <p className="text-xs opacity-70">{ru ? "Аккаунт HiMeet:" : "HiMeet account:"} <b className="break-all">{wallet}</b></p>
              <button type="button" className="btn btn-primary" disabled={busy || authBusy} onClick={() => setPaymentRetry((v) => v + 1)}>
                {busy || authBusy ? "…" : ru ? "Проверить оплату" : "Check payment"}
              </button>
            </div>
          )}
          {!addr && <p className="text-sm font-semibold">{ru ? "Нажмите «Подключить кошелёк / Войти», затем выберите тот же кошелёк, с которого оплатили книгу." : "Select “Connect wallet / Sign in”, then choose the same wallet used to pay for the book."}</p>}
          {info && <p className="text-sm" role="status">{info}</p>}
        </section>
      )}
      {info && !done && Number(new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("order")) === 0 && (
        <section className="card space-y-3 text-sm"><p>{info}</p></section>
      )}

      <section className="card space-y-2 border border-emerald-500/30 bg-emerald-500/5">
        <h2 className="text-lg font-bold">{t.accessH}</h2>
        <p className="text-sm opacity-90">{t.access}</p>
        <Link href="/" className="btn btn-ghost inline-flex">{t.backApp}</Link>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{t.pricesH}</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex overflow-hidden rounded-lg border border-black/15 dark:border-white/20">{(["ru", "en", "es"] as const).map((x) => <button key={x} className={`px-2.5 py-1 font-semibold ${lg === x ? "bg-black/10 dark:bg-white/15" : ""}`} onClick={() => setPl(x)}>{x.toUpperCase()}</button>)}</span>
            <span className="inline-flex overflow-hidden rounded-lg border border-black/15 dark:border-white/20">{(["RUB", "USDC"] as const).map((c) => <button key={c} className={`px-2.5 py-1 font-semibold ${(rubMode ? "RUB" : "USDC") === c ? "bg-black/10 dark:bg-white/15" : ""}`} onClick={() => { setCurSel(c); setPay(null); }}>{c === "RUB" ? "₽ RUB" : "USDC"}</button>)}</span>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-2xl border-2 border-red-500/70 p-4">
            <h3 className="font-bold">{t.partnerT}</h3>
            <p className="text-3xl font-extrabold">
              {prices && <s className="mr-2 text-lg font-semibold opacity-50">{prices.list}</s>}{prices ? prices.partner : "…"}
            </p>
            <p className="text-sm opacity-80">{t.partnerD}</p>
            <button className="btn btn-primary w-full justify-center" disabled={!enabled || busy} onClick={() => buy("partner")}>{enabled || !cfg ? t.buyPartner : t.soon}</button>
          </div>
          <div className="space-y-2 rounded-2xl border border-black/15 p-4 dark:border-white/20">
            <h3 className="font-bold">{t.regularT}</h3>
            <p className="text-3xl font-extrabold">{prices ? prices.list : "…"}</p>
            <p className="text-sm opacity-80">{t.regularD}</p>
            <button className="btn btn-ghost w-full justify-center" disabled={!enabled || busy} onClick={() => buy("full")}>{enabled || !cfg ? t.buyRegular : t.soon}</button>
          </div>
        </div>
        {!token && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
            <p className="mb-2">{t.signin}</p>
            <div className="flex flex-wrap items-center gap-2">
              {!addr ? (
                <ConnectButton
                  client={client}
                  chain={chain}
                  wallets={wallets}
                  autoConnect={{ timeout: 5000 }}
                  connectButton={{ label: ru ? "Подключить кошелёк / Войти" : "Connect wallet / Sign in", style: { borderRadius: 13, height: 44, padding: "0 16px", fontSize: 13, fontWeight: 700 } }}
                  detailsButton={{ style: { borderRadius: 13, height: 44, padding: "0 12px", fontSize: 13 } }}
                  connectModal={{ size: "compact", title: "HiMeet" }}
                />
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={authBusy}
                  onClick={async () => {
                    try { await signIn(); toast(ru ? "Вход подтверждён. Теперь можно купить книгу." : "Sign-in confirmed. You can now buy the book.", "ok"); }
                    catch (e) { toast(bookError(e, ru), "err"); }
                  }}
                >
                  {authBusy ? t.signingIn : t.signInBtn}
                </button>
              )}
            </div>
            <p className="mt-2 text-xs opacity-70">{ru ? "Подключите кошелёк, затем подтвердите вход. После этого кнопки покупки станут доступны. Реферальный код сохранится." : "Connect your wallet, then confirm sign-in. Purchase buttons will become available. Your referral code will be kept."}</p>
          </div>
        )}
      </section>

      {pay && cfg && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t.payH}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>{t.payS[0]}.</li>
            <li>{t.payS[1]} <b>{pay === "partner" ? usd(cfg.prices.USDC.partner) : usd(cfg.prices.USDC.list)}</b> {t.payS[2]}</li>
          </ol>
          <code className="block break-all rounded-lg bg-black/5 p-2 text-xs dark:bg-white/10">{cfg.usdc.wallet}</code>
          <button className="btn btn-ghost !py-1.5 !text-xs" onClick={() => copy(cfg.usdc.wallet, "w")}>{copied === "w" ? t.copied : t.copy}</button>
          <p className="text-sm">{t.payS[3]} <b>{short(wallet)}</b></p>
          <p className="text-sm">{t.payS[4]}:</p>
          <input className="w-full rounded-lg border border-black/15 bg-transparent p-2 text-sm dark:border-white/20" value={hash} onChange={(e) => setHash(e.target.value)} placeholder={t.hashPh} />
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={busy || hash.trim().length < 66} onClick={() => claim(0)}>{busy ? "…" : t.payS[5]}</button>
            <button className="btn btn-ghost" onClick={() => setPay(null)}>{t.cancel}</button>
          </div>
        </section>
      )}

      <section className="card space-y-2"><h2 className="text-lg font-bold">{t.howH}</h2><p className="text-sm opacity-90">{t.how}</p></section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2"><h2 className="text-lg font-bold">{t.insideH}</h2><ul className="list-disc space-y-1 pl-5 text-sm">{t.inside.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div className="card space-y-2"><h2 className="text-lg font-bold">{t.whyH}</h2><ul className="list-disc space-y-1 pl-5 text-sm">{t.why.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2"><h2 className="text-lg font-bold">🎁 {t.giftH}</h2><p className="text-sm">{t.gift}</p></div>
        <div className="card space-y-2"><h2 className="text-lg font-bold">⬇️ {t.dlH}</h2><p className="text-sm">{t.dl}</p></div>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{t.samplesH}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {IMG.map((n) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={n} src={`/book/${L}-${n}.jpg`} alt={`${t.h1}: ${n}`} loading="lazy" className="w-full rounded-lg border border-black/10 dark:border-white/15" />
          ))}
        </div>
        <p className="text-xs opacity-70">
          <Link href="/book/ru/" hrefLang="ru">Русский</Link> · <Link href="/book/" hrefLang="en">English</Link> · <Link href="/book/es/" hrefLang="es">Español</Link>
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">🤝 {t.partH}</h2>
        <p className="text-sm">{t.partP}</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-5">
          {t.lvl.map((l, i) => <li key={l} className="rounded-lg border border-black/10 p-2 text-center dark:border-white/15"><b className="block text-lg">{t.pct[i]}</b><span className="text-xs opacity-70">{l}</span></li>)}
        </ul>
        <p className="text-sm opacity-80">{t.partW}</p>
        {prices && <p className="text-sm opacity-80">{t.partE(exA, exC, exD)}</p>}
      </section>

      {token && mine && (mine.partner || mine.orders.length > 0) && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t.mineH}</h2>
          {mine.partner && (
            <div className="space-y-1">
              <p className="text-sm font-semibold">{t.partnerLink}</p>
              <code className="block break-all rounded-lg bg-black/5 p-2 text-xs dark:bg-white/10">{partnerUrl(mine.partner.code)}</code>
              <button className="btn btn-ghost !py-1.5 !text-xs" onClick={() => copy(partnerUrl(mine.partner!.code), "p")}>{copied === "p" ? t.copied : t.copy}</button>
              <Link href="/book/partner/" className="btn btn-primary !py-1.5 !text-xs">{ru ? "Кабинет партнёра" : "Partner dashboard"}</Link>
            </div>
          )}
          <ul className="space-y-2">
            {mine.orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/10 p-2 text-sm dark:border-white/15">
                <span>#{o.id} · {new Date(o.created).toLocaleDateString(ru ? "ru-RU" : "en-GB")} · {o.status === "paid" ? `${o.left} ${t.left}` : "—"}</span>
                {o.token && <Link href={`/book/get/?t=${o.token}`} className="btn btn-ghost !py-1.5 !text-xs">{t.open}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs opacity-70">{t.warn}</p>
    </main>
  );
}
