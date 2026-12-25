import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { PlusIcon, PrinterIcon, Share2Icon, TruckIcon } from 'lucide-react-native';
import { tanpaTahap } from '@bantu/data/alur';
import type { IsiStruk } from '@bantu/data/cetak';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import type { Kerjaan, Pelanggan } from '@bantu/data/tipe';
import { desimal, formatJam, formatPanjang, formatTanggal, kapanKecil } from '@/lib/format';
import { layanan, perangkat } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Keadaan, Lencana } from '@/ui/daftar';
import { Batang, Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { KertasCetak } from '@/ui/struk';
import { useLayar, W } from '@/ui/warna';
import { PilihCara, type CaraUang } from '@/komponen/alat';
import { Halaman } from '@/komponen/kerangka';
import { Cara } from '@/komponen/pilih-alur';
import { dariNota, JumlahBaris, teksJumlah } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { bagikan } from '@/komponen/struk-nota';
import { JAM, lama, PanelKerja, PanelTambah, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const HARI = 24 * JAM;
const BARU = ['Pesan', 'Periksa batas kredit'];
const terkirim = (k: Kerjaan, n: number) => (k.kiriman ?? []).reduce((a, x) => a + keRibu(x.jumlah[n] ?? '0'), 0);
const kurang = (k: Kerjaan) => k.barang.some((b, n) => terkirim(k, n) < keRibu(b.jumlah));
/** Jatuh tempo dihitung dari barang diterima. */
export const jatuhTempo = (k: Kerjaan) => +new Date(k.jejak?.Terima ?? k.tenggat ?? k.dibuat ?? Date.now()) + (parseInt(k.rincian['khas.tempo'] ?? '0', 10) || 0) * HARI;

export function Grosir({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pesanan');
  const { bisnis, cabang, hak } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [lagi, aturLagi] = useState<Kerjaan | null>(null);
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  /* Tanpa izin lihat pelanggan, tagihan dan batasnya nggak ditampilin, bukan ditulis nol. */
  const orang = hak('pelanggan') ? kenal.data?.isi ?? null : null;
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'tagihan' ? <Tagihan isi={kerja.aktif(isi)} orang={orang ?? []} kerja={kerja} /> : <Pesanan isi={isi} orang={orang} kerja={kerja} onBerubah={kenal.ulang} />)}</Ambil>
      <PanelKerja kerja={kerja} atas={(k) => (k.alur === 'G3' && kerja.bisaAtur && katalog.data && !k.dibatalkan ? <Tombol u="besar" teks="Pesan lagi kayak gini" onTekan={() => { kerja.aturBuka(null); aturLagi(k); }} /> : null)} />
      {/* Isinya disalin dari kiriman lama, harganya tetap dihitung dari daftar yang sekarang. */}
      <PanelTambah key={lagi?.id} kerja={kerja} buka={!!lagi} onBuka={() => aturLagi(null)} judul="Kiriman berikutnya" ket="Pastiin jumlahnya masih sama." mula={lagi ? { alur: 'G3', pelanggan: lagi.pelanggan, barang: dariNota(lagi.barang, (katalog.data?.isi ?? []).filter((b) => !b.arsip)).map(({ barang_id, satuan_id, jumlah }) => ({ barang_id, satuan_id, jumlah, total: '' })), rincian: lagi.rincian } : undefined} sesudah={(k) => { kenal.ulang(); kabari(`${k.nomor} udah kecatat`); }} />
    </Halaman>
  );
}
/** Sisa di semua cabang, sama dengan yang dipakai layanan waktu memeriksa batas. */
const utang = (nama: string | null, isi: Kerjaan[], p?: Pelanggan) => (p?.sisa_pesanan !== undefined ? Number(p.sisa_pesanan) : isi.filter((k) => k.pelanggan === nama && !k.dibatalkan).reduce((a, k) => a + sisaBayar(k), 0)) + Number(p?.belum_bayar ?? 0);

