package online.himeet.app.alarms

import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Полноэкранный экран звонящего будильника с большой кнопкой выключения. */
class DiaryAlarmActivity : Activity() {
    private var alarmId = "diary"
    private var label = "HiMeet"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        alarmId = intent.getStringExtra(DiaryAlarmService.EXTRA_ID) ?: "diary"
        label = intent.getStringExtra(DiaryAlarmService.EXTRA_LABEL) ?: "HiMeet"
        val melody = intent.getStringExtra(DiaryAlarmService.EXTRA_MELODY) ?: "classic"
        if (!DiaryAlarmService.isActive) {
            val serviceIntent = Intent(this, DiaryAlarmService::class.java)
                .setAction(DiaryAlarmService.ACTION_START)
                .putExtra(DiaryAlarmService.EXTRA_ID, alarmId)
                .putExtra(DiaryAlarmService.EXTRA_LABEL, label)
                .putExtra(DiaryAlarmService.EXTRA_MELODY, melody)
            try {
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(serviceIntent) else startService(serviceIntent)
            } catch (_: Exception) { /* the alarm screen still works without a service restart */ }
        }
        setContentView(buildView())
    }

    private fun buildView(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#071A3A"))
            setPadding(56, 56, 56, 56)
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        }
        val icon = TextView(this).apply {
            text = "⏰"
            textSize = 64f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
        }
        val title = TextView(this).apply {
            text = label
            textSize = 28f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding(0, 18, 0, 8)
        }
        val hint = TextView(this).apply {
            text = "Будильник HiMeet"
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#FFA05C"))
            setPadding(0, 0, 0, 40)
        }
        val stop = Button(this).apply {
            text = "ВЫКЛЮЧИТЬ"
            textSize = 20f
            isAllCaps = true
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#071A3A"))
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FFA05C"))
            minHeight = 64
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setOnClickListener { stopAlarmAndFinish() }
        }
        root.addView(icon)
        root.addView(title)
        root.addView(hint)
        root.addView(stop)
        return root
    }

    private fun stopAlarmAndFinish() {
        try { stopService(Intent(this, DiaryAlarmService::class.java)) } catch (_: Exception) {}
        try {
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(alarmId.hashCode())
        } catch (_: Exception) {}
        if (Build.VERSION.SDK_INT >= 21) finishAndRemoveTask() else finish()
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        stopAlarmAndFinish()
    }
}
