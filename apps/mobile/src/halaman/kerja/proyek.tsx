import { useRef, useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { alurBulanan, tanpaTahap } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import type { Kerjaan } from '@bantu/data/tipe';
import { angkaSaja, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Batang, Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian } from '@/ui/isian';
import { getar, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Keping, Pilihan } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { IsianUang, PilihCara, type CaraUang } from '@/komponen/alat';
import { DaftarBulanan } from '@/komponen/bulanan';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JudulBagian, lama, PanelKerja, PanelTambah, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const NEGO = ['Permintaan', 'Penawaran'];
const TAGIH = ['Serahkan', 'Tagih sisa'];
const JALAN = ['Disepakati', 'Kerjakan', 'Tinjau'];
/** Uang yang masuk mengisi tahap bayar dari yang paling depan. */
export function terminKini(k: Kerjaan) {
  let sisa = Number(k.dibayar);
  const isi = k.termin?.length ? k.termin : [{ nama: 'Semua biayanya', jumlah: k.total }];
  return isi.map((t) => { const masuk = Math.min(sisa, Number(t.jumlah)); sisa -= masuk; return { ...t, masuk, kurang: Number(t.jumlah) - masuk }; });
}
const kuota = (k: Kerjaan) => (k.rincian.revisi ? Number(k.rincian.revisi) : null);
const urutTenggat = (a: Kerjaan, b: Kerjaan) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z');
const lunasBeres = (k: Kerjaan) => k.tahap === 'Tagih sisa' && !sisaBayar(k);

export function Proyek({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('proyek');
  const { hak, bisnis, cabang } = useRuang();
  const berlangganan = bagian !== 'tugas' && bagian !== 'tagihan' && kerja.bisaAtur && !!alurBulanan(bisnis, cabang, 'proyek');
  const [lihat, aturLihat] = useState<'proyek' | 'langganan'>('proyek');
  /* Tagihan bulanan nggak punya tugas. Tempatnya di tab Langganan dan menu Tagihan. */
  const lepas = (isi: Kerjaan[]) => isi.filter((k) => !k.bulanan_id);
  return (
    <Halaman>
      {berlangganan && <Pilihan label="Tampilkan" tanpaLabel alas="putih" opsi={[{ nilai: 'proyek', teks: 'Proyek' }, { nilai: 'langganan', teks: 'Langganan' }]} nilai={lihat} onUbah={aturLihat} style={{ maxWidth: 380 }} />}
      <Ambil dari={kerja.dari}>{({ isi }) => { const ada = isi.filter((k) => !k.dibatalkan); return bagian === 'tugas' ? <Tugas isi={lepas(ada)} kerja={kerja} /> : bagian === 'tagihan' ? <Tagihan isi={ada} kerja={kerja} /> : berlangganan && lihat === 'langganan' ? <DaftarBulanan isi={isi} kerja={kerja} /> : <Semua isi={lepas(ada)} kerja={kerja} />; }}</Ambil>
      <PanelKerja kerja={kerja} atas={(k) => (hak('pengeluaran') && !k.bulanan_id && !NEGO.includes(k.tahap) && !k.dibatalkan ? <BiayaNyata k={k} /> : null)} />
    </Halaman>
  );
}
/** Uang yang benar-benar keluar untuk satu proyek. Catatannya sama dengan yang ada di Pengeluaran. */
function BiayaNyata({ k }: { k: Kerjaan }) {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`biaya|${k.id}`, () => layanan.pengeluaran(cabang));
  const [tambah, aturTambah] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('transfer');
  if (!dari.data) return null;
  const isi = dari.data.isi.filter((p) => p.kerjaan_id === k.id && !p.dibatalkan);
  const keluar = isi.reduce((a, p) => a + Number(p.jumlah), 0);
  const sisa = Number(k.total) - keluar;
  return (
    <Kotak alas="abu" r={24} p={16} gap={12}>
      <Kotak baris antara gap={12}><B style={{ flex: 1 }}>Biaya proyek ini</B><T x s={20} angka>{rupiah(keluar)}</T></Kotak>
      {isi.length > 0 && <View style={{ gap: 5 }}>{isi.map((p) => <Kotak key={p.id} baris antara gap={12}><T s={16} style={{ flex: 1 }}>{p.untuk}</T><T s={16} angka>{rupiah(Number(p.jumlah))}</T></Kotak>)}<Kotak alas={sisa < 0 ? 'peach' : 'putih'} r={14} px={14} py={10} style={{ marginTop: 5 }}><T s={16}>{sisa < 0 ? `Lewat ${rupiah(-sisa)} dari nilai proyek` : `Sisa ${rupiah(sisa)} dari nilai proyek`}</T></Kotak></View>}
      {tambah ? <Formulir tombol="Simpan biaya" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: d('untuk'), kelompok: 'Lainnya', jumlah: angkaSaja(d('jumlah')), cara, kerjaan_id: k.id })} onBeres={() => { aturTambah(false); dari.ulang(); kabari('Biayanya kecatat'); }}>{(salah) => <><Isian label="Buat apa?" name="untuk" maks={100} contoh="Misalnya: cetak contoh" salah={salah.untuk} /><IsianUang label="Berapa?" name="jumlah" salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}</Formulir> : boleh('pengeluaran') && <Tombol gaya="putih" teks="Catat biaya" onTekan={() => aturTambah(true)} />}
    </Kotak>
  );
}
function Tenggat({ k, kini }: { k: Kerjaan; kini: number }) {
  if (!k.tenggat) return null;
  const b = +new Date(k.tenggat) - kini;
  return <Lencana nada={b < 0 ? 'penting' : b < 2 * 86400000 ? 'tunggu' : 'biasa'} teks={b < 0 ? `Lewat ${lama(-b)}` : `${lama(b)} lagi`} />;
}

