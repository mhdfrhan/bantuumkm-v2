import { useState } from 'react';
import { View } from 'react-native';
import { idBaru } from '@bantu/data/hitung';
import { CARA_BAYAR_LANGGANAN, masihBisaBayar, NAMA_STATUS, namaCara } from '@bantu/data/pembayaran';
import type { Pembayaran, StatusBayar, UntukBayar } from '@bantu/data/tipe';
import { formatJam, formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Lencana, Rinci } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Lompat, Naik, rupiah } from '@/ui/gerak';
import { Bingkai, GalatUmum } from '@/ui/isian';
import { getar, kabari } from '@/ui/kabar';
import { W } from '@/ui/warna';
import { Catatan } from './alat';
import { useRuang } from './ruang';

export const NADA_BAYAR: Record<StatusBayar, 'aman' | 'tunggu' | 'penting' | 'biasa'> = { menunggu: 'tunggu', dicek: 'tunggu', lunas: 'aman', gagal: 'penting', lewat: 'biasa', batal: 'biasa', dikembalikan: 'penting' };
const uang = (n: string) => (Number(n) < 0 ? `-${rupiah(-Number(n))}` : rupiah(Number(n)));
export const RincianBayar = ({ baris, total, label }: { baris: Pembayaran['baris']; total: string; label: string }) => (
  <Kotak alas="abu" r={24} px={18} py={12}>
    <Rinci isi={baris.map((b) => [b.judul, uang(b.jumlah), b.ket] as const)} />
    <Kotak baris antara lipat gap={10} style={{ minHeight: 56 }}><B s={18}>{label}</B><T x s={26} angka>{rupiah(Number(total))}</T></Kotak>
  </Kotak>
);

/** Tombol dari rincian ke tagihannya. Nomornya dibuat sekali, jadi ketekan dua kali tetap satu tagihan. */
export function MulaiBayar({ untuk, total, berlaku, onTagihan, onBasi }: { untuk: UntukBayar; total: string | undefined; berlaku: string | undefined; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function mulai() {
    if (!total || !berlaku || sibuk) return;
    if (Date.now() > +new Date(berlaku)) { onBasi(); aturGalat('Kelamaan, jadi harganya dihitung ulang. Cek lagi totalnya, ya.'); return; }
    aturSibuk(true); aturGalat(null);
    const h = await layanan.mulaiBayar(bisnis.id, { untuk, id_kirim, tagih: total });
    aturSibuk(false);
    if (h.ok) { onTagihan(h.data); return; }
    onBasi(); aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  }
  return <><GalatUmum pesan={galat} /><Tombol u="besar" mati={!total || sibuk} teks={sibuk ? 'Lagi disiapin' : 'Lanjut bayar'} onTekan={() => void mulai()} /></>;
}

/**
 * Jendela bayar. Pilihan caranya nanti diganti halaman Midtrans, sedangkan nunggu, cek status, dan hasilnya tetap di sini.
 * Status lunas cuma datang dari layanan, nggak pernah dari tombol di layar ini.
 */
export function BayarTagihan({ awal, onLunas, onUlang }: { awal: Pembayaran; onLunas: (p: Pembayaran) => void; onUlang?: () => void }) {
  const { bisnis } = useRuang();
  const [p, atur] = useState(awal);
  const [cara, aturCara] = useState<string | null>(awal.cara);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function cek(diam = false) {
    aturSibuk(true); aturGalat(null);
    const h = await layanan.cekBayar(bisnis.id, p.id);
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    atur(h.data);
    if (h.data.status === 'lunas') getar('beres');
    if (!diam && h.data.status === 'menunggu') kabari('Belum ada pembayaran yang masuk');
  }
  /* Khusus versi percobaan: pura-pura jadi penyedia bayar yang ngirim kabar. */
  const simulasi = async (status: 'settlement' | 'deny') => { contoh.kabarBayar(bisnis.id, p.id, status, cara ?? 'qris'); await cek(true); };
  async function batal() {
    aturSibuk(true);
    const h = await layanan.batalBayar(bisnis.id, p.id);
    aturSibuk(false);
    if (h.ok) atur(h.data); else aturGalat(h.galat.pesan);
  }
  const kepala = <Kotak baris antara lipat gap={10}><View><T s={16} w="sekunder">{p.nomor}</T><T x s={34} angka>{rupiah(Number(p.total))}</T></View><Lencana nada={NADA_BAYAR[p.status]} teks={NAMA_STATUS[p.status]} /></Kotak>;
  if (p.status === 'lunas') return (
    <Kotak alas="mint" r={28} px={22} py={34} gap={8} style={{ alignItems: 'center' }} accessibilityLiveRegion="polite">
      <Lompat><Gambar nama="koin" u={120} /></Lompat>
      <T x s={28} rata="center">Udah lunas</T><T rata="center">{p.judul}{namaCara(p.cara) ? `, pakai ${namaCara(p.cara)}` : ''}.</T>
      <Tombol u="besar" teks="Selesai" luar={{ marginTop: 12 }} onTekan={() => onLunas(p)} />
    </Kotak>
  );
  if (!masihBisaBayar(p)) return <>
    {kepala}
    <Catatan>{p.status === 'dicek' ? 'Pembayaranmu lagi dicek. Kabarnya muncul di sini, jadi nggak usah bayar lagi.' : p.status === 'gagal' ? 'Pembayarannya ditolak. Uangmu nggak kepotong. Coba lagi pakai cara lain, ya.' : p.status === 'dikembalikan' ? 'Uangnya udah dikembalikan.' : 'Tagihan ini udah ditutup. Bikin yang baru kalau masih mau lanjut.'}</Catatan>
    {p.status === 'dicek' ? <Tombol gaya="kedua" mati={sibuk} teks="Cek status" onTekan={() => void cek()} /> : !!onUlang && p.status !== 'dikembalikan' && <Tombol u="besar" teks="Coba lagi" onTekan={onUlang} />}
  </>;
  return <>
    {kepala}
    <T w="sekunder">Bayar sebelum {formatPanjang(p.berlaku)}, jam {formatJam(p.berlaku)}.</T>
    <Bingkai label="Mau bayar pakai apa?"><View style={{ gap: 8 }}>{CARA_BAYAR_LANGGANAN.map((c) => <Tekan key={c.kunci} peran="radio" keadaan={{ checked: cara === c.kunci }} skala={0.985} onTekan={() => aturCara(c.kunci)} style={{ minHeight: 64, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, justifyContent: 'center', backgroundColor: cara === c.kunci ? W.mint : W.abu }}><B>{c.nama}</B><T s={16} w="sekunder">{c.ket}</T></Tekan>)}</View></Bingkai>
    {!!cara && <Naik key={cara}><Kotak alas="krem" r={24} p={18} gap={12}><View><B>Masih simulasi</B><T>Nanti di sini kebuka halaman Midtrans buat {namaCara(cara)}. Sekarang nggak ada uang yang kepotong.</T></View><Kotak baris lipat gap={8}><Tombol gaya="terang" mati={sibuk} teks="Anggap udah dibayar" onTekan={() => void simulasi('settlement')} /><Tombol gaya="putih" mati={sibuk} teks="Anggap gagal" onTekan={() => void simulasi('deny')} /></Kotak></Kotak></Naik>}
    <GalatUmum pesan={galat} />
    <Kotak baris lipat gap={8}><Tombol gaya="kedua" mati={sibuk} teks="Cek status" onTekan={() => void cek()} /><Tombol gaya="polos" mati={sibuk} teks="Batalin tagihan" onTekan={() => void batal()} /></Kotak>
  </>;
}
