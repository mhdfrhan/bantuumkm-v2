import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon } from 'lucide-react-native';
import { fiturBaru, naikPaket, type FiturPaket } from '@bantu/data/langganan';
import { PENGATURAN } from '@bantu/data/pengaturan';
import type { MintaPaket, Pembayaran } from '@bantu/data/tipe';
import { ContohFitur } from '@/komponen/contoh-fitur';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Memuat } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Lompat, rupiah } from '@/ui/gerak';
import { GalatUmum } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { useAmbil, useRuang } from './ruang';

type Lama = '1' | '6' | '12';
const LAMA = [{ nilai: '1', teks: '1 bulan' }, { nilai: '6', teks: '6 bulan' }, { nilai: '12', teks: 'Setahun' }] as const;
export const Isi = ({ teks }: { teks: string }) => <Kotak baris gap={12} style={{ alignItems: 'flex-start' }}><Kotak tengah alas="terang" r={13} style={{ width: 25, height: 25 }}><CheckIcon size={16} color={W.teks} strokeWidth={3.5} /></Kotak><T style={{ flex: 1 }}>{teks}</T></Kotak>;

/** Dari pilih lamanya, lihat totalnya, sampai bayar. */
export function BeliPaket({ paket, onBeres }: { paket: string; onBeres: () => void }) {
  const { bisnis, sesi: { langganan } } = useRuang();
  const [lama, aturLama] = useState<Lama>('1');
  const [kapan, aturKapan] = useState<'kini' | 'nanti'>('kini');
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const bisaNaik = langganan.status === 'aktif' && naikPaket(langganan.paket, paket);
  const p = PENGATURAN.paket.find((x) => x.nama === paket)!;
  const minta: MintaPaket = { paket, lama: Number(lama) as MintaPaket['lama'], sekarang: bisaNaik && kapan === 'kini' };
  const nama = JSON.stringify(minta);
  const dari = useAmbil(`tawar-paket|${nama}`, () => layanan.tawarPaket(bisnis.id, minta));
  /* Waktu pilihannya diganti, angka yang lama tetap tampil sampai yang baru datang. */
  const [akhir, simpanAkhir] = useState(dari.data);
  if (dari.data && dari.data !== akhir) simpanAkhir(dari.data);
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); dari.ulang(); }} />;
  const h = dari.data ?? (dari.galat ? null : akhir);
  const hemat = p.harga[1] * Number(lama) - p.harga[Number(lama) as 1 | 6 | 12];
  return <>
    <Pilihan label="Mau berapa lama?" opsi={LAMA} nilai={lama} onUbah={aturLama} />
    {hemat > 0 && <B s={16} w="hijau">Lebih hemat {rupiah(hemat)} dibanding bayar tiap bulan.</B>}
    {bisaNaik && <Pilihan label="Mulainya kapan?" opsi={[{ nilai: 'kini', teks: 'Hari ini' }, { nilai: 'nanti', teks: 'Setelah masa ini' }] as const} nilai={kapan} onUbah={aturKapan} />}
    {h ? <><RincianBayar isi={h} label="Bayar hari ini" /><T w="sekunder">{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.</T></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar key={nama} untuk={{ jenis: 'paket', ...minta }} tawaran={dari.data} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}

/** Muncul waktu fitur yang terkunci ditekan. Isinya cuma paket yang dibutuhin, bukan semua paket. */
export function PanelNaikPaket({ fitur, onTutup, onBeres }: { fitur: FiturPaket | null; onTutup: () => void; /** Paketnya udah berubah, fiturnya boleh dilanjutin. */ onBeres?: (f: FiturPaket) => Promise<void> | void }) {
  const { bisnis, sesi: { langganan }, muatUlang } = useRuang();
  const [beli, aturBeli] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const tutup = () => { aturBeli(false); aturGalat(null); onTutup(); };
  const p = PENGATURAN.paket.find((x) => x.nama === fitur?.paket);
  const lain = fitur ? fiturBaru(fitur.paket, bisnis.subkategori).filter((x) => x.kunci !== fitur.kunci) : [];
  const beres = async () => { if (!fitur) return; await muatUlang(); await onBeres?.(fitur); tutup(); };
  async function coba() {
    if (!fitur) return;
    aturSibuk(true); aturGalat(null);
    const h = await layanan.cobaPaket(bisnis.id, fitur.paket);
    if (h.ok) { await beres(); kabari(`Paket ${fitur.paket} udah kebuka`); } else aturGalat(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    aturSibuk(false);
  }
  return (
    <Panel buka={!!fitur} onBuka={tutup} judul={!fitur || !p ? '' : beli ? `Naik ke ${p.nama}` : fitur.nama} ket={beli ? undefined : fitur?.guna}
      kaki={beli || !p ? undefined : <View style={{ gap: 6 }}><Tombol u="besar" mati={sibuk} teks={langganan.status === 'coba' ? (sibuk ? 'Sebentar' : `Coba ${p.nama} gratis`) : `Naik ke ${p.nama}`} onTekan={() => (langganan.status === 'coba' ? void coba() : aturBeli(true))} /><Tombol gaya="polos" teks="Nanti aja" onTekan={tutup} /></View>}>
      {!!p && (beli ? <BeliPaket paket={p.nama} onBeres={() => { void beres(); kabari(`Sekarang kamu di paket ${p.nama}`); }} /> : <>
        <Kotak alas="krem" r={28} px={20} py={24} gap={3} style={{ alignItems: 'center' }}><Lompat><Gambar nama="label" u={92} /></Lompat><T>Fitur ini ada di</T><T x s={28}>Paket {p.nama}</T><T>{rupiah(p.harga[1])} per bulan</T></Kotak>
        {!!fitur && <ContohFitur kunci={fitur.kunci} />}
        <View style={{ gap: 11 }}><B>Yang ikut kebuka</B>{[p.isi, ...lain.map((x) => x.nama)].map((t) => <Isi key={t} teks={t} />)}</View>
        {langganan.status === 'coba' && <T s={16} w="sekunder">Selama masa coba kamu nggak bayar apa-apa.</T>}
        <GalatUmum pesan={galat} />
      </>)}
    </Panel>
  );
}
