import { angkaBiasa } from '@bantu/data/hitung';
import { useState } from 'react';
import { View } from 'react-native';
import { Share2Icon } from 'lucide-react-native';
import { untungLaporan as untung } from '@bantu/data/harga';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { excelLaporan, PERIODE_PANJANG, tabelLaporan, tambahanLaporan } from '@bantu/data/laporan-detail';
import type { Laporan, Periode, PeriodePanjang } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { Angka, Batang, rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { Catatan } from '@/komponen/alat';
import { PanelKunciPaket } from '@/komponen/kunci-paket';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { bagikan } from '@/komponen/struk-nota';
import { TombolUnduh } from '@/komponen/tombol-unduh';
import { unduhCsv, unduhExcel } from '@/lib/unduh';
import { Detail, DetailTerkunci } from './laporan-detail';

const BENTUK = [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'detail', teks: 'Detail' }] as const;
const judulSisa = (l: Laporan) => (l.modal_kurang ? 'Sisa sementara' : untung(l) >= 0 ? 'Sisa buat kamu' : 'Masih kurang');
function tulis(l: Laporan, nama: string, tempat: string, periode: Periode) {
  const uang = (a: string, n: string | number) => `${a}: ${rupiah(Number(n))}`;
  return [`Laporan ${nama}`, `${tempat}, ${PERIODE_PANJANG.find((p) => p.nilai === periode)!.teks.toLowerCase()}`, '', uang('Hasil jualan', l.jual), ...(l.modal === null ? [] : [...(Number(l.tanpa_modal) ? [uang('Modalnya belum diisi', l.tanpa_modal)] : []), uang('Modal barang', l.modal), ...(Number(l.susut) ? [uang('Barang rusak atau hilang', l.susut!)] : [])]), uang('Pengeluaran', l.pengeluaran), ...(l.modal === null ? [] : [uang(judulSisa(l), Math.abs(untung(l)))]), '', uang('Uang masuk', l.uang_masuk), uang('Uang keluar', l.uang_keluar), uang('Diskon', l.diskon), ...tambahanLaporan(l).map(([n, x]) => uang(n, x)), ...(l.terlaris.length ? ['', 'Paling laku', ...l.terlaris.map((t) => `${t.nama}, ${angkaBiasa(t.jumlah)} ${t.satuan}: ${rupiah(Number(t.total))}`)] : [])].join('\n');
}
type Isi = { nama: string; nilai: string; ket: string };
export function Daftarnya({ judul, isi, alas, n }: { judul: string; isi: Isi[]; alas?: 'krem'; n?: number }) {
  const atas = Math.max(...isi.map((x) => Number(x.nilai)), 1);
  return <Kartu judul={judul} alas={alas} n={n}><View style={{ gap: 18 }}>{isi.map((x, i) => <View key={x.nama} style={{ gap: 8 }}><Kotak baris antara gap={14}><Kotak isi><B>{x.nama}</B><T s={16} w="sekunder">{x.ket}</T></Kotak><B angka>{rupiah(Number(x.nilai))}</B></Kotak><Batang alas={alas ? 'putih' : 'abu'} bagian={Math.max(Number(x.nilai), 0) / atas} n={i} /></View>)}</View></Kartu>;
}
/** Isinya cuma ada kalau paketnya punya. Pemilik di paket lain lihat pintunya, karyawan nggak lihat apa-apa. */
function BandingCabang({ l, onUlang }: { l: Laporan; onUlang: () => void }) {
  const { peran, kunciPaket, muatUlang } = useRuang();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const kunci = kunciPaket('banding_cabang');
  if (kunci) return peran === PEMILIK && <><Tekan skala={0.985} onTekan={() => aturNaik(kunci)} style={{ backgroundColor: W.putih, borderRadius: 28, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}><Kotak isi><Judul s={20}>{kunci.nama}</Judul><T s={16} w="sekunder">{kunci.guna}</T></Kotak><Lencana nada="tunggu" teks={`Paket ${kunci.paket}`} /></Tekan><PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); onUlang(); }} /></>;
  if (!l.cabang[0]!.banding) return null;
  const isi = [...l.cabang].sort((a, b) => Number(b.jual) - Number(a.jual));
  const atas = Math.max(...isi.map((c) => Number(c.jual)), 1);
  return <Kartu judul="Bandingin cabang"><View style={{ gap: 26 }}>{isi.map((c, n) => {
    const sisa = c.banding?.sisa == null ? null : Number(c.banding.sisa);
    const kecil: [string, string][] = [['Nota', angkaBiasa(String(c.banding?.nota ?? 0))], ['Rata-rata nota', rupiah(c.banding?.nota ? Math.round(Number(c.jual) / c.banding.nota) : 0)], ['Keluar', rupiah(Number(c.pengeluaran))], ...(sisa === null ? [] : [[sisa < 0 ? 'Masih kurang' : 'Sisanya', rupiah(Math.abs(sisa))] as [string, string]])];
    return <View key={c.id} style={{ gap: 10 }}><Kotak baris antara lipat gap={10}><B s={18}>{c.nama}</B><T x s={22} angka>{rupiah(Number(c.jual))}</T></Kotak><Batang bagian={Number(c.jual) / atas} n={n} /><Kotak baris lipat style={{ rowGap: 8 }}>{kecil.map(([a, b]) => <View key={a} style={{ width: '50%', paddingRight: 8 }}><T s={16} w="sekunder">{a}</T><B angka>{b}</B></View>)}</Kotak></View>;
  })}</View></Kartu>;
}
export default function LaporanUsaha() {
  const { bisnis, cabangId, khusus, peran, kunciPaket } = useRuang();
  const { isi: lebar } = useLayar();
  const [bentuk, aturBentuk] = useState<'biasa' | 'detail'>('biasa');
  const [dipilih, aturPeriode] = useState<PeriodePanjang>('minggu');
  const kunci = kunciPaket('laporan_detail');
  const detail = bentuk === 'detail';
  /* 90 hari cuma ada di laporan detail. */
  const periode: Periode = dipilih === 'kuartal' ? 'bulan' : dipilih;
  const tempat = bisnis.cabang.find((c) => c.id === cabangId)?.nama ?? 'Semua cabang';
  const excel = async () => {
    const h = await layanan.laporanDetail(bisnis.id, cabangId, dipilih);
    if (!h.ok) { ingatkan(h.galat.pesan); return null; }
    return unduhExcel(excelLaporan(h.data, { usaha: bisnis.nama, tempat, periode: dipilih }), `laporan-${dipilih}.xlsx`);
  };
  const csv = async () => { const h = await layanan.laporan(bisnis.id, cabangId, periode); if (!h.ok) { ingatkan(h.galat.pesan); return null; } return unduhCsv(tabelLaporan(h.data), `laporan-${periode}.csv`); };
  const dari = useAmbil(`laporan|${bisnis.id}|${cabangId}|${periode}`, () => layanan.laporan(bisnis.id, cabangId, periode));
  const luas = lebar >= 820;
  const kirim = (l: Laporan) => void bagikan('Laporan usaha', tulis(l, bisnis.nama, tempat, periode));
  return (
    <Halaman>
      <View style={{ flexDirection: lebar >= 560 ? 'row' : 'column', flexWrap: lebar >= 560 ? 'wrap' : 'nowrap', gap: 10, justifyContent: 'space-between' }}>
        {(!kunci || peran === PEMILIK) && <Pilihan tanpaLabel label="Bentuk laporan" alas="putih" opsi={BENTUK} nilai={bentuk} onUbah={aturBentuk} style={lebar >= 560 && { width: 200 }} />}
        {(!detail || !kunci) && <Pilihan tanpaLabel label="Periode" alas="putih" opsi={detail ? PERIODE_PANJANG : PERIODE_PANJANG.slice(0, 3)} nilai={detail ? dipilih : periode} onUbah={aturPeriode} style={lebar >= 560 && { width: detail ? 420 : 340 }} />}
        {khusus('unduh') && (!detail || !kunci) && <Kotak baris lipat gap={10}><TombolUnduh luar={{ flexGrow: 1 }} onCsv={csv} ketCsv={detail && dipilih === 'kuartal' ? 'Angkanya aja, 30 hari terakhir.' : undefined} onExcel={excel} />
          {!detail && dari.data && <Tombol gaya="putih" luar={{ flexGrow: 1 }} Ikon={Share2Icon} teks="Bagikan" onTekan={() => kirim(dari.data!)} />}</Kotak>}
      </View>
      {detail ? kunci ? <DetailTerkunci kunci={kunci} /> : <Detail periode={dipilih} /> : <Ambil dari={dari}>{(l) => {
        const [jual, keluar, belum, ganda, sisa] = [Number(l.jual), Number(l.pengeluaran), Number(l.tanpa_modal), Number(l.upah_ganda ?? 0), untung(l)];
        if (!jual && !keluar) return <Keadaan gambar="laptop" judul="Belum ada yang bisa dihitung">Laporannya muncul begitu ada jualan pertama.</Keadaan>;
        const adaModal = l.modal !== null;
        const baris: [string, number, Warna][] = [['Hasil jualan', jual, 'hijau'], ...(adaModal ? [...(belum > 0 ? [['Belum dihitung, modalnya kosong', belum, 'bata'] as [string, number, Warna]] : []), ['Modal barang yang terjual', Number(l.modal), 'pudar'] as [string, number, Warna], ...(Number(l.susut) ? [['Barang rusak atau hilang', Number(l.susut), 'bata'] as [string, number, Warna]] : [])] : []), ['Pengeluaran', keluar, 'pudar']];
        const utama = (
          <Kartu>
            <View><T>{adaModal ? judulSisa(l) : 'Hasil jualan'}</T><Besar nilai={adaModal ? Math.abs(sisa) : jual} s={luas ? 60 : 46} w={adaModal && sisa < 0 ? 'bahaya' : 'teks'} /></View>
            <View style={{ gap: 18 }}>{baris.map(([a, n, w], i) => <View key={a} style={{ gap: 8 }}><Kotak baris antara gap={12}><T style={{ flex: 1 }}>{a}</T><T x s={19} angka maxFontSizeMultiplier={1}>{rupiah(n)}</T></Kotak><Batang bagian={jual ? Math.min(Math.max(n / jual, 0), 1) : 1} n={i} warna={w} /></View>)}</View>
            {adaModal && l.modal_kurang > 0 && <Catatan>Ada {l.modal_kurang} penjualan yang modalnya kosong, jadi untungnya belum pasti. Isi modalnya di daftar jualan, ya.</Catatan>}
            {adaModal && ganda > 0 && <Catatan alas="mint">Upah {rupiah(ganda)} udah masuk modal barang, jadi nggak dipotong lagi dari gaji.</Catatan>}
            <T s={16} w="sekunder">{adaModal ? 'Hasil jualan dikurangi modal barang, barang rusak, dan pengeluaran yang kamu catat. Ini perkiraan, bukan buat lapor pajak.' : 'Modal dan untung cuma kelihatan buat peran yang diizinkan pemilik.'}</T>
          </Kartu>
        );
        const uang = <Kartu n={1} alas="biru" judul="Uangnya sendiri"><T>Bayar nanti baru dihitung waktu uangnya masuk.</T><View>{([['Uang masuk', l.uang_masuk], ['Uang keluar', l.uang_keluar], ['Diskon yang dikasih', l.diskon], ...tambahanLaporan(l)] as [string, string][]).map(([a, b]) => <Kotak key={a} baris antara gap={12} style={{ minHeight: 46 }}><T style={{ flex: 1 }}>{a}</T><T x s={20} angka maxFontSizeMultiplier={1}><Angka nilai={Number(b)} /></T></Kotak>)}</View></Kartu>;
        const laris = l.terlaris.length > 0 && <Daftarnya n={2} alas="krem" judul="Yang paling laku" isi={l.terlaris.map((t) => ({ nama: t.nama, nilai: t.total, ket: `${angkaBiasa(t.jumlah)}${/^\d/.test(t.satuan) ? ' x' : ''} ${t.satuan}` }))} />;
        const orang = <>
          {l.cabang.length > 1 && <BandingCabang l={l} onUlang={dari.ulang} />}
          {l.cabang.length > 1 && !l.cabang[0]!.banding && <Daftarnya judul="Tiap cabang" isi={l.cabang.map((c) => ({ nama: c.nama, nilai: c.jual, ket: `Keluar ${rupiah(Number(c.pengeluaran))}` }))} />}
          {l.karyawan.length > 0 && <Daftarnya judul="Yang melayani" isi={l.karyawan.map((k) => ({ nama: k.nama, nilai: k.jual, ket: `${angkaBiasa(String(k.nota))} nota${Number(k.diskon) ? `, diskon ${rupiah(Number(k.diskon))}` : ''}` }))} />}
        </>;
        const sales = l.sales.length > 0 && <Daftarnya judul="Tambahan harga dari sales" isi={l.sales.map((s) => ({ nama: s.nama, nilai: s.selisih, ket: `Haknya ${rupiah(Number(s.cair))}${Number(s.nunggu) ? `, ${rupiah(Number(s.nunggu))} nunggu dibayar pembeli` : ''}` }))} />;
        return luas ? <DuaKolom key={periode} kiri={<>{utama}{orang}</>} kanan={<>{uang}{laris}{sales}</>} /> : <View key={periode} style={{ gap: 14 }}>{utama}{uang}{laris}{orang}{sales}</View>;
      }}</Ambil>}
    </Halaman>
  );
}
