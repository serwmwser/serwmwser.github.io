package online.himeet.app.calls

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** FCM: звонок приходит даже в закрытом приложении и звучит из HmCallRingService, как будильник. */
class HmCallMessagingService : FirebaseMessagingService() {
    // Новый токен WebView забирает через HmCallPush.getToken() при следующем запуске/возврате в приложение.
    override fun onMessageReceived(message: RemoteMessage) {
        val d = message.data
        val id = d["id"] ?: return
        if (d["type"] == "call-stop") {
            // Звонок отменён, пропущен или уже принят (в том числе на другом устройстве).
            if (!HmCallRingService.isActive || HmCallRingService.activeId == id) HmCallRingService.stop(this)
            return
        }
        if (d["type"] != "call") return
        if (HmAppState.foreground) {
            // Приложение открыто: сигнал и так играет WebView, трогать его не нужно, только гасим прежний звонок.
            if (HmCallRingService.isActive && HmCallRingService.activeId == id) HmCallRingService.stop(this)
            return
        }
        // Ключ "from" в data-сообщении FCM зарезервирован, поэтому сервер шлёт "caller"; "from" — для старых серверов.
        HmCallRingService.start(this, id, d["caller"] ?: d["from"] ?: "HiMeet", d["video"] == "1")
    }
}
