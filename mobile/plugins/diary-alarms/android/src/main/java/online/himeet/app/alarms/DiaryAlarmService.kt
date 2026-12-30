package online.himeet.app.alarms

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.IBinder
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat

/** Долгий громкий звонок будильника: максимальная громкость будильника, своя мелодия, вибрация и полноэкранный экран. */
class DiaryAlarmService : Service() {
    companion object {
        const val ACTION_START = "online.himeet.app.alarms.action.START"
        const val ACTION_STOP = "online.himeet.app.alarms.action.STOP"
        /** Рассылается после остановки звука, чтобы открытый экран будильника закрылся. */
        const val ACTION_STOPPED = "online.himeet.app.alarms.action.STOPPED"
        const val EXTRA_ID = "alarmId"
        const val EXTRA_LABEL = "alarmLabel"
        const val EXTRA_MELODY = "alarmMelody"
        const val NOTIFICATION_ID = 7301
        private const val CHANNEL_ID = "himeet_diary_alarm_active"

        @Volatile var isActive = false
        @Volatile var activeId = ""
        @Volatile var activeLabel = ""
    }

    private var track: AudioTrack? = null
    private var playerThread: Thread? = null
    @Volatile private var playing = false
    private var savedAlarmVolume = -1
    private var vibrator: Vibrator? = null
    private lateinit var audioManager: AudioManager

    override fun onCreate() {
        super.onCreate()
        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        createChannel()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent.action == ACTION_STOP) {
            stopAlarm()
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent.action != ACTION_START) {
            stopSelf()
            return START_NOT_STICKY
        }
        val id = intent.getStringExtra(EXTRA_ID) ?: "diary"
        val label = intent.getStringExtra(EXTRA_LABEL) ?: "HiMeet"
        val melody = intent.getStringExtra(EXTRA_MELODY) ?: "classic"
        // Stop any previous ringtone before starting the new alarm.
        stopSoundOnly()
        val notification = buildNotification(id, label, melody)
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        activeId = id
        activeLabel = label
        isActive = true
        startSound(melody)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        stopSoundOnly()
        isActive = false
        activeId = ""
        activeLabel = ""
        sendBroadcast(Intent(ACTION_STOPPED).setPackage(packageName))
        super.onDestroy()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
            val channel = NotificationChannel(CHANNEL_ID, "HiMeet alarms", NotificationManager.IMPORTANCE_HIGH)
            channel.description = "Active HiMeet diary alarms"
            channel.setSound(null, null)
            channel.enableVibration(false)
            channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(id: String, label: String, melody: String): Notification {
        val activityIntent = Intent(this, DiaryAlarmActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
            putExtra(EXTRA_ID, id)
            putExtra(EXTRA_LABEL, label)
            putExtra(EXTRA_MELODY, melody)
        }
        val fullPending = PendingIntent.getActivity(this, id.hashCode(), activityIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val stopIntent = Intent(this, DiaryAlarmService::class.java).setAction(ACTION_STOP)
        val stopPending = PendingIntent.getService(this, NOTIFICATION_ID, stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(applicationInfo.icon)
            .setContentTitle("HiMeet · Будильник")
            .setContentText(label)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(fullPending)
            .setFullScreenIntent(fullPending, true)
            .addAction(android.R.drawable.ic_lock_idle_alarm, "Отключить звук", stopPending)
            .build()
    }

    private fun startSound(melody: String) {
        savedAlarmVolume = audioManager.getStreamVolume(AudioManager.STREAM_ALARM)
        try {
            audioManager.setStreamVolume(AudioManager.STREAM_ALARM, audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
        } catch (_: Exception) { /* volume may be fixed by device policy */ }
        val pcm = MelodySynth.render(melody)
        val minBuffer = AudioTrack.getMinBufferSize(MelodySynth.SAMPLE_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val audioTrack = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build())
            .setAudioFormat(AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(MelodySynth.SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build())
            .setBufferSizeInBytes(maxOf(minBuffer, 8192) * 2)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        track = audioTrack
        playing = true
        val worker = Thread {
            try {
                audioTrack.play()
                while (playing) {
                    var offset = 0
                    while (offset < pcm.size && playing) {
                        val chunk = minOf(4096, pcm.size - offset)
                        val written = audioTrack.write(pcm, offset, chunk)
                        if (written <= 0) break
                        offset += written
                    }
                }
            } catch (_: Exception) {
                // Stop requested or audio device changed.
            } finally {
                try { audioTrack.stop() } catch (_: Exception) {}
                try { audioTrack.release() } catch (_: Exception) {}
            }
        }
        worker.isDaemon = true
        playerThread = worker
        worker.start()
        startVibration()
    }

    private fun startVibration() {
        try {
            vibrator = if (Build.VERSION.SDK_INT >= 31) {
                (getSystemService(Context.VIBRATOR_SERVICE) as? VibratorManager)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            } ?: return
            val pattern = longArrayOf(0, 900, 400)
            if (Build.VERSION.SDK_INT >= 26) {
                vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(pattern, 0)
            }
        } catch (_: Exception) { /* vibration unavailable */ }
    }

    private fun stopSoundOnly() {
        playing = false
        try { vibrator?.cancel() } catch (_: Exception) {}
        vibrator = null
        val current = track
        track = null
        if (current != null) {
            try { current.pause() } catch (_: Exception) {}
            try { current.stop() } catch (_: Exception) {}
        }
        val worker = playerThread
        playerThread = null
        if (worker != null && worker !== Thread.currentThread()) {
            try { worker.join(250) } catch (_: Exception) {}
        }
        if (savedAlarmVolume >= 0) {
            try { audioManager.setStreamVolume(AudioManager.STREAM_ALARM, savedAlarmVolume, 0) } catch (_: Exception) {}
            savedAlarmVolume = -1
        }
    }

    private fun stopAlarm() {
        stopSoundOnly()
        isActive = false
        activeId = ""
        activeLabel = ""
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
        sendBroadcast(Intent(ACTION_STOPPED).setPackage(packageName))
    }
}
