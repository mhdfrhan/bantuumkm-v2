import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { ArrowLeftIcon, BanknoteIcon, BellRingIcon, CheckIcon, ChefHatIcon, PlusIcon, QrCodeIcon, SlidersHorizontalIcon, type LucideIcon } from 'lucide-react-native';
import { alurCabang, alurKasir, bolehBelakangan } from '@bantu/data/alur';
import { selisihBulat, TANPA_ATURAN } from '@bantu/data/biaya-nota';
import { hitungNota, nilaiAwal, persenPotongan, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { biasanyaTerpakai } from '@bantu/data/sebagian';
import { areaCabang, bolehCatatMakan, BUNGKUS as DIBUNGKUS, denahMeja, nomorMeja, sebutMeja, semuaMeja, tagihanMeja, tanpaMeja } from '@bantu/data/meja';
import type { Kerjaan, Potongan } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { rapikanPotongan } from '@/lib/keranjang';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Memuat } from '@/ui/daftar';
import { rupiah, Samping } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { PilihTampilan, useTampilan } from '@/ui/tampilan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, IsianUang, PilihCara, type CaraUang } from '@/komponen/alat';
import { BahanBatal, PotonganNota, StatusHarga } from '@/komponen/kerjaan';
import { Halaman } from '@/komponen/kerangka';
import { CaraIni } from '@/komponen/pilih-alur';
import { RincianBiaya } from '@/komponen/pilih-banyak';
import { tagihanBaru } from '@/komponen/biaya';
import { Ambil, useRuang } from '@/komponen/ruang';
import { Etalase } from '../etalase';
import { isiKerjaan, JudulBagian, lama, sisaBayar, useKembali, useKerja, useKini, type Kerja } from './dasar';
import { PermintaanMeja } from '@/komponen/permintaan-meja';
import { TombolFitur } from '@/komponen/tombol-fitur';
import { AturMeja } from './atur-meja';
import { diambil, keadaan, namaMeja } from './dapur';

type Pesan = { meja: string | null; ke?: Kerjaan };

