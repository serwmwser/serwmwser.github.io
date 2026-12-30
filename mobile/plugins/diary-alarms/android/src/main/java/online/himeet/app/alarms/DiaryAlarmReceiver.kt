package online.himeet.app.alarms

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class DiaryAlarmReceiver : BroadcastReceiver() {
    companion object {
        /** Кнопка «Отключить звук» у запасного уведомления, когда службу звона запустить не удалось. */
        const val ACTION_STOP_FALLBACK = "online.himeet.app.alarms.action.STOP_FALLBACK"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("alarmId") ?: return
        if (intent.action == ACTION_STOP_FALLBACK) {
            try {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.cancel(id.hashCode())
            } catch (_: Exception) {}
            return
        }
        val label = DiaryAlarmStore.label(context, id)
        val melody = DiaryAlarmStore.melody(context, id)
        val serviceIntent = Intent(context, DiaryAlarmService::class.java)
            .setAction(DiaryAlarmService.ACTION_START)
            .putExtra(DiaryAlarmService.EXTRA_ID, id)
            .putExtra(DiaryAlarmService.EXTRA_LABEL, label)
            .putExtra(DiaryAlarmService.EXTRA_MELODY, melody)
        var started = false
        try {
            ContextCompat.startForegroundService(context, serviceIntent)
            started = true
        } catch (_: Exception) {
            // Android may block a background foreground-service start; fall back to an alarm notification with system sound.
        }
        if (!started) postFallback(context, id, label, melody)
        DiaryAlarmStore.fire(context, id)
    }

    private fun postFallback(context: Context, id: String, label: String, melody: String) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channelId = "himeet_diary_alarm_fallback"
        if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(channelId) == null) {
            val channel = NotificationChannel(channelId, "HiMeet alarm fallback", NotificationManager.IMPORTANCE_HIGH)
            channel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
            channel.enableVibration(true)
            manager.createNotificationChannel(channel)
        }
        val activityIntent = Intent(context, DiaryAlarmActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
            putExtra(DiaryAlarmService.EXTRA_ID, id)
            putExtra(DiaryAlarmService.EXTRA_LABEL, label)
            putExtra(DiaryAlarmService.EXTRA_MELODY, melody)
        }
        val contentIntent = PendingIntent.getActivity(context, id.hashCode(), activityIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val stopIntent = Intent(context, DiaryAlarmReceiver::class.java)
            .setAction(ACTION_STOP_FALLBACK)
            .putExtra("alarmId", id)
        val stopPending = PendingIntent.getBroadcast(context, id.hashCode(), stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(context.applicationInfo.icon)
            .setContentTitle("HiMeet · Будильник")
            .setContentText(label)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
            .setFullScreenIntent(contentIntent, true)
            .addAction(android.R.drawable.ic_lock_idle_alarm, "Отключить звук", stopPending)
            .build()
        manager.notify(id.hashCode(), notification)
    }
}
