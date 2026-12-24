import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react-native';
import { biayaBikin, takaran } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { angkaSaja, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Batang, Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { useLayar, W } from '@/ui/warna';
import { bacaKhas, IsianKhas } from '@/komponen/kerjaan';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { gambarBarang } from '@/komponen/tema';
import { Hitungan } from '@/komponen/wadah';
import { JudulBagian, PanelKerja, Sepi, useKerja, type Kerja } from './dasar';

type Butuh = { bahan: Barang; perlu: number; ada: number };
/** Bahan yang dibutuhkan dibanding stoknya, dalam seperseribu satuan. */
const butuhBahan = (b: Barang | undefined, jumlah: number, semua: Barang[]): Butuh[] => (b ? takaran(b, Math.round(jumlah * 1000)) : []).flatMap((r) => { const bahan = semua.find((x) => x.id === r.barang_id); return bahan ? [{ bahan, perlu: r.perlu, ada: keRibu(bahan.stok ?? '0') }] : []; });
/** Paling banyak bisa bikin berapa dari bahan yang ada. null berarti resepnya belum diisi. */
export const bisaBikin = (b: Barang, semua: Barang[]) => { if (!b.resep.length) return null; const n = Math.max(Math.min(...butuhBahan(b, 1000, semua).map((x) => (x.perlu ? Math.floor((x.ada * 1000) / x.perlu) : Infinity))), 0); return Number.isFinite(n) ? n : null; };
const jumlahnya = (k: Kerjaan) => keRibu(k.barang[0]?.jumlah ?? '0') / 1000;
/** Biaya bikin dibagi yang bagus saja, jadi yang rusak ikut terhitung. null kalau modalnya tidak boleh dilihat. */
function biayaSatuan(k: Kerjaan, semua: Barang[], rusak: number): number | null {
  const b = semua.find((x) => x.id === k.barang[0]?.barang_id);
  const bagus = jumlahnya(k) - rusak;
  const biaya = b && b.modal !== undefined && (b.resep.length || b.hpp) ? biayaBikin(b, keRibu(k.barang[0]!.jumlah), semua) : null;
  return biaya === null || bagus <= 0 ? null : Math.round(biaya / bagus);
}

export function Produksi() {
  const kerja = useKerja('produksi');
  const { cabang } = useRuang();
  const barang = useAmbil(`bahan|${cabang}`, () => layanan.barang(cabang, ''));
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => <Ambil dari={barang}>{(b) => <Dapur isi={isi} semua={b.isi.filter((x) => !x.arsip)} kerja={kerja} segarkan={barang.ulang} />}</Ambil>}</Ambil>
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}
function Dapur({ isi, semua, kerja, segarkan }: { isi: Kerjaan[]; semua: Barang[]; kerja: Kerja; segarkan: () => void }) {
  const { isi: lebar } = useLayar();
  const luas = lebar >= 820;
  const [pilih, aturPilih] = useState(false);
  const [bikin, aturBikin] = useState<Barang | null>(null);
  const [hasil, aturHasil] = useState<Kerjaan | null>(null);
  const [cari, aturCari] = useState('');
  const jadi = semua.filter((b) => b.jenis === 'barang' || b.jenis === 'paket');
  const jalan = kerja.aktif(isi);
  const rencana = jalan.filter((k) => ['Rencana', 'Hitung bahan'].includes(k.tahap));
  const proses = jalan.filter((k) => ['Keluarkan bahan', 'Proses', 'Periksa hasil'].includes(k.tahap));
  const selesai = isi.filter((k) => k.stok_masuk && !k.dibatalkan).slice(0, 30);
  if (!jadi.length) return <Keadaan gambar="roti" judul="Belum ada yang bisa dibikin">Isi dulu barang jadinya dan resepnya di menu Hasil.</Keadaan>;
  const cocok = jadi.filter((b) => b.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const tutup = () => { aturPilih(false); aturBikin(null); aturCari(''); };
  return (
    <>
      {kerja.bisaAtur && <Tombol u="besar" Ikon={PlusIcon} teks="Bikin sekarang" luar={luas ? { alignSelf: 'flex-start' } : undefined} onTekan={() => aturPilih(true)} />}
      <View style={luas ? { flexDirection: 'row', gap: 18, alignItems: 'flex-start' } : { gap: 18 }}>
        <View style={{ flex: luas ? 1 : undefined, gap: 12 }}><JudulBagian jumlah={proses.length}>Lagi dibikin</JudulBagian>{proses.length ? proses.map((k, n) => <Adonan key={k.id} k={k} n={n} kerja={kerja} onHasil={() => aturHasil(k)} />) : <Sepi>Belum ada yang jalan.</Sepi>}</View>
        <View style={{ flex: luas ? 1 : undefined, gap: 12 }}><JudulBagian jumlah={rencana.length}>Rencana</JudulBagian>{rencana.length ? rencana.map((k, n) => <Rencana key={k.id} k={k} n={n} semua={semua} kerja={kerja} segarkan={segarkan} />) : <Sepi>Belum ada rencana.</Sepi>}</View>
      </View>
      {selesai.length > 0 && <Lipat judul="Udah jadi" ket={`${selesai.length} terakhir`}><Daftar>{selesai.map((k) => { const rusak = Number(k.rincian.hasil_rusak ?? 0); const biaya = biayaSatuan(k, semua, rusak); return <Baris key={k.id} judul={k.barang[0]?.nama ?? k.judul} ket={[k.jejak?.['Masukkan stok jadi'] && kapanKecil(k.jejak['Masukkan stok jadi']), biaya !== null && `modal ${rupiah(biaya)}`].filter(Boolean).join(', ')} kanan={<View style={{ alignItems: 'flex-end' }}><B>{angkaBiasa(String(jumlahnya(k) - rusak))} bagus</B>{rusak > 0 && <T s={15} w="sekunder">{angkaBiasa(String(rusak))} rusak</T>}</View>} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />; })}</Daftar></Lipat>}
      <Panel buka={pilih} onBuka={tutup} judul={bikin ? `Bikin ${bikin.nama}` : 'Mau bikin apa?'}>
        {bikin ? <Bikin b={bikin} semua={semua} onGanti={() => aturBikin(null)} onBeres={(k) => { tutup(); kerja.taruh(k); kabari('Masuk rencana'); }} /> : <View style={{ gap: 10 }}>
          {jadi.length > 8 && <Kotak baris><Cari alas="abu" nilai={cari} onUbah={aturCari} teks="Cari barang" /></Kotak>}
          {cocok.map((b) => { const bisa = bisaBikin(b, semua); const g = gambarBarang(b.nama); return (
            <Tekan key={b.id} skala={0.98} onTekan={() => aturBikin(b)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, backgroundColor: W.abu, padding: 10 }}><Kotak tengah alas="putih" r={16} style={{ width: 56, height: 56 }}><Gambar nama={g ?? 'pak'} u={44} /></Kotak><View style={{ flex: 1 }}><B s={18}>{b.nama}</B><T s={16} b={bisa === 0} w={bisa === 0 ? 'bahaya' : 'sekunder'}>{bisa === null ? 'Resepnya belum diisi' : bisa ? `Cukup buat ${angkaBiasa(String(bisa))} ${b.satuan_dasar}` : 'Bahannya habis'}</T></View>{b.stok !== null && <View style={{ alignItems: 'flex-end', paddingRight: 6 }}><T s={15} w="sekunder">Sisa</T><B angka>{angkaBiasa(b.stok)}</B></View>}</Tekan>
          ); })}
          {!cocok.length && <Sepi>Nggak ketemu. Coba kata lain.</Sepi>}
        </View>}
      </Panel>
      <Panel buka={!!hasil} onBuka={() => aturHasil(null)} judul="Jadinya berapa?" ket={hasil?.judul}>{hasil && <Hasil k={hasil} semua={semua} kerja={kerja} onBeres={() => { aturHasil(null); segarkan(); }} />}</Panel>
    </>
  );
}
/** Kalau semuanya cukup, daftarnya diringkas. Yang kurang selalu kelihatan. */
const Bahan = ({ butuh }: { butuh: Butuh[] }) => {
  const kurang = butuh.filter((x) => x.perlu > x.ada);
  return (
    <View style={{ gap: 11 }}>{(kurang.length ? [...kurang, ...butuh.filter((x) => x.perlu <= x.ada)] : butuh).map((x) => { const k = x.perlu > x.ada; return (
      <View key={x.bahan.id} style={{ gap: 5 }}><Kotak baris antara gap={10}><T s={16} b={k} style={{ flexShrink: 1 }}>{x.bahan.nama}</T><T s={16} b={k} w={k ? 'bahaya' : 'sekunder'} angka>{k ? `Kurang ${angkaBiasa(dariRibu(x.perlu - x.ada))}` : `${angkaBiasa(dariRibu(x.perlu))} dari ${angkaBiasa(dariRibu(x.ada))}`} {x.bahan.satuan_dasar}</T></Kotak><Batang t={8} bagian={Math.min(x.perlu / Math.max(x.ada, 1), 1)} warna={k ? 'bahaya' : 'hijau'} /></View>
    ); })}</View>
  );
};
function Rencana({ k, n, semua, kerja, segarkan }: { k: Kerjaan; n: number; semua: Barang[]; kerja: Kerja; segarkan: () => void }) {
  const butuh = butuhBahan(semua.find((b) => b.id === k.barang[0]?.barang_id), jumlahnya(k), semua);
  const kurang = butuh.filter((x) => x.perlu > x.ada);
  return (
    <Naik n={Math.min(n, 6)}><Kotak alas="putih" r={26} p={18} gap={14}>
      <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><T x s={34} angka>{angkaBiasa(k.barang[0]?.jumlah ?? '0')}</T><View style={{ flex: 1 }}><B s={18}>{k.barang[0]?.nama ?? k.judul}</B>{(!!k.tenggat || !!k.rincian.batch) && <T s={16} w="sekunder">{[k.tenggat && `Buat ${kapanKecil(k.tenggat)}`, k.rincian.batch].filter(Boolean).join(', ')}</T>}</View></Tekan>
      {!butuh.length ? <T s={16} w="sekunder">Resepnya belum diisi, jadi bahannya nggak kehitung.</T> : kurang.length ? <Bahan butuh={kurang} /> : <Kotak baris gap={8}><CheckIcon size={20} color={W.hijau} strokeWidth={3} /><T>Bahannya cukup</T></Kotak>}
      {kerja.bisaGerak && <Tombol u="besar" mati={kurang.length > 0 || kerja.sibuk === k.id} teks={kurang.length ? 'Bahannya belum cukup' : 'Ambil bahan, mulai bikin'} onTekan={async () => { if (await kerja.majukan(k, 'Proses', 'Bahannya udah keluar dari stok')) segarkan(); }} />}
    </Kotak></Naik>
  );
}
function Adonan({ k, n, kerja, onHasil }: { k: Kerjaan; n: number; kerja: Kerja; onHasil: () => void }) {
  const { bisnis } = useRuang();
  const langkah = khas(bisnis.subkategori).langkah;
  const beres = langkah.filter((l) => k.centang?.includes(l));
  const kini = langkah.find((l) => !k.centang?.includes(l));
  return (
    <Naik n={Math.min(n, 6)}><Kotak alas="putih" r={26} p={18} gap={14}>
      <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><T x s={34} angka>{angkaBiasa(k.barang[0]?.jumlah ?? '0')}</T><View style={{ flex: 1 }}><B s={18}>{k.barang[0]?.nama ?? k.judul}</B><T s={16} w="sekunder">{[kini ? `Lagi ${kini.toLowerCase()}` : 'Tinggal dihitung', k.petugas].filter(Boolean).join(', ')}</T></View></Tekan>
      <Kotak baris gap={5} accessibilityLabel={`${beres.length} dari ${langkah.length} langkah beres`}>{langkah.map((l) => <View key={l} style={{ flex: 1, height: 11, borderRadius: 6, backgroundColor: beres.includes(l) ? W.hijau : l === kini ? W.terang : W.abu }} />)}</Kotak>
      {kerja.bisaGerak && <Tombol u="besar" gaya={kini ? 'kedua' : 'utama'} Ikon={kini ? CheckIcon : undefined} mati={kerja.sibuk === k.id} teks={kini ? `${kini} beres` : 'Hitung hasilnya'} onTekan={() => (kini ? void kerja.catat(k, { centang: [...(k.centang ?? []), kini] }) : onHasil())} />}
    </Kotak></Naik>
  );
}
function Bikin({ b, semua, onGanti, onBeres }: { b: Barang; semua: Barang[]; onGanti: () => void; onBeres: (k: Kerjaan) => void }) {
  const { cabang, aktif, bisnis } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const bisa = bisaBikin(b, semua);
  const [jumlah, atur] = useState(bisa ? Math.min(bisa, 20) : 10);
  const kolom = khas(bisnis.subkategori).isian;
  return (
    <Formulir tombol="Masukin rencana" onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'produksi', { judul: '', pelanggan: '', total: '0', dibayar: '0', petugas: d('petugas') || null, barang: [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(jumlah) }], rincian: { batch: d('batch'), ...bacaKhas(kolom, d) } })}>
      {(salah) => <>
        <Kotak alas="mint" r={26} p={14} gap={6} style={{ alignItems: 'center' }}><Kotak baris gap={12} style={{ alignSelf: 'stretch' }}><TombolIkon Ikon={MinusIcon} alas="putih" u={56} label="Kurangi" mati={jumlah <= 1} onTekan={() => atur(Math.max(jumlah - 1, 1))} /><Kotak isi><Ketikan besar jenis="angka" label="Jumlah yang dibikin" maks={5} nilai={jumlah ? String(jumlah) : ''} onUbah={(t) => atur(Number(angkaSaja(t)) || 0)} /></Kotak><TombolIkon Ikon={PlusIcon} alas="putih" u={56} label="Tambah" onTekan={() => atur(Math.min(jumlah + 1, 99999))} /></Kotak><T>{b.satuan_dasar}{bisa !== null && `, bahannya cukup buat ${angkaBiasa(String(bisa))}`}</T></Kotak>
        <Galat>{salah.barang}</Galat>
        <Bahan butuh={butuhBahan(b, jumlah, semua)} />
        {aktif('batch') && <Isian label="Nomor produksi" opsional name="batch" maks={40} />}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} salah={salah[`rincian.${m.kunci}`]} />)}
        {!!orang.data?.length && <IsianPilih label="Siapa yang bikin?" opsional name="petugas" awal="" opsi={[{ nilai: '', teks: 'Belum ditentuin' }, ...orang.data.map((x) => ({ nilai: x, teks: x }))]} />}
        <Tombol gaya="polos" u="kecil" teks="Ganti barang" onTekan={onGanti} />
      </>}
    </Formulir>
  );
}
function Hasil({ k, semua, kerja, onBeres }: { k: Kerjaan; semua: Barang[]; kerja: Kerja; onBeres: () => void }) {
  const { aktif } = useRuang();
  const [rusak, aturRusak] = useState(0);
  const semuanya = jumlahnya(k);
  const biaya = biayaSatuan(k, semua, rusak);
  const awal = biayaSatuan(k, semua, 0);
  return (
    <Formulir tombol={`Masukin ${angkaBiasa(String(semuanya - rusak))} ke stok`} kirim={() => layanan.catatKerjaan(kerja.cabang, k.id, { rincian: { hasil_rusak: String(rusak) } })} onBeres={async (h) => { kerja.taruh(h); if (await kerja.majukan(h, 'Masukkan stok jadi', `${angkaBiasa(String(semuanya - rusak))} masuk stok`)) onBeres(); }}>
      {() => <>
        <Petak kolom={2} gap={10}><Kotak alas="mint" r={24} p={18}><T>Bagus</T><T x s={44} angka>{angkaBiasa(String(semuanya - rusak))}</T></Kotak><Kotak alas={rusak ? 'peach' : 'abu'} r={24} p={18}><T>Rusak</T><T x s={44} angka>{rusak}</T></Kotak></Petak>
        {aktif('hasil_rusak') ? <Hitungan label="Ada yang rusak?" nilai={rusak} onUbah={aturRusak} maks={Math.floor(semuanya)} /> : <T s={16} w="sekunder">Mau catat yang rusak? Nyalain di menu Fitur.</T>}
        {biaya !== null && <Kotak alas="krem" r={24} px={20} py={14}><T>Modal tiap {k.barang[0]?.satuan}</T><T x s={28} angka>{rupiah(biaya)}</T>{rusak > 0 && awal !== null && <T s={16}>Naik {rupiah(biaya - awal)} karena ada yang rusak</T>}</Kotak>}
      </>}
    </Formulir>
  );
}
