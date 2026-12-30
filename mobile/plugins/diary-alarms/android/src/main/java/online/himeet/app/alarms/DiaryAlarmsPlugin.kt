package online.himeet.app.alarms

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

@CapacitorPlugin(name = "DiaryAlarms", permissions = [Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])])
class DiaryAlarmsPlugin : Plugin() {
    @PluginMethod
    fun status(call: PluginCall) {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val exact = Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()
        val notifications = if (Build.VERSION.SDK_INT >= 33) {
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
        } else true
        val fullScreen = if (Build.VERSION.SDK_INT >= 34) {
            (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()
        } else true
        call.resolve(JSObject().put("platform", "android").put("exactAlarmAllowed", exact)
            .put("notificationsAllowed", notifications).put("fullScreenIntentAllowed", fullScreen)
            .put("apiLevel", Build.VERSION.SDK_INT).put("stopRingingSupported", true))
    }

    /** Состояние звонящего будильника, чтобы открытое приложение показало свою кнопку «Отключить звук». */
    @PluginMethod
    fun ringing(call: PluginCall) {
        call.resolve(JSObject()
            .put("ringing", DiaryAlarmService.isActive)
            .put("id", DiaryAlarmService.activeId)
            .put("label", DiaryAlarmService.activeLabel))
    }

    @PluginMethod
    fun stopRinging(call: PluginCall) {
        if (DiaryAlarmService.isActive) {
            val stopIntent = Intent(context, DiaryAlarmService::class.java).setAction(DiaryAlarmService.ACTION_STOP)
            try {
                context.startService(stopIntent)
            } catch (_: Exception) {
                try { context.stopService(Intent(context, DiaryAlarmService::class.java)) } catch (_: Exception) {}
            }
        }
        call.resolve(JSObject().put("ringing", DiaryAlarmService.isActive))
    }

    @PluginMethod
    fun requestExactAlarmPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 31) {
            val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            if (!manager.canScheduleExactAlarms()) {
                val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            call.resolve(JSObject().put("granted", true))
            return
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionCallback")
    }

    @PermissionCallback
    private fun notificationPermissionCallback(call: PluginCall) {
        val granted = context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
        call.resolve(JSObject().put("granted", granted))
    }

    @PluginMethod
    fun requestFullScreenIntentPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 34) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!manager.canUseFullScreenIntent()) {
                try {
                    val intent = Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                        Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(intent)
                } catch (_: Exception) {
                    val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(fallback)
                }
            }
        }
        call.resolve()
    }

    @PluginMethod
    fun sync(call: PluginCall) {
        val alarms = call.getArray("alarms")
        if (alarms == null) {
            call.reject("alarms_required")
            return
        }
        try {
            DiaryAlarmStore.replace(context, alarms)
            val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            if (Build.VERSION.SDK_INT >= 31 && !manager.canScheduleExactAlarms()) {
                call.reject("exact_alarm_permission_required")
                return
            }
            call.resolve(JSObject().put("scheduled", DiaryAlarmStore.scheduleAll(context)))
        } catch (error: Exception) {
            call.reject("alarm_sync_failed", error)
        }
    }

    @PluginMethod
    fun clear(call: PluginCall) {
        DiaryAlarmStore.replace(context, JSArray())
        call.resolve()
    }
}

internal object DiaryAlarmStore {
    private const val PREFS = "himeet_diary_alarms"
    private const val KEY = "items"

    fun replace(context: Context, alarms: JSArray) {
        val old = read(context)
        for (i in 0 until old.length()) {
            cancel(context, old.getJSONObject(i).optString("id"))
        }
        val normalized = JSONArray()
        for (i in 0 until alarms.length()) {
            val item = alarms.getJSONObject(i)
            if (item.optBoolean("enabled", true) && item.optLong("nextFireAt", 0L) > System.currentTimeMillis()) {
                normalized.put(JSONObject().put("id", item.getString("id"))
                    .put("label", item.optString("label", "HiMeet alarm"))
                    .put("nextFireAt", item.getLong("nextFireAt"))
                    .put("timeOfDay", item.optString("timeOfDay", ""))
                    .put("repeatDaily", item.optBoolean("repeatDaily", false))
                    .put("timeZone", item.optString("timeZone", "UTC"))
                    .put("melody", item.optString("melody", "classic")))
            }
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, normalized.toString()).apply()
    }

    fun scheduleAll(context: Context): Int {
        val alarms = read(context)
        for (i in 0 until alarms.length()) {
            schedule(context, alarms.getJSONObject(i))
        }
        return alarms.length()
    }

    fun reschedule(context: Context) { scheduleAll(context) }

    fun fire(context: Context, id: String) {
        val alarms = read(context)
        val updated = JSONArray()
        for (i in 0 until alarms.length()) {
            val item = alarms.getJSONObject(i)
            if (item.optString("id") != id) {
                updated.put(item)
            } else if (item.optBoolean("repeatDaily", false)) {
                val next = nextDaily(item.optString("timeOfDay"), item.optString("timeZone", "UTC"))
                if (next > 0) {
                    item.put("nextFireAt", next)
                    updated.put(item)
                    schedule(context, item)
                }
            }
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, updated.toString()).apply()
    }

    private fun read(context: Context): JSONArray = try {
        JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]"))
    } catch (_: Exception) { JSONArray() }

    private fun schedule(context: Context, item: JSONObject) {
        val id = item.optString("id")
        val trigger = item.optLong("nextFireAt")
        if (id.isBlank() || trigger <= System.currentTimeMillis()) return
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, DiaryAlarmReceiver::class.java).putExtra("alarmId", id)
        val pending = android.app.PendingIntent.getBroadcast(context, id.hashCode(), intent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE)
        val show = android.app.PendingIntent.getActivity(context, 0,
            context.packageManager.getLaunchIntentForPackage(context.packageName),
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE)
        manager.setAlarmClock(AlarmManager.AlarmClockInfo(trigger, show), pending)
    }

    private fun cancel(context: Context, id: String) {
        if (id.isBlank()) return
        val intent = Intent(context, DiaryAlarmReceiver::class.java).putExtra("alarmId", id)
        val pending = android.app.PendingIntent.getBroadcast(context, id.hashCode(), intent,
            android.app.PendingIntent.FLAG_NO_CREATE or android.app.PendingIntent.FLAG_IMMUTABLE)
        if (pending != null) {
            (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pending)
            pending.cancel()
        }
    }

    private fun nextDaily(time: String, zone: String): Long {
        return try {
            val parts = time.split(":")
            val calendar = Calendar.getInstance(TimeZone.getTimeZone(zone))
            calendar.set(Calendar.HOUR_OF_DAY, parts[0].toInt())
            calendar.set(Calendar.MINUTE, parts[1].toInt())
            calendar.set(Calendar.SECOND, 0)
            calendar.set(Calendar.MILLISECOND, 0)
            if (calendar.timeInMillis <= System.currentTimeMillis()) calendar.add(Calendar.DAY_OF_YEAR, 1)
            calendar.timeInMillis
        } catch (_: Exception) { 0L }
    }

    fun label(context: Context, id: String): String {
        val alarms = read(context)
        for (i in 0 until alarms.length()) {
            val item = alarms.optJSONObject(i) ?: continue
            if (item.optString("id") == id) return item.optString("label", "HiMeet")
        }
        return "HiMeet"
    }

    fun melody(context: Context, id: String): String {
        val alarms = read(context)
        for (i in 0 until alarms.length()) {
            val item = alarms.optJSONObject(i) ?: continue
            if (item.optString("id") == id) return item.optString("melody", "classic")
        }
        return "classic"
    }
}
