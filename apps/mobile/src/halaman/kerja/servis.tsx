import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ArrowLeftIcon, CheckIcon, PlusIcon } from 'lucide-react-native';
import { habisGaransi, kataGaransi, LAMA_GARANSI, tanpaTahap } from '@bantu/data/alur';
import { angkaBiasa } from '@bantu/data/hitung';
import { dataTetap, khas } from '@bantu/data/khas';
import { hariIniTeks } from '@bantu/data/waktu';
import type { Barang, Kerjaan, Potongan } from '@bantu/data/tipe';
import { angkaSaja, kapanKecil } from '@/lib/format';
import { rapikanPotongan } from '@/lib/keranjang';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana, Memuat } from '@/ui/daftar';
import { Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, IsianTanggal } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Keping } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { IsiKerja, StatusHarga } from '@/komponen/kerjaan';
import { KirimNota } from '@/komponen/kirim-nota';
import { bagikan } from '@/komponen/struk-nota';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { dariNota, kirimPilih, PilihBanyak, RincianBiaya, useHitungPilih, type Pilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, hargaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JudulBagian, PanelKerja, PanelTambah, Sepi, sisaBayar, useKembali, useKerja, type Kerja } from './dasar';

/** Kelompoknya memakai pertanyaan "nunggu apa?", karena itu yang dicari kepala bengkel. */
const NUNGGU: { judul: string; tahap: string[]; alas: Warna }[] = [
  { judul: 'Perlu dicek', tahap: ['Terima', 'Periksa'], alas: 'krem' },
  { judul: 'Nunggu pelanggan', tahap: ['Ajukan biaya'], alas: 'peach' },
  { judul: 'Lagi dikerjain', tahap: ['Disetujui', 'Perbaiki', 'Uji'], alas: 'biru' },
];
const tanda = (k: Kerjaan) => k.rincian['khas.polisi'] ?? k.rincian['khas.tipe'] ?? k.pelanggan ?? k.nomor;
/** Plat nomor untuk kendaraan, label biasa untuk barang lain. */
export function Plat({ k, besar }: { k: Kerjaan; besar?: boolean }) {
  const plat = !!k.rincian['khas.polisi'];
  return <View style={{ alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1, borderRadius: 11, padding: 3, backgroundColor: plat ? W.teks : W.putih }}><View style={{ borderRadius: 8, borderWidth: plat ? 1.5 : 0, borderColor: W.putih, paddingHorizontal: besar ? 14 : 9, paddingVertical: besar ? 5 : 2 }}><T x s={besar ? 26 : 18} w={plat ? 'putih' : 'teks'} numberOfLines={1}>{tanda(k)}</T></View></View>;
}

/** Garansi masuk sebagai servis baru yang nempel ke servis lamanya, jadi riwayatnya nggak putus. */
const klaimDari = (k: Kerjaan) => ({ asal_id: k.id, pelanggan: k.pelanggan, judul: k.judul, petugas: k.petugas, rincian: dataTetap(k.rincian) });

