import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { DownloadIcon } from 'lucide-react-native';
import { idBaru } from '@bantu/data/hitung';
import { kataStatus, kodeHidup, masihBisaBayar, namaCara, namaDiQris, totalBayar } from '@bantu/data/pembayaran';
import { muatQr } from '@bantu/data/qr';
import type { OngkosBayar, Pembayaran, StatusBayar, UntukBayar } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { kait } from '@/lib/sumber';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Lencana, Rinci } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Lompat, rupiah } from '@/ui/gerak';
import { GalatUmum } from '@/ui/isian';
import { getar, ingatkan, kabari } from '@/ui/kabar';
import { useKodeQr } from '@/ui/kode-qr';
import { useLayar } from '@/ui/warna';
import { Catatan } from './alat';
import { useRuang } from './ruang';
import { AjukanBalik, AturanBalik, PakaiSaldo } from './uang-balik';
import { tanyaMelar } from '@bantu/data/pendengar';

export const NADA_BAYAR: Record<StatusBayar, 'aman' | 'tunggu' | 'penting' | 'biasa'> = { menunggu: 'tunggu', dicek: 'tunggu', lunas: 'aman', gagal: 'penting', lewat: 'biasa', batal: 'biasa', dikembalikan: 'penting' };
/** Cuma alamat https yang boleh dibuka, walau datangnya dari server sendiri. */
const alamatAman = (a: string | null | undefined) => (a && /^https:\/\/[\w.-]+(:\d+)?(\/|$)/i.test(a) ? a : null);
const bukaAlamat = (a: string) => void Linking.openURL(a).catch(() => ingatkan('Halamannya belum bisa dibuka'));
const uang = (n: string) => (Number(n) < 0 ? `-${rupiah(-Number(n))}` : rupiah(Number(n)));
export const RincianBayar = ({ isi, label }: { isi: Pick<Pembayaran, 'baris' | 'total'> & OngkosBayar; label: string }) => (
  <Kotak alas="abu" r={24} px={18} py={12}>
    <Rinci isi={[...isi.baris.map((b) => [b.judul, uang(b.jumlah), b.ket] as const), ...(Number(isi.biaya) > 0 ? [['Biaya bayar QRIS', uang(isi.biaya!), 'Buat penyedia pembayarannya, bukan buat BantuUMKM'] as const] : [])]} />
    <Kotak baris antara lipat gap={10} style={{ minHeight: 56 }}><B s={18}>{label}</B><T x s={26} angka>{rupiah(totalBayar(isi))}</T></Kotak>
  </Kotak>
);

/** Pelanggan nggak boleh ketagih lebih dari yang tadi dia lihat. Kalau biayanya naik, totalnya ditunjukin lagi sebelum kodenya keluar. */
const naik = (baru: OngkosBayar, tadi: OngkosBayar) => Number(baru.biaya ?? 0) > Number(tadi.biaya ?? 0);
const kabarNaik = (p: Pembayaran) => `Biaya bayarnya barusan berubah, jadi totalnya sekarang ${rupiah(totalBayar(p))}. Uangmu belum kepotong.`;
const LEBIH_BATAS = 'QRIS cuma bisa sampai Rp10 juta sekali bayar. Chat kami lewat menu Bantuan, nanti dibantu bayar pakai transfer.';

