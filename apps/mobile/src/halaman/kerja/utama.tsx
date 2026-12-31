import { berpaket } from '@bantu/data/alur';
import { areaCabang, bisaBuka, denahMeja, nomorMeja, semuaMeja } from '@bantu/data/meja';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { angkaBiasa } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import type { Kerjaan } from '@bantu/data/tipe';
import { awalHari } from '@bantu/data/waktu';
import { formatJam, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Memuat } from '@/ui/daftar';
import { Batang, Naik, rupiah } from '@/ui/gerak';
import { useLayar, W, type Warna } from '@/ui/warna';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { JAM, lama, sisaBayar, useKerja, useKini } from './dasar';
import { jatuhTempo } from './grosir';
import { rakKerja } from './pengerjaan';
import { bisaBikin } from './produksi';
import { terminKini } from './proyek';
import { Plat } from './servis';

const HARI = 24 * JAM;
type Isi = { semua: Kerjaan[]; jalan: Kerjaan[]; kini: number };
/** Blok utama beranda. Tiap usaha membuka hal yang paling dulu ditanya pemiliknya. */
const BLOK: Record<string, [string, (p: Isi) => ReactNode]> = {
  fnb: ['dapur', Meja], work: ['pekerjaan', Cucian], booking: ['jadwal', Janji], repair: ['servis', Bengkel], rental: ['sewa', KeluarMasuk],
  wholesale: ['pesanan', Umur], production: ['produksi', Bahan], project: ['proyek', Tenggat], digital: ['pesanan', Diproses],
};
export const modulBlok = (pola: string) => BLOK[pola]?.[0] ?? null;

export function Utama() {
  const { bisnis, cabangId, cabang } = useRuang();
  const [modul, Blok] = BLOK[bisnis.pola]!;
  const kerja = useKerja(modul);
  const kini = useKini();
  if (!kerja.dari.data) return kerja.dari.galat ? null : <Memuat baris={2} />;
  const semua = kerja.dari.data.isi.filter((k) => !k.dibatalkan);
  return (
    <Naik n={2}><Kotak alas={temaPola(bisnis.pola, bisnis.subkategori).alas} r={28} p={20} gap={18}>
      <Blok semua={semua} jalan={kerja.aktif(semua)} kini={kini} />
      {!cabangId && bisnis.cabang.length > 1 && <T s={16}>Ini di {bisnis.cabang.find((c) => c.id === cabang)?.nama}.</T>}
    </Kotak></Naik>
  );
}
/** Angka panjang dikecilkan mengikuti lebar layar, jadi miliaran pun tetap utuh. */
const Kepala = ({ angka, children }: { angka: ReactNode; children: ReactNode }) => { const { lebar } = useLayar(); const s = typeof angka === 'string' ? Math.min(46, Math.floor((lebar - 84) / (angka.length * 0.6))) : 46; return <View><T x s={s} angka numberOfLines={1} adjustsFontSizeToFit style={{ lineHeight: Math.round(s * 1.3) }}>{angka}</T><T s={18}>{children}</T></View>; };
function Pergi({ ke }: { ke: [teks: string, alamat: string][] }) {
  const router = useRouter();
  return <Kotak baris lipat gap={8}>{ke.map(([teks, alamat]) => <Tombol key={alamat} gaya="putih" teks={teks} luar={{ flexGrow: 1 }} onTekan={() => router.replace(alamat as never)} />)}</Kotak>;
}
/** Beberapa angka berdampingan. Cukup angka dan satu dua kata, jadi kebaca sekilas. */
const Angkanya = ({ isi }: { isi: [teks: string, nilai: ReactNode, alas?: Warna][] }) => {
  const { lebar } = useLayar();
  /* Uang yang panjang nggak muat di sepertiga layar HP, jadi disusun ke bawah. */
  if (lebar < 360 || (lebar < 480 && isi.some((x) => typeof x[1] === 'string'))) return <View style={{ gap: 8 }}>{isi.map(([teks, nilai, alas = 'putih']) => <Kotak key={teks} baris antara gap={12} alas={alas} r={18} px={16} style={{ minHeight: 52 }}><T style={{ flex: 1 }}>{teks}</T><T x s={20} angka>{nilai}</T></Kotak>)}</View>;
  return <Kotak baris gap={8} style={{ alignItems: 'stretch' }}>{isi.map(([teks, nilai, alas = 'putih']) => <Kotak key={teks} isi alas={alas} r={20} p={13} gap={2}><T x s={26} angka numberOfLines={1} adjustsFontSizeToFit>{nilai}</T><T s={15} maxFontSizeMultiplier={1.1} style={{ marginRight: -6 }}>{teks}</T></Kotak>)}</Kotak>;
};
const Deret = ({ isi, kosong }: { isi: { id: string; judul: ReactNode; kanan: ReactNode; awas?: boolean }[]; kosong: string }) => <Kotak alas="putih" r={22} px={16} py={8}>{isi.length ? isi.map((x) => <Kotak key={x.id} baris antara gap={12} style={{ minHeight: 42 }}><T numberOfLines={1} style={{ flex: 1 }}>{x.judul}</T><B w={x.awas ? 'bahaya' : 'teks'} angka>{x.kanan}</B></Kotak>) : <T w="sekunder" style={{ paddingVertical: 8 }}>{kosong}</T>}</Kotak>;

