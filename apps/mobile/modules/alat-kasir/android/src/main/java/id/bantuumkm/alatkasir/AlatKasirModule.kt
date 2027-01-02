package id.bantuumkm.alatkasir

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.math.max
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout

private class PrinterGagal(sebab: String) : CodedException("PRINTER", sebab, null)
private class FotoGagal(sebab: String) : CodedException("FOTO", sebab, null)

/** Bluetooth biasa (SPP) buat printer struk, dan mengecilkan foto absen. Nggak ada data yang keluar dari HP lewat sini selain ke printer yang dipilih. */
class AlatKasirModule : Module() {
  private val giliran = Mutex()
  private val pemindai = PembacaAlat { kode -> sendEvent("onKode", mapOf("kode" to kode)) }
  private val context: Context get() = requireNotNull(appContext.reactContext)
  private val adapter: BluetoothAdapter? get() = (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

  private fun diizinkan() = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
    context.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED

  override fun definition() = ModuleDefinition {
    Name("AlatKasir")
    Events("onKode")

    /** Pemindai yang dicolok atau lewat Bluetooth. Dinyalain layar kasir, dimatiin begitu layarnya ditinggal. */
    Function("pindai") { nyala: Boolean ->
      appContext.currentActivity?.let { layar -> layar.runOnUiThread { pemindai.pasang(layar); pemindai.nyala = nyala } }
      Unit
    }
    OnActivityEntersForeground { appContext.currentActivity?.let(pemindai::pasang) }

    AsyncFunction("siap") {
      val a = adapter
      when {
        a == null -> "tidak_ada"
        !diizinkan() -> "izin"
        !a.isEnabled -> "mati"
        else -> "siap"
      }
    }

    /** Kunci buat membuka isi notifikasi. Dibuat sekali di HP ini, dan cuma dikirim ke server kami. */
    AsyncFunction("kunciKabar") { Base64.encodeToString(KunciKabar.bacaAtauBuat(context), Base64.NO_WRAP) }

    /** Yang udah disambungin di pengaturan Bluetooth HP. Headset, HP lain, dan jam tangan nggak ikut ditampilkan. */
    AsyncFunction("daftar") {
      if (!diizinkan()) throw PrinterGagal("Izin Bluetooth belum ada")
      terpasang().map { mapOf("id" to it.first, "nama" to it.second) }
    }

    AsyncFunction("cetak") Coroutine { id: String, isi: ByteArray ->
      if (!diizinkan()) throw PrinterGagal("Izin Bluetooth belum ada")
      if (isi.isEmpty() || isi.size > PALING_BESAR) throw PrinterGagal("Isi struknya nggak wajar")
      giliran.withLock { cetak(id, isi) }
    }

    AsyncFunction("kecilkan") Coroutine { berkas: String, maks: Int ->
      withContext(Dispatchers.IO) { kecilkan(berkas, maks) }
    }

    /** Logo dari galeri: dimuat utuh dalam 400x400 di atas putih, tanpa keterangan foto aslinya. */
    AsyncFunction("logo") Coroutine { isi: ByteArray, maks: Int ->
      withContext(Dispatchers.Default) { keJpeg(pas(baca(isi, 400), 400, 400, false), maks) }
    }

    /** Foto toko dari galeri: sisi panjangnya paling besar `sisi`, ditegakkan dulu, dan keterangan fotonya (tempat, jam, HP) nggak ikut. */
    AsyncFunction("foto") Coroutine { isi: ByteArray, sisi: Int, maks: Int ->
      withContext(Dispatchers.Default) {
        if (sisi !in 100..1600) throw FotoGagal("Ukurannya nggak wajar")
        val asli = baca(isi, sisi)
        val putar = putaran(ExifInterface(ByteArrayInputStream(isi)))
        val tegak = if (putar == 0f) asli else Bitmap.createBitmap(asli, 0, 0, asli.width, asli.height, Matrix().apply { postRotate(putar) }, true)
        val kecil = min(sisi, max(tegak.width, tegak.height))
        keJpeg(pas(tegak, kecil, kecil, false), maks)
      }
    }

    /** Satu bita tiap titik, 0 hitam sampai 255 putih. Diubah jadi titik cetak di packages/data/src/cetak.ts. */
    AsyncFunction("abu") Coroutine { jpeg: String, lebar: Int, tinggi: Int ->
      withContext(Dispatchers.Default) {
        if (lebar !in 8..576 || tinggi !in 8..400) throw FotoGagal("Ukurannya nggak wajar")
        val g = pas(baca(Base64.decode(jpeg, Base64.DEFAULT), lebar), lebar, tinggi, true)
        val titik = IntArray(lebar * tinggi)
        g.getPixels(titik, 0, lebar, 0, 0, lebar, tinggi)
        ByteArray(titik.size) { i -> val p = titik[i]; ((Color.red(p) * 299 + Color.green(p) * 587 + Color.blue(p) * 114) / 1000).toByte() }
      }
    }

    /** Cuma perlu di iPhone. Di Android cadangannya udah dimatikan lewat allowBackup. */
    Function("jagaDariCadangan") { _: String -> true }
  }

  @SuppressLint("MissingPermission")
  private fun terpasang(): List<Pair<String, String>> = adapter?.bondedDevices.orEmpty()
    .filter { it.bluetoothClass?.majorDeviceClass !in BUKAN_PRINTER }
    .map { it.address to (it.name ?: it.address) }
    .sortedBy { it.second.lowercase() }

  @SuppressLint("MissingPermission")
  private suspend fun cetak(id: String, isi: ByteArray) = withContext(Dispatchers.IO) {
    val alat = adapter?.bondedDevices?.firstOrNull { it.address == id } ?: throw PrinterGagal("Printernya belum disambungin di HP ini")
    var soket: BluetoothSocket? = null
    try {
      soket = sambung { alat.createRfcommSocketToServiceRecord(SPP) } ?: sambung { alat.createInsecureRfcommSocketToServiceRecord(SPP) }
        ?: throw PrinterGagal("Printernya nggak nyahut")
      val keluar = soket.outputStream
      /* Memori printer murah kecil, jadi dikirim sedikit-sedikit. */
      coroutineScope {
        val kerja = async(Dispatchers.IO) {
          for (awal in isi.indices step POTONG) {
            keluar.write(isi, awal, min(POTONG, isi.size - awal))
            keluar.flush()
            delay(JEDA)
          }
        }
        try { withTimeout(BATAS_KIRIM) { kerja.await() } } catch (e: TimeoutCancellationException) { runCatching { soket.close() }; throw PrinterGagal("Printernya berhenti di tengah") }
      }
      /* Kalau langsung diputus, baris terakhirnya sering nggak ikut kecetak. */
      delay(600)
    } catch (e: IOException) {
      throw PrinterGagal("Sambungan ke printernya putus")
    } finally {
      runCatching { soket?.close() }
    }
    Unit
  }

  /** connect() nggak punya batas waktu sendiri. Menutup soketnya dari luar satu-satunya cara buat menghentikannya. */
  @SuppressLint("MissingPermission")
  private suspend fun sambung(buat: () -> BluetoothSocket): BluetoothSocket? {
    val s = try { buat() } catch (e: IOException) { return null }
    return coroutineScope {
      val penjaga = async(Dispatchers.Default) { delay(BATAS_SAMBUNG); runCatching { s.close() } }
      try { s.connect(); s } catch (e: IOException) { runCatching { s.close() }; null } finally { penjaga.cancel() }
    }
  }

  private fun kecilkan(alamat: String, maks: Int): String {
    val berkas = File(requireNotNull(Uri.parse(alamat).path) { "Alamat fotonya kosong" }).canonicalFile
    if (!berkas.path.startsWith(context.cacheDir.canonicalPath + File.separator)) throw FotoGagal("Fotonya bukan dari kamera aplikasi")
    try {
      val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(berkas.path, ukuran)
      if (ukuran.outWidth <= 0 || ukuran.outHeight <= 0) throw FotoGagal("Fotonya nggak kebaca")
      val asli = BitmapFactory.decodeFile(berkas.path, BitmapFactory.Options().apply { inSampleSize = max(1, min(ukuran.outWidth, ukuran.outHeight) / 720) }) ?: throw FotoGagal("Fotonya nggak kebaca")
      val putar = putaran(ExifInterface(berkas.path))
      val tegak = if (putar == 0f) asli else Bitmap.createBitmap(asli, 0, 0, asli.width, asli.height, Matrix().apply { postRotate(putar) }, true)
      /* Bagian tengah, 3 banding 4. Sama persis dengan yang kelihatan di layar. */
      val w = min(tegak.width, tegak.height * 3 / 4)
      val h = w * 4 / 3
      val tengah = Bitmap.createBitmap(tegak, (tegak.width - w) / 2, (tegak.height - h) / 2, w, h)
      val kecil = Bitmap.createScaledBitmap(tengah, 360, 480, true)
      return keJpeg(kecil, maks)
    } finally {
      berkas.delete()
    }
  }

  private fun putaran(e: ExifInterface): Float = when (e.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
    ExifInterface.ORIENTATION_ROTATE_90 -> 90f
    ExifInterface.ORIENTATION_ROTATE_180 -> 180f
    ExifInterface.ORIENTATION_ROTATE_270 -> 270f
    else -> 0f
  }

  private fun keJpeg(gambar: Bitmap, maks: Int): String {
    var mutu = 80
    while (mutu >= 20) {
      val tampung = ByteArrayOutputStream()
      gambar.compress(Bitmap.CompressFormat.JPEG, mutu, tampung)
      val teks = Base64.encodeToString(tampung.toByteArray(), Base64.NO_WRAP)
      if (teks.length <= maks) return teks
      mutu -= 12
    }
    throw FotoGagal("Fotonya kebesaran")
  }

  /** Ukurannya dilihat dulu, supaya gambar raksasa nggak menghabiskan memori HP. */
  private fun baca(isi: ByteArray, sisi: Int): Bitmap {
    val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(isi, 0, isi.size, ukuran)
    if (ukuran.outWidth <= 0 || ukuran.outHeight <= 0) throw FotoGagal("Gambarnya nggak kebaca")
    return BitmapFactory.decodeByteArray(isi, 0, isi.size, BitmapFactory.Options().apply { inSampleSize = max(1, max(ukuran.outWidth, ukuran.outHeight) / (sisi * 2)) }) ?: throw FotoGagal("Gambarnya nggak kebaca")
  }

  /** `penuh` menambah putih di pinggirnya sampai ukurannya persis. Tanpa itu, ukurannya ikut bentuk gambarnya. */
  private fun pas(asli: Bitmap, lebar: Int, tinggi: Int, penuh: Boolean): Bitmap {
    val kali = min(lebar.toFloat() / asli.width, tinggi.toFloat() / asli.height)
    val w = (asli.width * kali).toInt().coerceIn(1, lebar)
    val h = (asli.height * kali).toInt().coerceIn(1, tinggi)
    val jadi = Bitmap.createBitmap(if (penuh) lebar else w, if (penuh) tinggi else h, Bitmap.Config.ARGB_8888)
    val kiri = (jadi.width - w) / 2f
    Canvas(jadi).apply { drawColor(Color.WHITE); drawBitmap(asli, null, RectF(kiri, 0f, kiri + w, h.toFloat()), Paint(Paint.FILTER_BITMAP_FLAG)) }
    return jadi
  }

  private companion object {
    val SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    val BUKAN_PRINTER = setOf(BluetoothClass.Device.Major.PHONE, BluetoothClass.Device.Major.AUDIO_VIDEO, BluetoothClass.Device.Major.COMPUTER, BluetoothClass.Device.Major.WEARABLE, BluetoothClass.Device.Major.HEALTH, BluetoothClass.Device.Major.TOY)
    const val POTONG = 512
    const val JEDA = 25L
    const val BATAS_SAMBUNG = 10_000L
    const val BATAS_KIRIM = 20_000L
    const val PALING_BESAR = 200_000
  }
}