/** Cuma buat alat kasir, karena barangnya dikirim. Paket dan fitur tambahan nggak dijual di aplikasi, lihat `lib/paket.ts`. Tombol dari rincian ke tagihannya. Nomornya dibuat sekali, jadi ketekan dua kali tetap satu tagihan. */
export function MulaiBayar({ untuk, tawaran, onTagihan, onBasi }: { untuk: Extract<UntukBayar, { jenis: 'alat' }>; tawaran: (OngkosBayar & { total: string; berlaku: string }) | null | undefined; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const [baru, aturBaru] = useState<Pembayaran | null>(null);
  async function mulai() {
    if (!tawaran || sibuk) return;
    if (Date.now() > +new Date(tawaran.berlaku)) { onBasi(); aturGalat('Kelamaan, jadi harganya dihitung ulang. Cek lagi totalnya, ya.'); return; }
    aturSibuk(true); aturGalat(null);
    const h = await layanan.mulaiBayar(bisnis.id, { untuk, id_kirim, tagih: tawaran.total });
    aturSibuk(false);
    if (h.ok) { if (naik(h.data, tawaran)) aturBaru(h.data); else onTagihan(h.data); return; }
    onBasi(); aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  }
  if (baru) return <><Catatan>{kabarNaik(baru)}</Catatan><RincianBayar isi={baru} label="Total bayar" /><Tombol u="besar" teks={`Lanjut bayar ${rupiah(totalBayar(baru))}`} onTekan={() => onTagihan(baru)} /></>;
  if (tawaran?.bisa_bayar === false) return <Catatan>{LEBIH_BATAS}</Catatan>;
  return <><AturanBalik untuk={untuk} /><GalatUmum pesan={galat} /><Tombol u="besar" mati={!tawaran || sibuk} teks={sibuk ? 'QRIS-nya lagi disiapin' : tawaran ? `Lanjut bayar ${rupiah(totalBayar(tawaran))}` : 'Lanjut bayar'} onTekan={() => void mulai()} /></>;
}

const sisaWaktu = (detik: number) => { const jam = Math.floor(detik / 3600), menit = Math.floor(detik / 60) % 60; return jam ? `${jam} jam ${menit} menit lagi` : `${menit}:${String(detik % 60).padStart(2, '0')} lagi`; };
function KartuQris({ p, sibuk, onBaru }: { p: Pembayaran; sibuk: boolean; onBaru: () => void }) {
  const { lebar } = useLayar();
  const [kini, aturKini] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => aturKini(Date.now()), 1000); return () => clearInterval(t); }, []);
  const sisa = Math.max(0, Math.floor((+new Date(p.kode_sampai ?? p.berlaku) - kini) / 1000));
  const nama = namaDiQris(p.kode_bayar!);
  const qr = useKodeQr(p.kode_bayar!);
  const u = Math.min(252, lebar - 112);
  return (
    <Kotak alas="mint" r={28} px={18} py={24} gap={14} style={{ alignItems: 'center' }}>
      <View><B rata="center">Pindai pakai aplikasi bank atau dompet digital</B><T x s={34} rata="center" angka>{rupiah(totalBayar(p))}</T></View>
      {sisa > 0 ? qr.gambar(u, `Kode QRIS buat bayar ${rupiah(totalBayar(p))}`) : <Kotak alas="putih" r={24} p={24} gap={14} style={{ alignItems: 'center' }}><B rata="center">Kodenya udah habis waktunya</B><Tombol mati={sibuk} teks="Bikin kode baru" onTekan={onBaru} /></Kotak>}
      {sisa > 0 && <>
        <B rata="center" accessibilityLiveRegion="none">Nunggu pembayaranmu, {sisaWaktu(sisa)}</B>
        {!!nama && <T s={16} rata="center">Di aplikasimu muncul nama {nama}.</T>}
        {Platform.OS !== 'web' && <><Tombol gaya="putih" Ikon={DownloadIcon} teks="Simpan gambar QRIS" onTekan={() => void qr.simpan(`qris-${p.nomor}`).then((ya) => { if (!ya) ingatkan('Gambarnya belum bisa disimpan'); })} /><T s={16} w="sekunder" rata="center">Bayarnya dari HP ini juga? Simpan gambarnya, terus pilih dari galeri di menu QRIS aplikasimu.</T></>}
      </>}
    </Kotak>
  );
}