function Meja({ jalan }: Isi) {
  const { bisnis, cabang, aktif, hak, boleh } = useRuang();
  const siap = jalan.filter((k) => k.tahap === 'Siap disajikan').length;
  const bayar = jalan.filter((k) => k.tahap === 'Serahkan').reduce((a, k) => a + sisaBayar(k), 0);
  const isi = new Set(jalan.flatMap((k) => nomorMeja(k) || []));
  const meja = aktif('meja');
  return <>
    <Kepala angka={meja ? `${isi.size} dari ${semuaMeja(denahMeja(areaCabang(bisnis, cabang), isi)).length}` : jalan.length}>{meja ? 'meja keisi' : 'pesanan jalan'}</Kepala>
    <Angkanya isi={[['Siap diantar', siap, siap ? 'terang' : 'putih'], ['Lagi dibikin', jalan.filter((k) => ['Catat pesanan', 'Konfirmasi', 'Siapkan'].includes(k.tahap)).length], ...(boleh('kas') ? [['Tinggal bayar', rupiah(bayar)] as [string, string]] : [])]} />
    <Pergi ke={[...(bisaBuka(bisnis.pola, 'kasir', hak) ? [[meja ? 'Lihat meja' : 'Catat pesanan', '/kasir'] as [string, string]] : []), ['Lihat dapur', '/dapur']]} />
  </>;
}
function Cucian({ jalan, kini }: Isi) {
  const { bisnis } = useRuang();
  const langkah = khas(bisnis.subkategori).langkah;
  const belum = jalan.filter((k) => k.tahap !== 'Siap diambil');
  const hariIni = belum.filter((k) => k.tenggat && +new Date(k.tenggat) < awalHari(kini, 1));
  const telat = hariIni.filter((k) => +new Date(k.tenggat!) < kini).length;
  const rak = [...['Antre', ...langkah, 'Cek akhir'].map((r) => [r, belum.filter((k) => rakKerja(k, langkah) === r).length] as const), ['Siap diambil', jalan.length - belum.length] as const].filter((r) => r[1]);
  const puncak = Math.max(...rak.map((r) => r[1]), 1);
  return <>
    <Kepala angka={hariIni.length}>harus selesai hari ini{telat ? <>, <B w="bahaya">{telat} telat</B></> : ''}</Kepala>
    {rak.length > 0 && <Kotak alas="putih" r={22} p={16} gap={11}>{rak.map(([r, n]) => <Kotak key={r} baris gap={12}><T s={16} maxFontSizeMultiplier={1.1} style={{ width: 104 }} numberOfLines={1}>{r}</T><View style={{ flex: 1 }}><Batang t={14} bagian={n / puncak} warna={r === 'Siap diambil' ? 'terang' : 'hijau'} /></View><B angka rata="right" style={{ minWidth: 26 }}>{n}</B></Kotak>)}</Kotak>}
    <Pergi ke={[['Lihat proses', '/pekerjaan?bagian=proses'], ['Siap diambil', '/pekerjaan?bagian=siap-diambil']]} />
  </>;
}
function Janji({ semua, kini }: Isi) {
  const hari = semua.filter((k) => !k.kelas_id && k.mulai && +new Date(k.mulai) >= awalHari(kini) && +new Date(k.mulai) < awalHari(kini, 1)).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  const nanti = hari.filter((k) => k.tahap !== 'Selesai' && (k.tahap !== 'Hadir' || berpaket(k)));
  const berikut = nanti.find((k) => +new Date(k.mulai!) >= kini) ?? nanti[0];
  return <>
    {berikut ? <Kepala angka={formatJam(berikut.mulai!)}>berikutnya {berikut.pelanggan}, {berikut.judul}</Kepala> : <Kepala angka="Kosong">nggak ada janji lagi hari ini</Kepala>}
    <Angkanya isi={[['Masih nunggu', nanti.length], ['Lagi dilayani', hari.filter((k) => k.tahap === 'Hadir' && !berpaket(k)).length], ['Udah beres', hari.filter((k) => k.tahap === 'Selesai').length]]} />
    <Pergi ke={[['Lihat antrean', '/jadwal?bagian=antrean'], ['Lihat jadwal', '/jadwal']]} />
  </>;
}
function Bengkel({ jalan }: Isi) {
  const nunggu = jalan.filter((k) => k.tahap === 'Ajukan biaya');
  return <>
    <Kepala angka={jalan.length}>masih ada di tempatmu</Kepala>
    <Angkanya isi={[['Perlu dicek', jalan.filter((k) => ['Terima', 'Periksa'].includes(k.tahap)).length], ['Nunggu jawaban', nunggu.length, nunggu.length ? 'peach' : 'putih'], ['Dikerjain', jalan.filter((k) => ['Disetujui', 'Perbaiki', 'Uji'].includes(k.tahap)).length]]} />
    {nunggu.length > 0 && <View style={{ gap: 8 }}><B>Perlu dihubungi</B><Kotak baris lipat gap={8}>{nunggu.slice(0, 6).map((k) => <Plat key={k.id} k={k} />)}</Kotak></View>}
    <Pergi ke={[['Lihat servis', '/servis']]} />
  </>;
}
function KeluarMasuk({ jalan, kini }: Isi) {
  const besok = awalHari(kini, 1);
  const keluar = jalan.filter((k) => ['Cek ketersediaan', 'Reservasi', 'Serah keluar'].includes(k.tahap) && k.mulai && +new Date(k.mulai) < besok);
  const balik = jalan.filter((k) => ['Dipakai', 'Dikembalikan'].includes(k.tahap) && k.tenggat && +new Date(k.tenggat) < besok).sort((a, b) => a.tenggat!.localeCompare(b.tenggat!));
  const telat = balik.filter((k) => +new Date(k.tenggat!) < kini);
  return <>
    <Kepala angka={keluar.length + balik.length}>urusan sewa hari ini</Kepala>
    <Angkanya isi={[['Mau diambil', keluar.length], ['Harus balik', balik.length], ['Telat', telat.length, telat.length ? 'peach' : 'putih']]} />
    {balik.length > 0 && <Deret kosong="" isi={balik.slice(0, 3).map((k) => { const t = +new Date(k.tenggat!) < kini; return { id: k.id, judul: k.pelanggan, kanan: t ? `Telat ${lama(kini - +new Date(k.tenggat!))}` : kapanKecil(k.tenggat!), awas: t }; })} />}
    <Pergi ke={[['Serahin barang', '/sewa?bagian=keluar'], ['Terima yang balik', '/sewa?bagian=kembali']]} />
  </>;
}
function Umur({ jalan, kini }: Isi) {
  const { boleh } = useRuang();
  const nota = jalan.filter((k) => ['Terima', 'Tagih'].includes(k.tahap));
  const jml = (f: (w: number) => boolean) => nota.filter((k) => f(jatuhTempo(k))).reduce((a, k) => a + sisaBayar(k), 0);
  const bagi: [string, number, Warna][] = [['Udah telat', jml((w) => w < kini), 'bata'], ['Minggu ini', jml((w) => w >= kini && w < kini + 7 * HARI), 'hijau'], ['Nanti', jml((w) => w >= kini + 7 * HARI), 'terang']];
  const total = bagi.reduce((a, b) => a + b[1], 0);
  const muat = jalan.filter((k) => ['Pesan', 'Periksa batas kredit', 'Alokasikan stok'].includes(k.tahap)).length;
  /* Yang nggak pegang uang cukup tahu apa yang harus dikirim. */
  if (!boleh('kas')) return <><Kepala angka={muat}>pesanan belum berangkat</Kepala><Pergi ke={[['Kirim barang', '/pesanan']]} /></>;
  return <>
    <Kepala angka={rupiah(total)}>belum dibayar toko</Kepala>
    {total > 0 && <Kotak alas="putih" r={22} p={16} gap={12}><View aria-hidden style={{ flexDirection: 'row', height: 22, gap: 2, borderRadius: 11, overflow: 'hidden' }}>{bagi.map(([t, n, w]) => n > 0 && <View key={t} style={{ flexGrow: n, flexBasis: 0, backgroundColor: W[w] }} />)}</View>{bagi.map(([t, n, w]) => <Kotak key={t} baris gap={10}><View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: W[w] }} /><T style={{ flex: 1 }}>{t}</T><B angka>{rupiah(n)}</B></Kotak>)}</Kotak>}
    {muat > 0 && <T><B>{muat} pesanan</B> belum berangkat.</T>}
    <Pergi ke={[['Tagih', '/pesanan?bagian=tagihan'], ['Kirim barang', '/pesanan']]} />
  </>;
}
function Bahan({ jalan }: Isi) {
  const { cabang } = useRuang();
  const barang = useAmbil(`bahan|${cabang}`, () => layanan.barang(cabang, ''));
  const semua = (barang.data?.isi ?? []).filter((b) => !b.arsip);
  const jadi = semua.filter((b) => b.resep.length).map((b) => ({ b, bisa: bisaBikin(b, semua) ?? 0 })).sort((a, b) => a.bisa - b.bisa).slice(0, 4);
  const proses = jalan.filter((k) => ['Keluarkan bahan', 'Proses', 'Periksa hasil'].includes(k.tahap));
  return <>
    <Kepala angka={proses.length}>lagi dibikin</Kepala>
    {jadi.length > 0 && <View style={{ gap: 8 }}><B>Bahannya cukup buat</B><Deret kosong="" isi={jadi.map(({ b, bisa }) => ({ id: b.id, judul: b.nama, kanan: bisa ? `${angkaBiasa(String(bisa))} ${b.satuan_dasar}` : 'Habis', awas: !bisa }))} /></View>}
    <Pergi ke={[['Buka produksi', '/produksi']]} />
  </>;
}
function Tenggat({ jalan, kini }: Isi) {
  const { boleh } = useRuang();
  const kerja = jalan.filter((k) => !['Permintaan', 'Penawaran'].includes(k.tahap));
  const urutan = kerja.filter((k) => k.tenggat && ['Disepakati', 'Kerjakan', 'Tinjau'].includes(k.tahap)).sort((a, b) => a.tenggat!.localeCompare(b.tenggat!));
  const tagih = kerja.flatMap((k) => { const t = terminKini(k).find((x) => x.kurang > 0); return t && Number(k.total) ? [{ k, t }] : []; });
  const sisa = (k: Kerjaan) => { const b = +new Date(k.tenggat!) - kini; return b < 0 ? `Lewat ${lama(-b)}` : `${lama(b)} lagi`; };
  return <>
    {urutan[0] ? <Kepala angka={sisa(urutan[0])}>{urutan[0].judul}, {urutan[0].pelanggan}</Kepala> : <Kepala angka="Lega">nggak ada tenggat yang dekat</Kepala>}
    {urutan.length > 1 && <Deret kosong="" isi={urutan.slice(1, 4).map((k) => ({ id: k.id, judul: k.judul, kanan: sisa(k), awas: +new Date(k.tenggat!) < kini }))} />}
    {boleh('kas') && <View style={{ gap: 8 }}><B>Bayaran berikutnya</B><Deret kosong="Semua lunas." isi={tagih.slice(0, 3).map(({ k, t }) => ({ id: k.id, judul: k.pelanggan, kanan: rupiah(t.kurang) }))} /></View>}
    <Pergi ke={[['Lihat tugas', '/proyek?bagian=tugas'], ...(boleh('kas') ? [['Tagihan', '/proyek?bagian=tagihan'] as [string, string]] : [])]} />
  </>;
}
function Diproses({ jalan, kini }: Isi) {
  const isi = jalan.filter((k) => ['Proses', 'Cek hasil'].includes(k.tahap)).sort((a, b) => (a.dibuat ?? '').localeCompare(b.dibuat ?? ''));
  return <>
    <Kepala angka={isi.length}>{isi.length ? 'belum dipastiin masuk' : 'yang nunggu, semua udah masuk'}</Kepala>
    {isi.length > 0 && <Deret kosong="" isi={isi.slice(0, 4).map((k) => ({ id: k.id, judul: k.barang[0]?.nama ?? k.judul, kanan: lama(kini - +new Date(k.jejak?.Proses ?? k.dibuat ?? kini)) }))} />}
    <Pergi ke={[['Jual sekarang', '/pesanan'], ...(isi.length ? [['Cek hasilnya', '/pesanan?bagian=diproses'] as [string, string]] : [])]} />
  </>;
}
