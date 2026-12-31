import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRightIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react-native';
import { dicekToko } from '@bantu/data/notifikasi';
import { cariModul } from '@bantu/data/peta';
import type { Periode, Ringkasan } from '@bantu/data/tipe';
import { jamKe } from '@bantu/data/waktu';
import { formatHari, formatHariPanjang, formatJam, formatTanggal } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tekan } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { Gambar, type NamaGambar } from '@/ui/gambar';
import { Angka, Lompat, Naik, rupiah } from '@/ui/gerak';
import { Pilihan } from '@/ui/pilihan';
import { Tren } from '@/ui/struk';
import { useLayar, W } from '@/ui/warna';
import { AjakEmail } from '@/komponen/akunku';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { KartuAbsen } from '@/komponen/kartu-absen';
import { useBelum } from '@/komponen/notifikasi';
import { DaftarPermintaan } from '@/komponen/permintaan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { modulBlok, Utama } from './kerja/utama';

const PERIODE = [{ nilai: 'hari', teks: 'Hari ini' }, { nilai: 'minggu', teks: '7 hari' }, { nilai: 'bulan', teks: '30 hari' }] as const;
const LALU: Record<Periode, string> = { hari: 'Kemarin seharian', minggu: '7 hari sebelumnya', bulan: '30 hari sebelumnya' };
const JUDUL: Record<Periode, string> = { hari: 'Paling rame jam berapa?', minggu: 'Hari mana paling laku?', bulan: 'Sebulan ini gimana?' };
const AKSI: Record<string, [string, NamaGambar]> = { kasir: ['Mulai jualan', 'koin'], katalog: ['Tambah jualan', 'label'], stok: ['Cek stok', 'dus'], pembelian: ['Cek belanjaan', 'truk'], pelanggan: ['Cari pelanggan', 'label'], pengeluaran: ['Uang keluar', 'koin'], kas: ['Hitung laci', 'toko'], dapur: ['Lihat dapur', 'kopi'], pekerjaan: ['Terima pesanan', 'baju'], servis: ['Terima servis', 'servis'], jadwal: ['Catat jadwal', 'gunting'], sewa: ['Catat sewa', 'kamera'], pesanan: ['Terima pesanan', 'truk'], produksi: ['Mulai produksi', 'roti'], proyek: ['Lihat proyek', 'laptop'] };
const sapa = () => { const j = jamKe(); return j < 11 ? 'Pagi' : j < 15 ? 'Siang' : j < 18 ? 'Sore' : 'Malam'; };
const hariPendek = new Intl.DateTimeFormat('id-ID', { weekday: 'short' });
const hariPanjang = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
const labelTren = (w: string, p: Periode) => (p === 'hari' ? { label: formatJam(w).slice(0, 2), panjang: `Mulai jam ${formatJam(w)}` } : p === 'minggu' ? { label: formatHari(w), panjang: formatHariPanjang(w) } : { label: formatTanggal(w), panjang: `Mulai ${formatTanggal(w)}` });

