"use client";
import PageShell from "@/components/PageShell";
import ApkDownloadLink from "@/components/ApkDownloadLink";
import { useApp } from "@/lib/ctx";

export default function DownloadPage() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <PageShell
      narrow
      title={ru ? "Скачать HiMeet для Android" : "Download HiMeet for Android"}
      intro={ru
        ? "Файл himeet.apk сохранится в папку «Загрузки». Откройте его и установите поверх старой версии — профиль и переписка сохранятся."
        : "The himeet.apk file is saved to your Downloads folder. Open it and install over the old version — your profile and chats stay."}
    >
      <ApkDownloadLink
        className="btn btn-primary w-full justify-center text-center"
        autoStart
        busyLabel={ru ? "Скачивание…" : "Downloading…"}
      >
        {ru ? "Скачать HiMeet (APK)" : "Download HiMeet (APK)"}
      </ApkDownloadLink>
      <p className="text-sm opacity-80">
        {ru
          ? "Если Chrome спросит разрешение на установку из неизвестных источников, разрешите её для Chrome один раз."
          : "If Chrome asks to allow installs from unknown sources, allow it for Chrome once."}
      </p>
      <p className="text-xs opacity-70 break-all">https://himeet.online/downloads/himeet.apk</p>
    </PageShell>
  );
}