/** Layar pertama usaha makan, ngikutin caranya: denah meja kalau bayarnya di akhir, kasir dan antrean kalau bayar dulu. */
export function Lantai() {
  const { aktif, bisnis, boleh, cabang, hak } = useRuang();
  const [qr, aturQr] = useState(false);
  const bisaPesanMeja = aktif('meja') && (bolehCatatMakan(bisnis.pola, hak) || boleh('pesanan'));
  const kerja = useKerja('dapur');
  const kini = useKini();
  const { isi: lebar, tepi, pendek } = useLayar();
  const opsi = alurKasir(bisnis, cabang);
  const [pilih, aturPilih] = useState<string>();
  const cara = opsi.find((a) => a.kunci === pilih) ?? opsi[0];
  /* Usaha yang belum milih cara tetap ngikutin fitur mejanya. */
  const pakaiMeja = cara ? cara.papan === 'dapur' && bolehBelakangan(cara) && !!cara.modul?.includes('meja') : aktif('meja');
  const tampilan = useTampilan('meja');
  const [pesan, aturPesan] = useState<Pesan | null>(null);
  const [lihat, aturLihat] = useState<{ judul: string; ids: string[]; meja: string | null } | null>(null);
  useKembali(!!pesan, () => aturPesan(null));
  /* Tanpa internet dapurnya nggak kebaca, tapi jualannya tetap jalan. */
  const bayarDulu = cara && !bolehBelakangan(cara) ? cara : opsi.find((a) => !bolehBelakangan(a)) ?? cara;
  if (kerja.dari.galat?.kode === 'tanpa_internet') return <Etalase pesanan={bayarDulu && { meja: null, bayarDulu: true, cara: bayarDulu, onBeres: kerja.dari.ulang }} />;
  if (pesan) return (
    <View style={{ flex: 1 }}>
      <Kotak baris gap={12} style={{ paddingHorizontal: tepi, paddingBottom: 10 }}><TombolIkon Ikon={ArrowLeftIcon} alas="putih" u={50} label="Balik ke denah" onTekan={() => aturPesan(null)} /><Kotak isi><Judul s={22}>{pesan.meja ? sebutMeja(pesan.meja) : pesan.ke ? namaMeja(pesan.ke) : 'Pesanan baru'}</Judul>{!pendek && <T s={16} w="sekunder">{pesan.ke ? 'Tambahan masuk ke tagihan yang sama' : pesan.meja ? 'Pesanan baru' : 'Nomor mejanya boleh belakangan, boleh kosong'}</T>}</Kotak></Kotak>
      <Etalase pesanan={{ ...pesan, cara, tagihan: tagihanMeja(kerja.aktif(kerja.dari.data?.isi ?? [])), onBeres: () => { aturPesan(null); kerja.dari.ulang(); } }} />
    </View>
  );
  const semua = kerja.dari.data?.isi;
  if (!semua) return <Halaman>{kerja.dari.galat ? <Ambil dari={kerja.dari}>{() => null}</Ambil> : <Memuat />}</Halaman>;
  const jalan = kerja.aktif(semua);
  const luar = jalan.filter((k) => !pakaiMeja || nomorMeja(k) === null);
  const dilihat = lihat && jalan.filter((k) => lihat.ids.includes(k.id));
  const panel = (
    <Panel buka={!!dilihat?.length} onBuka={() => aturLihat(null)} judul={lihat?.judul ?? ''}>
      {dilihat?.map((k, n) => <Tagihan key={k.id} n={n} k={k} kerja={kerja} jalan={jalan} meja={lihat!.meja} onTambah={() => { aturLihat(null); aturPesan({ meja: lihat!.meja, ke: k }); }} />)}
    </Panel>
  );
  const pilihCara = opsi.length > 1 && <CaraIni opsi={opsi} cara={cara} aturCara={aturPilih} sebaris />;
  if (!pakaiMeja) return (
    <View style={{ flex: 1 }}>
      {pilihCara && <View style={{ paddingHorizontal: tepi, paddingBottom: 12 }}>{pilihCara}</View>}
      <View style={{ paddingHorizontal: tepi }}><PermintaanMeja jarak onMasuk={kerja.dari.ulang} /></View>
      {luar.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`Antrean sekarang, ${luar.length} pesanan`} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: tepi, paddingBottom: 12 }}>{luar.map((k, n) => <Antre key={k.id} k={k} n={n} onTekan={() => aturLihat({ judul: k.nomor, ids: [k.id], meja: null })} />)}</ScrollView>}
      {!boleh('kasir') && !(cara && bolehBelakangan(cara)) ? <View style={{ paddingHorizontal: tepi }}><Catatan>Cara ini dibayar dulu di kasir. Pesanannya masuk ke sini begitu udah dibayar.</Catatan></View> : cara || !alurCabang(bisnis, cabang).length ? <Etalase key={cara?.kunci} pesanan={{ meja: null, bayarDulu: true, cara, onBeres: kerja.dari.ulang }} /> : <Etalase />}
      {panel}
    </View>
  );
  const luas = lebar >= 820;
  const bungkus = <Kotak baris gap={8}><Tombol u="besar" penuh Ikon={PlusIcon} teks="Pilih menu dulu" onTekan={() => aturPesan({ meja: null })} style={{ paddingHorizontal: 10 }} /><Tombol u="besar" gaya="kedua" teks="Bungkus" onTekan={() => aturPesan({ meja: DIBUNGKUS })} style={{ paddingHorizontal: 18 }} /></Kotak>;
  const daftarLuar = luar.map((k, n) => <Nomor key={k.id} k={k} n={n} kini={kini} ringkas={tampilan.ringkas} onTekan={() => aturLihat({ judul: namaMeja(k), ids: [k.id], meja: null })} />);
  const denah = <Denah onQr={bisaPesanMeja ? () => aturQr(true) : undefined} tampilan={tampilan} waktu={kini} jalan={jalan} jumlahBungkus={luar.length} bungkus={luas ? undefined : luar.length ? <View style={{ gap: 10 }}>{daftarLuar}</View> : <Catatan>Belum ada pesanan tanpa meja.</Catatan>} lebar={luas ? lebar - 306 : lebar} onKosong={(n) => aturPesan({ meja: String(n) })} onIsi={(n, k) => aturLihat({ judul: `Meja ${n}`, ids: k.map((x) => x.id), meja: String(n) })} />;
  return (
    <Halaman>
      {pilihCara}
      <PermintaanMeja onMasuk={kerja.dari.ulang} kendali={[qr, aturQr]} />
      {luas ? <Kotak baris gap={18} style={{ alignItems: 'flex-start' }}><Kotak isi>{denah}</Kotak><View style={{ width: 288, gap: 12 }}><JudulBagian jumlah={luar.length}>Tanpa meja</JudulBagian>{bungkus}{daftarLuar}</View></Kotak>
        : <>{bungkus}{denah}</>}
      {panel}
    </Halaman>
  );
}

