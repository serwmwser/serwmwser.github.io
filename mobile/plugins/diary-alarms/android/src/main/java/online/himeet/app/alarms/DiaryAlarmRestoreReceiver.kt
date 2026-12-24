package online.himeet.app.alarms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class DiaryAlarmRestoreReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            android.app.AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED -> {
                DiaryAlarmStore.reschedule(context)
            }
        }
    }
}