/* Proyek: yang masih nego dan yang udah jalan dipisah, supaya nggak bercampur. */
function Semua({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const { isi: lebar, tepi } = useLayar();
  const [tambah, aturTambah] = useState(false);
  const [tab, aturTab] = useState<string | null>(null);
  const [cari, aturCari] = useState('');
  const langkah = khas(bisnis.subkategori).langkah;
  const kata = cari.trim().toLowerCase();
  const cocok = isi.filter((k) => `${k.judul} ${k.pelanggan} ${k.nomor}`.toLowerCase().includes(kata)).sort(urutTenggat);
  const nego = cocok.filter((k) => NEGO.includes(k.tahap));
  const jalan = cocok.filter((k) => !NEGO.includes(k.tahap) && !lunasBeres(k));
  const beres = cocok.filter(lunasBeres);
  const kiniTab = tab ?? (jalan.length || !nego.length ? 'jalan' : 'nego');
  const kolom = Math.max(1, Math.floor(lebar / 420));
  return (
    <>
      <Kotak baris lipat gap={10}>{isi.length > 6 && <View style={{ flexGrow: 1, flexBasis: 220 }}><Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari proyek atau klien" /></Kotak></View>}{kerja.bisaAtur && <Tombol Ikon={PlusIcon} teks="Proyek baru" luar={lebar < 700 ? { flexGrow: 1 } : undefined} onTekan={() => aturTambah(true)} />}</Kotak>
      {!isi.length ? <Keadaan gambar="laptop" judul="Mulai dari permintaan pertama">Catat maunya klien, kirim penawaran, baru dikerjain setelah sepakat.</Keadaan> : <>
        <Keping label="Tahap" tepi={tepi} nyala="hijau" opsi={[{ nilai: 'jalan', teks: `Udah sepakat ${jalan.length || ''}`.trim() }, { nilai: 'nego', teks: `Masih nego ${nego.length || ''}`.trim() }]} nilai={kiniTab} onUbah={aturTab} />
        {kiniTab === 'nego' ? (nego.length ? <Petak kolom={kolom} gap={12}>{nego.map((k, n) => <Nego key={k.id} k={k} n={n} kerja={kerja} />)}</Petak> : <Sepi>Nggak ada yang lagi nego.</Sepi>)
          : jalan.length ? <Petak kolom={kolom} gap={12}>{jalan.map((k, n) => {
            const done = langkah.filter((l) => k.centang?.includes(l)).length;
            const q = kuota(k);
            const pakai = k.revisi ?? 0;
            return (
              <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={18} gap={16} style={{ flex: 1 }}>
                <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 16 }}>
                  <View style={{ gap: 6 }}><Judul s={21}>{k.judul}</Judul><Kotak baris antara lipat gap={8}><T s={16} w="sekunder" style={{ flexShrink: 1 }}>{[k.pelanggan, k.petugas].filter(Boolean).join(', ')}</T>{!TAGIH.includes(k.tahap) && <Tenggat k={k} kini={kini} />}</Kotak></View>
                  <View style={{ gap: 7 }}><Kotak baris antara gap={10}><T s={16}>{TAGIH.includes(k.tahap) ? 'Udah diserahin' : k.tahap === 'Tinjau' ? 'Lagi dilihat klien' : langkah.find((l) => !k.centang?.includes(l)) ?? 'Tinggal dikasih ke klien'}</T><B>{done} dari {langkah.length}</B></Kotak><Batang bagian={done / Math.max(langkah.length, 1)} /></View>
                  <View style={{ gap: 7 }}><Kotak baris antara gap={10}><T s={16}>{sisaBayar(k) ? 'Dibayar' : 'Lunas'}</T><T s={16} angka style={{ flexShrink: 0 }}><B>{rupiah(Number(k.dibayar))}</B> / {rupiah(Number(k.total))}</T></Kotak><Batang warna="terang" bagian={Number(k.dibayar) / Math.max(Number(k.total), 1)} /></View>
                </Tekan>
                {q !== null && <Kotak baris antara lipat gap={8}><T s={16} b={pakai > q} w={pakai > q ? 'bahaya' : 'teks'}>{pakai > q ? `Revisi lewat ${pakai - q} dari jatah` : `Revisi ${pakai} dari ${q}`}</T>{kerja.bisaGerak && !TAGIH.includes(k.tahap) && <Tombol u="kecil" gaya="abu" mati={kerja.sibuk === k.id} teks="Ada revisi" onTekan={() => void kerja.catat(k, { revisi: pakai + 1 }, 'Revisinya dicatat')} />}</Kotak>}
              </Kotak></Naik>
            );
          })}</Petak> : <Sepi>Belum ada proyek yang jalan.</Sepi>}
        {beres.length > 0 && <Lipat judul="Udah beres" ket={`${beres.length} proyek, lunas`}><Daftar>{beres.slice(0, 30).map((k) => <Baris key={k.id} judul={k.judul} ket={k.pelanggan} kanan={<B angka>{rupiah(Number(k.total))}</B>} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></Lipat>}
      </>}
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Proyek baru" ket="Belum tahu biayanya? Kosongin dulu." sesudah={(k) => { kabari('Permintaannya kecatat'); if (tanpaTahap(k, 'Penawaran')) { void kerja.majukan(k, 'Disepakati'); return; } aturTab('nego'); if (Number(k.total)) void kerja.majukan(k, 'Penawaran'); }} />
    </>
  );
}
/** Penawaran digambar seperti lembar yang dikirim ke klien. */
function Nego({ k, n, kerja }: { k: Kerjaan; n: number; kerja: Kerja }) {
  const kirim = k.tahap === 'Penawaran';
  /* Harganya udah tetap, jadi nggak lewat penawaran. */
  const langsung = tanpaTahap(k, 'Penawaran');
  const mati = kerja.sibuk === k.id;
  return (
    <Naik n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={18} gap={14} style={{ flex: 1, justifyContent: 'space-between' }}>
      <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 3 }}><Judul s={21}>{k.judul}</Judul><T s={16} w="sekunder">{k.pelanggan}, {kirim ? 'nunggu jawaban' : langsung ? 'siap dimulai' : 'belum ada harga'}</T></Tekan>
      {kirim && <Kotak alas="krem" r={22} p={16} gap={5}><T x s={28} angka>{rupiah(Number(k.total))}</T>{!!k.rincian.penawaran && <T s={16} numberOfLines={3}>{k.rincian.penawaran}</T>}{k.termin?.map((t, i) => <Kotak key={i} baris antara gap={10}><T s={16} style={{ flex: 1 }}>{t.nama}</T><B s={16} angka>{rupiah(Number(t.jumlah))}</B></Kotak>)}</Kotak>}
      {kerja.bisaAtur && (kirim ? <View style={{ gap: 8 }}><Tombol u="besar" mati={mati} teks="Klien setuju" onTekan={() => void kerja.majukan(k, 'Disepakati', `${k.pelanggan} setuju`)} /><Kotak baris gap={8}><Tombol penuh gaya="kedua" mati={mati} teks="Nego lagi" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })} /><Tombol penuh gaya="abu" mati={mati} teks="Nggak jadi" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'batal' })} /></Kotak></View>
        : langsung ? <View style={{ gap: 8 }}><Tombol u="besar" mati={mati} teks={k.alur === 'R3' ? 'Kunci tanggalnya' : 'Udah pas, lanjut'} onTekan={() => void kerja.majukan(k, 'Disepakati', `${k.judul} siap dikerjain`)} /><Tombol gaya="kedua" mati={mati} teks="Ubah" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })} /></View>
        : <Tombol u="besar" mati={mati} teks={Number(k.total) ? 'Penawarannya siap' : 'Isi harga'} onTekan={() => (Number(k.total) ? void kerja.majukan(k, 'Penawaran', 'Tinggal dikirim ke klien') : kerja.aturBuka({ id: k.id, mode: 'ubah', lalu: 'Penawaran' }))} />)}
    </Kotak></Naik>
  );
}

