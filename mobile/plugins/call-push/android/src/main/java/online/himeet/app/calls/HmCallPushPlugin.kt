package online.himeet.app.calls

import android.Manifest
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.google.firebase.messaging.FirebaseMessaging

/** Мост для WebView: выдать FCM-токен устройства и спросить разрешение на уведомления (Android 13+). */
@CapacitorPlugin(
    name = "HmCallPush",
    permissions = [Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])]
)
class HmCallPushPlugin : Plugin() {
    @PluginMethod
    fun getToken(call: PluginCall) {
        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                val result = JSObject()
                if (task.isSuccessful) result.put("token", task.result) else result.put("token", null)
                call.resolve(result)
            }
        } catch (_: Exception) {
            // Firebase не настроен в сборке (нет google-services.json) — звонок в закрытом приложении недоступен.
            val result = JSObject()
            result.put("token", null)
            call.resolve(result)
        }
    }
}