const SARING = [{ kunci: 'semua', teks: 'Semua' }, { kunci: 'kosong', teks: 'Kosong' }, { kunci: 'Siap diantar', teks: 'Siap diantar' }, { kunci: 'Tinggal bayar', teks: 'Tinggal bayar' }, { kunci: 'Lagi dibikin', teks: 'Lagi dibikin' }, { kunci: 'Udah bayar', teks: 'Udah bayar' }];
const GAMBAR_MEJA: Record<string, LucideIcon> = { 'Siap diantar': BellRingIcon, 'Tinggal dipanggil': BellRingIcon, 'Tinggal bayar': BanknoteIcon, 'Lagi dibikin': ChefHatIcon, 'Udah bayar': CheckIcon };
/** Petaknya kecil supaya 50 meja pun kelihatan sekali pandang. Saringannya sekaligus jadi arti warnanya. */
const BUNGKUS = '*bungkus';
function Denah({ tampilan, waktu, jalan, lebar, bungkus, jumlahBungkus = 0, onKosong, onIsi, onQr }: { /** Buka pengaturan pesan lewat QR. */ onQr?: () => void; tampilan: ReturnType<typeof useTampilan>; waktu: number; jalan: Kerjaan[]; lebar: number; /** Cuma di HP. Di layar lebar bungkusnya punya kolom sendiri. */ bungkus?: ReactNode; jumlahBungkus?: number; onKosong: (n: number) => void; onIsi: (n: number, k: Kerjaan[]) => void }) {
  const { bisnis, cabang, boleh, hak, muatUlang } = useRuang();
  const [pilih, aturPilih] = useState('');
  const { tepi } = useLayar();
  const [saring, aturSaring] = useState('semua');
  const [atur, bukaAtur] = useState(false);
  const [menu, aturMenu] = useState(false);
  const per = new Map<number, Kerjaan[]>();
  for (const k of jalan) { const n = nomorMeja(k); if (n) per.set(n, [...(per.get(n) ?? []), k]); }
  const daftar = areaCabang(bisnis, cabang);
  const area = denahMeja(daftar, per.keys());
  const dipilih = area.some((a) => a.nama === pilih) ? pilih : '';
  const isi = area.filter((a) => !dipilih || a.nama === dipilih).flatMap((a) => a.meja.map((n) => {
    const k = per.get(n) ?? [];
    const s = k.map(keadaan).sort((x, y) => y.urutan - x.urutan)[0];
    return { n, area: a.nama, k, s, jenis: s?.teks ?? 'kosong' };
  }));
  const banyak = isi.length;
  const lihatBungkus = !!bungkus && pilih === BUNGKUS;
  const jumlah = (j: string) => (j === 'semua' ? banyak : isi.filter((x) => x.jenis === j).length);
  /* Kalau yang disaring sudah habis, balik ke semua meja. */
  const kini = jumlah(saring) ? saring : 'semua';
  /* Di HP, lewat 20 meja petaknya dirapatkan, jadi 50 meja tetap muat dalam satu layar HP. */
  const rapat = banyak > 20 && lebar < 600;
  const kolom = rapat ? Math.max(5, Math.floor(lebar / 56)) : Math.max(4, Math.floor(lebar / 78));
  return (
    <View style={{ gap: 18 }}>
      <Kotak baris antara lipat gap={10}><View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}><JudulBagian>{per.size ? `${per.size} meja keisi` : 'Semua meja kosong'}</JudulBagian></View><Tombol u="kecil" gaya={kini === 'semua' ? 'putih' : 'utama'} Ikon={SlidersHorizontalIcon} teks={SARING.find((x) => x.kunci === kini && kini !== 'semua')?.teks ?? 'Atur'} onTekan={() => aturMenu(true)} /></Kotak>
      {(area.length > 1 || bungkus) && <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Pilih area" style={{ marginHorizontal: -tepi }} contentContainerStyle={{ gap: 8, paddingHorizontal: tepi }}>
        <Tombol u="kecil" gaya={!lihatBungkus && !dipilih ? 'utama' : 'putih'} teks={`${area.length > 1 ? 'Semua' : 'Meja'} ${per.size}/${semuaMeja(area).length}`} onTekan={() => aturPilih('')} />
        {bungkus && <Tombol u="kecil" gaya={lihatBungkus ? 'utama' : 'putih'} teks={`Tanpa meja ${jumlahBungkus}`} onTekan={() => aturPilih(BUNGKUS)} />}
        {area.length > 1 && area.map((a) => <Tombol key={a.nama} u="kecil" gaya={!lihatBungkus && a.nama === dipilih ? 'utama' : 'putih'} teks={`${a.nama} ${a.meja.filter((n) => per.has(n)).length}/${a.meja.length}`} onTekan={() => aturPilih(a.nama)} />)}
      </ScrollView>}
      {lihatBungkus ? bungkus : <>
      {area.filter((a) => isi.some((x) => x.area === a.nama && (kini === 'semua' || x.jenis === kini))).map((a) => <View key={a.nama} style={{ gap: 10 }}>
        {area.length > 1 && !dipilih && <B>{a.nama}</B>}
      {!tampilan.ringkas && <Petak kolom={Math.max(1, Math.floor(lebar / 280))} gap={14}>{isi.filter((x) => x.area === a.nama && x.s && (kini === 'semua' || x.jenis === kini)).map(({ n, k }) => <MejaIsi key={n} n={n} k={k} waktu={waktu} onTekan={() => onIsi(n, k)} />)}</Petak>}
      <Petak kolom={kolom} gap={rapat ? 7 : 8}>
        {isi.filter((x) => x.area === a.nama && (tampilan.ringkas || !x.s) && (kini === 'semua' || x.jenis === kini)).map(({ n, k, s }) => { const I = s && GAMBAR_MEJA[s.teks]; return (
          <Tekan key={n} skala={0.92} label={`Meja ${n}, ${s ? `${s.teks}, sisa tagihan ${rupiah(k.reduce((a, x) => a + sisaBayar(x), 0))}` : 'kosong'}`} onTekan={() => (k.length ? onIsi(n, k) : onKosong(n))} style={{ height: rapat ? 48 : 66, borderRadius: rapat ? 15 : 20, alignItems: 'center', justifyContent: 'center', backgroundColor: W[s?.alas ?? 'putih'] }}>
            <T x s={rapat ? 18 : 22} angka w={s ? 'teks' : 'sekunder'} style={rapat && { lineHeight: 21 }}>{n}</T>{I && <I size={rapat ? 14 : 15} color={W.teks} strokeWidth={2.4} />}
          </Tekan>
        ); })}
      </Petak>
      </View>)}
      </>}
      <Panel buka={menu} onBuka={aturMenu} judul="Atur tampilan">
        {per.size > 0 && <View style={{ gap: 10 }}><B>Tampilin meja yang</B><Kotak baris lipat gap={8}>
        {SARING.filter((x) => jumlah(x.kunci)).map((x) => { const ya = x.kunci === kini; const s = isi.find((y) => y.jenis === x.kunci)?.s; const I = GAMBAR_MEJA[x.kunci]; return <Tekan key={x.kunci} keadaan={{ selected: ya }} onTekan={() => { aturSaring(x.kunci); aturMenu(false); }} style={{ minHeight: 46, borderRadius: 23, paddingLeft: I ? 8 : 16, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: ya ? W.hijau : W.abu }}>{I && s && <Kotak tengah alas={s.alas} r={15} style={{ width: 30, height: 30 }}><I size={16} color={W.teks} strokeWidth={2.4} /></Kotak>}<B s={16} w={ya ? 'putih' : 'teks'}>{x.teks} {jumlah(x.kunci)}</B></Tekan>; })}
        </Kotak></View>}
        <Kotak baris antara gap={12}><B>Isi pesanannya</B><PilihTampilan dari={tampilan} /></Kotak>
        {boleh('kasir') && hak('kasir') !== 'sendiri' && <Tombol gaya="kedua" teks="Atur meja" onTekan={() => { aturMenu(false); bukaAtur(true); }} />}
        {onQr && <TombolFitur kunci="pesan_meja" teks="Pesan dari meja" Ikon={QrCodeIcon} onBuka={() => { aturMenu(false); onQr(); }} />}
      </Panel>
      <Panel buka={atur} onBuka={bukaAtur} judul="Atur meja" ket="Isi semua areanya, terus simpan sekali."><AturMeja terpakai={[...per.keys()].filter((n) => semuaMeja(daftar).includes(n))} onBeres={async () => { await muatUlang(); bukaAtur(false); kabari('Mejanya udah diatur'); }} /></Panel>
    </View>
  );
}
const Cap = ({ k }: { k: Kerjaan }) => { const s = keadaan(k); return <Kotak alas={s.alas} r={9} px={10} py={3} style={{ alignSelf: 'flex-start' }}><B s={15}>{s.teks}</B></Kotak>; };
/** Isi pesanan sampai empat baris. Yang sudah dicentang dapur dapat tanda beres. */
function IsiPesanan({ pesanan }: { pesanan: Kerjaan[] }) {
  const baris = pesanan.flatMap((k) => isiKerjaan(k).map((b, i) => ({ ...b, beres: k.tahap === 'Siap disajikan' || k.tahap === 'Serahkan' || !!k.centang?.includes(String(i)) })));
  return (
    <View style={{ gap: 4 }}>
      {baris.slice(0, 4).map((b, i) => <Kotak key={i} baris gap={8} style={{ alignItems: 'flex-start' }}><B s={16} angka>{angkaBiasa(b.jumlah || '1')}x</B><View style={{ flex: 1 }}><T s={16}>{b.nama}</T>{!!b.catatan && <T s={15}>{b.catatan}</T>}</View>{b.beres && <View accessibilityLabel="Udah jadi" style={{ paddingTop: 3 }}><CheckIcon size={16} color={W.teks} strokeWidth={3} /></View>}</Kotak>)}
      {baris.length > 4 && <B s={16}>{baris.length - 4} menu lagi</B>}
    </View>
  );
}
function MejaIsi({ n, k, waktu, onTekan }: { n: number; k: Kerjaan[]; waktu: number; onTekan: () => void }) {
  const utama = [...k].sort((x, y) => keadaan(y).urutan - keadaan(x).urutan)[0]!;
  const s = keadaan(utama);
  const I = GAMBAR_MEJA[s.teks]!;
  const sisa = k.reduce((a, x) => a + sisaBayar(x), 0);
  return (
    <Tekan skala={0.98} label={`Meja ${n}, ${s.teks}, ${isiKerjaan(utama).map((b) => `${b.jumlah} ${b.nama}`).join(', ')}, ${sisa ? `belum dibayar ${rupiah(sisa)}` : 'lunas'}`} onTekan={onTekan} style={{ borderRadius: 24, backgroundColor: W[s.alas], padding: 20, gap: 14 }}>
      <Kotak baris gap={10}><T x s={28} angka>{n}</T><Kotak baris gap={6} alas="putih" r={16} px={11} py={4}><I size={16} color={W.teks} strokeWidth={2.4} /><B s={16}>{s.teks}</B></Kotak>{!!utama.dibuat && <T s={16} style={{ marginLeft: 'auto' }}>{lama(waktu - +new Date(utama.dibuat))}</T>}</Kotak>
      <IsiPesanan pesanan={k} />
      <Kotak baris antara gap={10}><T>{sisa ? 'Belum dibayar' : 'Lunas'}</T>{sisa > 0 && <B s={18} angka>{rupiah(sisa)}</B>}</Kotak>
    </Tekan>
  );
}
function Nomor({ k, n, kini, onTekan, ringkas }: { ringkas: boolean; k: Kerjaan; n: number; kini: number; onTekan: () => void }) {
  return <Samping n={n}><Tekan skala={0.98} onTekan={onTekan} style={{ borderRadius: 24, backgroundColor: W.putih, padding: 16, gap: 5 }}><Kotak baris antara gap={10}><B s={18} style={{ flex: 1 }} numberOfLines={1}>{namaMeja(k)}</B>{!!k.dibuat && <T s={16} w="sekunder">{lama(kini - +new Date(k.dibuat))}</T>}</Kotak>{ringkas ? <T s={16} w="sekunder" numberOfLines={1}>{k.nomor}, {k.judul}</T> : <View style={{ paddingVertical: 4 }}><IsiPesanan pesanan={[k]} /></View>}<Cap k={k} /></Tekan></Samping>;
}
/** Satu baris pendek, supaya menunya tetap kebagian tempat. */
function Antre({ k, n, onTekan }: { k: Kerjaan; n: number; onTekan: () => void }) {
  return <Samping n={n}><Tekan skala={0.97} label={`${k.nomor}, ${keadaan(k).teks}`} onTekan={onTekan} style={{ minHeight: 50, borderRadius: 18, backgroundColor: W.putih, paddingLeft: 15, paddingRight: 9, flexDirection: 'row', alignItems: 'center', gap: 10 }}><T x s={18}>{k.nomor.split('-').at(-1)}</T><View><Cap k={k} /></View></Tekan></Samping>;
}