/* Tugas: satu daftar centang untuk semua proyek, bisa disaring per orang. */
function Tugas({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const { isi: lebar, tepi } = useLayar();
  const langkah = khas(bisnis.subkategori).langkah;
  const [siapa, aturSiapa] = useState('');
  const mulai = useRef(new Set<string>());
  const jalan = isi.filter((k) => JALAN.includes(k.tahap)).sort(urutTenggat);
  const orang = [...new Set(jalan.map((k) => k.petugas ?? '-'))];
  const tampil = jalan.filter((k) => !siapa || !orang.includes(siapa) || (k.petugas ?? '-') === siapa);
  async function tandai(k: Kerjaan, l: string) {
    getar();
    const baru = k.tahap === 'Disepakati' && !mulai.current.has(k.id);
    if (baru) mulai.current.add(k.id);
    await kerja.centang(k, k.centang?.includes(l) ? k.centang.filter((x) => x !== l) : [...(k.centang ?? []), l]);
    if (baru) { await kerja.majukan(k, 'Kerjakan'); mulai.current.delete(k.id); }
  }
  if (!jalan.length) return <Keadaan gambar="laptop" judul="Nggak ada tugas">Tugasnya muncul begitu ada proyek yang disepakati.</Keadaan>;
  return (
    <>
      {orang.length > 1 && <Keping label="Punya siapa" tepi={tepi} nyala="hijau" opsi={[{ nilai: '', teks: 'Semua' }, ...orang.map((o) => ({ nilai: o, teks: o === '-' ? 'Belum ada yang pegang' : o }))]} nilai={orang.includes(siapa) ? siapa : ''} onUbah={aturSiapa} />}
      <Petak kolom={Math.max(1, Math.floor(lebar / 400))} gap={12}>{tampil.map((k, n) => {
        const semua = langkah.every((l) => k.centang?.includes(l));
        const tinjau = k.tahap === 'Tinjau';
        const mati = kerja.sibuk === k.id;
        return (
          <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={16} gap={8} style={{ flex: 1 }}>
            <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ paddingHorizontal: 4, gap: 5 }}><B s={19}>{k.judul}</B><Kotak baris antara lipat gap={8}><T s={16} w="sekunder" style={{ flexShrink: 1 }}>{[k.pelanggan, k.petugas].filter(Boolean).join(', ')}</T><Tenggat k={k} kini={kini} /></Kotak>{!!k.mulai && <T s={16}>{[kapanKecil(k.mulai), k.rincian['khas.alamat']].filter(Boolean).join(', ')}</T>}</Tekan>
            <View style={{ gap: 6 }}>{langkah.map((l) => <Centang key={l} coret judul={l} nyala={!!k.centang?.includes(l)} mati={!kerja.bisaGerak || tinjau} onUbah={() => void tandai(k, l)} />)}</View>
            {kerja.bisaGerak && (tinjau ? <Kotak baris gap={8}><Tombol penuh mati={mati} teks="Klien cocok" onTekan={() => void kerja.majukan(k, 'Serahkan', 'Kliennya cocok, tinggal ditagih')} /><Tombol penuh gaya="kedua" mati={mati} teks="Minta revisi" onTekan={async () => { if (await kerja.catat(k, { revisi: (k.revisi ?? 0) + 1, centang: k.centang?.filter((x) => x !== langkah.at(-1)) })) await kerja.jalankan(k, () => layanan.ubahTahap(kerja.cabang, k.id, 'Kerjakan'), 'Balik dikerjain, revisinya dicatat'); }} /></Kotak>
              : semua && tanpaTahap(k, 'Tinjau') ? <Tombol u="besar" mati={mati} teks="Udah beres" onTekan={() => void kerja.majukan(k, 'Serahkan', 'Beres, tinggal ditagih')} />
              : semua && <Tombol u="besar" mati={mati} teks="Kasih ke klien" onTekan={() => void kerja.majukan(k, 'Tinjau', 'Tinggal nunggu kata klien')} />)}
          </Kotak></Naik>
        );
      })}</Petak>
    </>
  );
}

