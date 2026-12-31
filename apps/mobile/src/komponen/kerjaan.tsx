import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { FileTextIcon, EyeIcon, PlusIcon, Trash2Icon } from 'lucide-react-native';
import { berpaket, cariAlur, jelasPaket, kolomAlur, tertahan } from '@bantu/data/alur';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { hitungNota, nilaiAwal, persenPotongan, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa, keRibu, ringkasBaris } from '@bantu/data/hitung';
import { JATAH, jatahKelas } from '@bantu/data/kelas';
import { cariKhas, khas, type KolomKhas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { biasanyaTerpakai, isiTerkunci, tulisSisa } from '@bantu/data/sebagian';
import { AREA_MEJA } from '@bantu/data/meja';
import type { Kerjaan, KirimKerjaan, Modul, Potongan } from '@bantu/data/tipe';
import { balikTanggal, angkaSaja, desimal, kapan } from '@/lib/format';
import { rapikanPotongan } from '@/lib/keranjang';
import { layanan } from '@/lib/layanan';
import { B, Besar, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Lencana, Memuat, Rinci } from '@/ui/daftar';
import { rupiah, Samping } from '@/ui/gerak';
import { ingatkan } from '@/ui/kabar';
import { Formulir, Isian, IsianPilih, IsianTanggal, Ketikan } from '@/ui/isian';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { IsianWaktu } from '@/ui/waktu';
import { Catatan, IsianSaran, IsianUang, PilihCara, TerimaBayaran, TombolYakin, type CaraUang } from './alat';
import { BAHAN_KOSONG, BahanTitipanKerja, IsianBahan, kirimBahan } from './bahan-titipan';
import { BiayaKerja, hargaKerja, useTagihan } from './biaya';
import { dariNota, kirimPilih, PilihBanyak, RincianBiaya, useHitungPilih, type Pilih } from './pilih-banyak';
import { CaraIni, useCara } from './pilih-alur';
import { useAmbil, useRuang } from './ruang';
import { DokumenKerjaan } from './dokumen';
import { KirimNota } from './kirim-nota';
import { LabelKerja } from './label-kerja';
import { TombolFitur } from './tombol-fitur';
import { bagikan } from './struk-nota';

export const BAYAR = { belum: ['penting', 'Belum bayar'], sebagian: ['tunggu', 'Baru sebagian'], lunas: ['aman', 'Lunas'] } as const;
export const LencanaBayar = ({ k }: { k: Kerjaan }) => <Lencana nada={BAYAR[k.status_bayar][0]} teks={BAYAR[k.status_bayar][1]} />;
/** Kata-kata di formulir, supaya bengkel tidak ditanya seperti laundry. */
const KATA: Record<string, { barang: string; judul: string; bebas?: boolean; tenggat?: string }> = {
  pekerjaan: { barang: 'Mau dikerjain apa aja?', judul: 'Catatan barangnya', bebas: true, tenggat: 'Selesai kapan?' },
  jadwal: { barang: 'Layanan yang dipilih', judul: 'Catatan', bebas: true },
  servis: { barang: 'Suku cadang dan ongkosnya', judul: 'Barang dan keluhannya', tenggat: 'Janji selesai' },
  sewa: { barang: 'Yang disewa', judul: 'Catatan', bebas: true, tenggat: 'Balik kapan?' },
  pesanan: { barang: 'Yang dipesan', judul: 'Catatan', bebas: true, tenggat: 'Harus sampai kapan?' },
  produksi: { barang: 'Yang mau dibikin', judul: 'Catatan', bebas: true, tenggat: 'Target selesai' },
  proyek: { barang: 'Layanan yang dipakai', judul: 'Nama proyeknya', tenggat: 'Target selesai' },
};
export const NAMA_KERJA: Record<string, string> = { jadwal: 'Jadwal', produksi: 'Produksi', sewa: 'Sewa', servis: 'Servis', proyek: 'Proyek' };
const DURASI = [15, 30, 45, 60, 90, 120, 180, 240];
const namaDurasi = (m: number) => (m < 60 ? `${m} menit` : `${angkaBiasa(String(m / 60))} jam`);
/** Kolom yang baru masuk akal setelah kerjaannya jalan. */
const NANTI = new Set(['persetujuan', 'garansi', 'cek_kondisi', 'hasil_rusak', 'kirim_sebagian', 'referensi', 'kode_digital']);
const TANPA_ANTAR = new Set(['jadwal', 'servis', 'proyek', 'produksi']);

/** `lalu` adalah tahap yang langsung dituju begitu bayarannya lunas. */
export type Buka = { id: string; mode: 'lihat' | 'bayar' | 'ubah' | 'batal' | 'dokumen'; lalu?: string; /** Uang muka aja udah cukup buat lanjut. */ muka?: boolean };
export const samarkan = (n: string) => `${'•'.repeat(Math.max(n.length - 4, 0))}${n.slice(-4)}`;

/** Bahan yang udah kemasak nggak bisa balik ke rak, jadi ditanya dulu sebelum stoknya dibalikin. */
export function BahanBatal({ k, nilai, onUbah }: { k: Kerjaan; nilai: boolean; onUbah: (n: boolean) => void }) {
  const { aktif } = useRuang();
  if (!k.stok_keluar || !k.barang.length || !aktif('stok')) return null;
  return <View style={{ gap: 8 }}><Pilihan label={k.modul === 'servis' || k.modul === 'pesanan' ? 'Barangnya gimana?' : 'Bahannya gimana?'} opsi={[{ nilai: 'utuh', teks: 'Masih utuh' }, { nilai: 'pakai', teks: 'Udah kepakai' }]} nilai={nilai ? 'pakai' : 'utuh'} onUbah={(n) => onUbah(n === 'pakai')} /><T s={16} w="sekunder">{nilai ? 'Stoknya nggak balik, dan modalnya dihitung rugi di laporan.' : 'Stoknya balik lagi ke rak.'}</T></View>;
}

const SEWA_LEBIH = 'Sewa hari berikutnya';
/** Diskon dan biaya tambahan di bawah daftar barang, supaya jumlahnya pas dengan totalnya. */
export function PotonganNota({ k }: { k: Kerjaan }) {
  const hemat = k.barang.reduce((a, b) => a + Math.max(nilaiAwal(b) - Number(b.total), 0), 0);
  const isi = [[hemat, 'Diskon', `-${rupiah(hemat)}`], [Number(k.biaya_lain ?? 0), k.modul === 'sewa' ? SEWA_LEBIH : 'Biaya tambahan', rupiah(Number(k.biaya_lain ?? 0))], ...barisTambahan(k.tambahan).map(([l, n]) => [Math.abs(n), l, rupiah(n)] as const)] as const;
  return <>{isi.map(([n, l, t]) => n > 0 && <Kotak key={l} baris antara gap={14} style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: W.garis, paddingTop: 10 }}><B style={{ flex: 1 }}>{l}</B><T angka>{t}</T></Kotak>)}</>;
}
/** Barang di dalam satu kerjaan. */
export const IsiKerja = ({ k, tanpaHarga }: { k: Kerjaan; tanpaHarga?: boolean }) => (k.barang.length ? (
  <Kotak alas="abu" r={22} px={18} py={14} gap={11}>
    {k.barang.map((b, n) => <Kotak key={n} baris gap={14} style={{ alignItems: 'flex-start' }}><Kotak isi><B>{b.nama}</B><T s={16} w="sekunder">{angkaBiasa(b.jumlah)} {b.satuan}{b.ditagih ? `, dihitung ${angkaBiasa(b.ditagih)}` : ''}{b.catatan ? `, ${b.catatan}` : ''}</T></Kotak>{!tanpaHarga && <T angka>{rupiah(nilaiAwal(b) + tambahanBaris(b))}</T>}</Kotak>)}
    {!tanpaHarga && <PotonganNota k={k} />}
  </Kotak>
) : null);
export function StatusHarga({ k }: { k: Kerjaan }) {
  const s = k.izin_harga;
  return s ? <Catatan alas={s.status === 'disetujui' ? 'mint' : 'krem'}>{s.status === 'menunggu' ? `Harganya nunggu disetujui, jadi belum bisa dibayar. Alasannya: ${s.alasan}` : s.status === 'disetujui' ? `Harganya disetujui ${s.penyetuju}` : `Diskonnya ditolak ${s.penyetuju}, jadi balik ke harga toko.`}</Catatan> : null;
}

