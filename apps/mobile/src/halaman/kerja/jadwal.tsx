import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { alurBulanan, alurCabang, berpaket, tertahan } from '@bantu/data/alur';
import { hargaBerlaku } from '@bantu/data/harga';
import { tambahanRamai } from '@bantu/data/kelas';
import { khas } from '@bantu/data/khas';
import type { Kerjaan } from '@bantu/data/tipe';
import { awalHari, tanggalKe } from '@bantu/data/waktu';
import { formatHari, formatJam } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tautan, Tekan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Lompat, Naik, rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih } from '@/ui/isian';
import { ingatkan } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping, Pilihan } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { DaftarBulanan } from '@/komponen/bulanan';
import { PermintaanBooking } from '@/komponen/booking';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { dariNota, kirimPilih } from '@/komponen/pilih-banyak';
import { hargaKerja } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JAM, JudulBagian, lama, PanelKerja, PanelTambah, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';
import { DaftarKelas } from './kelas';
import { DaftarPaket, Datang } from './paket';

/** Tinggi satu jam. Setengah jam jadi 46, jadi janji terpendek tetap enak ditekan. */
const TINGGI = 96;
/* Krem dipakai buat latar jam ramai, jadi kotak janji pakai warna lain. */
const ALAS: Warna[] = ['mint', 'biru', 'peach'];
const pada = (k: Kerjaan) => +new Date(k.mulai!);
const beresnya = (k: Kerjaan) => Math.max(+new Date(k.tenggat ?? k.mulai!), pada(k) + JAM / 2);

/** Janji yang jamnya beririsan dijejer, supaya tidak saling menutupi. */
function jejer(isi: Kerjaan[]) {
  const rapi = isi.map((k) => ({ k, a: pada(k), z: beresnya(k), jalur: 0, dari: 1 })).sort((x, y) => x.a - y.a);
  for (let i = 0; i < rapi.length;) {
    let [j, akhir] = [i, rapi[i]!.z];
    while (rapi[j + 1] && rapi[j + 1]!.a < akhir) { j += 1; akhir = Math.max(akhir, rapi[j]!.z); }
    const grup = rapi.slice(i, j + 1);
    const ujung: number[] = [];
    for (const x of grup) { const n = ujung.findIndex((z) => z <= x.a); x.jalur = n < 0 ? ujung.length : n; ujung[x.jalur] = x.z; }
    for (const x of grup) x.dari = ujung.length;
    i = j + 1;
  }
  return rapi;
}

