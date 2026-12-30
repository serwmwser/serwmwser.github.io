import { Capacitor, registerPlugin } from "@capacitor/core";

export type NativeDiaryAlarm = {
  id: string;
  label: string;
  enabled: boolean;
  nextFireAt: number;
  timeOfDay: string;
  repeatDaily: boolean;
  timeZone: string;
  melody?: string;
};

type DiaryAlarmsBridge = {
  status(): Promise<{
    platform: "android" | "ios";
    exactAlarmAllowed?: boolean;
    notificationsAllowed?: boolean;
    fullScreenIntentAllowed?: boolean;
    alarmKitAvailable?: boolean;
    alarmKitAuthorized?: boolean;
    stopRingingSupported?: boolean;
  }>;
  ringing?(): Promise<{ ringing: boolean; id?: string; label?: string }>;
  stopRinging?(): Promise<{ ringing: boolean }>;
  requestExactAlarmPermission?(): Promise<void>;
  requestNotificationPermission?(): Promise<{ granted: boolean }>;
  requestFullScreenIntentPermission?(): Promise<void>;
  requestAuthorization?(): Promise<{ alarmKitAuthorized?: boolean; notificationsAllowed?: boolean }>;
  sync(options: { alarms: NativeDiaryAlarm[] }): Promise<{
    scheduled: number;
    alarmKit?: number;
    fallback?: number;
    authorizationRequired?: boolean;
  }>;
  clear(): Promise<void>;
};

const bridge = registerPlugin<DiaryAlarmsBridge>("DiaryAlarms");

export const isNativeDiaryApp = () => Capacitor.isNativePlatform();

export async function getNativeDiaryAlarmStatus() {
  if (!isNativeDiaryApp()) return null;
  return bridge.status();
}

export async function requestNativeDiaryAlarmAuthorization(): Promise<Awaited<ReturnType<DiaryAlarmsBridge["status"]>> | null> {
  if (!isNativeDiaryApp()) return null;
  const status = await bridge.status();
  if (status.platform === "android") {
    if (status.exactAlarmAllowed === false) {
      await bridge.requestExactAlarmPermission?.();
      return bridge.status();
    }
    if (status.notificationsAllowed === false) {
      await bridge.requestNotificationPermission?.();
      return bridge.status();
    }
    if (status.fullScreenIntentAllowed === false) {
      await bridge.requestFullScreenIntentPermission?.();
      return bridge.status();
    }
    return status;
  }
  if (bridge.requestAuthorization) await bridge.requestAuthorization();
  return bridge.status();
}

export async function syncNativeDiaryAlarms(alarms: NativeDiaryAlarm[]) {
  if (!isNativeDiaryApp()) return null;
  return bridge.sync({ alarms });
}

export async function clearNativeDiaryAlarms() {
  if (!isNativeDiaryApp()) return;
  await bridge.clear();
}

/** Звонящий сейчас будильник нативного приложения (только Android 1.0.x+ с поддержкой stopRingingSupported). */
export async function getNativeDiaryAlarmRing(): Promise<{ id: string; label: string } | null> {
  if (!isNativeDiaryApp()) return null;
  try {
    const result = await bridge.ringing?.();
    if (!result?.ringing) return null;
    return { id: result.id || "diary", label: result.label || "" };
  } catch {
    return null;
  }
}

export async function stopNativeDiaryAlarmRing(): Promise<void> {
  if (!isNativeDiaryApp()) return;
  try {
    await bridge.stopRinging?.();
  } catch {
    // старая сборка приложения без stopRinging
  }
}