export default function Beranda() {
  const { bisnis, cabangId, peran } = useRuang();
  const [periode, aturPeriode] = useState<Periode>('hari');
  const dari = useAmbil(`${bisnis.id}|${cabangId}|${peran}|${periode}`, () => layanan.ringkasan(bisnis.id, cabangId, periode));
  const [akhir, simpanAkhir] = useState<Ringkasan | null>(null);
  if (dari.data && dari.data !== akhir) simpanAkhir(dari.data);
  /* Saat ganti periode, angka lama tetap tampil lalu berjalan ke angka baru. */
  return <Halaman><Ambil dari={{ ...dari, data: dari.data ?? (dari.galat ? null : akhir) }}>{(r) => <Isi r={r} periode={periode} onPeriode={aturPeriode} />}</Ambil></Halaman>;
}
function Isi({ r, periode, onPeriode }: { r: Ringkasan; periode: Periode; onPeriode: (p: Periode) => void }) {
  const { sesi, bisnis, menu, boleh, hak, urusan } = useRuang();
  const { isi: lebar } = useLayar();
  const router = useRouter();
  const pergi = (k: string) => router.replace(`/${k}` as never);
  const tema = temaPola(bisnis.pola, bisnis.subkategori);
  const masuk = r.angka.find((a) => a.kunci === 'masuk');
  const lain = r.angka.filter((a) => a.kunci !== 'masuk');
  const kosong = !!masuk && Number(masuk.nilai) === 0 && Number(masuk.pembanding ?? 0) === 0;
  const aksi = [...new Set([...menu.map((m) => m.modul), 'stok', 'pengeluaran', 'kas', 'katalog', 'pelanggan'])].filter((k) => AKSI[k] && boleh(k)).slice(0, 4);
  const luas = lebar >= 820;
  const aksinya = (k: string) => (k === 'pesanan' && bisnis.pola === 'digital' ? AKSI.kasir! : AKSI[k]!);
  const blok = modulBlok(bisnis.pola);
  const muka = (
    <Naik style={{ backgroundColor: W[tema.alas], borderRadius: 28, padding: luas ? 28 : 20, overflow: 'hidden', minHeight: luas ? 290 : undefined }}>
      <View style={luas ? { position: 'absolute', right: 8, bottom: -14 } : { position: 'absolute', right: 10, top: 2 }}><Lompat n={3}><Gambar nama={tema.gambar} u={luas ? 150 : 84} kecil={!luas} /></Lompat></View>
      <B>{sapa()}, {sesi.pengguna.nama}</B>
      {masuk ? <>
        <T style={{ paddingTop: luas ? 22 : 16 }}>Uang masuk</T>
        <Besar nilai={Number(masuk.nilai)} s={luas ? 58 : 46} />
        <T style={{ maxWidth: '66%', paddingTop: 2 }}>{masuk.pembanding ? <>{LALU[periode]} <B>{rupiah(Number(masuk.pembanding))}</B></> : 'Belum ada data sebelumnya.'}</T>
        <Pilihan tanpaLabel label="Periode" alas="putih" opsi={PERIODE} nilai={periode} onUbah={onPeriode} style={{ marginTop: luas ? 26 : 18, maxWidth: luas ? 340 : undefined }} />
      </> : <T x s={38} style={{ paddingTop: 18, maxWidth: '64%' }}>Semangat kerjanya!</T>}
    </Naik>
  );
  const sebaris = lebar >= 600 && !luas;
  const tombol = (k: string, n: number, melebar = false) => <Naik key={k} n={n + 2} style={{ flex: 1 }}><Tekan skala={0.96} luar={{ flex: 1 }} onTekan={() => pergi(k)} style={{ flex: 1, borderRadius: 28, padding: 16, backgroundColor: n ? W.putih : W.hijau, ...(melebar ? { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 } : { minHeight: luas ? 139 : 124, gap: 8, justifyContent: 'space-between' }) }}><Gambar nama={aksinya(k)[1]} u={melebar ? 48 : 56} /><B s={17} w={n ? 'teks' : 'putih'} style={melebar && { flex: 1 }}>{aksinya(k)[0]}</B>{melebar && <ChevronRightIcon size={22} color={n ? W.sekunder : W.putih} />}</Tekan></Naik>;
  /* Hampir selalu empat. Yang ganjil cuma karena izinnya sedikit: yang utama melebar jadi satu baris pendek, supaya nggak ada ruang kosong. */
  const cepat = aksi.length > 0 && (sebaris || aksi.length % 2 === 0 ? <Petak kolom={sebaris ? aksi.length : 2}>{aksi.map((k, n) => tombol(k, n))}</Petak> : <View style={{ gap: 12 }}>{tombol(aksi[0]!, 0, true)}{aksi.length > 1 && <Petak kolom={2}>{aksi.slice(1).map((k, n) => tombol(k, n + 1))}</Petak>}</View>);
  const belum = useBelum(), perlu = [...dicekToko(belum), ...r.perlu_dicek];
  const dicek = (
    <Kotak alas="putih" r={28} p={8} style={{ paddingTop: 18 }}><Judul s={20} style={{ paddingHorizontal: 14, paddingBottom: 6 }}>Perlu dicek</Judul>
      {perlu.length ? perlu.map((p) => { const I = p.tingkat === 'penting' ? TriangleAlertIcon : InfoIcon; return <Tekan key={p.id} skala={0.985} onTekan={() => pergi(p.tautan)} style={{ minHeight: 64, borderRadius: 22, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 13 }}><Kotak tengah alas={p.tingkat === 'penting' ? 'peach' : 'biru'} r={16} style={{ width: 44, height: 44 }}><I size={21} color={W.teks} /></Kotak><T style={{ flex: 1 }}>{p.teks}</T></Tekan>; }) : <T w="sekunder" style={{ paddingHorizontal: 14, paddingBottom: 14 }}>Aman, nggak ada yang nunggu kamu.</T>}
    </Kotak>
  );
  const angkanya = lain.length > 0 && <Kotak alas="putih" r={28} p={8}>{lain.map((a) => <Tekan key={a.kunci} skala={0.985} onTekan={() => pergi(a.tautan)} style={{ minHeight: 64, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Kotak baris lipat isi style={{ columnGap: 12, justifyContent: 'space-between' }}><T>{a.label}</T><T x s={22} angka><Angka nilai={Number(a.nilai)} format={a.satuan === 'rupiah' ? rupiah : String} /></T></Kotak><ChevronRightIcon size={20} color={W.sekunder} /></Tekan>)}</Kotak>;
  const tren = !kosong && r.tren.length > 0 && <Kartu n={3}><Tren key={periode} t={luas ? 220 : 170} judul={JUDUL[periode]} titik={r.tren.map((t) => ({ ...labelTren(t.tanggal, periode), nilai: Number(t.nilai) }))} /></Kartu>;
  return (
    <>
      {!urusan.length && !!hak('absensi') && <KartuAbsen />}
      <DuaKolom kiri={muka} kanan={cepat} />
      <DaftarPermintaan />
      <AjakEmail />
      {blok && !!hak(blok) && <Utama />}
      {kosong && <LangkahAwal />}
      {tren ? <DuaKolom kiri={tren} kanan={<>{angkanya}{dicek}</>} /> : <>{angkanya}{dicek}</>}
      {urusan.length > 0 && <KabarTim />}
      <T s={15} w="sekunder" style={{ paddingHorizontal: 8 }}>{contoh ? 'Masih uji coba. Semua catatanmu cuma tersimpan di HP ini. ' : ''}Diperbarui {formatJam(r.diperbarui)}.</T>
    </>
  );
}
/** Kabar dari tim BantuUMKM. Cuma muncul buat pemilik. */
function KabarTim() {
  const { bisnis } = useRuang();
  const { data } = useAmbil('kabar-tim', () => layanan.kabarTim(bisnis.id));
  return data?.map((k) => <Kotak key={k.id} alas={k.nada === 'penting' ? 'peach' : 'biru'} r={26} px={20} py={16}><B s={18}>{k.judul}</B><T>{k.isi}</T></Kotak>);
}
function LangkahAwal() {
  const { menu, boleh, cabang } = useRuang();
  const { isi } = useLayar();
  const router = useRouter();
  /* Cuma buat usaha yang memang baru. Toko lama yang lagi sepi sehari dua hari nggak disuruh mulai lagi. */
  const jualan = useAmbil(`awal-jual|${cabang}`, () => layanan.transaksi(cabang));
  const barang = useAmbil(`awal-barang|${cabang}`, () => layanan.barang(cabang, ''));
  const kerja = menu.find((m) => !m.bagian && m.modul !== 'ringkasan' && m.modul !== 'katalog' && boleh(m.modul));
  const langkah = [boleh('katalog') && !barang.data?.isi.length && { k: 'katalog', judul: 'Isi yang kamu jual', ket: 'Mulai dari tiga yang paling laku aja.' }, kerja && { k: kerja.modul, judul: `Coba menu ${kerja.label}`, ket: cariModul(kerja.modul)!.guna }, boleh('karyawan') && { k: 'karyawan', judul: 'Ajak karyawanmu', ket: 'Kamu yang nentuin mereka boleh lihat apa.' }].filter((x) => !!x);
  if (!jualan.data || jualan.data.isi.length || (!barang.data && !barang.galat) || !langkah.length) return null;
  return <Kartu n={3} judul="Mulai dari sini, yuk"><Petak kolom={isi >= 820 ? langkah.length : 1} gap={10}>{langkah.map((l, n) => <Tekan key={l.k} skala={0.97} luar={{ flex: 1 }} onTekan={() => router.replace(`/${l.k}` as never)} style={{ flex: 1, borderRadius: 24, backgroundColor: W.abu, padding: 18, flexDirection: 'row', gap: 14 }}><Kotak tengah alas="hijau" r={20} style={{ width: 40, height: 40 }}><T x w="putih">{n + 1}</T></Kotak><Kotak isi><B s={18}>{l.judul}</B><T s={16} w="sekunder">{l.ket}</T></Kotak></Tekan>)}</Petak></Kartu>;
}