/* Tagihan: yang harus ditagih sekarang selalu di depan, tahap lainnya menyusul. */
function Tagihan({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang } = useRuang();
  const { isi: lebar } = useLayar();
  const ada = isi.filter((k) => !NEGO.includes(k.tahap) && Number(k.total) > 0 && !lunasBeres(k)).sort((a, b) => Number(TAGIH.includes(b.tahap)) - Number(TAGIH.includes(a.tahap)) || urutTenggat(a, b));
  const [bayar, aturBayar] = useState<{ k: Kerjaan; nama: string; kurang: number } | null>(null);
  const [cara, aturCara] = useState<CaraUang>('transfer');
  if (!ada.length) return <Keadaan gambar="koin" judul="Semua udah lunas">Proyek yang disepakati bakal muncul di sini.</Keadaan>;
  return (
    <>
      <Kotak alas="krem" r={28} p={20}><T>Yang harus ditagih</T><Besar nilai={ada.reduce((a, k) => a + sisaBayar(k), 0)} s={44} /></Kotak>
      <Petak kolom={lebar >= 860 ? 2 : 1} gap={12}>{ada.map((k, n) => { const t = terminKini(k); const giliran = t.findIndex((x) => x.kurang > 0); return (
        <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={14} gap={10} style={{ flex: 1 }}>
          <Tekan skala={0.985} label={`Buka ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ paddingHorizontal: 6, paddingTop: 4, gap: 2 }}><B s={19}>{k.judul}</B><T s={16} w="sekunder">{k.pelanggan}, {TAGIH.includes(k.tahap) ? 'udah diserahin' : 'masih jalan'}</T></Tekan>
          {t.map((x, i) => <Kotak key={i} baris gap={10} alas={!x.kurang ? 'mint' : i === giliran ? 'abu' : 'putih'} r={20} px={16} py={10} style={{ minHeight: 62 }}><Kotak isi><B>{x.nama}</B><T s={16} angka>{rupiah(Number(x.jumlah))}{x.masuk > 0 && x.kurang > 0 ? `, masuk ${rupiah(x.masuk)}` : ''}</T></Kotak>{!x.kurang ? <Lencana nada="aman" teks="Lunas" /> : i !== giliran ? <T s={16} w="sekunder">Nanti</T> : kerja.bisaTerimaUang && <Tombol teks="Terima" mati={kerja.sibuk === k.id} onTekan={() => aturBayar({ k, nama: x.nama, kurang: x.kurang })} />}</Kotak>)}
          {k.tahap === 'Serahkan' && kerja.bisaGerak && <Tombol gaya="kedua" mati={kerja.sibuk === k.id} teks={sisaBayar(k) ? 'Tagih sisanya' : 'Tutup proyek'} onTekan={() => void kerja.majukan(k, 'Tagih sisa', sisaBayar(k) ? 'Tinggal nunggu bayarannya' : 'Proyeknya beres')} />}
        </Kotak></Naik>
      ); })}</Petak>
      <Panel buka={!!bayar} onBuka={() => aturBayar(null)} judul={bayar?.nama ?? ''} ket={bayar ? `${bayar.k.pelanggan}, ${bayar.k.judul}` : undefined}>{bayar && <Formulir tombol="Uangnya udah masuk" kirim={(d) => layanan.bayarKerjaan(cabang, bayar.k.id, angkaSaja(d('jumlah')), cara)} onBeres={(h) => { const { nama } = bayar; aturBayar(null); kerja.taruh(h); kabari(`${nama} kecatat`); }}>{(salah) => <><IsianUang label="Berapa yang masuk?" name="jumlah" awal={String(bayar.kurang)} pilihIsi salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}</Formulir>}</Panel>
    </>
  );
}
