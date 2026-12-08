"use client";

import PageShell from "@/components/PageShell";
import { useApp } from "@/lib/ctx";

export default function ServicesPage() {
  const { lang } = useApp();
  const ru = lang === "ru";

  return (
    <PageShell
      title={ru ? "Биржа услуг — в разработке" : "Services Marketplace — In Development"}
      intro={ru
        ? "Раздел временно не активен: мы завершаем настройку единого профиля HiMeet и безопасной оплаты USDC."
        : "This section is temporarily inactive while we finish the unified HiMeet profile and secure USDC payments."}
    >
      <section className="card mx-auto max-w-2xl space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 text-2xl" aria-hidden="true">
          ⚙
        </div>
        <h2 className="text-xl font-bold">
          {ru ? "Биржа услуг находится в разработке" : "The Services Marketplace is under development"}
        </h2>
        <p className="text-sm leading-6 opacity-80">
          {ru
            ? "Сейчас раздел временно не работает. Создание объявлений, отправка откликов, выбор исполнителя, оформление заказов и оплата USDC отключены."
            : "The marketplace is temporarily unavailable. Creating listings, sending proposals, choosing providers, placing orders, and paying in USDC are disabled."}
        </p>
        <p className="text-sm leading-6 opacity-80">
          {ru
            ? "Мы настраиваем единый профиль HiMeet с входом через Telegram или Google и одним подключённым криптокошельком для оплаты заказов и получения USDC."
            : "We are setting up one HiMeet profile with Telegram or Google sign-in and one linked crypto wallet for paying for orders and receiving USDC."}
        </p>
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-sm font-medium">
          {ru
            ? "Пожалуйста, пока не создавайте заказы и не отправляйте оплату. Мы сообщим, когда биржа снова станет доступна."
            : "Please do not create orders or send payments here for now. We will announce when the marketplace is available again."}
        </div>
      </section>
    </PageShell>
  );
}
