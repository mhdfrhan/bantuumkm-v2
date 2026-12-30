import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon } from 'lucide-react-native';
import type { Shift } from '@bantu/data/tipe';
import { angkaSaja, kapan } from '@/lib/format';
import { antrean, layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Lencana } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Lompat, rupiah, Samping } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { IsianUang } from '@/komponen/alat';
import { BukaKasir } from '@/komponen/buka-kasir';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const bandingkan = (beda: number) => (beda === 0 ? 'Pas!' : `${beda > 0 ? 'Lebih' : 'Kurang'} ${rupiah(Math.abs(beda))}`);
export default function Kas() {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`kas|${cabang}`, async () => {
    const [kini, lama] = await Promise.all([layanan.shift(cabang), layanan.riwayatShift(cabang)]);
    if (!kini.ok) return kini;
    return { ok: true as const, data: { kini: kini.data, lama: lama.ok ? lama.data.isi : [] } };
  });
  return <Halaman><Ambil dari={dari}>{({ kini, lama }) => {
    const dulu = lama.filter((s) => s.ditutup && s.id !== kini?.id);
    return (
      <>
        {(!kini || kini.ditutup) && boleh('kas') && <Kartu judul={kini ? 'Mau jualan lagi?' : 'Kasirnya belum dibuka'}><T w="sekunder">Hitung uang yang ada di laci sekarang, terus buka kasirnya.</T><BukaKasir onBeres={dari.ulang} /></Kartu>}
        {!kini && !boleh('kas') && <Kartu><T s={18}>Kasirnya belum dibuka.</T></Kartu>}
        {kini && <Laci key={kini.id} s={kini} onTutup={dari.ulang} />}
        {dulu.length > 0 && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 12, paddingTop: 4 }}>Sebelumnya</Judul><Daftar>{dulu.map((s, n) => { const beda = Number(s.ditutup!.dihitung) - Number(s.seharusnya); return <Baris key={s.id} n={n} judul={kapan(s.ditutup!.waktu)} ket={`${s.oleh}${s.ditutup!.alasan ? `, ${s.ditutup!.alasan}` : ''}`} kanan={<><B angka>{rupiah(Number(s.ditutup!.dihitung))}</B><Lencana nada={beda ? 'penting' : 'aman'} teks={bandingkan(beda)} /></>} />; })}</Daftar></View>}
      </>
    );
  }}</Ambil></Halaman>;
}
function Laci({ s, onTutup }: { s: Shift; onTutup: () => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const { isi: antre } = antrean.usePakai();
  const [uang, aturUang] = useState('');
  const [gerak, aturGerak] = useState<'setor' | 'ambil' | null>(null);
  /* Tunai dari nota yang belum terkirim sudah ada di laci, jadi ikut dihitung di sini. */
  const nunggu = s.ditutup ? 0 : antre.filter((x) => x.bisnis === bisnis.id && x.cabang === cabang).reduce((a, x) => a + Number(x.total), 0);
  const seharusnya = Number(s.seharusnya) + nunggu;
  const beda = Number(uang || 0) - seharusnya;
  const pindah = (s.laci ?? []).reduce((a, g) => a + (g.jenis === 'setor' ? 1 : -1) * Number(g.jumlah), 0);
  const baris: [string, string, string][] = [['Uang awal di laci', '', s.modal_awal], ['Tunai yang masuk', '+', s.tunai_masuk], ['Keluar atau dikembaliin', '-', s.tunai_keluar], ...(nunggu ? [['Tunai yang belum terkirim', '+', String(nunggu)] as [string, string, string]] : []), ...(s.laci?.length ? [[pindah < 0 ? 'Diambil dari laci' : 'Ditambah ke laci', pindah < 0 ? '-' : '+', String(Math.abs(pindah))] as [string, string, string]] : [])];
  return (
    <>
      <DuaKolom kiri={
        <Kartu alas="terang" style={{ overflow: 'hidden' }}>
          <View><T>Uang tunai yang harusnya ada</T><Besar nilai={seharusnya} /></View>
          <View><View style={{ position: 'absolute', right: -8, top: 0, bottom: 0, justifyContent: 'center' }}><Lompat n={3}><Gambar nama="koin" u={116} /></Lompat></View><View style={{ gap: 12, maxWidth: '66%' }}>{baris.map(([l, tanda, n], i) => <Samping key={l} n={i + 2}><T>{l}</T><T x s={20} angka>{Number(n) ? tanda : ''}{rupiah(Number(n))}</T></Samping>)}</View></View>
          {!s.ditutup && boleh('kas') && <Kotak baris lipat gap={8}><Tombol gaya="putih" teks="Ambil uang" onTekan={() => aturGerak('ambil')} /><Tombol gaya="putih" teks="Tambah uang" onTekan={() => aturGerak('setor')} /></Kotak>}
          <T s={16}>{kapan(s.dibuka)}, dibuka {s.oleh}.</T>
        </Kartu>
      } kanan={
        <Kartu n={2}>
          {s.ditutup ? <>
            <Lompat style={{ alignSelf: 'flex-start' }}><Kotak tengah alas="terang" style={{ width: 60, height: 60, borderRadius: 30 }}><CheckIcon size={34} strokeWidth={3} color={W.teks} /></Kotak></Lompat>
            <Judul s={28}>Udah ditutup</Judul><T>{kapan(s.ditutup.waktu)}, dihitung {rupiah(Number(s.ditutup.dihitung))}.</T><T x s={20}>{bandingkan(Number(s.ditutup.dihitung) - seharusnya)}</T>{s.ditutup.alasan && <T>Alasannya: {s.ditutup.alasan}</T>}
          </> : boleh('kas') ? <>
            <View style={{ gap: 4, paddingBottom: 6 }}><Judul s={26}>Tutup hari ini</Judul><T w="sekunder">Hitung uang di laci, terus tulis jumlahnya di sini.</T></View>
            <Formulir tombol="Tutup hari ini" kirim={(d) => layanan.tutupShift(cabang, uang, d('alasan') || null)} onBeres={() => { onTutup(); kabari('Sip, udah ditutup. Istirahat dulu!'); }}>
              {(salah) => <>
                <IsianUang label="Uang yang kamu hitung" name="dihitung" nilai={uang} onUbah={aturUang} salah={salah.dihitung} />
                {!!uang && <Lompat key={String(beda === 0)}><Kotak alas={beda === 0 ? 'mint' : 'peach'} r={22} px={20} py={14}><T x s={24} angka accessibilityLiveRegion="polite">{bandingkan(beda)}</T></Kotak></Lompat>}
                {!!uang && beda !== 0 && <Isian label="Kenapa beda?" name="alasan" maks={200} contoh="Misalnya: salah kasih kembalian" salah={salah.alasan} />}
              </>}
            </Formulir>
          </> : <T s={18}>Shift ini masih jalan.</T>}
        </Kartu>
      } />
      {!!s.laci?.length && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 12, paddingTop: 4 }}>Uang yang diambil atau ditambah</Judul><Daftar>{s.laci.map((g, n) => <Baris key={g.id} n={n} judul={g.alasan} ket={`${kapan(g.waktu)}, ${g.oleh}`} kanan={<><B angka>{g.jenis === 'ambil' ? '-' : '+'}{rupiah(Number(g.jumlah))}</B><Lencana nada={g.jenis === 'ambil' ? 'tunggu' : 'aman'} teks={g.jenis === 'ambil' ? 'Diambil' : 'Ditambah'} /></>} />)}</Daftar></View>}
      <Panel buka={!!gerak} onBuka={() => aturGerak(null)} judul={gerak === 'setor' ? 'Tambah uang ke laci' : 'Ambil uang dari laci'} ket={gerak === 'setor' ? 'Misalnya nambah uang kecil buat kembalian. Ini bukan jualan.' : 'Buat disetor ke bank atau dipegang pemilik. Belanja dan biaya dicatat di Pengeluaran.'}>
        {gerak && <Formulir tombol="Simpan" kirim={(d) => layanan.catatLaci(cabang, { jenis: gerak, jumlah: angkaSaja(d('jumlah')), alasan: d('alasan') })} onBeres={() => { aturGerak(null); onTutup(); kabari('Udah dicatat'); }}>
          {(salah) => <><IsianUang label="Berapa?" name="jumlah" salah={salah.jumlah} /><Isian label="Buat apa?" name="alasan" maks={160} contoh={gerak === 'ambil' ? 'Misalnya: setor ke bank' : 'Misalnya: uang kembalian'} salah={salah.alasan} /></>}
        </Formulir>}
      </Panel>
    </>
  );
}
