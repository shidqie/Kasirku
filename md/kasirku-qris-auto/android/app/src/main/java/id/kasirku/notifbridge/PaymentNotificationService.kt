package id.kasirku.notifbridge

import android.app.Notification
import android.content.ComponentName
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONObject

class PaymentNotificationService : NotificationListenerService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var heartbeatJob: Job? = null

    override fun onListenerConnected() {
        startHeartbeat()
    }

    override fun onListenerDisconnected() {
        heartbeatJob?.cancel()
        // Minta sistem menyambungkan ulang listener (HP kadang memutusnya sendiri).
        requestRebind(ComponentName(this, PaymentNotificationService::class.java))
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val store = SecretStore(this)
        if (!store.isConfigured()) return
        // Whitelist paket: notifikasi aplikasi lain TIDAK diproses, disimpan, atau dikirim.
        if (sbn.packageName !in store.allowedPackages) return

        val n = sbn.notification
        if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

        val extras = n.extras
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty().take(200)
        val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
            ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty().take(500)
        if (title.isBlank() && text.isBlank()) return

        // Hanya field yang diperlukan server.
        val body = JSONObject()
            .put("package", sbn.packageName)
            .put("title", title)
            .put("text", text)
            .put("postTime", sbn.postTime)
            .put("notifKey", sbn.key.take(300))
            .toString()
        SendWorker.enqueue(applicationContext, body)
    }

    private fun startHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            while (isActive) {
                val store = SecretStore(this@PaymentNotificationService)
                if (store.isConfigured()) {
                    runCatching { ApiClient.post(store, "/api/webhooks/heartbeat", "{}") }
                }
                delay(60_000)
            }
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