/** Tagihan yang cuma dilihat: rinciannya, uang baliknya, dan minta uang balik. */
export function LihatTagihan({ p, onUbah }: { p: Pembayaran; onUbah: () => void }) {
  return <>
    <Kotak baris antara lipat gap={10}><T w="sekunder">{p.nomor}</T><Lencana nada={NADA_BAYAR[p.status]} teks={kataStatus(p)} /></Kotak>
    <RincianBayar isi={p} label={p.dibayar ? 'Udah dibayar' : 'Totalnya'} />
    <DibalikIn p={p} />
    {!!p.dibayar && <AjukanBalik key={p.status} p={p} onUbah={onUbah} />}
  </>;
}
/* Uang balik cuma disebut udah dikirim kalau tim ngisi nomor buktinya. */
const DibalikIn = ({ p }: { p: Pembayaran }) => (p.balik ?? []).map((b, n) => <Catatan key={n} alas={b.bukti ? 'mint' : 'krem'}>{`${rupiah(Number(b.jumlah))} ${b.bukti ? `udah dibalikin. Bukti ${b.bukti}` : 'lagi disiapin buat dibalikin'}`}</Catatan>);

/**
 * Layar bayar punya BantuUMKM sendiri. Kode QRIS-nya dari penyedia bayar, digambar di sini.
 * Status lunas cuma datang dari layanan, nggak pernah dari tombol di layar ini.
 */
