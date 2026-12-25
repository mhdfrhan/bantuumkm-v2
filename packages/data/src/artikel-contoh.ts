/** Artikel contoh buat versi percobaan. Di mode server nggak dipakai, isinya dari yang ditulis tim. */
import { lamaBaca } from './artikel';
import type { ArtikelLengkap, BagianArtikel } from './tipe-admin';

const teks = (s: string): BagianArtikel[] => s.split('**').flatMap((x, n) => (x ? [{ type: 'text' as const, text: x, ...(n % 2 && { marks: [{ type: 'bold' as const }] }) }] : []));
const p = (s: string): BagianArtikel => ({ type: 'paragraph', content: teks(s) });
const h = (s: string): BagianArtikel => ({ type: 'heading', attrs: { level: 2 }, content: teks(s) });
const daftar = (type: 'bulletList' | 'orderedList', isi: string[]): BagianArtikel => ({ type, content: isi.map((x) => ({ type: 'listItem', content: [p(x)] })) });
const kutip = (s: string): BagianArtikel => ({ type: 'blockquote', content: [p(s)] });

const ISI: [alamat: string, judul: string, ringkas: string, topik: string, terbit: string, isi: BagianArtikel[]][] = [
  ['tutup-kasir-tanpa-pusing', 'Tutup kasir tanpa pusing', 'Lima menit sebelum pulang, uang di laci udah ketahuan pas atau nggaknya.', 'Keuangan', '2026-12-20T03:00:00.000Z', [
    p('Uang di laci kurang sepuluh ribu itu kelihatannya sepele. Tapi kalau tiap hari kejadian dan nggak pernah dicatat, kamu nggak akan tahu bocornya dari mana.'),
    h('Mulai dari uang kembalian'), p('Sebelum buka, hitung dulu uang yang ada di laci. Catat angkanya sebagai **modal awal**. Tanpa ini, hitungan malamnya pasti meleset.'),
    h('Hitung dulu, baru lihat catatan'), p('Pas mau tutup, hitung uangnya tanpa ngintip angka di aplikasi. Kalau dilihat duluan, orang cenderung mencocok-cocokkan.'),
    daftar('orderedList', ['Pisahin uang kertas menurut nilainya.', 'Hitung dari yang paling besar.', 'Tulis jumlahnya, baru bandingin sama catatan.']),
    kutip('Selisih itu bukan buat nyari siapa yang salah. Yang penting ketahuan hari itu juga, selagi semua masih ingat.'),
    h('Kalau tetap beda'), p('Cek dulu yang paling sering kelupaan: uang yang dipakai beli es batu, kembalian yang salah, atau pembeli yang bayar QRIS tapi kecatat tunai.'),
  ]],
  ['stok-sering-selisih', 'Stok sering selisih? Cek tiga hal ini', 'Di catatan masih ada, di rak udah kosong. Biasanya sebabnya cuma ini.', 'Stok', '2026-12-16T03:00:00.000Z', [
    p('Pembeli datang, kamu bilang barangnya ada, eh ternyata raknya kosong. Kejadian kayak gini hampir selalu berawal dari satu dari tiga hal.'),
    h('Barang datang belum dihitung'), p('Barang dari pemasok langsung masuk rak karena lagi ramai. Biasain hitung dulu di depan kurirnya, baru tanda tangan.'),
    h('Yang rusak nggak dicatat'), p('Kemasan sobek, telur pecah, roti kedaluwarsa. Semuanya ngurangin stok walau nggak ada yang beli. Catat begitu ketemu, jangan nunggu nanti.'),
    h('Dipakai sendiri'), p('Ambil mi instan buat makan siang itu wajar. Tapi tetap catat, supaya nggak dikira hilang.'),
    h('Nggak perlu hitung semuanya'), p('Hitung **sepuluh barang yang paling laku** seminggu sekali. Sisanya cukup sebulan sekali.'),
  ]],
  ['harga-grosir-yang-aman', 'Kasih harga grosir tanpa rugi', 'Beli banyak lebih murah itu bagus, asal kamu tahu batas bawahnya.', 'Jualan', '2026-12-11T03:00:00.000Z', [
    p('Pembeli nawar karena beli sekardus. Mau nolak takut lari, mau ngasih takut tekor. Jawabannya ada di harga modal.'),
    h('Tahu modalnya dulu'), p('Modal bukan cuma harga dari pemasok. Tambahin ongkos ambil barang dan plastiknya, baru dibagi jumlah barangnya.'),
    h('Bikin dua atau tiga tingkat'), daftar('bulletList', ['Satuan, harga biasa.', 'Mulai 3, turun sedikit.', 'Satu kardus, harga paling rendah yang masih untung.']),
    p('Tulis tingkatannya di tempat yang gampang dilihat. Pembeli jadi tertarik nambah, dan karyawanmu nggak perlu nanya tiap kali.'),
    kutip('Kalau harganya udah di bawah modal, itu bukan grosir. Itu kamu yang bayarin.'),
  ]],
];
export const ARTIKEL_CONTOH: ArtikelLengkap[] = ISI.map(([alamat, judul, ringkas, topik, terbit, content], n) => {
  const isi: BagianArtikel = { type: 'doc', content };
  return { id: `00000000-0000-4000-8000-0000000000a${n + 1}`, alamat, judul, ringkas, topik, sampul: null, sampul_teks: '', menit: lamaBaca(isi), status: 'terbit', penulis_id: '16', penulis: 'Sinta', terbit, dibuat: terbit, diubah: terbit, versi: 1, terhapus: null, isi };
});