/* Pesanan: dicek, dimuat, lalu di jalan. Tiap tahap satu daftar, jadi nggak perlu digulir jauh. */
function Pesanan({ isi, orang, kerja, onBerubah }: { isi: Kerjaan[]; orang: Pelanggan[] | null; kerja: Kerja; onBerubah: () => void }) {
  const { isi: lebar, tepi } = useLayar();
  const [tambah, aturTambah] = useState(false);
  const [kirim, aturKirim] = useState<Kerjaan | null>(null);
  const [sampai, aturSampai] = useState<Kerjaan | null>(null);
  const [surat, aturSurat] = useState<{ k: Kerjaan; n: number } | null>(null);
  const [cari, aturCari] = useState('');
  const [tahap, aturTahap] = useState<string | null>(null);
  const kata = cari.trim().toLowerCase();
  const jalan = kerja.aktif(isi).filter((k) => !['Terima', 'Tagih'].includes(k.tahap) && `${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata)).sort((a, b) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z'));
  const bagi: [string, Kerjaan[]][] = [['Baru masuk', jalan.filter((k) => BARU.includes(k.tahap))], ['Siap dimuat', jalan.filter((k) => k.tahap === 'Alokasikan stok')], ['Di jalan', jalan.filter((k) => k.tahap === 'Kirim')]];
  const [namaTahap, tampil] = bagi.find((b) => b[0] === tahap) ?? bagi.find((b) => b[1].length) ?? bagi[0]!;
  const dikirim = isi.find((k) => k.id === kirim?.id) ?? null;
  return (
    <>
      <Kotak baris lipat gap={10}><View style={{ flexGrow: 1, flexBasis: 220 }}><Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari toko atau barang" /></Kotak></View>{kerja.bisaAtur && <Tombol Ikon={PlusIcon} teks="Catat pesanan" luar={{ flexGrow: 1 }} onTekan={() => aturTambah(true)} />}</Kotak>
      {!jalan.length ? (kata ? <Sepi>Nggak ketemu. Coba kata lain.</Sepi> : <Keadaan gambar="truk" judul="Nggak ada yang harus dikirim">Pesanan yang udah diterima toko ada di menu Tagihan.</Keadaan>) : <>
        <Keping label="Tahap" tepi={tepi} nyala="hijau" opsi={bagi.map(([t, k]) => ({ nilai: t, teks: k.length ? `${t} ${k.length}` : t }))} nilai={namaTahap} onUbah={aturTahap} />
        {!tampil.length && <Sepi>Kosong</Sepi>}
        <Petak kolom={Math.max(1, Math.floor(lebar / 400))} gap={12}>{tampil.map((x, n) => {
          const baru = BARU.includes(x.tahap);
          const p = orang?.find((y) => y.nama.toLowerCase() === x.pelanggan?.toLowerCase());
          const u = utang(x.pelanggan, isi, p);
          const batas = Number(p?.batas ?? 0);
          /* Diambil di gudang dan dibayar di tempat, jadi nggak nambah tagihan. */
          const ambil = tanpaTahap(x, 'Kirim');
          const lewat = !ambil && batas > 0 && u > batas;
          return (
            <Naik key={x.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={18} gap={14} style={{ flex: 1, justifyContent: 'space-between' }}>
              <Tekan skala={0.985} label={`Buka ${x.nomor}, ${x.pelanggan}`} onTekan={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} style={{ gap: 2 }}>
                <Judul s={21}>{x.pelanggan}</Judul><Kotak baris antara gap={10}><T x s={24} angka>{rupiah(Number(x.total))}</T>{!!x.tenggat && <T s={16} w="sekunder">{kapanKecil(x.tenggat)}</T>}</Kotak>
                <Cara k={x} />{!!(x.rincian['khas.area'] || x.rincian['khas.rutin']) && <T s={16}>{[x.rincian['khas.area'], x.rincian['khas.sales'] && `sales ${x.rincian['khas.sales']}`, x.rincian['khas.rutin'] && `rutin ${x.rincian['khas.rutin']}`].filter(Boolean).join(', ')}</T>}
                {baru && <T s={16} w="sekunder" numberOfLines={2} style={{ paddingTop: 4 }}>{x.barang.map((b) => `${angkaBiasa(b.jumlah)} ${b.satuan} ${b.nama}`).join(', ') || x.judul}</T>}
              </Tekan>
              {baru ? !ambil && orang && (
                <Kotak alas={lewat ? 'peach' : 'abu'} r={20} p={14} gap={8}><Kotak baris antara gap={10}><T s={16}>Utang toko ini</T><B angka>{rupiah(u)}</B></Kotak>{batas > 0 && <Batang alas="putih" bagian={Math.min(u / batas, 1)} warna={lewat ? 'bahaya' : 'hijau'} />}<T s={16} b={lewat}>{!batas ? 'Batasnya belum diatur' : lewat ? `Lewat ${rupiah(u - batas)} dari batas` : `Batasnya ${rupiah(batas)}`}</T></Kotak>
              ) : (
                <View style={{ gap: 11 }}>{x.barang.map((b, i) => <View key={i} style={{ gap: 6 }}><Kotak baris antara gap={10}><B s={16} numberOfLines={1} style={{ flex: 1 }}>{b.nama}</B><T s={16} angka>{angkaBiasa(dariRibu(terkirim(x, i)))} dari {angkaBiasa(b.jumlah)} {b.satuan}</T></Kotak><Batang t={9} bagian={terkirim(x, i) / Math.max(keRibu(b.jumlah), 1)} /></View>)}
                  {!!x.kiriman?.length && <Kotak baris lipat gap={8}>{x.kiriman.map((_, i) => <Tombol key={i} u="kecil" gaya="abu" teks={x.kiriman!.length > 1 ? `Surat jalan ${i + 1}` : 'Surat jalan'} onTekan={() => aturSurat({ k: x, n: i })} />)}</Kotak>}</View>
              )}
              {kerja.bisaGerak && (baru ? <Tombol mati={kerja.sibuk === x.id} gaya={lewat ? 'kedua' : 'utama'} teks="Siapin barang" onTekan={() => void kerja.majukan(x, 'Alokasikan stok', 'Barangnya udah disisihin')} />
                : ambil ? <Tombol mati={kerja.sibuk === x.id} teks={sisaBayar(x) ? 'Bayar dan dibawa' : 'Udah dibawa'} onTekan={() => void kerja.majukan(x, 'Lunas', `${x.pelanggan} udah bawa barangnya`)} />
                : kurang(x) ? <Tombol Ikon={TruckIcon} mati={kerja.sibuk === x.id} teks={x.kiriman?.length ? 'Kirim sisanya' : 'Kirim'} onTekan={() => aturKirim(x)} />
                  : x.tahap === 'Kirim' && <View style={{ gap: 8 }}><Tombol mati={kerja.sibuk === x.id} teks="Udah diterima toko" onTekan={() => void kerja.majukan(x, 'Tagih', `${x.pelanggan} masuk Tagihan`)} />{x.barang.length > 0 && <Tombol gaya="kedua" mati={kerja.sibuk === x.id} teks="Ada yang kurang" onTekan={() => aturSampai(x)} />}</View>)}
            </Kotak></Naik>
          );
        })}</Petak>
      </>}
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Pesanan baru" ket="Harga grosirnya ikut jumlah yang dipesan." sesudah={(k) => { onBerubah(); kabari(`${k.nomor} udah kecatat`); }} />
      <Panel buka={!!dikirim} onBuka={() => aturKirim(null)} judul={`Kirim ke ${dikirim?.pelanggan ?? ''}`} ket="Isi yang beneran dimuat ke mobil.">{dikirim && <Muat k={dikirim} onBeres={(h) => { aturKirim(null); kerja.taruh(h); aturSurat({ k: h, n: h.kiriman!.length - 1 }); }} />}</Panel>
      <Panel buka={!!sampai} onBuka={() => aturSampai(null)} judul={`Yang diterima ${sampai?.pelanggan ?? ''}`} ket="Tokonya cuma ditagih yang beneran sampai.">{sampai && <TerimaKurang k={sampai} onBeres={(h) => { aturSampai(null); kerja.taruh(h); void kerja.majukan(h, 'Tagih', `${h.pelanggan} masuk Tagihan`); }} />}</Panel>
      <Panel buka={!!surat} onBuka={() => aturSurat(null)} judul="Surat jalan">{surat && <SuratJalan k={surat.k} n={surat.n} />}</Panel>
    </>
  );
}
function Muat({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { aktif, cabang } = useRuang();
  const sisa = k.barang.map((b, n) => Math.max(keRibu(b.jumlah) - terkirim(k, n), 0));
  const [jumlah, atur] = useState(() => teksJumlah(sisa));
  const bisa = aktif('kirim_sebagian');
  return (
    <Formulir tombol="Berangkat" onBeres={onBeres} kirim={() => layanan.kirimBarang(cabang, k.id, jumlah.map((j) => desimal(j) || '0'))}>
      {(salah) => bisa ? <JumlahBaris judul="Yang dimuat" kata="Belum dikirim" barang={k.barang} sisa={sisa} nilai={jumlah} onUbah={atur} salah={salah.jumlah} />
        : <><View style={{ gap: 8 }}>{k.barang.map((b, i) => <Kotak key={i} baris antara alas="abu" r={20} px={18} py={14} gap={12}><B style={{ flex: 1 }}>{b.nama}</B><T angka>{angkaBiasa(dariRibu(sisa[i]!))} {b.satuan}</T></Kotak>)}</View><T s={16} w="sekunder">Mau kirim sebagian dulu? Nyalain di menu Fitur.</T></>}
    </Formulir>
  );
}
/** Yang sampai lebih sedikit dari yang dikirim. Tokonya cuma ditagih yang beneran diterima, selisihnya dicatat hilang. */
function TerimaKurang({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const semua = k.barang.map((b) => keRibu(b.jumlah));
  const [jumlah, atur] = useState(() => teksJumlah(semua));
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [lebih, aturLebih] = useState<string | null>(null);
  return (
    <Formulir tombol="Simpan" onBeres={onBeres} kirim={async (d) => {
      const h = await layanan.terimaKiriman(cabang, k.id, { jumlah: jumlah.map((j) => desimal(j) || '0'), alasan: d('alasan'), ...(lebih && { cara }) });
      if (!h.ok && h.galat.isian.cara) aturLebih(h.galat.isian.cara);
      return h;
    }}>
      {(salah) => <><JumlahBaris judul="Yang beneran sampai" kata="Dikirim" barang={k.barang} sisa={semua} nilai={jumlah} onUbah={atur} salah={salah.jumlah} /><Isian label="Kenapa kurang?" name="alasan" maks={160} salah={salah.alasan} />{lebih && <PilihCara label={lebih} nilai={cara} onUbah={aturCara} />}</>}
    </Formulir>
  );
}
/** Surat jalan sengaja tanpa harga, karena dibawa sopir. */
function SuratJalan({ k, n }: { k: Kerjaan; n: number }) {
  const { bisnis } = useRuang();
  const { printer } = perangkat.usePakai();
  const router = useRouter();
  const [lihat, aturLihat] = useState(false);
  const x = k.kiriman![n]!;
  const nomor = `${k.nomor}/${n + 1}`;
  const barang = k.barang.flatMap((b, i) => (keRibu(x.jumlah[i] ?? '0') > 0 ? [{ nama: b.nama, jumlah: `${angkaBiasa(x.jumlah[i]!)} ${b.satuan}` }] : []));
  const tujuan = `${k.pelanggan}${k.rincian.kirim ? `, ${k.rincian.kirim}` : ''}`;
  const waktu = `${formatPanjang(x.waktu)} ${formatJam(x.waktu)}`;
  const isi: IsiStruk = { nama: bisnis.nama, ket: [bisnis.nota.alamat, `Surat jalan ${nomor}`, waktu].filter((t): t is string => !!t), baris: barang.map((b) => ({ judul: b.nama, nilai: b.jumlah })), total: [], bawah: [['Buat', tujuan], ...(k.petugas ? [['Dibawa', k.petugas] as [string, string]] : []), ['Yang terima', '']], penutup: '' };
  const teks = [bisnis.nama, `Surat jalan ${nomor}`, waktu, '', `Buat ${tujuan}`, ...barang.map((b) => `${b.jumlah} ${b.nama}`)].join('\n');
  return (
    <View style={{ gap: 12 }}>
      {lihat && printer ? <KertasCetak isi={isi} kertas={printer} /> : (
        <Kotak alas="putih" r={24} p={20} gap={14} style={{ borderWidth: 2, borderColor: W.teks }}>
          <Kotak baris antara gap={12} style={{ alignItems: 'flex-start', borderBottomWidth: 2, borderColor: W.teks, paddingBottom: 12 }}><Judul s={19} style={{ flex: 1 }}>{bisnis.nama}</Judul><T s={16} rata="right">{nomor}</T></Kotak>
          <View><T>Buat <B>{tujuan}</B></T><T s={16} w="sekunder">{waktu}{k.petugas ? `, dibawa ${k.petugas}` : ''}</T></View>
          <View style={{ borderTopWidth: 2, borderBottomWidth: 2, borderColor: W.abu, paddingVertical: 8 }}>{barang.map((b, i) => <Kotak key={i} baris antara gap={12} py={6}><T style={{ flex: 1 }}>{b.nama}</T><B angka>{b.jumlah}</B></Kotak>)}</View>
          <Kotak baris gap={20}>{['Yang kirim', 'Yang terima'].map((t) => <View key={t} style={{ flex: 1, height: 84, borderBottomWidth: 2, borderColor: W.garis }}><T s={16} rata="center">{t}</T></View>)}</Kotak>
        </Kotak>
      )}
      <Kotak baris gap={8}><Tombol penuh gaya="kedua" Ikon={PrinterIcon} teks={lihat ? 'Tutup' : 'Cetak'} onTekan={() => { if (printer) aturLihat(!lihat); else kabari('Printernya belum dipilih', { teks: 'Pilih', jalankan: () => router.replace('/perangkat' as never) }); }} /><Tombol penuh gaya="kedua" Ikon={Share2Icon} teks="Bagikan" onTekan={() => void bagikan(`Surat jalan ${nomor}`, teks)} /></Kotak>
    </View>
  );
}

/* Tagihan: dikumpulkan per toko, yang paling telat paling atas. */
function Tagihan({ isi, orang, kerja }: { isi: Kerjaan[]; orang: Pelanggan[]; kerja: Kerja }) {
  const kini = useKini();
  const { isi: lebar } = useLayar();
  const [cari, aturCari] = useState('');
  const nota = isi.filter((k) => ['Terima', 'Tagih'].includes(k.tahap));
  const toko = [...new Set(nota.map((k) => k.pelanggan ?? 'Tanpa nama'))].map((nama) => { const k = nota.filter((x) => (x.pelanggan ?? 'Tanpa nama') === nama).sort((a, b) => jatuhTempo(a) - jatuhTempo(b)); return { nama, k, sisa: k.reduce((a, x) => a + sisaBayar(x), 0), dulu: jatuhTempo(k[0]!) }; }).sort((a, b) => a.dulu - b.dulu);
  const jml = (f: (w: number) => boolean) => nota.filter((k) => f(jatuhTempo(k))).reduce((a, k) => a + sisaBayar(k), 0);
  const [telat, minggu] = [jml((w) => w < kini), jml((w) => w >= kini && w < kini + 7 * HARI)];
  const tampil = toko.filter((t) => t.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  if (!nota.length) return <Keadaan gambar="koin" judul="Nggak ada tagihan">Pesanan yang udah diterima toko bakal ditagih dari sini.</Keadaan>;
  return (
    <>
      <Kotak alas="putih" r={28} p={20} gap={14}><View><T>Semua tagihan</T><Besar nilai={jml(() => true)} s={42} /></View>
        <Kotak baris gap={10} style={{ alignItems: 'stretch' }}>{([['Udah telat', telat, telat ? 'peach' : 'abu'], ['Minggu ini', minggu, 'krem']] as const).map(([t, n, w]) => <Kotak key={t} isi alas={w} r={20} p={14}><T s={16}>{t}</T><Besar nilai={n} s={21} /></Kotak>)}</Kotak></Kotak>
      {toko.length > 6 && <Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari toko" /></Kotak>}
      {!tampil.length && <Sepi>Nggak ketemu. Coba kata lain.</Sepi>}
      <Petak kolom={lebar >= 860 ? 2 : 1} gap={12}>{tampil.map((t, n) => { const batas = Number(orang.find((x) => x.nama === t.nama)?.batas ?? 0); return (
        <Naik key={t.nama} n={Math.min(n, 6)}><Kotak alas="putih" r={26} p={12} gap={10}>
          <Kotak baris antara gap={12} px={6} style={{ paddingTop: 4 }}><View style={{ flex: 1 }}><Judul s={20}>{t.nama}</Judul>{batas > 0 && <T s={16} w="sekunder">Batas {rupiah(batas)}</T>}</View><T x s={21} angka>{rupiah(t.sisa)}</T></Kotak>
          {t.k.map((k) => { const beda = kini - jatuhTempo(k); return (
            <Kotak key={k.id} alas="abu" r={20} p={12} gap={10}>
              <Tekan skala={0.985} label={`Buka ${k.nomor}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ minHeight: 44, gap: 6 }}><Kotak baris antara gap={10}><B>{k.nomor}</B><B angka>{rupiah(sisaBayar(k))}</B></Kotak><Kotak baris antara lipat gap={8}><Lencana nada={beda > 0 ? 'penting' : 'tunggu'} teks={beda > 0 ? `Telat ${lama(beda)}` : `Bayar sebelum ${formatTanggal(new Date(jatuhTempo(k)).toISOString())}`} />{Number(k.dibayar) > 0 && <T s={15} w="sekunder">dari {rupiah(Number(k.total))}</T>}</Kotak></Tekan>
              {kerja.bisaTerimaUang && <Tombol gaya={beda > 0 ? 'utama' : 'putih'} mati={kerja.sibuk === k.id} teks={sisaBayar(k) ? 'Terima bayaran' : 'Tutup'} onTekan={() => (sisaBayar(k) ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Lunas' }) : void kerja.majukan(k, 'Lunas', 'Lunas'))} />}
            </Kotak>
          ); })}
        </Kotak></Naik>
      ); })}</Petak>
    </>
  );
}