export function Rincian({ k, mode, muka, bisaAtur, selesai, onMode, onBeres }: { k: Kerjaan; mode: Buka['mode']; muka?: boolean; bisaAtur: boolean; selesai: boolean; onMode: (m: Buka['mode']) => void; onBeres: (pesan: string, k?: Kerjaan) => void }) {
  const { cabang, boleh, bisnis } = useRuang();
  const [buka, aturBuka] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [biaya, aturBiaya] = useState('');
  const [terpakai, aturTerpakai] = useState(() => biasanyaTerpakai(k));
  const dibayar = Number(k.dibayar);
  const sisa = Number(k.total) - dibayar;
  if (mode === 'bayar') return <TerimaBayaran sisa={sisa} muka={muka} kirim={(j, c) => layanan.bayarKerjaan(cabang, k.id, j, c)} onBeres={(h) => onBeres(h.status_bayar === 'lunas' ? 'Lunas!' : 'Bayarannya kecatat', h)} />;
  if (mode === 'ubah') return <FormKerjaan modul={k.modul} awal={k} tombol="Simpan" kirim={(i) => layanan.ubahKerjaan(cabang, k.id, i)} onBeres={(h) => onBeres(`${k.nomor} udah diubah`, h)} />;
  if (mode === 'dokumen') return <DokumenKerjaan k={k} onBalik={() => onMode('lihat')} />;
  const kembali = dibayar - Number(biaya || 0);
  if (mode === 'batal') return (
    <Formulir tombol="Batalin" kirim={(d) => layanan.batalkanKerjaan(cabang, k.id, { alasan: d('alasan'), uang_kembali: kembali !== 0 && boleh('kas') ? cara : null, terpakai, ...(biaya && { biaya }) })} onBeres={() => onBeres(`${k.nomor} dibatalin`)}>
      {(salah) => <>
        <Isian label="Kenapa dibatalin?" name="alasan" maks={200} salah={salah.alasan} />
        <BahanBatal k={k} nilai={terpakai} onUbah={aturTerpakai} />
        {boleh('kas') && ['servis', 'pekerjaan', 'proyek', 'jadwal'].includes(k.modul) && <IsianUang label="Biaya yang tetap ditagih" opsional nilai={biaya} onUbah={(t) => aturBiaya(t.replace(/^0+/, ''))} bantu="Misalnya biaya periksa, atau uang muka yang hangus." salah={salah.biaya} />}
        {boleh('kas') && kembali < 0 && <PilihCara label={`Terima ${rupiah(-kembali)} pakai apa?`} nilai={cara} onUbah={aturCara} />}
        {dibayar > 0 && kembali >= 0 && (boleh('kas') ? kembali > 0 && <PilihCara label={`Balikin ${rupiah(kembali)} pakai apa?`} nilai={cara} onUbah={aturCara} /> : <Catatan>Udah dibayar {rupiah(dibayar)}. Uangnya dibalikin sama yang pegang kas.</Catatan>)}
      </>}
    </Formulir>
  );
  const nomor = (n: string) => <Kotak baris gap={8}><B>{buka ? n : samarkan(n)}</B>{!buka && <TombolIkon Ikon={EyeIcon} label="Lihat nomornya" u={44} onTekan={() => aturBuka(true)} />}</Kotak>;
  const isi: [string, ReactNode][] = [
    ['Pelanggan', k.pelanggan], ['Caranya', cariAlur(k.alur)?.nama], ['Mulai', k.mulai && kapan(k.mulai)], ['Selesai', k.tenggat && kapan(k.tenggat)], ['Petugas', k.petugas],
    ...Object.entries(k.rincian).map(([m, n]): [string, ReactNode] => {
      const x = cariKhas(bisnis.subkategori, m);
      const j = cariModul(m)?.isian ?? { label: m === AREA_MEJA ? 'Area' : x?.label ?? m, jenis: x?.jenis ?? 'teks' };
      return [j.label, !n ? null : j.jenis === 'uang' ? rupiah(Number(n)) : j.jenis === 'nomor' ? nomor(n) : j.jenis === 'tanggal' ? balikTanggal(n) : n];
    }),
    ['Dibikin', k.modul === 'produksi' && k.jejak?.['Masukkan stok jadi'] && kapan(k.jejak['Masukkan stok jadi'])],
    ['Dibatalin', k.dibatalkan && `${k.dibatalkan.alasan}, ${k.dibatalkan.oleh}`],
  ];
  const ada = isi.filter(([, n]) => n);
  const tagih = sisa > 0 && !k.dibatalkan;
  return (
    <>
      {ada.length > 0 && <Rinci isi={ada} />}
      <IsiKerja k={k} tanpaHarga={k.modul === 'produksi'} />
      {!!k.bahan_keluar?.length && <View style={{ gap: 8 }}><B>Bahan yang kepakai</B>{k.bahan_keluar.map((b) => <Kotak key={b.nama} baris antara gap={12}><T style={{ flex: 1 }}>{b.nama}</T><B angka>{angkaBiasa(b.jumlah)} {b.satuan}</B></Kotak>)}</View>}
      {([['Udah balik', k.kembali], ['Udah diambil', k.diambil]] as const).map(([judul, gerak]) => !!gerak?.length && <View key={judul} style={{ gap: 8 }}><B>{judul}</B>{gerak.map((g, n) => <View key={n}><T><T b>{tulisSisa(k, g.jumlah.map(keRibu))}</T>{'hilang' in g && g.hilang ? ', nggak balik' : 'rawat' in g && g.rawat ? ', dirawat dulu' : ''}</T><T s={16} w="sekunder">{kapan(g.waktu)}, {g.oleh}</T></View>)}</View>)}
      {(!!k.kelas_id || berpaket(k)) && !!k.hadir?.length && <View style={{ gap: 8 }}><B>{k.kelas_id ? `Hadir ${k.hadir.length} dari ${jatahKelas(k)} pertemuan` : `Kepakai ${k.hadir.length} dari ${jatahKelas(k)} kali`}</B><Kotak baris lipat gap={8}>{k.hadir.map((t) => <Lencana key={t} nada="aman" teks={balikTanggal(t)} />)}</Kotak></View>}
      <BahanTitipanKerja k={k} bisaHitung={bisaAtur && !selesai && !k.dibatalkan} onBeres={onBeres} />
      <StatusHarga k={k} />
      {Number(k.total) > 0 && <Kotak alas="mint" r={22} px={20} py={15}><T>{tagih ? 'Sisa tagihan' : 'Total'}</T><Besar s={32} nilai={tagih ? sisa : Number(k.total)} />{dibayar > 0 && sisa > 0 && <T>Udah dibayar {rupiah(dibayar)} dari {rupiah(Number(k.total))}</T>}</Kotak>}
      {k.alur === 'P2' && !k.dibatalkan && !k.stok_keluar && <BikinBarang k={k} onBeres={onBeres} />}
      {!k.dibatalkan && <View style={{ gap: 10 }}>
        {sisa > 0 && boleh('kas') && k.izin_harga?.status !== 'menunggu' && <Tombol u="besar" teks="Terima bayaran" onTekan={() => onMode('bayar')} />}
        {k.modul !== 'produksi' && k.modul !== 'dapur' && <KirimNota jenis="kerjaan" nota={k} teks="Kirim status ke pelanggan" onKirim={bagikan} />}
        {k.modul === 'pekerjaan' && <LabelKerja k={k} />}
        {k.modul !== 'produksi' && k.modul !== 'dapur' && <TombolFitur kunci="dokumen" gaya="kedua" teks="Bikin dokumen" Ikon={FileTextIcon} onBuka={() => onMode('dokumen')} />}
        {bisaAtur && <Kotak baris gap={10}>{k.modul !== 'dapur' && !k.bulanan_id && <Tombol penuh gaya="kedua" teks="Ubah" onTekan={() => onMode('ubah')} />}{(!selesai || !!k.bulanan_id) && <Tombol penuh gaya="kedua" teks="Batalin" onTekan={() => onMode('batal')} />}</Kotak>}
        {bisaAtur && !dibayar && !k.stok_keluar && k.modul !== 'dapur' && <TombolYakin gaya="abu" teks="Hapus, salah catat" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKerjaan(cabang, k.id); if (h.ok) onBeres(`${k.nomor} dihapus`); else aturGalat(h.galat.pesan); }} />}
      </View>}
      <Galat>{galat}</Galat>
    </>
  );
}

