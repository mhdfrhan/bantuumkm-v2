package id.bantuumkm.alatkasir

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.SearchEvent
import android.view.Window

/**
 * Pemindai barcode yang dicolok atau lewat Bluetooth bekerja seperti papan ketik yang sangat cepat.
 * Tombolnya ditahan sebentar: kalau ternyata pemindai, kodenya dikirim ke layar kasir dan kolom yang kebetulan aktif nggak ikut keisi.
 * Kalau ternyata orang yang mengetik, semuanya diteruskan utuh. Cuma nyala waktu layar kasir kebuka. Angkanya sama dengan packages/data/src/pindai.ts.
 */
class PembacaAlat(private val onKode: (String) -> Unit) {
  var nyala = false
    set(nilai) { field = nilai; if (!nilai) teruskan() }
  private val jam = Handler(Looper.getMainLooper())
  private val ditahan = ArrayList<KeyEvent>()
  private val teks = StringBuilder()
  private var awal = 0L
  private var akhir = 0L
  private var telan = 0
  private var tujuan: Window.Callback? = null
  private val sepi = Runnable { if (cepat(TANPA_ENTER)) ambil() else teruskan() }

  fun pasang(layar: Activity) {
    val asli = layar.window?.callback ?: return
    if (asli !is Penyadap) layar.window.callback = Penyadap(asli)
  }

  private fun cepat(paling: Int) = teks.length >= paling && (akhir - awal) / (teks.length - 1) <= RATA
  private fun kosong() { jam.removeCallbacks(sepi); ditahan.clear(); teks.setLength(0) }
  private fun ambil() { val kode = teks.toString(); kosong(); onKode(kode) }
  private fun teruskan() {
    val semua = ditahan.toList()
    kosong()
    semua.forEach { tujuan?.dispatchKeyEvent(it) }
  }

  /** true berarti tombolnya ditahan dulu atau sudah habis dipakai. */
  private fun tekan(e: KeyEvent): Boolean {
    if (!nyala || e.device?.isVirtual != false) return false
    if (e.action == KeyEvent.ACTION_UP) {
      if (e.keyCode == telan) { telan = 0; return true }
      if (ditahan.none { it.keyCode == e.keyCode }) return false
      ditahan.add(KeyEvent(e)); return true
    }
    if (e.action != KeyEvent.ACTION_DOWN) return false
    val putus = teks.isEmpty() || e.eventTime - akhir > JEDA
    if (e.keyCode in TUTUP) {
      if (!putus && cepat(PENDEK)) { telan = e.keyCode; ambil(); return true }
      teruskan(); return false
    }
    if (e.keyCode == KeyEvent.KEYCODE_SHIFT_LEFT || e.keyCode == KeyEvent.KEYCODE_SHIFT_RIGHT) {
      if (putus) { teruskan(); return false }
      ditahan.add(KeyEvent(e)); return true
    }
    val huruf = e.unicodeChar
    if (huruf !in 33..126 || e.repeatCount > 0 || e.isCtrlPressed || e.isAltPressed || e.isMetaPressed) { teruskan(); return false }
    if (putus) { teruskan(); awal = e.eventTime }
    if (teks.length >= PALING_PANJANG) { teruskan(); return false }
    teks.append(huruf.toChar()); akhir = e.eventTime; ditahan.add(KeyEvent(e))
    jam.removeCallbacks(sepi); jam.postDelayed(sepi, TUNGGU)
    return true
  }

  private inner class Penyadap(private val asli: Window.Callback) : Window.Callback by asli {
    override fun dispatchKeyEvent(event: KeyEvent): Boolean { tujuan = asli; return tekan(event) || asli.dispatchKeyEvent(event) }
    override fun onSearchRequested(searchEvent: SearchEvent?): Boolean = asli.onSearchRequested(searchEvent)
    override fun onPointerCaptureChanged(hasCapture: Boolean) = asli.onPointerCaptureChanged(hasCapture)
    override fun onProvideKeyboardShortcuts(data: MutableList<android.view.KeyboardShortcutGroup>?, menu: android.view.Menu?, deviceId: Int) = asli.onProvideKeyboardShortcuts(data, menu, deviceId)
  }

  private companion object {
    const val JEDA = 80L
    const val RATA = 40L
    const val PENDEK = 6
    const val TANPA_ENTER = 8
    const val TUNGGU = 120L
    const val PALING_PANJANG = 80
    val TUTUP = setOf(KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER, KeyEvent.KEYCODE_TAB)
  }
}
