import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckIcon, ChevronRightIcon, EyeIcon, EyeOffIcon } from 'lucide-react-native';
import { alurCabang, cariDigital } from '@bantu/data/alur';
import { hargaBerlaku } from '@bantu/data/harga';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { angkaSaja, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana, Memuat } from '@/ui/daftar';
import { Naik, rupiah, Samping } from '@/ui/gerak';
import { Cari, Formulir, Isian, Ketikan } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, PilihCara, type CaraUang } from '@/komponen/alat';
import { samarkan } from '@/komponen/kerjaan';
import { Halaman } from '@/komponen/kerangka';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JudulBagian, lama, PanelKerja, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const rapiNomor = (n: string) => n.replace(/(\d{4})(?=\d)/g, '$1 ');
const DIPROSES = ['Proses', 'Cek hasil'];

export function Digital({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pesanan');
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'diproses' ? <><Diproses isi={kerja.aktif(isi)} kerja={kerja} /><Beres isi={isi} kerja={kerja} /></> : <Loket isi={kerja.aktif(isi)} kerja={kerja} />)}</Ambil>
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}

/* Loket: nomor, nominal, terima uang. Pembelinya berdiri di depan, jadi cukup tiga ketukan. */
function Loket({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, bisnis, aktif } = useRuang();
  const router = useRouter();
  const { isi: lebar, tepi } = useLayar();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [kelompok, aturKelompok] = useState<string | null>(null);
  const [pilih, aturPilih] = useState<string | null>(null);
  const [nomor, aturNomor] = useState('');
  const [terima, aturTerima] = useState(false);
  if (!katalog.data && !katalog.galat) return <Memuat />;
  const jual = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  if (!jual.length) return <Keadaan gambar="koin" judul="Belum ada yang dijual">Isi dulu pulsa, kuota, atau vouchernya di menu Barang dan layanan.</Keadaan>;
  const harga = (x: Barang) => hargaBerlaku(x, x.satuan[0]!, '1', { bertingkat: aktif('harga_bertingkat') }).harga;
  const jenis = [...new Set(jual.map((b) => b.kelompok ?? 'Lainnya'))];
  const kini = kelompok ?? jenis[0] ?? '';
  const b = jual.find((x) => x.id === pilih);
  const tunggu = isi.filter((k) => !DIPROSES.includes(k.tahap));
  const proses = isi.filter((k) => DIPROSES.includes(k.tahap));
  /* Voucher nggak perlu nomor tujuan, kodenya langsung dikasih. */
  const cara = alurCabang(bisnis, cabang);
  const pakaiNomor = aktif('tujuan') && !(cara.length > 0 && cara.every((a) => a.kunci === 'D2'));
  const token = /token|listrik/i.test(kini);
  const cukup = !pakaiNomor || nomor.length >= 6;
  const lanjut = (x: Barang) => { aturPilih(x.id); if (cukup) aturTerima(true); else ingatkan(token ? 'Isi nomor meterannya dulu, ya.' : 'Isi nomornya dulu, ya.'); };
  const nama = (x: Barang) => (x.nama.toLowerCase().startsWith(`${kini.toLowerCase()} `) ? x.nama.slice(kini.length + 1) : x.nama);
  /* Yang masih diproses ke nomor dan barang yang sama, supaya nggak keisi dua kali. */
  const dobel = !!b && pakaiNomor && proses.some((k) => k.rincian.tujuan === nomor && k.barang[0]?.barang_id === b.id);
  return (
    <>
      {proses.length > 0 && <Tekan skala={0.98} onTekan={() => router.replace('/pesanan?bagian=diproses' as never)} style={{ minHeight: 60, borderRadius: 24, backgroundColor: W.krem, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}><B s={18} style={{ flex: 1 }}>{proses.length} belum dipastiin masuk</B><ChevronRightIcon size={22} color={W.teks} /></Tekan>}
      <Kotak alas="putih" r={28} p={18} gap={18}>
        <Keping label="Jenis" alas="abu" nyala="hijau" tepi={18} opsi={jenis.map((j) => ({ nilai: j, teks: j }))} nilai={kini} onUbah={(j) => { aturKelompok(j); aturPilih(null); }} />
        {pakaiNomor && <View style={{ gap: 7 }}><B>{token ? 'Nomor meteran' : 'Nomor yang diisi'}</B><Ketikan besar alas="abu" jenis="angka" label={token ? 'Nomor meteran' : 'Nomor yang diisi'} rata="left" contoh={token ? '5200 0000 1234' : '0812 0000 0000'} maks={26} nilai={rapiNomor(nomor)} onUbah={(t) => aturNomor(angkaSaja(t).slice(0, 20))} style={{ height: 66, paddingHorizontal: 18 }} /></View>}
        <Samping key={kini}><Petak kolom={Math.max(2, Math.min(5, Math.floor(lebar / 190)))} gap={10}>{jual.filter((x) => (x.kelompok ?? 'Lainnya') === kini).map((x) => { const ya = x.id === pilih; return <Tekan key={x.id} skala={0.95} keadaan={{ selected: ya }} label={`${x.nama}, ${rupiah(Number(harga(x)))}`} onTekan={() => lanjut(x)} luar={{ flex: 1 }} style={{ flex: 1, minHeight: 92, borderRadius: 22, padding: 15, gap: 6, justifyContent: 'space-between', backgroundColor: ya ? W.terang : W.abu }}><B s={19}>{nama(x)}</B><T s={16} angka>{rupiah(Number(harga(x)))}</T></Tekan>; })}</Petak></Samping>
        {b && cukup && !terima && <Tombol u="besar" teks={`Lanjut, ${rupiah(Number(harga(b)))}`} onTekan={() => aturTerima(true)} />}
      </Kotak>
      {tunggu.length > 0 && <View style={{ gap: 10 }}><JudulBagian jumlah={tunggu.length}>Belum dibayar</JudulBagian>{tunggu.map((k) => <Kotak key={k.id} baris alas="putih" r={24} p={12} gap={10} style={{ paddingLeft: 18 }}><Tekan skala={0.98} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} luar={{ flex: 1, minWidth: 0 }}><B numberOfLines={1}>{k.judul}</B><T s={16} w="sekunder">{k.pelanggan}</T></Tekan>{kerja.bisaGerak && <Tombol mati={kerja.sibuk === k.id} teks={sisaBayar(k) ? 'Bayar' : 'Proses'} onTekan={() => (sisaBayar(k) ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Proses' }) : void kerja.majukan(k, 'Proses', 'Tinggal dikirim'))} />}</Kotak>)}</View>}
      <T s={15} w="sekunder" style={{ paddingHorizontal: 8 }}>{bisnis.nama} belum tersambung ke pemasok. Kirimnya masih dari aplikasi pemasokmu.</T>
      <Panel buka={terima && !!b} onBuka={aturTerima} judul={b?.nama ?? ''} ket={b ? rupiah(Number(harga(b))) : undefined}>{b && <TerimaUang b={b} nomor={pakaiNomor ? nomor : ''} harga={harga(b)} dobel={dobel} onBeres={(k) => { aturTerima(false); aturPilih(null); aturNomor(''); kerja.taruh(k); void kerja.majukan(k, 'Proses', 'Uangnya diterima. Sekarang kirim dari aplikasi pemasokmu'); }} />}</Panel>
    </>
  );
}
function TerimaUang({ b, nomor, harga, dobel, onBeres }: { b: Barang; nomor: string; harga: string; dobel: boolean; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const tagih = useTagihan('pesanan', Number(harga), undefined, true);
  return (
    <Formulir<Kerjaan> tombol={`Terima ${rupiah(tagih.tagihan)}`} onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'pesanan', { judul: '', pelanggan: d('pelanggan') || 'Pembeli', total: '', dibayar: String(tagih.tagihan), cara_bayar: cara, barang: [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }], rincian: { tujuan: nomor } })}>
      {(salah) => <>
        {!!nomor && <Kotak alas="krem" r={24} px={20} py={16} gap={4}><T x s={29} angka>{rapiNomor(nomor)}</T><T>Baca ulang ke pembeli. Salah nomor nggak bisa ditarik.</T></Kotak>}
        {dobel && <Catatan alas="peach">Nomor ini masih ada yang diproses dengan isi yang sama. Pastiin dulu biar nggak keisi dua kali.</Catatan>}
        <PilihCara nilai={cara} onUbah={aturCara} />
        <Isian label="Nama pembeli" opsional name="pelanggan" maks={80} salah={salah.pelanggan ?? salah.dibayar ?? salah.barang} />
      </>}
    </Formulir>
  );
}

/* Diproses: uang sudah diterima, isinya belum pasti masuk. */
function Diproses({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const kini = useKini();
  const { isi: lebar } = useLayar();
  const [jawab, aturJawab] = useState<{ k: Kerjaan; hasil: 'berhasil' | 'gagal' } | null>(null);
  const jalan = isi.filter((k) => DIPROSES.includes(k.tahap)).sort((a, b) => (a.dibuat ?? '').localeCompare(b.dibuat ?? ''));
  return (
    <>
      {!jalan.length ? <Keadaan gambar="koin" judul="Nggak ada yang nunggu">Yang udah dibayar tapi belum pasti masuk bakal ada di sini.</Keadaan> : <><JudulBagian jumlah={jalan.length}>Udah masuk belum?</JudulBagian><Petak kolom={Math.max(1, Math.floor(lebar / 340))} gap={12}>{jalan.map((k, n) => <Satu key={k.id} k={k} n={n} kini={kini} kerja={kerja} onJawab={(hasil) => aturJawab({ k, hasil })} />)}</Petak></>}
      <Panel buka={!!jawab} onBuka={() => aturJawab(null)} judul={jawab?.hasil === 'gagal' ? 'Gagal, balikin uangnya' : 'Udah masuk'} ket={jawab ? `${jawab.k.barang[0]?.nama ?? jawab.k.judul}, ${jawab.k.pelanggan}` : undefined}>{jawab && (jawab.hasil === 'gagal' ? <Gagal k={jawab.k} kerja={kerja} onBeres={() => aturJawab(null)} /> : <Berhasil k={jawab.k} kerja={kerja} onBeres={() => aturJawab(null)} />)}</Panel>
    </>
  );
}
/** Dibuka waktu pembelinya bilang belum masuk: nomor referensi pemasoknya jadi bukti. */
function Beres({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const [cari, aturCari] = useState('');
  const semua = isi.filter((k) => k.tahap === 'Selesai' || k.dibatalkan).sort((a, b) => (b.dibuat ?? '').localeCompare(a.dibuat ?? ''));
  if (!semua.length) return null;
  const cocok = cariDigital(semua, cari);
  return <>
    <JudulBagian jumlah={semua.length}>Udah beres</JudulBagian>
    <Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari nama atau referensi" /></Kotak>
    {cocok.length ? <Daftar>{cocok.slice(0, 40).map((k, n) => <Baris key={k.id} n={n} judul={k.barang[0]?.nama ?? k.judul} ket={[k.pelanggan, k.dibuat && kapanKecil(k.dibuat), k.rincian.referensi && `referensi ${k.rincian.referensi}`].filter(Boolean).join(', ')} kanan={k.dibatalkan ? <Lencana nada="penting" teks="Gagal" /> : undefined} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar> : <T w="sekunder">Nggak ada yang cocok.</T>}
  </>;
}
function Satu({ k, n, kini, kerja, onJawab }: { k: Kerjaan; n: number; kini: number; kerja: Kerja; onJawab: (h: 'berhasil' | 'gagal') => void }) {
  const { boleh, aktif } = useRuang();
  const [lihat, aturLihat] = useState(false);
  const nomor = k.rincian.tujuan ?? '';
  const tertunda = k.tahap === 'Cek hasil';
  const mati = kerja.sibuk === k.id;
  /* Kalau nggak ada yang perlu dicatat, sekali tekan langsung selesai. */
  const isian = aktif('referensi') || aktif('kode_digital');
  return (
    <Naik n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={16} gap={13} style={{ flex: 1, justifyContent: 'space-between' }}>
      <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ paddingHorizontal: 4, gap: 4 }}><Kotak baris antara gap={10}><Judul s={21} style={{ flex: 1 }}>{k.barang[0]?.nama ?? k.judul}</Judul><Lencana nada={tertunda ? 'penting' : 'tunggu'} teks={lama(kini - +new Date(k.jejak?.Proses ?? k.dibuat ?? kini))} /></Kotak><T s={16} w="sekunder">{k.pelanggan}, {rupiah(Number(k.total))}{k.dibuat && `, ${kapanKecil(k.dibuat)}`}</T></Tekan>
      {!!nomor && <Kotak baris antara alas="abu" r={18} p={4} style={{ paddingLeft: 16 }}><B s={19} angka style={{ flex: 1 }}>{lihat ? rapiNomor(nomor) : samarkan(nomor)}</B><TombolIkon Ikon={lihat ? EyeOffIcon : EyeIcon} label={lihat ? 'Tutup nomornya' : 'Lihat nomornya'} onTekan={() => aturLihat(!lihat)} /></Kotak>}
      {tertunda && <B s={16}>Jangan dikirim ulang sebelum pasti gagal.</B>}
      {kerja.bisaGerak && <View style={{ gap: 8 }}><Tombol u="besar" Ikon={CheckIcon} mati={mati} teks="Udah masuk" onTekan={() => (isian ? onJawab('berhasil') : void kerja.majukan(k, 'Selesai', `${k.judul} udah masuk`))} /><Kotak baris gap={8}>{!tertunda && <Tombol penuh gaya="kedua" mati={mati} teks="Belum pasti" onTekan={() => void kerja.majukan(k, 'Cek hasil', 'Ditunggu dulu. Jangan kirim ulang, ya')} />}{boleh('kas') && kerja.bisaAtur && <Tombol penuh gaya="abu" mati={mati} teks="Gagal" onTekan={() => onJawab('gagal')} />}</Kotak></View>}
    </Kotak></Naik>
  );
}
function Berhasil({ k, kerja, onBeres }: { k: Kerjaan; kerja: Kerja; onBeres: () => void }) {
  const { aktif } = useRuang();
  return <Formulir<Kerjaan> tombol="Selesai" onBeres={(h) => { onBeres(); kerja.taruh(h); void kerja.majukan(h, 'Selesai', `${k.judul} udah masuk`); }} kirim={(d) => layanan.catatKerjaan(kerja.cabang, k.id, { rincian: { referensi: d('referensi'), kode_digital: d('kode') } })}>{() => <>{aktif('referensi') && <Isian label="Nomor bukti dari pemasok" opsional name="referensi" maks={80} bantu="Berguna kalau pembelinya nanya lagi." />}{aktif('kode_digital') && <Isian label="Berapa kode yang dikirim?" name="kode" jenis="angka" maks={4} awal="1" />}</>}</Formulir>;
}
function Gagal({ k, kerja, onBeres }: { k: Kerjaan; kerja: Kerja; onBeres: () => void }) {
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const dibayar = Number(k.dibayar);
  return <Formulir<Kerjaan> tombol={dibayar ? `Balikin ${rupiah(dibayar)}` : 'Batalin'} onBeres={(h) => { onBeres(); kerja.taruh(h); kabari(dibayar ? 'Uangnya udah dibalikin' : 'Udah dibatalin'); }} kirim={(d) => layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: d('alasan') || 'Gagal dari pemasok', uang_kembali: dibayar > 0 ? cara : null })}>{(salah) => <><Catatan alas="peach">Pastiin di aplikasi pemasok statusnya beneran gagal, bukan tertunda.</Catatan>{dibayar > 0 && <PilihCara label="Dibalikin pakai apa?" nilai={cara} onUbah={aturCara} />}<Isian label="Kenapa gagal?" opsional name="alasan" maks={200} salah={salah.alasan} /></>}</Formulir>;
}