export function BayarTagihan({ awal, onLunas, onUlang, onUbah }: { awal: Pembayaran; onLunas: (p: Pembayaran) => void; onUlang?: () => void; onUbah?: () => void }) {
  const { bisnis } = useRuang();
  const [p, atur] = useState(awal);
  /* Kode yang masih hidup dari tagihan yang baru dibikin langsung tampil. Selain itu rinciannya dulu. */
  const [tampil, aturTampil] = useState(() => (!!awal.simulasi || kodeHidup(awal)) && !!onUlang);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const terima = (x: Pembayaran) => { onUbah?.(); if (x.status === 'lunas' && p.status !== 'lunas') getar('beres'); atur(x); };
  async function jalan(kerja: () => ReturnType<typeof layanan.cekBayar>, sesudah?: (x: Pembayaran) => void) {
    aturSibuk(true); aturGalat(null);
    const h = await kerja();
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    terima(h.data); sesudah?.(h.data);
  }
  const cek = () => jalan(() => layanan.cekBayar(bisnis.id, p.id), (x) => { if (x.status === 'menunggu') kabari('Belum ada pembayaran yang masuk'); });
  const buka = () => jalan(() => layanan.bukaBayar(bisnis.id, p.id), (x) => { const lebih = naik(x, p); aturTampil(!lebih); if (lebih) aturGalat(kabarNaik(x)); });
  /* Selama layarnya kelihatan, statusnya ditanya sendiri. Gagal sekali nggak perlu diributin, nanti ditanya lagi. */
  const tanya = useEffectEvent(async () => {
    if (contoh || sibuk || AppState.currentState !== 'active' || !['menunggu', 'dicek'].includes(p.status)) return;
    const h = await layanan.cekBayar(bisnis.id, p.id);
    if (h.ok && (h.data.status !== p.status || h.data.kode_bayar !== p.kode_bayar)) terima(h.data);
  });
  useEffect(() => tanyaMelar(() => void tanya(), 4000, 30000, kait.siaga), []);
  /* Khusus data contoh dan masa uji: pura-pura jadi penyedia bayar yang ngirim kabar. */
  const simulasi = (lunas: boolean) => jalan(() => layanan.simulasiBayar(bisnis.id, p.id, lunas));
  const halaman = alamatAman(p.alamat_bayar);
  const kepala = <Kotak baris antara lipat gap={10}><T w="sekunder">{p.nomor}</T><Lencana nada={NADA_BAYAR[p.status]} teks={kataStatus(p)} /></Kotak>;
  const rinci = <RincianBayar isi={p} label={p.dibayar ? 'Udah dibayar' : 'Total bayar'} />;
  if (p.status === 'lunas' && awal.status !== 'lunas') return (
    <Kotak alas="mint" r={28} px={22} py={34} gap={8} style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
      <Lompat><Gambar nama="koin" u={120} /></Lompat>
      <T x s={28} rata="center">Udah lunas</T><T rata="center">{p.judul}{namaCara(p.cara) ? `, pakai ${namaCara(p.cara)}` : ''}.</T>
      <Tombol u="besar" teks="Selesai" luar={{ marginTop: 12 }} onTekan={() => onLunas(p)} />
    </Kotak>
  );
  if (!masihBisaBayar(p)) return <>
    {kepala}{rinci}
    <DibalikIn p={p} />
    {!!p.dibayar && <AjukanBalik key={p.status} p={p} onUbah={() => void cek()} />}
    {p.status !== 'lunas' && <Catatan>{p.status === 'dicek' ? 'Pembayaranmu lagi dicek. Kabarnya muncul di sini, jadi nggak usah bayar lagi.' : p.status === 'gagal' ? 'Pembayarannya ditolak. Uangmu nggak kepotong. Coba lagi, ya.' : p.status === 'dikembalikan' ? 'Tagihan ini udah ditutup karena uangnya dibalikin.' : 'Tagihan ini udah ditutup. Bikin yang baru kalau masih mau lanjut.'}</Catatan>}
    <GalatUmum pesan={galat} />
    {p.status === 'dicek' ? <Tombol gaya="kedua" mati={sibuk} teks="Cek status" onTekan={() => void cek()} /> : !!onUlang && ['gagal', 'lewat', 'batal'].includes(p.status) && <Tombol u="besar" teks="Coba lagi" onTekan={onUlang} />}
  </>;
  if (p.bisa_bayar === false) return <>{kepala}{rinci}<Catatan>{LEBIH_BATAS}</Catatan></>;
  const saldo = <PakaiSaldo p={p} mati={sibuk} onPakai={() => void jalan(() => layanan.bayarSaldo(bisnis.id, p.id, p.total))} />;
  const batal = <Tombol gaya="polos" mati={sibuk} teks="Batalin tagihan" onTekan={() => void jalan(() => layanan.batalBayar(bisnis.id, p.id))} />;
  if (!tampil) return <>
    {kepala}{rinci}
    <T w="sekunder">Bayar sebelum {formatPanjang(p.berlaku)}, jam {formatJam(p.berlaku)}.</T>
    <GalatUmum pesan={galat} />
    <Tombol u="besar" mati={sibuk} teks={sibuk ? 'QRIS-nya lagi disiapin' : `Lanjut bayar ${rupiah(totalBayar(p))}`} onTekan={() => void buka()} />
    {saldo}{batal}
  </>;
  return <>
    {p.simulasi ? null : p.kode_bayar && muatQr(p.kode_bayar) ? <KartuQris key={p.kode_bayar} p={p} sibuk={sibuk} onBaru={() => void buka()} />
      : halaman ? <Kotak alas="krem" r={24} p={18} gap={12}><T>Kode QRIS-nya dibuka di halaman penyedia bayar kami. Habis bayar, balik ke sini.</T><Tombol teks="Buka halaman bayar" onTekan={() => bukaAlamat(halaman)} /></Kotak>
        : <Kotak alas="krem" r={24} p={18} gap={12}><T>Kode bayarnya udah nggak berlaku. Tagihanmu tetap aman.</T><Tombol mati={sibuk} teks="Bikin kode baru" onTekan={() => void buka()} /></Kotak>}
    {kepala}{rinci}{saldo}
    {(!!contoh || !!p.simulasi) && <Kotak alas="krem" r={24} p={18} gap={12}><View><B>Masih simulasi</B><T>{p.simulasi ? 'Belum tersambung ke pembayaran asli, jadi nggak ada uang yang kepotong. Mau dianggap gimana?' : 'Kode ini cuma contoh, jadi nggak ada uang yang kepotong.'}</T></View><Kotak baris lipat gap={8}><Tombol gaya="terang" mati={sibuk} teks="Anggap udah dibayar" onTekan={() => void simulasi(true)} /><Tombol gaya="putih" mati={sibuk} teks="Anggap gagal" onTekan={() => void simulasi(false)} /></Kotak></Kotak>}
    <GalatUmum pesan={galat} />
    <Kotak baris lipat gap={8}><Tombol gaya="kedua" mati={sibuk} teks="Cek status" onTekan={() => void cek()} />{!!p.kode_bayar && halaman && <Tombol gaya="polos" teks="Nggak bisa dipindai?" onTekan={() => bukaAlamat(halaman)} />}{batal}</Kotak>
  </>;
}