const ORANG = [{ nilai: '1', teks: 'Semua' }, { nilai: '2', teks: '2 orang' }, { nilai: '3', teks: '3 orang' }, { nilai: '4', teks: '4 orang' }] as const;
function Tagihan({ k, n, kerja, jalan, meja, onTambah }: { k: Kerjaan; n: number; kerja: Kerja; jalan: Kerjaan[]; meja: string | null; onTambah: () => void }) {
  const { cabang, boleh, bisnis, hak } = useRuang();
  const { kecil } = useLayar();
  const [mode, aturMode] = useState<'lihat' | 'bayar' | 'pindah' | 'diskon' | 'batal'>('lihat');
  const [orang, aturOrang] = useState<(typeof ORANG)[number]['nilai']>('1');
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const sisa = sisaBayar(k);
  /* Dibulatkan cuma kalau dibayar tunai sekaligus. */
  const pas = orang === '1' && cara === 'tunai' && !Number(k.dibayar) ? sisa + selisihBulat(sisa, bisnis.biaya ?? TANPA_ATURAN) : Math.ceil(sisa / Number(orang));
  const gaya = n ? { borderTopWidth: 2, borderColor: W.garis, paddingTop: 20, gap: 16 } : { gap: 16 };
  const balik = <Tombol gaya="polos" teks="Nggak jadi" onTekan={() => aturMode('lihat')} />;
  if (mode === 'bayar') return (
    <View style={gaya}>
      <Formulir key={`${orang}|${sisa}|${pas}`} tombol="Uangnya udah diterima" kirim={(d) => layanan.bayarKerjaan(cabang, k.id, angkaSaja(d('jumlah')), cara)} onBeres={(h) => {
        kerja.taruh(h);
        if (h.status_bayar !== 'lunas') { kabari(`Kecatat. Sisanya ${rupiah(sisaBayar(h))}`); aturOrang(String(Math.max(Number(orang) - 1, 1)) as typeof orang); return; }
        /* Sudah diantar dan lunas berarti mejanya langsung kosong lagi. */
        if (h.tahap === 'Serahkan') void kerja.majukan(h, 'Tutup pesanan', `${namaMeja(h)} lunas dan kosong lagi`); else kabari(h.tahap === 'Siap disajikan' ? 'Lunas! Tinggal diantar' : 'Lunas! Tinggal nunggu makanannya');
        aturMode('lihat');
      }}>
        {(salah) => <>
          <Kotak alas="mint" r={22} px={20} py={15}><T>Sisa tagihan</T><Besar s={36} nilai={sisa} /></Kotak>
          <Pilihan label="Bayar bareng atau dibagi?" kolom={kecil ? 2 : 4} opsi={ORANG} nilai={orang} onUbah={aturOrang} />
          <IsianUang label={orang === '1' ? 'Yang dibayar' : 'Bagian orang ini'} name="jumlah" awal={String(pas)} pilihIsi bantu={pas !== Math.ceil(sisa / Number(orang)) ? 'Udah dibulatkan karena bayar tunai.' : orang !== '1' ? 'Terima satu-satu. Sisanya kami hitung lagi.' : undefined} salah={salah.jumlah} />
          <PilihCara nilai={cara} onUbah={aturCara} />
        </>}
      </Formulir>{balik}
    </View>
  );
  if (mode === 'diskon') return <View style={gaya}><Diskon k={k} onBeres={(h) => { kerja.taruh(h); kabari(h.izin_harga?.status === 'menunggu' ? 'Udah dikirim. Tinggal nunggu disetujui' : 'Diskonnya kepasang'); aturMode('lihat'); }} />{balik}</View>;
  if (mode === 'batal') return <View style={gaya}><BatalPesanan k={k} kerja={kerja} />{balik}</View>;
  if (mode === 'pindah') {
    const kosong = areaCabang(bisnis, cabang).map((a) => ({ ...a, meja: a.meja.filter((m) => !jalan.some((x) => nomorMeja(x) === m)) })).filter((a) => a.meja.length);
    return <View style={gaya}><B>{meja ? 'Pindah ke meja mana?' : 'Di meja berapa?'}</B>{kosong.length ? kosong.map((a) => <View key={a.nama} style={{ gap: 8 }}>{!!a.nama && <T w="sekunder">{a.nama}</T>}<Petak kolom={5} gap={8}>{a.meja.map((m) => <Tombol key={m} gaya="abu" label={`Meja ${m}`} teks={String(m)} style={{ paddingHorizontal: 6 }} mati={kerja.sibuk === k.id} onTekan={async () => { if (await kerja.catat(k, { rincian: { meja: String(m) } }, meja ? `Pindah ke meja ${m}` : `Sekarang di meja ${m}`)) aturMode('lihat'); }} />)}</Petak></View>) : <Catatan>Semua mejanya lagi dipakai.</Catatan>}{balik}</View>;
  }
  const isi = k.barang.length ? k.barang.map((b) => ({ nama: b.nama, jumlah: b.jumlah, catatan: b.catatan, nilai: nilaiAwal(b) + tambahanBaris(b) })) : isiKerjaan(k).map((b) => ({ ...b, nilai: null }));
  const lain = [
    sisa > 0 && k.barang.length > 0 && boleh('kasir') && { teks: k.diskon ? 'Ubah diskon' : 'Kasih diskon', tekan: () => aturMode('diskon') },
    meja && kerja.bisaGerak && { teks: 'Pindah meja', tekan: () => aturMode('pindah') },
    !meja && tanpaMeja(k) && kerja.bisaGerak && { teks: 'Kasih nomor meja', tekan: () => aturMode('pindah') },
    kerja.bisaAtur && { teks: 'Batalin', tekan: () => aturMode('batal') },
  ].filter((x) => !!x);
  return (
    <View style={gaya}>
      <Kotak baris antara gap={10}><T w="sekunder" style={{ flex: 1 }}>{k.nomor}</T><Cap k={k} /></Kotak>
      <View style={{ gap: 11 }}>{isi.map((b, i) => <Kotak key={i} baris gap={14} style={{ alignItems: 'flex-start' }}><Kotak isi><B>{b.jumlah ? `${angkaBiasa(b.jumlah)} ` : ''}{b.nama}</B>{!!b.catatan && <T s={16} w="sekunder">{b.catatan}</T>}</Kotak>{b.nilai !== null && <T angka>{rupiah(b.nilai)}</T>}</Kotak>)}<PotonganNota k={k} /></View>
      <StatusHarga k={k} />
      <Kotak baris antara gap={12} style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: W.garis, paddingTop: 13 }}><T>{!sisa ? 'Udah lunas' : Number(k.dibayar) ? 'Sisa' : 'Total'}</T><T x s={28} angka>{rupiah(sisa || Number(k.total))}</T></Kotak>
      <View style={{ gap: 10 }}>
        {sisa > 0 && boleh('kas') && k.izin_harga?.status !== 'menunggu' && <Tombol u="besar" teks="Bayar" onTekan={() => aturMode('bayar')} />}
        {k.tahap === 'Siap disajikan' && kerja.bisaGerak && <Tombol u="besar" gaya={sisa ? 'kedua' : 'utama'} teks={diambil(k) ? 'Udah diambil' : 'Udah diantar'} mati={kerja.sibuk === k.id} onTekan={() => kerja.majukan(k, sisa ? 'Serahkan' : 'Tutup pesanan', diambil(k) ? 'Udah diambil' : 'Udah diantar')} />}
        {!sisa && k.tahap === 'Serahkan' && kerja.bisaGerak && <Tombol u="besar" teks={meja ? 'Kosongin mejanya' : 'Tutup pesanannya'} mati={kerja.sibuk === k.id} onTekan={() => kerja.majukan(k, 'Tutup pesanan', `${namaMeja(k)} udah beres`)} />}
        {bolehCatatMakan(bisnis.pola, hak) && (sisa > 0 || k.nomor.startsWith('P')) && <Tombol gaya="kedua" Ikon={PlusIcon} teks="Tambah pesanan" onTekan={onTambah} />}
        {lain.length > 0 && <Petak kolom={lain.length > 2 && kecil ? 2 : lain.length} gap={10}>{lain.map((x) => <Tombol key={x.teks} gaya="abu" u="kecil" teks={x.teks} onTekan={x.tekan} />)}</Petak>}
      </View>
    </View>
  );
}
function BatalPesanan({ k, kerja }: { k: Kerjaan; kerja: Kerja }) {
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [terpakai, aturTerpakai] = useState(() => biasanyaTerpakai(k));
  const dibayar = Number(k.dibayar);
  return <Formulir tombol="Batalin pesanan" kirim={(d) => layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: d('alasan'), uang_kembali: dibayar > 0 && kerja.bisaTerimaUang ? cara : null, terpakai })} onBeres={(h) => { kerja.taruh(h); kabari(`${k.nomor} dibatalin`); }}>{(salah) => <><Isian label="Kenapa dibatalin?" name="alasan" maks={200} salah={salah.alasan} /><BahanBatal k={k} nilai={terpakai} onUbah={aturTerpakai} />{dibayar > 0 && (kerja.bisaTerimaUang ? <PilihCara label={`Balikin ${rupiah(dibayar)} pakai apa?`} nilai={cara} onUbah={aturCara} /> : <Catatan>Udah dibayar {rupiah(dibayar)}. Uangnya dibalikin sama yang pegang kas.</Catatan>)}</>}</Formulir>;
}
function Diskon({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const [diskon, atur] = useState<Potongan | null>(() => (k.diskon ? { ...k.diskon, nilai: k.diskon.nilai.replace('.', ',') } : null));
  const h = hitungNota(k.barang, rapikanPotongan(diskon));
  const baris = 'salah' in h ? k.barang : h.baris;
  const total = baris.reduce((a, b) => a + Number(b.total), 0);
  return (
    <Formulir tombol={`Pakai, jadi ${rupiah(tagihanBaru(k, total + Number(k.biaya_lain ?? 0)))}`} onBeres={onBeres} kirim={(d) => layanan.aturDiskon(cabang, k.id, { diskon: rapikanPotongan(diskon), alasan: d('alasan') })}>
      {(salah) => <RincianBiaya cumaDiskon hitung={{ baris, awal: baris.reduce((a, b) => a + nilaiAwal(b), 0), total, persen: persenPotongan(baris), salah: null }} diskon={diskon} onDiskon={atur} lain={k.biaya_lain ?? ''} onLain={() => {}} salah={salah} />}
    </Formulir>
  );
}