type Lihat = 'kelas' | 'kalender' | 'paket' | 'langganan';
export function Jadwal({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('jadwal');
  const { bisnis, cabang } = useRuang();
  const lebar = useLayar().isi;
  const berkelas = !!khas(bisnis.subkategori).kelas;
  const [pilih, aturLihat] = useState<Lihat | null>(null);
  /* Paket lama tetap kelihatan walau cara jualannya udah nggak dipakai. */
  const berjatah = alurCabang(bisnis, cabang).some((a) => a.paket) || !!kerja.dari.data?.isi.some(berpaket);
  const opsi: { nilai: Lihat; teks: string }[] = [...(berkelas ? [{ nilai: 'kelas' as const, teks: 'Kelas' }] : []), { nilai: 'kalender', teks: berkelas ? 'Privat' : 'Kalender' }, ...(berjatah ? [{ nilai: 'paket' as const, teks: 'Paket' }] : []), ...(kerja.bisaAtur && alurBulanan(bisnis, cabang, 'jadwal') ? [{ nilai: 'langganan' as const, teks: 'Langganan' }] : [])];
  const lihat = opsi.some((x) => x.nilai === pilih) ? pilih! : opsi[0]!.nilai;
  /* Peserta kelas punya layar sendiri, jadi tidak memenuhi kalender dan antrean. */
  const lepas = (isi: Kerjaan[]) => isi.filter((k) => !k.kelas_id && !k.bulanan_id);
  return (
    <Halaman>
      <PermintaanBooking onMasuk={kerja.dari.ulang} />
      {opsi.length > 1 && bagian !== 'antrean' && <Pilihan label="Tampilkan" tanpaLabel alas="putih" kolom={opsi.length > 3 && lebar < 600 ? 2 : opsi.length} opsi={opsi} nilai={lihat} onUbah={aturLihat} style={{ maxWidth: lebar < 600 ? undefined : 160 * opsi.length }} />}
      <Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'antrean' ? <Antrean isi={lepas(isi)} kerja={kerja} /> : lihat === 'kelas' ? <DaftarKelas isi={isi} kerja={kerja} /> : lihat === 'paket' ? <DaftarPaket isi={isi} kerja={kerja} /> : lihat === 'langganan' ? <DaftarBulanan isi={isi} kerja={kerja} /> : <KalenderJanji isi={lepas(isi)} kerja={kerja} />)}</Ambil>
      <PanelKerja kerja={kerja} atas={(k) => <Aksi k={k} kerja={kerja} />} />
    </Halaman>
  );
}
/** Datang, selesai, atau tidak datang. Selesai sekalian menerima bayarannya. */
function Aksi({ k, kerja }: { k: Kerjaan; kerja: Kerja }) {
  if (!kerja.bisaGerak || k.dibatalkan || k.kelas_id || k.bulanan_id || k.tahap === 'Selesai') return null;
  if (berpaket(k)) return <Datang k={k} kerja={kerja} />;
  const hadir = k.tahap === 'Hadir';
  /* Uangnya belum masuk, jadi janjinya belum pasti. */
  const tahan = hadir ? null : tertahan('booking', k, 'Konfirmasi');
  const mati = kerja.sibuk === k.id;
  return (
    <Kotak alas="abu" r={24} p={14} gap={8}>
      {tahan && <T style={{ paddingHorizontal: 4, paddingBottom: 4 }}>{tahan.kode === 'belum_muka' ? 'Jamnya belum dikunci. Nunggu uang mukanya dulu.' : 'Jamnya belum dikunci. Nunggu dibayar lunas dulu.'}</T>}
      {tahan ? <Tombol u="besar" mati={mati} teks={tahan.kode === 'belum_muka' ? 'Terima uang muka' : 'Terima bayarannya'} onTekan={() => void kerja.majukan(k, 'Konfirmasi', `Jam ${k.pelanggan} udah dikunci`)} />
        : hadir ? <Beres k={k} kerja={kerja} besar /> : <Tombol u="besar" mati={mati} teks={k.alur === 'J5' ? 'Udah dititip' : 'Udah datang'} onTekan={() => void kerja.majukan(k, 'Hadir', `${k.pelanggan} udah ${k.alur === 'J5' ? 'dititip' : 'datang'}`)} />}
      {!hadir && kerja.bisaAtur && <Tombol gaya="putih" mati={mati} teks="Nggak datang" onTekan={() => void kerja.jalankan(k, () => layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: 'Nggak datang', uang_kembali: null }), `${k.pelanggan} dicatat nggak datang`)} />}
    </Kotak>
  );
}
const selesai = (k: Kerjaan, kerja: Kerja) => (sisaBayar(k) && kerja.bisaTerimaUang ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Selesai' }) : void kerja.majukan(k, 'Selesai', `${k.pelanggan} beres`));

const SIAP = 'Siap dijemput';
/** Yang dititip dikabarin dulu kalau udah siap, baru dibayar dan diserahin waktu dijemput. */
function Beres({ k, kerja, besar }: { k: Kerjaan; kerja: Kerja; besar?: boolean }) {
  const u = besar ? 'besar' : 'sedang';
  const mati = kerja.sibuk === k.id;
  if (k.alur === 'J5' && !k.centang?.includes(SIAP)) return <Tombol u={u} luar={{ flexGrow: 1 }} mati={mati} teks={SIAP} onTekan={() => void kerja.catat(k, { centang: [...(k.centang ?? []), SIAP] }, `${k.pelanggan} siap dijemput`)} />;
  const sisa = sisaBayar(k);
  return <Tombol u={u} luar={{ flexGrow: 1 }} mati={mati} teks={`${k.alur === 'J5' ? 'Dijemput' : besar ? 'Selesai dilayani' : 'Selesai'}${sisa ? `, ${rupiah(sisa)}` : ''}`} onTekan={() => selesai(k, kerja)} />;
}

/* Kalender harian. Di layar lebar tiap petugas satu kolom, di HP dipilih satu-satu supaya tetap lega. */
function KalenderJanji({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, aktif, cabang } = useRuang();
  const kini = useKini();
  const { isi: lebar, tepi } = useLayar();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [hari, aturHari] = useState(() => awalHari(Date.now()));
  const [siapa, aturSiapa] = useState('');
  const [dariPagi, aturPagi] = useState(false);
  const [tambah, aturTambah] = useState<{ mulai: string; petugas?: string | null; ruangan?: string } | null>(null);
  const perTempat = aktif('ruangan') && !aktif('petugas');
  const pakai = isi.filter((k) => !k.dibatalkan && k.mulai);
  const besok = awalHari(hari, 1);
  const hariIni = pakai.filter((k) => pada(k) >= hari && pada(k) < besok);
  const jumlah = new Map<number, number>();
  for (const k of pakai) { const h = awalHari(pada(k)); jumlah.set(h, (jumlah.get(h) ?? 0) + 1); }
  const dimana = (k: Kerjaan) => (perTempat ? k.rincian.ruangan : k.petugas) || null;
  const nama = [...new Set([...(perTempat ? khas(bisnis.subkategori).tempat : (orang.data ?? []).filter((n) => aktif('petugas') || pakai.some((k) => k.petugas === n))), ...hariIni.flatMap((k) => dimana(k) ?? [])])];
  const kolom: (string | null)[] = [...nama, ...(!nama.length || hariIni.some((k) => !dimana(k)) ? [null] : [])];
  const judul = (k: string | null) => k ?? (nama.length ? 'Belum ada petugas' : 'Semua jadwal');
  /* Di HP dibuka dari daftar semua orang, karena itu yang paling cepat dibaca. */
  const satuan = lebar < 700 && kolom.length > 1;
  const dipilih = siapa && kolom.some((k) => (k ?? '-') === siapa) ? siapa : '';
  const tampil = satuan ? kolom.filter((k) => (k ?? '-') === dipilih) : kolom;
  const kiniHari = kini >= hari && kini < besok;
  const jam = (w: number) => (w - hari) / JAM;
  const awalBiasa = Math.min(7, ...hariIni.map((k) => Math.floor(jam(pada(k)))));
  const tutup = Math.min(Math.max(22, ...hariIni.map((k) => Math.ceil(jam(beresnya(k))))), 24);
  const belum = hariIni.filter((k) => k.tahap !== 'Selesai').map((k) => Math.floor(jam(pada(k))));
  const mula = kiniHari && !dariPagi ? Math.min(Math.max(awalBiasa, Math.min(Math.floor(jam(kini)) - 1, ...belum)), tutup - 3) : awalBiasa;
  const banyak = tutup - mula;
  /* Setengah jam yang kena tarif ramai diberi warna, supaya kelihatan sebelum dipesan. */
  const ramai = bisnis.jam_ramai?.length ? Array.from({ length: banyak * 2 }, (_, s) => { const m = hari + (mula + s / 2) * JAM; return tambahanRamai(100000, bisnis.jam_ramai, new Date(m).toISOString(), new Date(m + JAM / 2).toISOString()) > 0; }) : [];
  const catat = (k: string | null, w: number) => aturTambah({ mulai: new Date(w).toISOString(), ...(perTempat ? { ruangan: k ?? undefined } : { petugas: k }) });
  const tekan = (k: string | null, y: number) => {
    const w = hari + (mula + Math.min(Math.max(Math.floor((y / TINGGI) * 2), 0), banyak * 2 - 1) / 2) * JAM;
    if (w + JAM / 2 <= kini) { ingatkan('Jam itu udah lewat. Pilih jam yang masih bisa, ya.'); return; }
    catat(k, w);
  };
  /* Garis jam digambar di bawah kotak janji, supaya nama orangnya nggak kecoret. */
  const garisKini = kiniHari && jam(kini) > mula && jam(kini) < tutup ? (jam(kini) - mula) * TINGGI : null;
  const lajur = (k: string | null, i: number) => (
    <View key={k ?? '-'} style={{ flex: 1, minWidth: 150, borderLeftWidth: 2, borderColor: W.abu }}>
      {ramai.map((r, s) => r && <View key={s} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (s * TINGGI) / 2, height: TINGGI / 2, backgroundColor: W.krem }} />)}
      {Array.from({ length: banyak }, (_, j) => <View key={j} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (j + 1) * TINGGI - 2, height: 2, backgroundColor: W.abu }} />)}
      {/* Satu bidang tekan untuk satu kolom, bukan satu tombol tiap setengah jam. Jauh lebih ringan. */}
      {kerja.bisaAtur && <Pressable accessibilityLabel={`Catat jadwal baru${k ? `, ${k}` : ''}`} onPress={(e) => tekan(k, e.nativeEvent.locationY ?? (e.nativeEvent as unknown as { offsetY: number }).offsetY)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />}
      {garisKini !== null && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: garisKini, height: 2, backgroundColor: W.bahaya }} />}
      {jejer(hariIni.filter((x) => dimana(x) === k && jam(beresnya(x)) > mula)).map(({ k: x, a, z, jalur, dari }) => {
        const hadir = x.tahap === 'Hadir' && !berpaket(x);
        const atas = Math.max(jam(a) - mula, 0);
        const t = Math.max((Math.min(jam(z), tutup) - mula - atas) * TINGGI - 4, 44);
        return (
          <View key={x.id} pointerEvents="box-none" style={{ position: 'absolute', left: `${(jalur / dari) * 100}%`, width: `${100 / dari}%`, top: atas * TINGGI + 1, height: t, paddingHorizontal: 4 }}>
            <Tekan skala={0.98} label={`${x.pelanggan}, ${formatJam(x.mulai!)}, ${x.judul}`} onTekan={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} style={{ height: t, borderRadius: 15, paddingHorizontal: 11, paddingVertical: 7, overflow: 'hidden', backgroundColor: hadir ? W.hijau : x.tahap === 'Selesai' ? W.garis : W[ALAS[i % ALAS.length]!] }}>
              <B s={16} w={hadir ? 'putih' : 'teks'} numberOfLines={1}>{x.pelanggan}</B>{t > 66 && <T s={15} w={hadir ? 'putih' : 'teks'} numberOfLines={t > 110 ? 2 : 1}>{formatJam(x.mulai!)}, {x.judul}</T>}
            </Tekan>
          </View>
        );
      })}
    </View>
  );
  const papan = (
    <View style={{ minWidth: 58 + tampil.length * 150, flexGrow: 1 }}>
      {tampil.length > 1 && <Kotak baris style={{ paddingLeft: 58 }}>{tampil.map((k) => <B key={k ?? '-'} rata="center" numberOfLines={1} style={{ flex: 1, minWidth: 150, paddingVertical: 14, paddingHorizontal: 8 }}>{judul(k)}</B>)}</Kotak>}
      <View style={{ flexDirection: 'row', height: banyak * TINGGI }}>
        <View style={{ width: 58 }}>{Array.from({ length: banyak }, (_, j) => <T key={j} s={15} w="sekunder" angka rata="center" style={{ height: TINGGI, paddingTop: 3 }}>{String(mula + j).padStart(2, '0')}.00</T>)}</View>
        {tampil.map((k) => lajur(k, kolom.indexOf(k)))}
        {garisKini !== null && <View pointerEvents="none" style={{ position: 'absolute', left: 48, top: garisKini - 5, width: 12, height: 12, borderRadius: 6, backgroundColor: W.bahaya }} />}
      </View>
    </View>
  );
  const luas = lebar >= 700;
  const tautPagi = mula > awalBiasa && <View style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}><Tautan teks="Lihat dari pagi" onTekan={() => aturPagi(true)} /></View>;
  const artiRamai = ramai.some(Boolean) && <Kotak baris gap={8} px={4}><View style={{ width: 16, height: 16, borderRadius: 5, backgroundColor: W.krem, borderWidth: 1, borderColor: W.tepi }} /><T s={16}>Jam ramai, harganya nambah</T></Kotak>;
  const catatBaru = kerja.bisaAtur && <Tombol Ikon={PlusIcon} u={luas ? 'sedang' : 'besar'} teks="Catat jadwal" onTekan={() => aturTambah({ mulai: new Date(Math.max(hari + 9 * JAM, Math.ceil(kini / (JAM / 2)) * (JAM / 2))).toISOString(), ...(dipilih && dipilih !== '-' && (perTempat ? { ruangan: dipilih } : { petugas: dipilih })) })} />;
  const urut = [...hariIni].sort((a, b) => pada(a) - pada(b));
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Tanggal" style={{ flexGrow: 0, marginHorizontal: -tepi }} contentContainerStyle={{ gap: 8, paddingHorizontal: tepi }}>
        {Array.from({ length: 15 }, (_, n) => awalHari(kini, n - 1)).map((h) => { const ya = h === hari; const ada = jumlah.get(h); return (
          <Tekan key={h} keadaan={{ selected: ya }} label={`${formatHari(h)} ${tanggalKe(h)}, ${ada ? `${ada} janji` : 'kosong'}`} onTekan={() => { aturHari(h); aturPagi(false); }} style={{ minWidth: 66, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 9, alignItems: 'center', backgroundColor: ya ? W.hijau : W.putih }}><T s={15} w={ya ? 'putih' : 'teks'}>{h === awalHari(kini) ? 'Hari ini' : formatHari(h)}</T><T x s={23} w={ya ? 'putih' : 'teks'}>{tanggalKe(h)}</T><T s={14} w={ya ? 'putih' : 'sekunder'}>{ada ? `${ada} orang` : 'kosong'}</T></Tekan>
        ); })}
      </ScrollView>
      {luas ? <Kotak baris gap={18}><Kotak isi baris lipat gap={18}>{tautPagi}{artiRamai}</Kotak>{catatBaru}</Kotak> : catatBaru}
      {satuan && <Keping label={perTempat ? 'Tempat' : 'Petugas'} tepi={tepi} nyala="hijau" opsi={[{ nilai: '', teks: 'Semua' }, ...kolom.map((k) => ({ nilai: k ?? '-', teks: judul(k) }))]} nilai={dipilih} onUbah={aturSiapa} />}
      {satuan && !dipilih ? (
        urut.length ? <Daftar>{urut.map((k, n) => <Baris key={k.id} n={Math.min(n, 8)} depan={<KotakJam teks={formatJam(k.mulai!)} alas={k.tahap === 'Hadir' && !berpaket(k) ? 'terang' : k.tahap === 'Selesai' ? 'abu' : 'krem'} />} judul={k.pelanggan ?? k.nomor} ket={[k.judul, dimana(k)].filter(Boolean).join(', ')} kanan={k.tahap === 'Hadir' && !berpaket(k) ? <Lencana nada="aman" teks="Dilayani" /> : k.tahap === 'Selesai' ? <Lencana teks="Beres" /> : undefined} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar>
          : <Keadaan gambar="gunting" judul="Belum ada janji">{perTempat ? 'Pilih tempatnya di atas buat lihat jam yang kosong.' : 'Pilih nama petugasnya di atas buat lihat jam yang kosong.'}</Keadaan>
      ) : <>
        {!luas && <>{tautPagi}{artiRamai}</>}
        <Kotak alas="putih" r={28} style={{ overflow: 'hidden', paddingVertical: 8 }}><ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>{papan}</ScrollView></Kotak>
        {kerja.bisaAtur && <T s={16} w="sekunder" rata="center">Tekan jam yang kosong buat nyatat janji.</T>}
      </>}
      <PanelTambah kerja={kerja} buka={!!tambah} onBuka={() => aturTambah(null)} judul="Jadwal baru" mula={tambah ? { mulai: tambah.mulai, petugas: tambah.petugas, rincian: tambah.ruangan ? { ruangan: tambah.ruangan } : undefined } : undefined} sesudah={(k) => void kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} masuk jadwal`)} />
    </>
  );
}
const KotakJam = ({ teks, alas = 'krem' }: { teks: string; alas?: Warna }) => <Kotak tengah alas={alas} r={16} style={{ minWidth: 72, height: 52, paddingHorizontal: 9 }}><T x s={18} angka>{teks}</T></Kotak>;

/* Antrean: siapa berikutnya, siapa yang lagi dilayani, lalu sisanya. */
function Antrean({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, bisnis, aktif } = useRuang();
  const kini = useKini();
  const luas = useLayar().isi >= 820;
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [datang, aturDatang] = useState(false);
  const [panggil, aturPanggil] = useState<Kerjaan | null>(null);
  const besok = awalHari(kini, 1);
  const jalan = kerja.aktif(isi);
  const dilayani = jalan.filter((k) => k.tahap === 'Hadir' && !berpaket(k));
  const nunggu = jalan.filter((k) => (k.tahap !== 'Hadir' || berpaket(k)) && k.mulai && pada(k) < besok).sort((a, b) => pada(a) - pada(b) || (Number(a.rincian.antrean) || 0) - (Number(b.rincian.antrean) || 0));
  const langsung = nunggu.filter((k) => k.rincian.antrean);
  const janji = nunggu.filter((k) => !k.rincian.antrean);
  const nomor = Math.max(0, ...isi.filter((k) => k.mulai && pada(k) >= awalHari(kini)).map((k) => Number(k.rincian.antrean) || 0)) + 1;
  const cara = alurCabang(bisnis, cabang);
  const bisaLangsung = (cara.length ? cara.some((a) => a.langsung) : aktif('antrean')) || langsung.length > 0;
  /* Yang janjinya udah masuk jamnya didahulukan, supaya nggak kalah sama yang baru datang. */
  const berikut = janji.find((k) => pada(k) <= kini) ?? langsung[0] ?? janji[0];
  const kosong = (orang.data ?? []).filter((n) => !dilayani.some((k) => k.petugas === n));
  async function mulai(k: Kerjaan, petugas: string | null) {
    const durasi = Math.max(+new Date(k.tenggat ?? kini) - +new Date(k.mulai ?? kini), 15 * 60000);
    const beres = await kerja.jalankan(k, async () => layanan.ubahKerjaan(cabang, k.id, { judul: k.judul, pelanggan: k.pelanggan ?? '', total: String(hargaKerja(k)), petugas, mulai: new Date().toISOString(), tenggat: new Date(Date.now() + durasi).toISOString(), rincian: k.rincian, barang: await barangLama(cabang, k), diskon: k.diskon ?? null }));
    if (!beres) return;
    aturPanggil(null);
    await kerja.majukan(k, 'Hadir', `${k.pelanggan} dipanggil`);
  }
  return (
    <>
      <DuaKolom kiri={<Kotak alas="hijau" r={28} p={22} gap={18}>
        {berikut ? <>
          <View><T w="putih">Berikutnya</T><T x s={luas ? 60 : 46} w="putih" numberOfLines={1} adjustsFontSizeToFit>{berikut.rincian.antrean ? `Nomor ${berikut.rincian.antrean}` : formatJam(berikut.mulai!)}</T><B s={19} w="putih">{berikut.pelanggan}</B><T w="putih">{berikut.judul}</T></View>
          {kerja.bisaGerak && <Tombol u="besar" gaya="terang" teks="Panggil" mati={!!kerja.sibuk} onTekan={() => (berpaket(berikut) ? kerja.aturBuka({ id: berikut.id, mode: 'lihat' }) : kerja.bisaAtur && orang.data?.length ? aturPanggil(berikut) : void kerja.majukan(berikut, 'Hadir', `${berikut.pelanggan} dipanggil`))} />}
        </> : <T x s={30} w="putih">Nggak ada yang nunggu</T>}
      </Kotak>} kanan={<Kotak alas="putih" r={28} p={16} gap={12}><Judul s={20} style={{ paddingHorizontal: 4 }}>Lagi dilayani</Judul>
        {dilayani.length ? dilayani.map((k) => <Kotak key={k.id} baris lipat alas="abu" r={22} p={10} gap={10} style={{ paddingLeft: 16 }}><Tekan skala={0.98} label={`Buka ${k.pelanggan}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} luar={{ flexGrow: 1, flexBasis: 140 }}><B s={18}>{k.pelanggan}</B><T s={16} w="sekunder">{k.petugas ? `Sama ${k.petugas}, ` : ''}{lama(kini - +new Date(k.jejak?.Hadir ?? k.mulai!))}</T></Tekan>{kerja.bisaGerak && <Beres k={k} kerja={kerja} />}</Kotak>) : <T w="sekunder" style={{ paddingHorizontal: 4 }}>Belum ada.</T>}
        {kosong.length > 0 && aktif('petugas') && <T s={16} style={{ paddingHorizontal: 4 }}>Lagi kosong: <B>{kosong.slice(0, 6).join(', ')}{kosong.length > 6 ? ` +${kosong.length - 6}` : ''}</B></T>}
      </Kotak>} />
      <View style={luas && bisaLangsung ? { flexDirection: 'row', gap: 18, alignItems: 'flex-start' } : { gap: 16 }}>
        {bisaLangsung && <View style={{ flex: luas ? 1 : undefined, gap: 10 }}><Kotak baris antara gap={10}><JudulBagian jumlah={langsung.length}>Tanpa janji</JudulBagian>{kerja.bisaAtur && <Tombol u="kecil" Ikon={PlusIcon} teks="Ambil nomor" onTekan={() => aturDatang(true)} />}</Kotak>
          {langsung.length ? <Daftar>{langsung.map((k, n) => <Baris key={k.id} n={Math.min(n, 8)} depan={<KotakJam teks={k.rincian.antrean!} />} judul={k.pelanggan ?? k.nomor} ket={`${k.judul}, nunggu ${lama(kini - pada(k))}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar> : <Sepi>Belum ada yang antre.</Sepi>}
        </View>}
        <View style={{ flex: luas && bisaLangsung ? 1 : undefined, gap: 10 }}><JudulBagian jumlah={janji.length}>Udah janjian</JudulBagian>
          {janji.length ? <Daftar>{janji.map((k, n) => <Baris key={k.id} n={Math.min(n, 8)} depan={<KotakJam teks={formatJam(k.mulai!)} alas={pada(k) < kini ? 'peach' : 'krem'} />} judul={k.pelanggan ?? k.nomor} ket={k.petugas ? `${k.judul}, sama ${k.petugas}` : k.judul} kanan={pada(k) < kini ? <Lencana nada="penting" teks={pada(k) < awalHari(kini) ? 'Kemarin' : 'Lewat'} /> : undefined} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar> : <Sepi>Nggak ada janji lagi hari ini.</Sepi>}
        </View>
      </View>
      <Panel buka={datang} onBuka={aturDatang} judul={`Nomor ${nomor}`} ket="Buat yang datang tanpa janji."><AmbilNomor nomor={nomor} onBeres={(k) => { aturDatang(false); kerja.taruh(k); void kerja.majukan(k, 'Konfirmasi', `Nomor ${nomor} buat ${k.pelanggan}`); }} /></Panel>
      <Panel buka={!!panggil} onBuka={() => aturPanggil(null)} judul={`Panggil ${panggil?.pelanggan ?? ''}`} ket="Siapa yang ngelayanin?">
        {panggil && <View style={{ gap: 8 }}>{(orang.data ?? []).map((n) => { const bisa = kosong.includes(n); return <Tombol key={n} u="besar" gaya={bisa ? 'kedua' : 'abu'} mati={!bisa || !!kerja.sibuk} teks={bisa ? n : `${n}, lagi melayani`} onTekan={() => void mulai(panggil, n)} />; })}<Tombol u="besar" gaya="polos" mati={!!kerja.sibuk} teks="Siapa aja" onTekan={() => void mulai(panggil, null)} /></View>}
      </Panel>
    </>
  );
}
async function barangLama(cabang: string, k: Kerjaan) {
  const h = await layanan.barang(cabang, '');
  return h.ok ? kirimPilih(dariNota(k.barang, h.data.isi.filter((x) => !x.arsip)), h.data.isi) : [];
}
function AmbilNomor({ nomor, onBeres }: { nomor: number; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kini = useKini();
  const jasa = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  const ramai = { aturan: bisnis.jam_ramai, mulai: new Date(kini).toISOString(), tenggat: new Date(kini + JAM / 2).toISOString() };
  return (
    <Lompat><Formulir tombol="Masukin antrean" onBeres={onBeres} kirim={(d) => { const b = jasa.find((x) => x.id === d('layanan')); const w = Date.now(); return layanan.tambahKerjaan(cabang, 'jadwal', { judul: '', pelanggan: d('pelanggan'), total: '', dibayar: '0', mulai: new Date(w).toISOString(), tenggat: new Date(w + 30 * 60000).toISOString(), barang: b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }] : [], rincian: { antrean: String(nomor) } }); }}>
      {(salah) => <><Isian label="Namanya siapa?" name="pelanggan" maks={80} salah={salah.pelanggan} /><IsianPilih label="Mau apa?" name="layanan" awal="" salah={salah.judul ?? salah.barang} opsi={[{ nilai: '', teks: 'Pilih layanan' }, ...jasa.map((b) => ({ nilai: b.id, teks: b.nama, ket: rupiah(Number(hargaBerlaku(b, b.satuan[0]!, '1', { bertingkat: false, ramai }).harga)) }))]} /></>}
    </Formulir></Lompat>
  );
}
