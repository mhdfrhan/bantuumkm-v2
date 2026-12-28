import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckIcon, LockIcon } from 'lucide-react-native';
import { kabarHargaPaket } from '@bantu/data/harga-naik';
import { fiturBaru, kataLangganan, KHUSUS, naikPaket, rincianPaket } from '@bantu/data/langganan';
import { kataStatus, totalBayar } from '@bantu/data/pembayaran';
import { paketDijual, PENGATURAN } from '@bantu/data/pengaturan';
import type { PaketKu, Pembayaran } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Lencana } from '@/ui/daftar';
import { Batang, rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { BayarDitutup, BayarTagihan, NADA_BAYAR } from '@/komponen/bayar-tagihan';
import { BeliPaket, Isi } from '@/komponen/beli-paket';
import { Halaman } from '@/komponen/kerangka';
import { BeliKhusus } from '@/komponen/khusus';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { UangBalikKuBagian } from '@/komponen/uang-balik';

/** Paket, tagihan, dan uang balik. Yang bayar cuma pemilik. */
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
  const { isi: lebar } = useLayar();
  const dari = useAmbil('paket', async () => {
    const [p, b] = await Promise.all([layanan.paketKu(bisnis.id), layanan.pembayaran(bisnis.id)]);
    return !p.ok ? p : b.ok ? { ok: true as const, data: { ...p.data, bayar: b.data } } : b;
  });
  const [beli, aturBeli] = useState<string | null>(null);
  const [lihat, aturLihat] = useState<Pembayaran | null>(null);
  const beres = async (pesan: string) => { aturBeli(null); aturLihat(null); await muatUlang(); dari.ulang(); kabari(pesan); };
  const coba = async (nama: string) => { const h = await layanan.cobaPaket(bisnis.id, nama); if (h.ok) await beres(`Sekarang nyobain paket ${nama}`); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); };
  const kepala = (t: string) => <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>{t}</Judul>;
  return (
    <>
      <Ambil dari={dari}>{(d) => {
        const nunggu = d.bayar.find((x) => x.status === 'menunggu');
        return <>
          <Kini d={d} />
          {d.dibuka === false && <BayarDitutup />}
          {nunggu && <Kartu alas="peach" judul="Ada yang nunggu dibayar"><T>{nunggu.judul}, {rupiah(totalBayar(nunggu))}{Number(nunggu.biaya) > 0 && ' udah sama biaya bayar'}</T><Tombol teks="Lanjut bayar" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturLihat(nunggu)} /></Kartu>}
          {kepala('Pilih paketnya')}
          <Petak kolom={lebar >= 860 ? 3 : 1} gap={14}>{PENGATURAN.paket.filter((p) => p.nama === d.langganan.paket || paketDijual().includes(p)).map((p, n) => <KartuPaket key={p.kunci} p={p} n={n} d={d} onBeli={() => aturBeli(p.nama)} onCoba={() => void coba(p.nama)} />)}</Petak>
          <Khusus d={d} onBayar={() => aturBeli(KHUSUS)} />
          <Banding kini={d.langganan.paket} />
          {kepala('Riwayat bayar')}
          {d.bayar.length ? <Daftar>{d.bayar.map((b, n) => <Baris key={b.id} n={Math.min(n, 12)} judul={b.judul} ket={`${b.nomor}, ${formatPanjang(b.dibuat)}`} kanan={<><B angka>{rupiah(Number(b.total))}</B><Lencana nada={NADA_BAYAR[b.status]} teks={kataStatus(b)} /></>} onTekan={() => aturLihat(b)} />)}</Daftar> : <Kartu><T w="sekunder">Belum ada. Tiap pembayaranmu nanti kecatat di sini.</T></Kartu>}
          <Panel buka={!!beli} onBuka={() => { aturBeli(null); dari.ulang(); }} judul={beli === d.langganan.paket && d.langganan.status === 'aktif' ? `Perpanjang ${beli}` : `Paket ${beli ?? ''}`}>{beli === KHUSUS && d.langganan.khusus ? <BeliKhusus tiket={d.langganan.khusus.tiket} onBeres={() => void beres('Paket Khusus udah diperpanjang')} /> : beli && <BeliPaket key={beli} paket={beli} onBeres={() => void beres(`Paket ${beli} udah dibayar`)} />}</Panel>
          <Panel buka={!!lihat} onBuka={() => { aturLihat(null); dari.ulang(); }} judul={lihat?.judul ?? ''}>{lihat && <BayarTagihan key={lihat.id} awal={lihat} onUbah={dari.ulang} onLunas={() => void beres('Beres')} />}</Panel>
        </>;
      }}</Ambil>
    </>
  );
}
function Kini({ d }: { d: PaketKu }) {
  const { isi: lebar } = useLayar();
  const k = kataLangganan(d.langganan);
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
/** Berdiri sendiri, jadi letaknya terpisah dari tiga paket di atas. */
function Khusus({ d, onBayar }: { d: PaketKu; onBayar: () => void }) {
  const router = useRouter();
  const k = d.langganan.paket === KHUSUS ? d.langganan.khusus : null;
  return (
    <Kartu alas="biru" judul="Khusus" kanan={!!k && <Lencana nada="tunggu" teks="Paketmu" />}>
      <T>{k ? k.nama : 'Alur usahamu beda sendiri? Kami buatin modulnya, kamu sewa per bulan.'}</T>
      <View>{!k && <T>Mulai dari</T>}<T x s={32} angka>{rupiah(k ? Number(k.sewa) : PENGATURAN.khusus.dari)}</T><T>{k ? 'per bulan' : PENGATURAN.khusus.ket}</T></View>
      {k ? <Tombol teks="Perpanjang" luar={{ alignSelf: 'flex-start' }} onTekan={onBayar} /> : <Tombol gaya="putih" teks="Ceritain alurnya" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.navigate('/bantuan')} />}
    </Kartu>
  );
}
/** Apa yang kebuka dan yang masih terkunci di tiap paket, dalam satu tabel. */
function Banding({ kini }: { kini: string }) {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const u = lebar >= 640 ? 96 : 58;
  return (
    <Kartu judul="Bandingin isinya">
      <T w="sekunder">Yang ada gemboknya kebuka begitu kamu naik paket.</T>
      <View>
        <Kotak baris style={{ paddingBottom: 10 }}><View style={{ flex: 1 }} />{PENGATURAN.paket.map((p) => <View key={p.kunci} style={{ width: u, alignItems: 'center' }}><T x s={lebar >= 640 ? 18 : 15}>{p.nama}</T></View>)}</Kotak>
        {rincianPaket(bisnis.subkategori).map((x) => <Kotak key={x.nama} baris style={{ borderTopWidth: 1, borderColor: W.garis }}>
          <View style={{ flex: 1, paddingVertical: 14, paddingRight: 10 }}><B>{x.nama}</B><T s={16} w="sekunder">{x.guna}</T></View>
          {x.isi.map((n, i) => { const p = PENGATURAN.paket[i]!; return <View key={p.kunci} accessible accessibilityLabel={`${p.nama}: ${typeof n === 'string' ? n : n ? 'kebuka' : 'terkunci'}`} style={{ width: u, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', backgroundColor: p.nama === kini ? W.mint : undefined }}>{typeof n === 'string' ? <T x s={18} angka>{n}</T> : <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: n ? W.hijau : W.abu }}>{n ? <CheckIcon size={16} strokeWidth={3.5} color={W.putih} /> : <LockIcon size={14} strokeWidth={2.5} color={W.sekunder} />}</View>}</View>; })}
        </Kotak>)}
      </View>
    </Kartu>
  );
}
function KartuPaket({ p, n, d, onBeli, onCoba }: { p: (typeof PENGATURAN.paket)[number]; n: number; d: PaketKu; onBeli: () => void; onCoba: () => void }) {
  const { bisnis } = useRuang();
  const { paket, status } = d.langganan;
  const kini = p.nama === paket;
  const bawah = PENGATURAN.paket[n - 1]?.nama;
  const kabar = kabarHargaPaket(p.kunci);
  return (
    <Kartu n={n + 1} alas={kini ? 'mint' : 'putih'} style={{ flex: 1 }} judul={p.nama} kanan={kini && <Lencana nada="tunggu" teks={status === 'coba' ? 'Lagi dicoba' : 'Paketmu'} />}>
      <View><T x s={32} angka>{rupiah(p.harga[1])}</T><T>per bulan</T></View>
      {kabar && <Kotak alas="krem" r={18} px={16} py={12}><T s={16}>{kabar}</T></Kotak>}
      <View style={{ gap: 11 }}>{[p.isi, bawah ? `Semua yang ada di ${bawah}` : 'Semua menu dasar usahamu', ...fiturBaru(p.nama, bisnis.subkategori).map((x) => x.nama)].map((t) => <Isi key={t} teks={t} />)}</View>
      <View style={{ gap: 6, marginTop: 'auto' }}>
        <Tombol u="besar" gaya={kini || naikPaket(paket, p.nama) ? 'utama' : 'kedua'} teks={kini ? (status === 'coba' ? 'Bayar paket ini' : 'Perpanjang') : naikPaket(paket, p.nama) ? `Naik ke ${p.nama}` : `Pindah ke ${p.nama}`} onTekan={onBeli} />
        {status === 'coba' && !kini && <Tombol gaya="polos" teks="Coba gratis dulu" onTekan={onCoba} />}
      </View>
    </Kartu>
  );
}
