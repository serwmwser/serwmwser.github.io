package online.himeet.app.calls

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
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/** Громкий сигнал входящего звонка в фоне: как будильник — громкость будильника на максимум, вибрация, кнопка «Отключить звук». */
class HmCallRingService : Service() {
    companion object {
        const val ACTION_START = "online.himeet.app.calls.action.START"
        const val ACTION_STOP = "online.himeet.app.calls.action.STOP"
        const val EXTRA_ID = "callId"
        const val EXTRA_FROM = "callFrom"
        const val EXTRA_VIDEO = "callVideo"
        const val NOTIFICATION_ID = 7401
        private const val CHANNEL_ID = "himeet_call_ring"
        private const val RING_MAX_MS = 90_000L // дольше вызова (120 с на сервере) не звоним; повторы FCM продлевают

        @Volatile var isActive = false
        @Volatile var activeId = ""

        fun start(ctx: Context, id: String, from: String, video: Boolean) {
            val i = Intent(ctx, HmCallRingService::class.java)
                .setAction(ACTION_START)
                .putExtra(EXTRA_ID, id)
                .putExtra(EXTRA_FROM, from)
                .putExtra(EXTRA_VIDEO, video)
            try {
                ContextCompat.startForegroundService(ctx, i)
            } catch (_: Exception) {
                try { ctx.startService(i) } catch (_: Exception) {}
            }
        }

        /** Остановка из фона (FCM call-stop, приложение открыто): просто гасим сервис. */
        fun stop(ctx: Context) {
            if (!isActive) return
            try { ctx.stopService(Intent(ctx, HmCallRingService::class.java)) } catch (_: Exception) {}
        }
    }

    private var track: AudioTrack? = null
    private var playerThread: Thread? = null
    @Volatile private var playing = false
    private var savedAlarmVolume = -1
    private var vibrator: Vibrator? = null
    private lateinit var audioManager: AudioManager
    private val handler = Handler(Looper.getMainLooper())
    private val timeout = Runnable { stopRinging() }

    override fun onCreate() {
        super.onCreate()
        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        createChannel()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) { stopSelf(); return START_NOT_STICKY }
        if (intent.action == ACTION_STOP) { stopRinging(); return START_NOT_STICKY }
        if (intent.action != ACTION_START) { stopSelf(); return START_NOT_STICKY }
        val id = intent.getStringExtra(EXTRA_ID) ?: ""
        if (id.isEmpty()) { stopSelf(); return START_NOT_STICKY }
        if (isActive && activeId == id) { // повтор того же звонка: просто продлеваем сигнал
            handler.removeCallbacks(timeout)
            handler.postDelayed(timeout, RING_MAX_MS)
            return START_STICKY
        }
        val from = intent.getStringExtra(EXTRA_FROM) ?: "HiMeet"
        val video = intent.getBooleanExtra(EXTRA_VIDEO, false)
        stopSound()
        val notification = buildNotification(from, video)
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        activeId = id
        isActive = true
        handler.removeCallbacks(timeout)
        handler.postDelayed(timeout, RING_MAX_MS)
        startSound()
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(timeout)
        stopSound()
        isActive = false
        activeId = ""
        super.onDestroy()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
            // Звук играет сам сервис, каналу он не нужен: иначе он получился бы тихим системным сигналом.
            val channel = NotificationChannel(CHANNEL_ID, "HiMeet calls", NotificationManager.IMPORTANCE_HIGH)
            channel.description = "Incoming HiMeet calls"
            channel.setSound(null, null)
            channel.enableVibration(false)
            channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(from: String, video: Boolean): Notification {
        val launch = packageManager.getLaunchIntentForPackage(packageName)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        } ?: Intent().setPackage(packageName)
        val openPending = PendingIntent.getActivity(this, NOTIFICATION_ID, launch,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val stopIntent = Intent(this, HmCallRingService::class.java).setAction(ACTION_STOP)
        val stopPending = PendingIntent.getService(this, NOTIFICATION_ID + 1, stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val fullScreenAllowed = Build.VERSION.SDK_INT < 34 ||
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()
        val b = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(applicationInfo.icon)
            .setContentTitle("📞 Входящий звонок")
            .setContentText("@" + from + (if (video) " · видео" else ""))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openPending)
            .addAction(android.R.drawable.ic_menu_call, "Ответить", openPending)
            .addAction(android.R.drawable.ic_lock_idle_alarm, "Отключить звук", stopPending)
        if (fullScreenAllowed) b.setFullScreenIntent(openPending, true)
        return b.build()
    }

    private fun startSound() {
        savedAlarmVolume = audioManager.getStreamVolume(AudioManager.STREAM_ALARM)
        try {
            audioManager.setStreamVolume(AudioManager.STREAM_ALARM, audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
        } catch (_: Exception) { /* громкость может быть зафиксирована политикой устройства */ }
        // Своя синтезированная мелодия, как у будильника ежедневника: звучит даже если рингтон выбран «без звука».
        val pcm = CallMelody.render("bell")
        try {
            val minBuffer = AudioTrack.getMinBufferSize(CallMelody.SAMPLE_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
            val audioTrack = AudioTrack.Builder()
                .setAudioAttributes(AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build())
                .setAudioFormat(AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(CallMelody.SAMPLE_RATE)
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
                    // остановка сигнала или смена аудиоустройства
                } finally {
                    try { audioTrack.stop() } catch (_: Exception) {}
                    try { audioTrack.release() } catch (_: Exception) {}
                }
            }
            worker.isDaemon = true
            playerThread = worker
            worker.start()
        } catch (_: Exception) { /* без звука останутся вибрация и уведомление */ }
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
        } catch (_: Exception) { /* вибрация недоступна */ }
    }

    private fun stopSound() {
        playing = false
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
        try { vibrator?.cancel() } catch (_: Exception) {}
        vibrator = null
        if (savedAlarmVolume >= 0) {
            try { audioManager.setStreamVolume(AudioManager.STREAM_ALARM, savedAlarmVolume, 0) } catch (_: Exception) {}
            savedAlarmVolume = -1
        }
    }

    private fun stopRinging() {
        handler.removeCallbacks(timeout)
        stopSound()
        isActive = false
        activeId = ""
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
        stopSelf()
    }
}
