package id.kasirku.notifbridge

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.util.concurrent.TimeUnit

private const val TAG = "NotifBridge"
private val ONLINE = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

/**
 * Antrian kirim dengan retry eksponensial. WorkManager menyimpan antrian di disk,
 * jadi notifikasi tidak hilang walau HP offline atau aplikasi dimatikan sistem.
 */
class SendWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val body = inputData.getString(KEY_BODY) ?: return@withContext Result.failure()
        val store = SecretStore(applicationContext)
        if (!store.isConfigured()) return@withContext Result.failure()
        if (runAttemptCount >= MAX_ATTEMPTS) return@withContext Result.failure()

        try {
            when (val code = ApiClient.post(store, "/api/webhooks/payment-notif", body)) {
                in 200..299 -> Result.success()
                408, 429, in 500..599 -> Result.retry()
                else -> {
                    // 400/401/403/413: kesalahan permanen (secret salah, jam HP melenceng, paket tidak diizinkan).
                    Log.w(TAG, "Ditolak server (HTTP $code); tidak diulang")
                    Result.failure()
                }
            }
        } catch (e: IOException) {
            Result.retry()
        }
    }

    companion object {
        private const val KEY_BODY = "body"
        private const val MAX_ATTEMPTS = 12

        fun enqueue(ctx: Context, body: String) {
            val req = OneTimeWorkRequestBuilder<SendWorker>()
                .setInputData(workDataOf(KEY_BODY to body))
                .setConstraints(ONLINE)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(ctx).enqueue(req)
        }
    }
}

/** Cadangan heartbeat (minimum interval WorkManager 15 menit). Heartbeat utama ada di PaymentNotificationService. */
class HeartbeatWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val store = SecretStore(applicationContext)
        if (!store.isConfigured()) return@withContext Result.success()
        try {
            ApiClient.post(store, "/api/webhooks/heartbeat", "{}")
        } catch (e: IOException) {
            Log.w(TAG, "Heartbeat gagal: ${e.message}")
        }
        Result.success()
    }

    companion object {
        fun schedule(ctx: Context) {
            val req = PeriodicWorkRequestBuilder<HeartbeatWorker>(15, TimeUnit.MINUTES)
                .setConstraints(ONLINE)
                .build()
            WorkManager.getInstance(ctx)
                .enqueueUniquePeriodicWork("heartbeat", ExistingPeriodicWorkPolicy.UPDATE, req)
        }
    }
}
