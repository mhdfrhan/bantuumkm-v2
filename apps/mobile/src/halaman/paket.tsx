import { useState } from 'react';
import { View } from 'react-native';
import { fiturBaru } from '@bantu/data/langganan';
import { kataStatus, totalBayar } from '@bantu/data/pembayaran';
import { paketDijual, PENGATURAN } from '@bantu/data/pengaturan';
import type { PaketKu, Pembayaran } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { BUKAN_DI_SINI, kabarPaket } from '@/lib/paket';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Lencana } from '@/ui/daftar';
import { Batang, rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { LihatTagihan, NADA_BAYAR } from '@/komponen/bayar-tagihan';
import { Isi } from '@/komponen/kunci-paket';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { UangBalikKuBagian } from '@/komponen/uang-balik';

/** Paket yang jalan, riwayat bayar, dan uang balik. Nggak ada yang dijual di sini, lihat `lib/paket.ts`. */
export default function PaketDanTagihan() {
  const [tab, aturTab] = useState<'paket' | 'balik'>('paket');
  return (
    <Halaman>
      <Pilihan tanpaLabel label="Bagian" alas="putih" opsi={[{ nilai: 'paket', teks: 'Paket' }, { nilai: 'balik', teks: 'Uang balik' }]} nilai={tab} onUbah={aturTab} style={{ maxWidth: 420, width: '100%' }} />
      {tab === 'paket' ? <Paket /> : <UangBalikKuBagian onLihatBayar={() => aturTab('paket')} />}
    </Halaman>
  );
}
function Paket() {
  const { bisnis, muatUlang } = useRuang();
  const dari = useAmbil('paket', async () => {
    const [p, b] = await Promise.all([layanan.paketKu(bisnis.id), layanan.pembayaran(bisnis.id)]);
    return !p.ok ? p : b.ok ? { ok: true as const, data: { ...p.data, bayar: b.data } } : b;
  });
  const [lihat, aturLihat] = useState<Pembayaran | null>(null);
  const coba = async (nama: string) => { const h = await layanan.cobaPaket(bisnis.id, nama); if (h.ok) { await muatUlang(); dari.ulang(); kabari(`Sekarang nyobain paket ${nama}`); } else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); };
  return (
    <Ambil dari={dari}>{(d) => <>
      <Kini d={d} />
      <Isinya d={d} onCoba={(n) => void coba(n)} />
      <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Riwayat bayar</Judul>
      {d.bayar.length ? <Daftar>{d.bayar.map((b, n) => <Baris key={b.id} n={Math.min(n, 12)} judul={b.judul} ket={`${b.nomor}, ${formatPanjang(b.dibuat)}`} kanan={<><B angka>{rupiah(totalBayar(b))}</B><Lencana nada={NADA_BAYAR[b.status]} teks={kataStatus(b)} /></>} onTekan={() => aturLihat(b)} />)}</Daftar> : <Kartu><T w="sekunder">Belum ada. Tiap pembayaranmu nanti kecatat di sini.</T></Kartu>}
      <Panel buka={!!lihat} onBuka={() => { aturLihat(null); dari.ulang(); }} judul={lihat?.judul ?? ''}>{lihat && <LihatTagihan key={lihat.id} p={d.bayar.find((x) => x.id === lihat.id) ?? lihat} onUbah={dari.ulang} />}</Panel>
    </>}</Ambil>
  );
}
function Kini({ d }: { d: PaketKu }) {
  const { isi: lebar } = useLayar();
  const k = kabarPaket(d.langganan);
  return (
    <Kartu alas={k.nada === 'penting' ? 'peach' : 'krem'}>
      <View style={{ flexDirection: lebar >= 760 ? 'row' : 'column', gap: 24 }}>
        <View style={{ flex: lebar >= 760 ? 1.2 : undefined }}><B>Paket {d.langganan.paket}</B><T x s={36}>{k.judul}</T><T style={{ paddingTop: 6 }}>{k.ket}</T></View>
        <View style={{ flex: lebar >= 760 ? 1 : undefined, gap: 16, justifyContent: 'center' }}>{(['cabang', 'karyawan'] as const).map((x) => <View key={x} style={{ gap: 7 }}><Kotak baris antara gap={12}><T>{x === 'cabang' ? 'Cabang' : 'Karyawan'}</T><B>{d.dipakai[x]} dari {d.jatah[x]}</B></Kotak><Batang alas="putih" bagian={Math.min(1, d.dipakai[x] / d.jatah[x])} /></View>)}</View>
      </View>
      {d.langganan.berikut && <Kotak alas="putih" r={18} px={18} py={13}><T>Setelah itu ganti ke <B>{d.langganan.berikut.paket}</B> sampai {formatPanjang(d.langganan.berikut.berakhir)}. Udah dibayar.</T></Kotak>}
    </Kartu>
  );
}
/** Isi paket yang lagi jalan. Selama masa coba, paket lain boleh dicoba gratis. */
function Isinya({ d, onCoba }: { d: PaketKu; onCoba: (nama: string) => void }) {
  const { bisnis } = useRuang();
  const { paket, status } = d.langganan;
  const ke = PENGATURAN.paket.findIndex((p) => p.nama === paket), p = PENGATURAN.paket[ke];
  const lain = status === 'coba' ? paketDijual().filter((x) => x.nama !== paket) : [];
  return (
    <Kartu n={1} judul="Yang kamu dapat">
      <View style={{ gap: 11 }}>{[...(p ? [p.isi] : [`Sampai ${d.jatah.cabang} cabang dan ${d.jatah.karyawan} karyawan`]), 'Semua menu dasar usahamu', ...PENGATURAN.paket.slice(0, ke + 1).flatMap((x) => fiturBaru(x.nama, bisnis.subkategori).map((f) => f.nama))].map((t) => <Isi key={t} teks={t} />)}</View>
      {lain.length > 0 ? <View style={{ gap: 10 }}><T w="sekunder">Masih masa coba, jadi paket lain boleh dicoba gratis.</T><Kotak baris lipat gap={8}>{lain.map((x) => <Tombol key={x.kunci} gaya="kedua" teks={`Coba ${x.nama}`} onTekan={() => onCoba(x.nama)} />)}</Kotak></View> : <T w="sekunder">{BUKAN_DI_SINI}</T>}
    </Kartu>
  );
}