export function Servis() {
  const kerja = useKerja('servis');
  const { aktif } = useRuang();
  const [klaim, aturKlaim] = useState<Kerjaan | null>(null);
  const { isi: lebar, tepi } = useLayar();
  const luas = lebar >= 900;
  const [id, aturId] = useState<string | null>(null);
  const [tambah, aturTambah] = useState(false);
  const [cari, aturCari] = useState('');
  const [grup, aturGrup] = useState<string | null>(null);
  useKembali(!!id, () => aturId(null));
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => {
        const kata = cari.trim().toLowerCase();
        const jalan = kerja.aktif(isi).filter((k) => `${tanda(k)} ${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata));
        const dipilih = isi.find((k) => k.id === id && !k.dibatalkan);
        if (dipilih && !luas) return <Lembar key={dipilih.id} k={dipilih} asal={isi.find((k) => k.id === dipilih.asal_id)} kerja={kerja} onTutup={() => aturId(null)} />;
        const beres = isi.filter((k) => k.tahap === 'Serahkan' && !k.dibatalkan);
        const per = (g: (typeof NUNGGU)[number]) => jalan.filter((x) => g.tahap.includes(x.tahap));
        const kini = NUNGGU.find((g) => g.judul === grup) ?? NUNGGU.find((g) => per(g).length) ?? NUNGGU[0]!;
        const kartu = (g: (typeof NUNGGU)[number]) => per(g).length ? per(g).map((x, n) => (
          <Naik key={x.id} n={Math.min(n, 6)}><Tekan skala={0.98} keadaan={{ selected: x.id === id }} label={`Buka ${tanda(x)}, ${x.judul}`} onTekan={() => aturId(x.id)} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: W.putih, ...(luas && { borderWidth: 3, borderColor: x.id === id ? W.hijau : W.putih }) }}>
            <Kotak baris antara gap={10} alas={g.alas} px={13} py={11}><Plat k={x} />{!!x.petugas && <B s={16} numberOfLines={1} style={{ flexShrink: 1 }}>{x.petugas}</B>}</Kotak>
            <View style={{ padding: 14, paddingTop: 11, gap: 2 }}><B s={18} numberOfLines={2}>{x.judul}</B><T s={16} w="sekunder" numberOfLines={1}>{x.pelanggan}{x.tenggat ? `, janji ${kapanKecil(x.tenggat)}` : ''}</T>{x.alur === 'B3' && x.tahap === 'Terima' && <B s={16} style={{ paddingTop: 3 }}>Datang {x.mulai && kapanKecil(x.mulai)}, {x.rincian['khas.alamat']}</B>}{Number(x.total) > 0 && <B angka style={{ paddingTop: 4 }}>{rupiah(Number(x.total))}</B>}</View>
          </Tekan></Naik>
        )) : <Sepi>Kosong</Sepi>;
        const daftar = (
          <>
            <Kotak baris lipat gap={10}><View style={{ flexGrow: 1, flexBasis: 200 }}><Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari nomor atau nama" /></Kotak></View>{kerja.bisaAtur && <Tombol Ikon={PlusIcon} teks="Terima servis" onTekan={() => aturTambah(true)} luar={{ flexGrow: 1 }} />}</Kotak>
            {!jalan.length ? (kata ? <Sepi>Nggak ketemu. Coba kata lain.</Sepi> : <Keadaan gambar="servis" judul="Nggak ada yang diservis">Catat barang yang masuk, nanti kelihatan lagi nunggu apa.</Keadaan>)
              : luas && !dipilih ? <Kotak baris gap={14} style={{ alignItems: 'flex-start' }}>{NUNGGU.map((g) => <View key={g.judul} style={{ flex: 1, minWidth: 0, gap: 12 }}><JudulBagian jumlah={per(g).length}>{g.judul}</JudulBagian>{kartu(g)}</View>)}</Kotak>
                : <><Keping label="Lagi nunggu apa" tepi={luas ? 0 : tepi} nyala="hijau" opsi={NUNGGU.map((g) => ({ nilai: g.judul, teks: per(g).length ? `${g.judul} ${per(g).length}` : g.judul }))} nilai={kini.judul} onUbah={aturGrup} />{kartu(kini)}</>}
            {beres.length > 0 && !dipilih && <Lipat judul="Udah diserahin" ket={`${beres.length} servis`}><Daftar>{beres.slice(0, 30).map((k) => <Baris key={k.id} judul={tanda(k)} ket={k.rincian.garansi ? `${k.judul}, ${kataGaransi(k.rincian.garansi)}` : k.judul} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} bawah={kerja.bisaAtur && aktif('garansi') && (k.rincian.garansi ?? '') >= hariIniTeks() && <Tombol gaya="kedua" teks="Klaim garansi" onTekan={() => aturKlaim(k)} />} />)}</Daftar></Lipat>}
          </>
        );
        return dipilih ? <Kotak baris gap={18} style={{ alignItems: 'flex-start' }}><View style={{ width: 330, gap: 14 }}>{daftar}</View><Kotak isi><Lembar key={dipilih.id} k={dipilih} asal={isi.find((k) => k.id === dipilih.asal_id)} kerja={kerja} onTutup={() => aturId(null)} /></Kotak></Kotak> : daftar;
      }}</Ambil>
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Terima servis" ket="Biayanya boleh diisi sekarang atau setelah dicek." sesudah={(k) => { kabari(`${k.nomor} udah diterima`); aturId(k.id); }} />
      <PanelTambah kerja={kerja} buka={!!klaim} onBuka={() => aturKlaim(null)} judul="Klaim garansi" ket={`Nempel ke servis ${klaim?.nomor ?? ''} yang dulu.`} mula={klaim ? klaimDari(klaim) : undefined} sesudah={(k) => { kabari(`${k.nomor} udah diterima`); aturId(k.id); }} />
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}

/** Satu lembar servis dari diterima sampai diserahkan. Bagian yang belum waktunya belum terbuka. */
function Lembar({ k, asal, kerja, onTutup }: { k: Kerjaan; asal?: Kerjaan; kerja: Kerja; onTutup: () => void }) {
  const { bisnis, cabang, aktif, hak } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const urutan = kerja.alur.indexOf(k.tahap);
  /* Servis cepat: harganya disetujui di tempat, jadi nggak lewat pemeriksaan dan persetujuan. */
  const cepat = tanpaTahap(k, 'Ajukan biaya');
  const cek = khas(bisnis.subkategori).cek;
  const hasil = Object.fromEntries((k.centang ?? []).map((c) => c.split(':') as [string, string]));
  const sisa = sisaBayar(k);
  const sibuk = kerja.sibuk === k.id;
  async function tandai(n: string, h: string) {
    const baru = { ...hasil, [n]: hasil[n] === h ? '' : h };
    await kerja.centang(k, Object.entries(baru).filter(([, x]) => x).map(([a, x]) => `${a}:${x}`));
  }
  const perlu = cek.filter((c) => hasil[c] === 'ganti');
  const orang = [k.pelanggan, k.rincian['khas.km'] && `${angkaBiasa(k.rincian['khas.km'])} km`, k.rincian['khas.titip'] && `titip ${k.rincian['khas.titip']}`, k.petugas && `dipegang ${k.petugas}`].filter(Boolean).join(', ');
  return (
    <Naik style={{ gap: 12 }}>
      <Kotak baris antara gap={10}><Tombol u="kecil" gaya="putih" Ikon={ArrowLeftIcon} teks="Semua servis" onTekan={onTutup} /><Tombol u="kecil" gaya="kedua" teks="Rincian" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} /></Kotak>
      <Kotak alas="putih" r={26} p={18} gap={8}><Plat k={k} besar /><Judul s={22}>{k.judul}</Judul><T s={16} w="sekunder">{orang}</T>{k.alur === 'B3' && <Kotak alas="krem" r={18} px={16} py={12}>{!!k.mulai && <B>Datang {kapanKecil(k.mulai)}</B>}<T>{k.rincian['khas.alamat']}</T></Kotak>}{!!k.asal_id && <Kotak baris lipat gap={8}><Lencana teks="Klaim garansi" />{asal && <Tombol u="kecil" gaya="abu" teks={`Lihat servis ${asal.nomor}`} onTekan={() => kerja.aturBuka({ id: asal.id, mode: 'lihat' })} />}</Kotak>}<KirimNota jenis="kerjaan" nota={k} teks="Kirim status ke pelanggan" onKirim={bagikan} /></Kotak>
      {!cepat && <Langkah n={1} judul="Dicek dulu" buka={urutan <= 1} beres={urutan > 1} ringkas={perlu.length ? `Ganti ${perlu.join(', ')}` : 'Udah dicek'}>
        <View style={{ gap: 6 }}>{cek.map((c) => <Kotak key={c} baris gap={8} alas="abu" r={18} p={7} style={{ paddingLeft: 14 }}><B style={{ flex: 1 }}>{c}</B>{(['bagus', 'ganti'] as const).map((h) => <Tekan key={h} mati={!kerja.bisaGerak} keadaan={{ selected: hasil[c] === h }} label={`${c}, ${h}`} onTekan={() => void tandai(c, h)} style={{ minHeight: 46, minWidth: 74, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, backgroundColor: hasil[c] !== h ? W.putih : h === 'bagus' ? W.terang : W.bata }}><B s={16}>{h === 'bagus' ? 'Bagus' : 'Ganti'}</B></Tekan>)}</Kotak>)}</View>
      </Langkah>}
      <Langkah n={cepat ? 1 : 2} judul="Biayanya" buka={urutan <= 1} beres={urutan >= 2} ringkas={rupiah(Number(k.total))}>
        {!kerja.bisaAtur || !hak('katalog') ? <T>Nanti diisi sama kepala bengkel.</T> : katalog.data ? <Biaya k={k} barang={katalog.data.isi} kerja={kerja} /> : <Memuat baris={2} />}
      </Langkah>
      {urutan >= 2 && k.barang.length > 0 && <Kotak alas="putih" r={26} p={10}><Lipat polos judul="Lihat rincian biayanya" ket={rupiah(Number(k.total))}><IsiKerja k={k} /></Lipat></Kotak>}
      {!cepat && <Langkah n={3} judul="Tanya pelanggan" buka={urutan === 2} beres={urutan > 2} ringkas={k.rincian.persetujuan ? `Setuju, ${k.rincian.persetujuan[0]!.toLowerCase() + k.rincian.persetujuan.slice(1)}` : 'Setuju'}>
        <StatusHarga k={k} />
        <T s={18}>Kabarin {k.pelanggan}, biayanya <B angka>{rupiah(Number(k.total))}</B>.</T>
        {kerja.bisaAtur && <>
          <View style={{ gap: 9 }}><B>Setuju lewat apa?</B><Kotak baris lipat gap={8}>{['Chat WA', 'Telepon', 'Datang langsung'].map((c) => <Tombol key={c} teks={c} mati={k.izin_harga?.status === 'menunggu' || sibuk} onTekan={async () => { if (aktif('persetujuan') && !await kerja.catat(k, { rincian: { persetujuan: c } })) return; await kerja.majukan(k, 'Disetujui', `${k.pelanggan} setuju`); }} />)}</Kotak></View>
          <Kotak baris gap={8}><Tombol penuh gaya="kedua" teks="Ubah biaya" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })} /><Tombol penuh gaya="abu" teks="Nggak jadi" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'batal' })} /></Kotak>
        </>}
      </Langkah>}
      <Langkah n={cepat ? 2 : 4} judul="Dikerjain" buka={urutan >= 3 && urutan <= 5} beres={urutan > 5} ringkas="Udah dites">
        {urutan === 3 ? <><T>Suku cadangnya keluar dari stok begitu mulai.</T>{kerja.bisaGerak && <Tombol u="besar" teks="Mulai kerjain" mati={sibuk} onTekan={() => kerja.majukan(k, 'Perbaiki', 'Suku cadangnya udah keluar dari stok')} />}</>
          : urutan === 4 ? <>{kerja.bisaAtur && <Tombol gaya="kedua" teks="Ada biaya tambahan" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })} />}{kerja.bisaGerak && !cepat && <Tombol u="besar" teks="Selesai, tinggal tes" mati={sibuk} onTekan={() => kerja.majukan(k, 'Uji', 'Tinggal dites')} />}</>
            : <Kotak baris antara gap={12}><T style={{ flex: 1 }}>Keluhannya masih ada nggak?</T><Lencana nada="tunggu" teks="Lagi dites" /></Kotak>}
      </Langkah>
      <Langkah n={cepat ? 3 : 5} judul="Serahin" buka={urutan === 5 || (cepat && urutan === 4)} beres={urutan > 5} ringkas="Udah diserahin">
        {kerja.bisaGerak && <Formulir<Kerjaan> tombol={!sisa ? 'Serahin' : kerja.bisaTerimaUang ? `Terima ${rupiah(sisa)}, lalu serahin` : 'Serahin'} onBeres={(h) => { kerja.taruh(h); if (sisaBayar(h) && kerja.bisaTerimaUang) kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Serahkan' }); else void kerja.majukan(h, 'Serahkan', `${tanda(k)} udah diserahin`); }} kirim={(d) => layanan.catatKerjaan(cabang, k.id, { rincian: { garansi: d('garansi') } })}>
          {() => (aktif('garansi') ? <GaransiSampai awal={k.rincian.garansi} /> : <T>Pastikan yang ambil orangnya bener.</T>)}
        </Formulir>}
      </Langkah>
    </Naik>
  );
}
const Langkah = ({ n, judul, buka, beres, ringkas, children }: { n: number; judul: string; buka: boolean; beres: boolean; ringkas: string; children: ReactNode }) => (
  <View style={{ borderRadius: 26, padding: 16, gap: 16, backgroundColor: buka ? W.putih : 'transparent', borderWidth: 2, borderColor: buka ? W.putih : W.garis }}>
    <Kotak baris gap={12}><Kotak tengah alas={beres ? 'hijau' : buka ? 'terang' : 'abu'} r={18} style={{ width: 36, height: 36 }}>{beres ? <CheckIcon size={19} color={W.putih} strokeWidth={3} /> : <T x s={17} w={buka ? 'teks' : 'sekunder'}>{n}</T>}</Kotak><Judul s={19} w={buka || beres ? 'teks' : 'sekunder'} style={{ flexShrink: 0 }}>{judul}</Judul>{beres && <T s={16} w="sekunder" rata="right" numberOfLines={1} style={{ flex: 1 }}>{ringkas}</T>}</Kotak>
    {buka && children}
  </View>
);
function Biaya({ k, barang, kerja }: { k: Kerjaan; barang: Barang[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const ada = barang.filter((b) => !b.arsip);
  const jasa = (x: Pilih) => ada.find((b) => b.id === x.barang_id)?.jenis === 'jasa';
  const [suku, aturSuku] = useState(() => dariNota(k.barang, ada).filter((x) => !jasa(x)));
  const [ongkos, aturOngkos] = useState(() => dariNota(k.barang, ada).filter(jasa));
  const [diskon, aturDiskon] = useState<Potongan | null>(() => (k.diskon ? { ...k.diskon, nilai: k.diskon.nilai.replace('.', ',') } : null));
  /* Harga yang udah disebut waktu terima barang ikut kebawa, jadi nggak balik ke nol. */
  const [lain, aturLain] = useState(() => (Number(k.biaya_lain) ? k.biaya_lain! : !k.barang.length && hargaKerja(k) ? String(hargaKerja(k)) : ''));
  const cepat = tanpaTahap(k, 'Ajukan biaya');
  const orang = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const semua = [...suku, ...ongkos];
  const h = useHitungPilih(semua, ada, diskon, orang.data?.isi.find((p) => p.nama === k.pelanggan)?.kelompok);
  const total = h.total + Number(lain || 0);
  const tagih = useTagihan('servis', total, k);
  return (
    <Formulir<Kerjaan> tombol={k.asal_id && !total ? 'Gratis, lanjut kerjain' : cepat ? (total ? `Setuju ${rupiah(tagih.tagihan)}, mulai kerjain` : 'Isi dulu harganya') : total ? `Ajukan ${rupiah(tagih.tagihan)}` : 'Ajukan'} onBeres={(x) => { kerja.taruh(x); if (cepat) void kerja.majukan(x, 'Perbaiki', 'Suku cadangnya udah keluar dari stok'); else if (x.asal_id && Number(x.total) === 0) void kerja.majukan(x, 'Disetujui', 'Garansi, jadi nggak ditagih'); else void kerja.majukan(x, 'Ajukan biaya', x.izin_harga?.status === 'menunggu' ? 'Harganya nunggu disetujui dulu' : 'Tinggal nunggu kata pelanggan'); }} kirim={(d) => layanan.ubahKerjaan(kerja.cabang, k.id, { judul: k.judul, pelanggan: k.pelanggan ?? '', total: semua.length ? (Number(lain) ? String(total) : '') : lain || '0', ...tagih.kirim, diskon: rapikanPotongan(diskon), alasan: d('alasan'), petugas: k.petugas, mulai: k.mulai, tenggat: k.tenggat, rincian: k.rincian, barang: kirimPilih(semua, ada) })}>
      {(salah) => <>{cepat && <Kotak alas="krem" r={18} px={16} py={13}><T s={16}>Bilang dulu harganya ke pelanggan. Kalau setuju, langsung kerjain.</T></Kotak>}{!!k.asal_id && <Kotak alas="krem" r={18} px={16} py={13}><T s={16}>Suku cadang yang diganti tetap dicatat biar stoknya pas. Kasih diskon 100% kalau gratis.</T></Kotak>}<PilihBanyak label="Suku cadang" barang={ada.filter((b) => b.jenis !== 'jasa')} nilai={suku} onUbah={aturSuku} salah={salah.barang} baris={h.baris.slice(0, suku.length)} /><PilihBanyak label="Ongkos kerja" barang={ada.filter((b) => b.jenis === 'jasa')} nilai={ongkos} onUbah={aturOngkos} baris={h.baris.slice(suku.length)} /><RincianBiaya hitung={h} diskon={diskon} onDiskon={aturDiskon} lain={lain} onLain={aturLain} salah={salah} /><BiayaKerja t={tagih} salah={salah.ongkir} /></>}
    </Formulir>
  );
}
/** Cukup pilih lamanya, tanggal habisnya terhitung sendiri. */
function GaransiSampai({ awal = '' }: { awal?: string }) {
  const [sampai, atur] = useState(awal);
  return <Kotak gap={8}><IsianTanggal label="Garansi sampai" opsional name="garansi" nilai={sampai} onUbah={atur} /><Keping label="Lama garansi" alas="putih" opsi={LAMA_GARANSI.map((h) => ({ nilai: habisGaransi(h), teks: `${h} hari` }))} nilai={sampai} onUbah={atur} /></Kotak>;
}
