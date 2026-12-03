package id.kasirku.notifbridge

import java.net.URL
import java.security.SecureRandom
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import javax.net.ssl.HttpsURLConnection

object Signer {
    /** HMAC-SHA256(secret, "$timestamp.$nonce.$body") dalam hex. Harus identik dengan sisi server. */
    fun sign(secret: String, timestamp: String, nonce: String, body: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        return mac.doFinal("$timestamp.$nonce.$body".toByteArray(Charsets.UTF_8)).toHex()
    }
}

fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }

object ApiClient {
    private val random = SecureRandom()

    /**
     * POST JSON bertanda tangan. Timestamp + nonce dibuat BARU di setiap percobaan,
     * jadi percobaan ulang (retry) tidak ditolak sebagai replay.
     * Hanya HTTPS; sertifikat divalidasi oleh sistem (tidak ada TrustManager kustom); redirect tidak diikuti.
     * @return HTTP status code. Melempar IOException jika jaringan gagal.
     */
    fun post(store: SecretStore, path: String, body: String): Int {
        require(store.baseUrl.startsWith("https://")) { "Hanya HTTPS" }
        val timestamp = (System.currentTimeMillis() / 1000).toString()
        val nonce = ByteArray(16).also { random.nextBytes(it) }.toHex() // 32 karakter hex
        val signature = Signer.sign(store.secret, timestamp, nonce, body)

        val conn = URL(store.baseUrl + path).openConnection() as HttpsURLConnection
        try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 10_000
            conn.readTimeout = 15_000
            conn.doOutput = true
            conn.instanceFollowRedirects = false
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            conn.setRequestProperty("X-Device-Id", store.deviceId)
            conn.setRequestProperty("X-Timestamp", timestamp)
            conn.setRequestProperty("X-Nonce", nonce)
            conn.setRequestProperty("X-Signature", signature)
            conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            return conn.responseCode
        } finally {
            conn.disconnect()
        }
    }
}
