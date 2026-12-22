"use client";

import PageShell from "@/components/PageShell";
import PushToggle from "@/components/PushToggle";
import TgNotify from "@/components/TgNotify";
import { LocationSettings } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";

export default function SettingsPage() {
  const { lang } = useApp();
  const ru = lang === "ru";

  return (
    <PageShell
      title={ru ? "Настройки HiMeet" : "HiMeet settings"}
      intro={ru ? "Управляйте уведомлениями и быстрым доступом к своему аккаунту." : "Manage notifications and quick access to your account."}
    >
      <div className="hm-settings-page">
        <section className="hm-settings-intro">
          <div className="text-xs font-extrabold uppercase tracking-[.14em] text-violet-600">{ru ? "Ваш аккаунт" : "Your account"}</div>
          <h2 className="mt-2 text-xl font-black tracking-tight">{ru ? "Всё важное — под контролем" : "Keep the important things in control"}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 opacity-75">
            {ru ? "Настройки уведомлений помогут не пропускать сообщения, звонки и события в игре. Разрешения браузера можно изменить в настройках самого устройства." : "Notification settings help you keep up with messages, calls and game events. Browser permissions can also be changed in your device settings."}
          </p>
        </section>

        <LocationSettings lang={lang} />

        <section className="hm-settings-section">
          <h2><span aria-hidden="true">🔔</span>{ru ? "Уведомления" : "Notifications"}</h2>
          <PushToggle />
          <TgNotify />
          <p className="text-xs leading-5 opacity-65">
            {ru ? "Некоторые способы уведомлений доступны только после входа и подключения соответствующего сервиса." : "Some notification methods are available only after signing in and connecting the relevant service."}
          </p>
        </section>

        <section className="hm-settings-section">
          <h2><span aria-hidden="true">👤</span>{ru ? "Профиль и аккаунт" : "Profile and account"}</h2>
          <a className="hm-settings-link" href="/u/?edit=1">
            <span>{ru ? "Редактировать профиль" : "Edit profile"}</span><span aria-hidden="true">→</span>
          </a>
          <a className="hm-settings-link" href="/u/">
            <span>{ru ? "Открыть мой профиль" : "Open my profile"}</span><span aria-hidden="true">→</span>
          </a>
        </section>
      </div>
    </PageShell>
  );
}
