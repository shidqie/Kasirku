package id.kasirku.notifbridge

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/** Menyimpan konfigurasi + secret HMAC terenkripsi (kunci di Android Keystore). */
class SecretStore(context: Context) {
    private val prefs = EncryptedSharedPreferences.create(
        context.applicationContext,
        "kasirku_secure_prefs",
        MasterKey.Builder(context.applicationContext)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var baseUrl: String
        get() = prefs.getString("base_url", "") ?: ""
        set(v) = prefs.edit().putString("base_url", v.trim().trimEnd('/')).apply()

    var deviceId: String
        get() = prefs.getString("device_id", "") ?: ""
        set(v) = prefs.edit().putString("device_id", v.trim()).apply()

    var secret: String
        get() = prefs.getString("secret", "") ?: ""
        set(v) = prefs.edit().putString("secret", v.trim()).apply()

    /** Hanya notifikasi dari paket-paket ini yang diteruskan. */
    var allowedPackages: Set<String>
        get() = prefs.getStringSet("packages", emptySet()) ?: emptySet()
        set(v) = prefs.edit().putStringSet("packages", v).apply()

    fun isConfigured(): Boolean =
        baseUrl.startsWith("https://") && deviceId.isNotBlank() && secret.isNotBlank() && allowedPackages.isNotEmpty()
}
