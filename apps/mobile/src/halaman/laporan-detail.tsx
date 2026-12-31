import { useState } from 'react';
import { View } from 'react-native';
import { beda, caraLaporan, ISI_DETAIL, jumlahnya, kataBeda, pilihBarang, ramai, SEBELUMNYA, simpulan, titikHari, untungBarang, URUT_BARANG, type UrutBarang } from '@bantu/data/laporan-detail';
import type { FiturPaket } from '@bantu/data/langganan';
import type { LaporanDetail, PeriodePanjang } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Cari, PilihKecil } from '@/ui/isian';
import { Pilihan } from '@/ui/pilihan';
import { Tren } from '@/ui/struk';
import { useLayar, W } from '@/ui/warna';
import { Catatan } from '@/komponen/alat';
import { Isi, PanelKunciPaket } from '@/komponen/kunci-paket';
import { DuaKolom } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { TanyaLaporan } from '@/komponen/tanya-laporan';
import { Daftarnya } from './laporan';

/** Buat pemilik yang paketnya belum sampai. */
export function DetailTerkunci({ kunci }: { kunci: FiturPaket }) {
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  return (
    <Kartu>
      <Lencana nada="tunggu" teks={`Paket ${kunci.paket}`} />
      <View style={{ gap: 6 }}><Judul s={26}>Laporan yang lebih detail</Judul><T>Laporan biasa tetap kebuka. Yang ini buat kamu yang mau tahu sampai ke tiap barangnya.</T></View>
      <View style={{ gap: 12 }}>{ISI_DETAIL.map((t) => <Isi key={t} teks={t} />)}</View>
      <Tombol u="besar" teks={`Lihat paket ${kunci.paket}`} onTekan={() => aturNaik(kunci)} />
      <PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} />
    </Kartu>
  );
}
export function Detail({ periode }: { periode: PeriodePanjang }) {
  const { bisnis, cabangId, kunciPaket } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil(`laporan-detail|${bisnis.id}|${cabangId}|${periode}`, () => layanan.laporanDetail(bisnis.id, cabangId, periode));
  return <Ambil dari={dari}>{(d) => {
    if (!Number(d.total.jual) && !Number(d.total.pengeluaran)) return <Keadaan gambar="laptop" judul="Belum ada yang bisa dihitung">Laporannya muncul begitu ada jualan pertama.</Keadaan>;
    const r = ramai(d), kata = simpulan(d, periode);
    const kiri = <>
      <Angkanya d={d} periode={periode} />
      {(kata.length > 0 || !kunciPaket('tanya_ai')) && <Kartu alas="krem" judul={kata.length > 0 ? 'Yang perlu kamu tahu' : 'Mau tahu lebih banyak?'}>
        {kata.length > 0 && <View style={{ gap: 12 }}>{kata.map((k) => <Kotak key={k} baris gap={12} style={{ alignItems: 'flex-start' }}><View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 9, backgroundColor: W.hijau }} /><T style={{ flex: 1 }}>{k}</T></Kotak>)}</View>}
        {!kunciPaket('tanya_ai') && <TanyaLaporan key={`${cabangId}`} periode={periode} />}
      </Kartu>}
      <BarangJualan d={d} />
    </>;
    const kanan = <>
      {d.hari.length > 1 && <Kartu><Tren judul={periode === 'kuartal' ? 'Jualan tiap minggu' : 'Jualan tiap hari'} titik={titikHari(d, periode)} /></Kartu>}
      {r.jam.length > 0 && <Kartu><Tren judul="Jam ramai" tulis={(n) => `${n} nota`} titik={r.jam.map((x) => ({ label: String(x.jam), panjang: `Jam ${x.jam} sampai ${x.jam + 1}`, nilai: x.nota }))} /></Kartu>}
      {periode !== 'hari' && r.hari.some((x) => x.jual > 0) && <Kartu><Tren judul="Hari ramai" titik={r.hari.map((x) => ({ label: x.nama.slice(0, 3), panjang: x.nama, nilai: Math.max(x.jual, 0) }))} /></Kartu>}
      {!!d.tambahan?.length && <Daftarnya judul="Tambahan di nota" isi={d.tambahan.map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: x.jenis === 'pajak' ? 'Titipan, nggak masuk hasil jualan' : 'Udah masuk hasil jualan' }))} />}
      {d.cara.length > 0 && <Daftarnya judul="Dibayar pakai apa" isi={d.cara.map((x) => ({ nama: caraLaporan(x.nama), nilai: x.jumlah, ket: `${x.banyak} kali` }))} />}
      {d.pengeluaran.length > 0 && <Daftarnya judul="Pengeluarannya ke mana" isi={d.pengeluaran.slice(0, 10).map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: `${x.banyak} kali` }))} />}
      {d.diam.length > 0 && <Kartu alas="peach" judul="Belum laku sama sekali"><T>Stoknya masih ada, tapi belum ada yang beli.</T><View style={{ gap: 14 }}>{d.diam.slice(0, 8).map((x, n) => <Kotak key={`${n}${x.nama}`} baris antara gap={14}><Kotak isi><B>{x.nama}</B><T s={16}>Sisa {jumlahnya(x.jumlah, x.satuan)}</T></Kotak>{x.nilai !== null && <B angka>{rupiah(Number(x.nilai))}</B>}</Kotak>)}</View>{d.diam.length > 8 && <T>Masih ada {d.diam.length - 8} lagi.</T>}</Kartu>}
      {!!d.pelanggan?.length && <Daftarnya judul="Pelanggan paling banyak belanja" isi={d.pelanggan.slice(0, 10).map((x) => ({ nama: x.nama, nilai: x.jumlah, ket: `${x.banyak} nota` }))} />}
    </>;
    return lebar >= 820 ? <DuaKolom key={periode} kiri={kiri} kanan={kanan} /> : <View key={periode} style={{ gap: 14 }}>{kiri}{kanan}</View>;
  }}</Ambil>;
}
function Angkanya({ d, periode }: { d: LaporanDetail; periode: PeriodePanjang }) {
  const { isi: lebar } = useLayar();
  const { total: a, sebelumnya: b } = d;
  const rata = (x: typeof a) => (x.nota ? String(Math.round(Number(x.jual) / x.nota)) : null);
  const utama = a.sisa ?? a.jual, naik = beda(utama, a.sisa === null ? b.jual : b.sisa);
  const kecil: [string, string, number | null][] = [
    ...(a.sisa === null ? [] : [['Hasil jualan', rupiah(Number(a.jual)), beda(a.jual, b.jual)] as [string, string, number | null]]),
    ...(a.modal === null ? [] : [['Modal barang', rupiah(Number(a.modal)), beda(a.modal, b.modal)] as [string, string, number | null]]),
    ['Pengeluaran', rupiah(Number(a.pengeluaran)), beda(a.pengeluaran, b.pengeluaran)], ['Nota', String(a.nota), beda(String(a.nota), String(b.nota))], ['Rata-rata nota', rupiah(Number(rata(a) ?? 0)), beda(rata(a), rata(b))],
  ];
  return (
    <Kartu>
      <View><T>{a.sisa === null ? 'Hasil jualan' : Number(a.sisa) < 0 ? 'Masih kurang' : Number(a.tanpa_modal) > 0 ? 'Sisa sementara' : 'Sisa buat kamu'}</T><Besar nilai={Math.abs(Number(utama))} s={lebar >= 820 ? 60 : 46} w={Number(utama) < 0 ? 'bahaya' : 'teks'} /><T w="sekunder">{kataBeda(naik)}{naik !== null && ` dibanding ${SEBELUMNYA[periode]}`}</T></View>
      <Petak kolom={2} gap={18}>{kecil.map(([nama, nilai, n]) => <View key={nama}><T s={16} w="sekunder">{nama}</T><T x s={20} angka>{nilai}</T><T s={16} w="sekunder">{kataBeda(n)}</T></View>)}</Petak>
      {Number(a.tanpa_modal) > 0 && a.modal !== null && <Catatan>Jualan {rupiah(Number(a.tanpa_modal))} modalnya masih kosong, jadi untungnya belum pasti.</Catatan>}
    </Kartu>
  );
}
const TAMPIL = 10;
function BarangJualan({ d }: { d: LaporanDetail }) {
  const adaModal = d.total.modal !== null;
  const [cari, aturCari] = useState('');
  const [kelompok, aturKelompok] = useState('');
  const [urut, aturUrut] = useState<UrutBarang>('laku');
  const [semua, aturSemua] = useState(false);
  const pilihan = [...new Set(d.barang.map((b) => b.kelompok).filter(Boolean))].sort();
  const isi = pilihBarang(d, { cari, kelompok, urut });
  if (!d.barang.length) return null;
  return (
    <Kartu judul="Jualan tiap barang">
      <Kotak baris lipat gap={8}><Cari alas="abu" nilai={cari} onUbah={aturCari} teks="Cari barang" />{pilihan.length > 1 && <PilihKecil alas="abu" label="Kelompok barang" opsi={[{ nilai: '', teks: 'Semua kelompok' }, ...pilihan.map((k) => ({ nilai: k, teks: k }))]} nilai={kelompok} onUbah={aturKelompok} />}</Kotak>
      {adaModal && <Pilihan tanpaLabel label="Urutkan" opsi={URUT_BARANG} nilai={urut} onUbah={aturUrut} />}
      {isi.length ? <View>{(semua ? isi : isi.slice(0, TAMPIL)).map((b, n) => { const u = untungBarang(b); return (
        <Kotak key={`${b.nama}|${b.satuan}`} baris antara gap={14} py={13} style={n > 0 && { borderTopWidth: 1, borderColor: W.garis }}>
          <Kotak isi><B>{b.nama}</B><T s={16} w="sekunder">{jumlahnya(b.jumlah, b.satuan)}</T></Kotak>
          <View style={{ alignItems: 'flex-end' }}><B angka>{rupiah(Number(b.total))}</B>{adaModal && <T s={16} w={u !== null && u < 0 ? 'bahaya' : 'sekunder'}>{u === null ? 'Modalnya kosong' : `Untung ${rupiah(u)}${Number(b.total) > 0 ? `, ${Math.round((u / Number(b.total)) * 100)}%` : ''}`}</T>}</View>
        </Kotak>); })}</View> : <T w="sekunder">Nggak ketemu. Coba kata atau pilihan lain.</T>}
      {isi.length > TAMPIL && <Tombol gaya="kedua" teks={semua ? 'Lihat sedikit aja' : `Lihat semua ${isi.length} barang`} onTekan={() => aturSemua(!semua)} />}
    </Kartu>
  );
}