/** Isi pesanan khusus masuk ke rencana produksi. Servernya yang nandain, jadi nggak kebikin dua kali. */
function BikinBarang({ k, onBeres }: { k: Kerjaan; onBeres: (pesan: string, k?: Kerjaan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  if (!boleh('produksi')) return null;
  const tahan = tertahan(bisnis.pola, k, 'Dikemas');
  if (!k.barang.some((b, n) => b.barang_id && !k.rencana?.includes(n))) return k.rencana?.length ? <Catatan alas="mint">Udah masuk rencana produksi.</Catatan> : null;
  if (tahan) return <Catatan>{tahan.pesan}</Catatan>;
  const masukkan = async () => { aturSibuk(true); const h = await layanan.rencanakan(cabang, k.id); aturSibuk(false); if (h.ok) onBeres('Udah masuk rencana produksi', h.data); else ingatkan(h.galat.pesan); };
  return <Tombol u="besar" gaya="kedua" mati={sibuk} teks={sibuk ? 'Lagi dimasukin' : 'Bikin barangnya'} onTekan={() => void masukkan()} />;
}

export type Mula = { /** Cara yang langsung kepilih. */ alur?: string; mulai?: string; tenggat?: string; petugas?: string | null; barang?: Pilih[]; rincian?: Record<string, string>; pelanggan?: string | null; judul?: string; asal_id?: string };
/** `mula` mengisi kolom dari tempat yang ditekan, misalnya jam kosong di kalender. */
export function FormKerjaan({ modul, awal, mula, tombol, kirim, onBeres }: { modul: string; awal?: Kerjaan; mula?: Mula; tombol: string; kirim: (k: KirimKerjaan) => ReturnType<typeof layanan.tambahKerjaan>; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, modul: aktif, aktif: nyala, boleh, hak } = useRuang();
  const kata = KATA[modul]!;
  const pilihan = useCara(modul, mula?.alur);
  const baru = !awal && !mula?.asal_id;
  const alur = awal ? cariAlur(awal.alur) : pilihan.cara;
  const wajib = (m: string) => !!alur?.wajib?.[m];
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  /* Nota lama baru bisa dibuka setelah katalognya datang, karena satuannya dicocokkan lagi. */
  const [diubah, aturPilih] = useState<Pilih[] | null>(null);
  const nilaiBarang = awal ? awal.barang.reduce((a, b) => a + Number(b.total), 0) : 0;
  const [diskon, aturDiskon] = useState<Potongan | null>(() => (awal?.diskon ? { ...awal.diskon, nilai: awal.diskon.nilai.replace('.', ',') } : awal?.barang.length && hargaKerja(awal) < nilaiBarang ? { jenis: 'rupiah', nilai: String(nilaiBarang - hargaKerja(awal)) } : null));
  const [lain, aturLain] = useState(() => (awal?.barang.length ? angkaSaja(awal.biaya_lain ?? String(Math.max(hargaKerja(awal) - nilaiBarang, 0))).replace(/^0+/, '') : ''));
  const [punya, aturPunya] = useState(awal?.pelanggan ?? mula?.pelanggan ?? '');
  const [termin, aturTermin] = useState(() => awal?.termin?.map((x) => ({ ...x })) ?? []);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [muka, aturMuka] = useState('');
  const [jatah, aturJatah] = useState(awal?.rincian[JATAH] ?? '');
  const [bahan, aturBahan] = useState([BAHAN_KOSONG]);
  const titipan = !awal && !!alur?.titipan;
  const [mulai, aturMulai] = useState(awal?.mulai ?? mula?.mulai ?? '');
  const [lamanya, aturLamanya] = useState(() => (awal?.mulai && awal.tenggat ? Math.round((+new Date(awal.tenggat) - +new Date(awal.mulai)) / 60000) : 30));
  const barang = (katalog.data?.isi ?? []).filter((b) => !b.arsip && (modul === 'produksi' ? b.jenis === 'barang' || b.jenis === 'paket' : modul === 'servis' || b.jenis !== 'bahan'));
  const isi = diubah ?? (awal ? dariNota(awal.barang, barang) : mula?.barang ?? []);
  /* Yang dijual per jam, lamanya ikut jumlah jamnya. Jadi tidak ada yang bayar 1 jam tapi pakai 2 jam. */
  const pilihBarang = (n: Pilih[]) => {
    aturPilih(n);
    const jamnya = modul === 'jadwal' ? n.reduce((a, x) => { const b = barang.find((y) => y.id === x.barang_id); const s = b?.satuan.find((y) => y.id === x.satuan_id) ?? b?.satuan[0]; return a + (s?.nama.toLowerCase() === 'jam' ? keRibu(desimal(x.jumlah) || '0') : 0); }, 0) : 0;
    if (jamnya > 0 && jamnya <= 24000) aturLamanya(Math.round(jamnya * 0.06));
  };
  const kunciBarang = !!awal && isiTerkunci(awal);
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok;
  const sampai = mulai ? new Date(+new Date(mulai) + lamanya * 60000).toISOString() : null;
  const hitung = useHitungPilih(isi, barang, diskon, kelompok, modul === 'jadwal' && !awal?.kelas_id && !alur?.paket ? { mulai: mulai || null, tenggat: sampai } : undefined);
  /* Barang yang sudah keluar memakai harga di notanya, bukan harga katalog yang mungkin sudah berubah. */
  const beku = awal && kunciBarang ? hitungNota(awal.barang, rapikanPotongan(diskon)) : null;
  const rincian = beku && !('salah' in beku) ? { baris: beku.baris, awal: beku.baris.reduce((a, b) => a + nilaiAwal(b), 0), total: beku.total, persen: persenPotongan(beku.baris), salah: null } : hitung;
  const pakaiRincian = modul !== 'produksi' && (kunciBarang ? !!awal?.barang.length : isi.some((x) => x.barang_id));
  const kolom = aktif.map((m) => cariModul(m.kunci)!).filter((m) => m.isian?.di.includes('papan') && !(m.kunci === 'termin' && modul === 'proyek') && m.kunci !== 'kirim_sebagian' && (awal || !NANTI.has(m.kunci)) && !(m.kunci === 'kirim' && TANPA_ANTAR.has(modul)) && kolomAlur(bisnis, cabang, alur, m.kunci) && !(m.kunci === 'antrean' && alur));
  const kolomKhas = khas(bisnis.subkategori).isian.filter((m) => m.kunci !== JATAH || !!awal?.kelas_id).concat(alur?.isian ?? []);
  const pakaiTermin = modul === 'proyek' && nyala('termin');
  const uangMuka = !awal && modul !== 'produksi' && boleh('kas') && (bisnis.pola !== 'work' || nyala('uang_muka') || !!alur?.lunas);
  const kapanMulai = alur?.kapan?.kolom === 'mulai' && modul !== 'jadwal' && modul !== 'sewa' ? alur.kapan.label : null;
  const kapanSelesai = alur?.kapan?.kolom === 'tenggat' ? alur.kapan.label : null;
  const judulAwal = awal && kata.bebas && awal.judul === ringkasBaris(awal.barang) ? '' : awal?.judul;
  const totalAwal = awal && !awal.barang.length && hargaKerja(awal) ? String(hargaKerja(awal)) : '';
  const [ketik, aturKetik] = useState(totalAwal);
  const tagih = useTagihan(modul, pakaiRincian ? rincian.total + Number(lain || 0) : Number(ketik || 0), awal);
  if (awal?.barang.length && katalog.data === null && !katalog.galat) return <Memuat baris={3} />;
  return (
    <Formulir tombol={tombol} onBeres={onBeres} kirim={(d) => kirim({
      ...(baru && pilihan.opsi.length > 1 && { alur: alur!.kunci }),
      judul: d('judul'), pelanggan: d('pelanggan'), total: pakaiRincian ? (Number(lain) ? String(rincian.total + Number(lain)) : '') : angkaSaja(d('total')) || '0', ...(pakaiRincian && { diskon: rapikanPotongan(diskon), alasan: d('alasan') }), dibayar: muka || '0', cara_bayar: cara, barang: kirimPilih(isi, barang), petugas: d('petugas') || null, mulai: d('mulai') || null,
      tenggat: modul === 'jadwal' ? (d('mulai') ? sampai : null) : d('tenggat') || null,
      rincian: { ...Object.fromEntries(kolom.map((m) => { const n = d(`rincian.${m.kunci}`); return [m.kunci, m.isian!.jenis === 'uang' ? angkaSaja(n) : m.isian!.jenis === 'angka' ? desimal(n) : n]; })), ...bacaKhas(kolomKhas, d) },
      ...(pakaiTermin && { termin }), ...(mula?.asal_id && { asal_id: mula.asal_id }), ...(titipan && { bahan: kirimBahan(bahan) }), ...tagih.kirim,
    })}>
      {(salah) => <>
        {baru && !(mula?.alur && alur?.paket) && <CaraIni {...pilihan} />}
        {modul !== 'produksi' && <View style={{ gap: 10 }}><IsianSaran label="Punya siapa?" name="pelanggan" maks={80} awal={punya} saran={kenal.data?.isi.map((p) => p.nama) ?? []} onUbah={aturPunya} salah={salah.pelanggan} />{!!kelompok && <Catatan alas="mint">Pakai harga {bisnis.kelompok_harga?.find((x) => x.id === kelompok)?.nama}, kecuali ada harga yang lebih murah.</Catatan>}</View>}
        {!kata.bebas && <Isian label={kata.judul} name="judul" maks={120} awal={awal?.judul ?? mula?.judul} salah={salah.judul} />}
        {titipan && <IsianBahan nilai={bahan} onUbah={aturBahan} salah={salah.bahan} />}
        {kunciBarang ? <Catatan>{awal?.stok_keluar ? 'Barangnya udah keluar dari stok' : modul === 'sewa' ? 'Barangnya lagi di luar' : 'Barangnya udah ada yang diserahin'}, jadi daftarnya nggak bisa diubah lagi.</Catatan>
          : hak('katalog') && <PilihBanyak label={kata.barang} barang={barang} nilai={isi} onUbah={pilihBarang} salah={salah.barang} baris={modul === 'produksi' ? undefined : hitung.baris} />}
        {(modul === 'jadwal' || modul === 'sewa') && !awal?.kelas_id && <IsianWaktu label={modul === 'sewa' ? 'Diambil kapan?' : alur?.paket ? awal?.hadir?.length ? 'Janji berikutnya' : 'Janji pertama' : 'Kapan?'} opsional={!!alur?.paket} bantu={alur?.paket ? 'Boleh diisi nanti waktu orangnya udah pasti mau datang.' : undefined} name="mulai" nilai={mulai} onUbah={aturMulai} salah={salah.mulai} />}
        {kapanMulai && <IsianWaktu label={kapanMulai} name="mulai" awal={awal?.mulai ?? mula?.mulai} salah={salah.mulai} />}
        {modul === 'jadwal' && !awal?.kelas_id && (!alur?.paket || !!mulai) && <IsianPilih label="Berapa lama?" nilai={String(lamanya)} onUbah={(n) => aturLamanya(Number(n))} opsi={[...new Set([...DURASI, lamanya])].sort((a, b) => a - b).map((m) => ({ nilai: String(m), teks: namaDurasi(m) }))} />}
        {kata.tenggat && bisnis.pola !== 'digital' && (modul !== 'pekerjaan' || nyala('tenggat')) && <IsianWaktu label={kapanSelesai ?? kata.tenggat} opsional={modul !== 'sewa' && !kapanSelesai} name="tenggat" jamAwal="17:00" awal={awal?.tenggat ?? mula?.tenggat} salah={salah.tenggat} />}
        {!!orang.data?.length && !awal?.kelas_id && (modul !== 'jadwal' || nyala('petugas')) && bisnis.pola !== 'digital' && <IsianPilih label={alur?.sopir ? 'Sopirnya siapa?' : 'Siapa yang kerjain?'} opsional={!wajib('petugas')} name="petugas" awal={awal?.petugas ?? mula?.petugas ?? ''} salah={salah.petugas} opsi={[{ nilai: '', teks: 'Belum ditentuin' }, ...orang.data.map((n) => ({ nilai: n, teks: n }))]} />}
        {kolom.map((m) => <KolomFitur key={m.kunci} wajib={wajib(m.kunci)} m={m} awal={awal?.rincian[m.kunci] ?? mula?.rincian?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} />)}
        {kolomKhas.map((m) => <IsianKhas key={m.kunci} wajib={wajib(m.kunci)} m={m} awal={awal?.rincian[m.kunci] ?? mula?.rincian?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} onUbah={m.kunci === JATAH ? aturJatah : undefined} />)}
        {kata.bebas && <Isian label={kata.judul} opsional name="judul" maks={120} awal={judulAwal} salah={salah.judul} />}
        {modul !== 'produksi' && (pakaiRincian ? <RincianBiaya hitung={rincian} diskon={diskon} onDiskon={aturDiskon} lain={lain} onLain={aturLain} salah={salah} {...(modul === 'sewa' && { namaLain: SEWA_LEBIH, bantuLain: 'Harga barang di atas buat satu hari. Hari berikutnya ditulis di sini.' })} /> : <IsianUang label="Biayanya" name="total" awal={totalAwal} onUbah={(t) => aturKetik(angkaSaja(t))} bantu={alur?.paket ? jelasPaket(0, jatah, rupiah) : 'Belum tahu? Kosongin aja dulu.'} salah={salah.total} />)}
        {modul !== 'produksi' && <BiayaKerja t={tagih} salah={salah.ongkir} />}
        {alur?.paket && pakaiRincian && <Catatan>{jelasPaket(rincian.total + Number(lain || 0), jatah, rupiah)}</Catatan>}
        {pakaiTermin && <AturTermin nilai={termin} onUbah={aturTermin} salah={salah.termin} />}
        {uangMuka && <View style={{ gap: 14 }}><IsianUang label="Dibayar sekarang" bantu={alur?.muka ? 'Uang mukanya jadi tanda jadi. Belum bayar juga nggak apa-apa, nanti kami ingetin.' : alur?.lunas ? `Di cara ini ${alur.bayar.toLowerCase()}.` : undefined} opsional nilai={muka} onUbah={aturMuka} salah={salah.dibayar} />{!!Number(muka) && <PilihCara nilai={cara} onUbah={aturCara} />}</View>}
      </>}
    </Formulir>
  );
}
/** Pembagian bayaran proyek. Jumlah semuanya harus pas dengan biayanya, dan itu dicek saat disimpan. */
function AturTermin({ nilai, onUbah, salah }: { nilai: { nama: string; jumlah: string }[]; onUbah: (n: { nama: string; jumlah: string }[]) => void; salah?: string }) {
  const ubah = (i: number, isi: Partial<{ nama: string; jumlah: string }>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  return (
    <View style={{ gap: 10 }}>
      <B>Bayarnya dibagi berapa kali?</B>
      {nilai.map((x, i) => <Samping key={i}><Kotak alas="abu" r={22} p={12} gap={8}>
        <Ketikan label={`Nama tahap bayar ${i + 1}`} jenis="teks" rata="left" contoh="Uang muka" maks={60} nilai={x.nama} onUbah={(nama) => ubah(i, { nama })} style={{ paddingHorizontal: 15 }} />
        <Kotak baris gap={8}><View style={{ flex: 1, minWidth: 0 }}><Ketikan label={`Jumlah tahap bayar ${i + 1}`} jenis="angka" rata="left" contoh="Rp0" maks={16} nilai={x.jumlah ? rupiah(Number(x.jumlah)) : ''} onUbah={(t) => ubah(i, { jumlah: angkaSaja(t).slice(0, 11) })} style={{ paddingHorizontal: 15 }} /></View><TombolIkon Ikon={Trash2Icon} label={`Hapus tahap bayar ${i + 1}`} alas="putih" onTekan={() => onUbah(nilai.filter((_, n) => n !== i))} /></Kotak>
      </Kotak></Samping>)}
      <Tombol gaya="kedua" Ikon={PlusIcon} teks="Tambah tahap bayar" onTekan={() => onUbah([...nilai, { nama: nilai.length ? 'Pelunasan' : 'Uang muka', jumlah: '' }])} />
      <Galat>{salah}</Galat>
    </View>
  );
}
/** Kolom khas satu jenis usaha, misalnya nomor polisi di bengkel. */
export function IsianKhas({ m, awal, salah, wajib, onUbah }: { m: KolomKhas; awal?: string; salah?: string; wajib?: boolean; onUbah?: (n: string) => void }) {
  const u = { label: m.label, opsional: !wajib, name: `rincian.${m.kunci}`, awal: awal ?? '', salah };
  if (m.pilihan) return <IsianPilih {...u} opsi={[{ nilai: '', teks: 'Belum dipilih' }, ...m.pilihan.map((p) => ({ nilai: p, teks: p }))]} />;
  return m.jenis === 'tanggal' ? <IsianTanggal {...u} /> : <Isian {...u} jenis={m.jenis === 'angka' ? 'desimal' : 'teks'} maks={160} contoh={m.contoh} onUbah={onUbah} />;
}
export const bacaKhas = (kolom: KolomKhas[], d: (n: string) => string) => Object.fromEntries(kolom.map((m) => [m.kunci, m.jenis === 'angka' ? desimal(d(`rincian.${m.kunci}`)) : d(`rincian.${m.kunci}`)]));
/** Satu kolom dari fitur yang menyala, misalnya nomor meja atau uang jaminan. */
export function KolomFitur({ m, awal, salah, wajib }: { m: Modul; awal?: string; salah?: string; wajib?: boolean }) {
  const j = m.isian!;
  const u = { label: j.label, opsional: !wajib, name: `rincian.${m.kunci}`, awal: awal ?? '', salah };
  if (j.jenis === 'tanggal') return <IsianTanggal {...u} />;
  if (j.jenis === 'uang') return <IsianUang {...u} />;
  return <Isian {...u} jenis={j.jenis === 'angka' ? 'desimal' : j.jenis === 'nomor' ? 'angka' : 'teks'} maks={160} contoh={j.contoh} />;
}
