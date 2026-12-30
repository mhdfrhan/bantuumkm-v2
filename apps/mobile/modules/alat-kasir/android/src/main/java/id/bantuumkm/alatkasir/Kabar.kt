package id.bantuumkm.alatkasir

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationRequest
import expo.modules.notifications.notifications.model.RemoteNotificationContent
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoHandlingDelegate
import org.json.JSONObject
import java.security.KeyStore
import java.security.SecureRandom
import java.util.Date
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

private const val CARA = "AES/GCM/NoPadding"
private const val PANJANG_NONCE = 12

/** Kunci isi notifikasi HP ini. Yang tersimpan terkunci lagi oleh Android Keystore, jadi nggak bisa dipakai di HP lain. */
object KunciKabar {
  private const val ALIAS = "bantuumkm.kabar"
  private const val ISI = "kunci"

  private fun catatan(c: Context) = c.getSharedPreferences(ALIAS, Context.MODE_PRIVATE)

  private fun pembungkus(): SecretKey {
    val gudang = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (gudang.getKey(ALIAS, null) as? SecretKey)?.let { return it }
    val aturan = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(aturan) }.generateKey()
  }

  /** null kalau belum pernah dibuat atau udah nggak kebaca. */
  fun baca(c: Context): ByteArray? = try {
    catatan(c).getString(ISI, null)?.let { buka(pembungkus(), Base64.decode(it, Base64.NO_WRAP), null) }
  } catch (_: Exception) { null }

  @Synchronized
  fun bacaAtauBuat(c: Context): ByteArray {
    baca(c)?.let { return it }
    val baru = ByteArray(32).also { SecureRandom().nextBytes(it) }
    val sandi = Cipher.getInstance(CARA).apply { init(Cipher.ENCRYPT_MODE, pembungkus()) }
    val isi = sandi.iv + sandi.doFinal(baru)
    check(catatan(c).edit().putString(ISI, Base64.encodeToString(isi, Base64.NO_WRAP)).commit()) { "Kuncinya belum kesimpan" }
    return baru
  }

  fun buka(kunci: SecretKey, isi: ByteArray, ikatan: String?): ByteArray {
    val sandi = Cipher.getInstance(CARA).apply { init(Cipher.DECRYPT_MODE, kunci, GCMParameterSpec(128, isi, 0, PANJANG_NONCE)) }
    ikatan?.let { sandi.updateAAD(it.toByteArray()) }
    return sandi.doFinal(isi, PANJANG_NONCE, isi.size - PANJANG_NONCE)
  }
}

/** Isi kabar datang terkunci lewat Google dan dibuka di sini, juga waktu aplikasinya ditutup. Yang gagal dibuka tetap tampil dengan kalimat umum. */
class KabarService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val m = dibuka(remoteMessage)
    super.onMessageReceived(m)
    tampilkanWaktuTerbuka(m)
  }

  /** Waktu aplikasinya lagi terbuka, expo-notifications mendiamkan kiriman yang cuma berisi data. Nomornya sama, jadi nggak pernah dobel. */
  private fun tampilkanWaktuTerbuka(m: RemoteMessage) {
    if (m.notification != null || m.data["title"].isNullOrEmpty() || !ExpoHandlingDelegate(this).isAppInForeground()) return
    val nomor = m.data["tag"] ?: m.messageId ?: return
    NotificationsService.present(this, Notification(NotificationRequest(nomor, RemoteNotificationContent(m), FirebaseNotificationTrigger(m)), Date(m.sentTime)))
  }

  private fun dibuka(m: RemoteMessage): RemoteMessage {
    val isi = m.data["sealed"] ?: return m
    return try {
      val kunci = KunciKabar.baca(this) ?: return m
      val jelas = JSONObject(String(KunciKabar.buka(SecretKeySpec(kunci, "AES"), Base64.decode(isi, Base64.DEFAULT), m.data["id"])))
      val bawaan = m.toIntent().extras ?: return m
      bawaan.remove("sealed")
      bawaan.putString("title", jelas.getString("t"))
      bawaan.putString("message", jelas.getString("b"))
      RemoteMessage(bawaan)
    } catch (_: Exception) { m }
  }
}
