package id.kasirku.notifbridge

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import kotlin.concurrent.thread

/** Layar pengaturan satu kali. UI dibuat lewat kode agar proyek tidak butuh file layout. */
class SetupActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Cegah screenshot/rekaman layar (layar ini memuat secret).
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)

        val store = SecretStore(this)
        fun field(hint: String, value: String, secret: Boolean = false) = EditText(this).apply {
            this.hint = hint
            setText(value)
            if (secret) inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }

        val url = field("URL website, mis. https://kasirku.example.com", store.baseUrl)
        val deviceId = field("Device ID", store.deviceId)
        val secret = field(if (store.secret.isEmpty()) "Secret" else "Secret (tersimpan; isi untuk mengganti)", "", true)
        val packages = field("Paket aplikasi merchant, pisahkan dengan koma", store.allowedPackages.joinToString(","))

        val save = Button(this).apply {
            text = "Simpan"
            setOnClickListener {
                if (!url.text.toString().trim().startsWith("https://")) {
                    Toast.makeText(context, "URL harus diawali https://", Toast.LENGTH_LONG).show()
                    return@setOnClickListener
                }
                store.baseUrl = url.text.toString()
                store.deviceId = deviceId.text.toString()
                if (secret.text.isNotBlank()) store.secret = secret.text.toString()
                store.allowedPackages = packages.text.toString().split(",").map { it.trim() }.filter { it.isNotEmpty() }.toSet()
                secret.setText("")
                HeartbeatWorker.schedule(applicationContext)
                Toast.makeText(context, if (store.isConfigured()) "Tersimpan" else "Tersimpan, tapi belum lengkap", Toast.LENGTH_SHORT).show()
            }
        }
        val test = Button(this).apply {
            text = "Tes koneksi (heartbeat)"
            setOnClickListener {
                thread {
                    val msg = try {
                        "HTTP " + ApiClient.post(store, "/api/webhooks/heartbeat", "{}") + " (200 = berhasil)"
                    } catch (e: Exception) {
                        "Gagal: " + (e.message ?: e.javaClass.simpleName)
                    }
                    runOnUiThread { Toast.makeText(this@SetupActivity, msg, Toast.LENGTH_LONG).show() }
                }
            }
        }
        val access = Button(this).apply {
            text = "1) Beri akses notifikasi"
            setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        }
        val battery = Button(this).apply {
            text = "2) Matikan optimasi baterai untuk aplikasi ini"
            setOnClickListener { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
        }

        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 48, 48, 48)
            addView(TextView(context).apply { text = "Kasirku Notif Bridge"; textSize = 20f })
            listOf(url, deviceId, secret, packages, save, test, access, battery).forEach { addView(it) }
        })
    }
}
