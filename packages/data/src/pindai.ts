/** Pemindai barcode yang dicolok atau lewat Bluetooth bekerja seperti papan ketik yang sangat cepat. Di sini dibedakan dari ketikan orang. */
import type { Barang, Bisnis } from './tipe';

/* Hasil audit 25 Des 2026: cuma usaha yang barangnya dijual dalam kemasan berkode. Buah, kain, dan parfum isi ulang ditimbang, diukur, atau dituang. */
const TANPA_KODE = ['buah', 'kain', 'parfum'];
const POLA_BERKODE = ['retail', 'wholesale', 'repair'];
/** Usaha yang barangnya punya kode di kemasannya. Bengkel dan servis buat suku cadangnya, minuman kemasan buat botol yang sudah jadi. */
export const pakaiKode = ({ pola, subkategori }: Pick<Bisnis, 'pola' | 'subkategori'>) => (POLA_BERKODE.includes(pola) && !TANPA_KODE.includes(subkategori)) || subkategori === 'bottle';

/** Satu kode menunjuk satu satuan, jadi memindai satu pak langsung dapat paknya. */
export function cariKode(barang: Barang[], kode: string): { barang: Barang; satuan: string } | null {
  for (const b of barang) {
    const s = b.arsip ? undefined : b.satuan.find((x) => x.kode === kode);
    if (s) return { barang: b, satuan: s.id };
  }
  return null;
}

/** Jeda paling lama antar huruf, dan rata-ratanya. Orang yang mengetik cepat tetap di atas ini. */
const JEDA = 80, RATA = 40;
/** Kode paling pendek kalau pemindainya menutup dengan Enter, dan kalau tidak menutup dengan apa-apa. */
const PENDEK = 6, TANPA_ENTER = 8;
export const TUNGGU_SELESAI = 120;

export function pembacaKode() {
  let teks = '', awal = 0, akhir = 0;
  const kosong = () => { teks = ''; };
  const cepat = (paling: number) => teks.length >= paling && (akhir - awal) / (teks.length - 1) <= RATA;
  const ambil = (paling: number) => { const hasil = cepat(paling) ? teks : null; kosong(); return hasil; };
  return {
    /** `mulai` berarti ini huruf pertama dari rangkaian baru, `kode` berisi kalau rangkaiannya ternyata pemindai. */
    tekan(kunci: string, waktu: number, berulang = false): { mulai: boolean; kode: string | null } {
      if (kunci === 'Shift') return { mulai: false, kode: null };
      if (berulang || (kunci.length > 1 && kunci !== 'Enter' && kunci !== 'Tab') || kunci === ' ') { kosong(); return { mulai: false, kode: null }; }
      const putus = !teks || waktu - akhir > JEDA;
      if (kunci.length > 1) { if (putus) kosong(); return { mulai: false, kode: putus ? null : ambil(PENDEK) }; }
      if (putus) { teks = ''; awal = waktu; }
      teks += kunci; akhir = waktu;
      return { mulai: putus, kode: null };
    },
    /** Dipanggil begitu sepi sebentar, buat pemindai yang tidak menutup dengan Enter. */
    selesai: () => ambil(TANPA_ENTER),
  };
}
