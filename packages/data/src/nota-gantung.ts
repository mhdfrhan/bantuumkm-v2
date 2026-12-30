/**
 * Nota yang sudah dikirim tapi jawabannya belum datang, dipakai kasir di browser. Aplikasi HP punya antreannya sendiri di putus.ts.
 * Dicatat sebelum dikirim dan isinya nggak pernah diubah, jadi dikirim lagi berapa kali pun tetap satu nota.
 */
import type { Hasil, KirimJual, Transaksi } from './tipe';

export type NotaGantung = { isi: KirimJual & { id_kirim: string }; cabang: string; user: string; waktu: string; total: string };
/** `ragu` berarti belum tentu gagal, jadi jangan disuruh catat ulang. */
export type Ditolak = { total: string; pesan: string; ragu: boolean };
export type HasilJual = Hasil<Transaksi & { kembalian: string }>;
export type Simpan = { baca: () => NotaGantung[]; tulis: (n: NotaGantung[]) => boolean };
type Jual = (cabang: string, isi: KirimJual & { id_kirim: string }) => Promise<HasilJual>;

/** Server cuma ingat nomor kirim 60 hari. Yang lebih tua nggak dikirim ulang, karena bisa jadi nota kedua. */
const PALING_LAMA = 45 * 86400000;
/* Jawaban yang nggak memastikan notanya ditolak. Yang keluar akun atau kebanyakan kirim juga belum tentu gagal. */
const BELUM_PASTI = new Set(['jaringan', 'belum_masuk', 'kebanyakan']);
const putus = (): HasilJual => ({ ok: false, galat: { kode: 'jaringan', pesan: '', request_id: '', isian: {} } });
const salah = (kode: string, pesan: string): HasilJual => ({ ok: false, galat: { kode, pesan, request_id: '', isian: {} } });

export function buatNotaGantung(simpan: Simpan, jual: Jual) {
  const jalan = new Map<string, Promise<HasilJual>>();
  const buang = (id: string) => simpan.tulis(simpan.baca().filter((x) => x.isi.id_kirim !== id));
  /** Satu nomor cuma jalan sekali di satu waktu, walau tombolnya ditekan dua kali. */
  function kirim(n: NotaGantung): Promise<HasilJual> {
    const id = n.isi.id_kirim;
    const ada = jalan.get(id);
    if (ada) return ada;
    if (!(Date.now() - Date.parse(n.waktu) < PALING_LAMA)) { buang(id); return Promise.resolve(salah('kelamaan', 'Udah lebih dari 45 hari. Cek dulu di Transaksi, siapa tahu udah kecatat.')); }
    const p = jual(n.cabang, n.isi).catch(putus).then((h) => {
      if (h.ok || !BELUM_PASTI.has(h.galat.kode)) { buang(id); return h; }
      return salah('belum_pasti', 'Belum ada jawaban dari server, jadi belum pasti kecatat. Jangan catat ulang dari awal. Tekan lagi, notanya nggak bakal dobel.');
    }).finally(() => { jalan.delete(id); });
    jalan.set(id, p);
    return p;
  }
  const punya = (user: string, cabang: string) => simpan.baca().filter((x) => x.user === user && x.cabang === cabang);
  return {
    punya,
    /** Nota baru ditahan selama masih ada yang belum jelas, supaya penjualan yang sama nggak dicatat dengan nomor lain. */
    async bayar(n: Omit<NotaGantung, 'waktu'>): Promise<HasilJual> {
      const lama = punya(n.user, n.cabang);
      const sama = lama.find((x) => x.isi.id_kirim === n.isi.id_kirim);
      if (sama) return kirim(sama);
      if (lama.length) return salah('belum_pasti', 'Nota sebelumnya belum jelas kecatat. Tekan Cek lagi dulu di kasir.');
      const baru = { ...n, waktu: new Date().toISOString() };
      if (!simpan.tulis([...simpan.baca(), baru])) return salah('gagal_simpan', 'Penyimpanan browser ini penuh atau dimatiin, jadi notanya belum dikirim.');
      return kirim(baru);
    },
    /** Menanyakan nasib semua yang menggantung. `masuk` berisi nomor kirim yang ternyata sudah jadi nota. */
    async cek(user: string, cabang: string): Promise<{ masuk: string[]; ditolak: Ditolak[]; sisa: number }> {
      const jadi = { masuk: [] as string[], ditolak: [] as Ditolak[], sisa: 0 };
      for (const x of punya(user, cabang)) {
        const h = await kirim(x);
        if (h.ok) jadi.masuk.push(x.isi.id_kirim);
        else if (h.galat.kode === 'belum_pasti') jadi.sisa += 1;
        else jadi.ditolak.push({ total: x.total, pesan: Object.values(h.galat.isian)[0] ?? h.galat.pesan, ragu: h.galat.kode === 'kelamaan' });
      }
      return jadi;
    },
  };
}
