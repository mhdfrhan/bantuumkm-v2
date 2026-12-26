import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react-native';
import { ALAT, alatNggakCocok, cariAlat, cariSet, gambarAlat, gambarSet, JALAN_ALAT, pecahAlat, SET_ALAT } from '@bantu/data/alat';
import { idBaru } from '@bantu/data/hitung';
import type { Pembayaran, PesananAlat } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, Petak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana, Rinci } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Naik } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Pilihan } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, TombolYakin } from '@/komponen/alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from '@/komponen/bayar-tagihan';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

type Pilih = { set: Record<string, number>; barang: Record<string, number> };
const KOSONG: Pilih = { set: {}, barang: {} };
const ALAS = ['krem', 'biru', 'peach'] as const;
const namaStatus = (s: PesananAlat['status']) => (s === 'batal' ? 'Dibatalin' : JALAN_ALAT.find(([k]) => k === s)![1]);

/** Beli alat kasir ke BantuUMKM. Harganya dikabarin tim setelah pesanannya masuk. */
export default function AlatKasir() {
  const { bisnis } = useRuang();
  const dari = useAmbil('alat', () => layanan.pesananAlat(bisnis.id));
  const [tab, aturTab] = useState<'pilih' | 'pesanan'>('pilih');
  const [pilih, aturPilih] = useState<Pilih>(KOSONG);
  const [kirim, aturKirim] = useState(false);
  const [lihat, aturLihat] = useState<string | null>(null);
  const jumlah = [...Object.values(pilih.set), ...Object.values(pilih.barang)].reduce((a, b) => a + b, 0);
  const dibuka = dari.data?.find((x) => x.id === lihat);
  const ubah = (jenis: keyof Pilih, k: string, n: number) => aturPilih((p) => ({ ...p, [jenis]: Object.fromEntries(Object.entries({ ...p[jenis], [k]: n }).filter(([, x]) => x > 0)) }));
  return (
    <Halaman>
      <Pilihan tanpaLabel label="Bagian" alas="putih" opsi={[{ nilai: 'pilih', teks: 'Pilih alat' }, { nilai: 'pesanan', teks: dari.data?.length ? `Pesananku (${dari.data.length})` : 'Pesananku' }]} nilai={tab} onUbah={aturTab} style={{ maxWidth: 420, width: '100%' }} />
      {tab === 'pilih' && jumlah > 0 && <Naik style={{ backgroundColor: W.hijau, borderRadius: 26, padding: 12, paddingLeft: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><B s={18} w="putih">{jumlah} dipilih</B><Tombol gaya="terang" teks="Lanjut pesan" onTekan={() => aturKirim(true)} /></Naik>}
      {tab === 'pilih' ? <PilihAlat pilih={pilih} onUbah={ubah} /> : <Ambil dari={dari}>{(isi) => (isi.length ? <Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.baris.map((b) => `${b.jumlah > 1 ? `${b.jumlah} ` : ''}${b.nama}`).join(', ')} ket={`${p.nomor}, ${formatPanjang(p.dibuat)}`} kanan={<Lencana nada={p.status === 'selesai' ? 'aman' : p.status === 'batal' ? 'biasa' : 'tunggu'} teks={namaStatus(p.status)} />} onTekan={() => aturLihat(p.id)} />)}</Daftar> : <Keadaan gambar="dus" judul="Belum pernah pesan" tindakan={<Tombol teks="Lihat alatnya" onTekan={() => aturTab('pilih')} />}>Alat yang kamu pesan nanti muncul di sini, sampai garansinya.</Keadaan>)}</Ambil>}
      <Panel buka={kirim} onBuka={aturKirim} judul="Kirim ke mana?" ket="Tim kami ngabarin harga dan ongkirnya dulu. Kamu baru bayar kalau setuju.">{kirim && <FormPesan pilih={pilih} onBeres={(p) => { aturKirim(false); aturPilih(KOSONG); aturTab('pesanan'); dari.ulang(); aturLihat(p.id); kabari('Pesanannya udah dikirim'); }} />}</Panel>
      <Panel buka={!!dibuka} onBuka={() => aturLihat(null)} judul={dibuka?.nomor ?? ''} ket={dibuka ? namaStatus(dibuka.status) : undefined}>{dibuka && <RincianPesanan key={dibuka.id} p={dibuka} onUbah={dari.ulang} />}</Panel>
    </Halaman>
  );
}
const Hitung = ({ nama, n, alas, onUbah }: { nama: string; n: number; alas: 'putih' | 'abu'; onUbah: (n: number) => void }) => (n
  ? <Kotak baris gap={4}><TombolIkon bulat alas={alas} Ikon={MinusIcon} label={`Kurangi ${nama}`} onTekan={() => onUbah(n - 1)} /><T x s={18} rata="center" style={{ width: 30 }}>{n}</T><TombolIkon bulat alas={alas} Ikon={PlusIcon} label={`Tambah ${nama}`} mati={n >= 20} onTekan={() => onUbah(n + 1)} /></Kotak>
  : <Tombol gaya={alas} teks="Pilih" label={`Pilih ${nama}`} onTekan={() => onUbah(1)} />);
function PilihAlat({ pilih, onUbah }: { pilih: Pilih; onUbah: (jenis: keyof Pilih, k: string, n: number) => void }) {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const [semua, aturSemua] = useState(false);
  const cocok = SET_ALAT.filter((s) => s.pola.includes(bisnis.pola));
  const set = semua || !cocok.length ? SET_ALAT : cocok;
  return <>
    <View style={{ paddingHorizontal: 12 }}><Judul>Set yang cocok buat usahamu</Judul><T w="sekunder">Isinya udah pasti cocok satu sama lain. Udah punya alat? Beli yang kurang aja.</T></View>
    <Petak kolom={lebar >= 720 ? 2 : 1} gap={14}>{set.map((s, n) => <Kartu key={s.kunci} n={n} style={{ flex: 1 }} alas={pilih.set[s.kunci] ? 'mint' : ALAS[n % 3]} judul={s.nama} kanan={<Gambar nama={gambarSet(s.kunci)} u={104} />}>
      <T>{s.untuk}</T><View style={{ gap: 7 }}>{Object.entries(s.isi).map(([k, x]) => <Kotak key={k} baris gap={10}><CheckIcon size={19} color={W.teks} strokeWidth={3} /><T style={{ flex: 1 }}>{x > 1 ? `${x} ` : ''}{cariAlat(k)?.nama ?? k}</T></Kotak>)}</View>
      <Kotak baris antara lipat gap={10} style={{ marginTop: 'auto' }}><T s={16}>Harga dikabarin tim</T><Hitung alas="putih" nama={s.nama} n={pilih.set[s.kunci] ?? 0} onUbah={(x) => onUbah('set', s.kunci, x)} /></Kotak>
    </Kartu>)}</Petak>
    {!semua && cocok.length > 0 && cocok.length < SET_ALAT.length && <Tombol gaya="kedua" teks="Lihat semua set" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturSemua(true)} />}
    <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Satuan</Judul>
    <Petak kolom={lebar >= 980 ? 3 : lebar >= 620 ? 2 : 1} gap={10}>{ALAT.map((a) => { const n = pilih.barang[a.kunci] ?? 0; return <Kotak key={a.kunci} alas={n ? 'mint' : 'putih'} r={26} p={18} gap={3} style={{ flex: 1 }}><Kotak baris gap={14}><Gambar nama={gambarAlat(a.kunci)} u={72} /><View style={{ flex: 1, gap: 3 }}><B s={18}>{a.nama}</B><T s={16} w="sekunder">{a.guna}</T></View></Kotak><Kotak baris antara gap={10} style={{ paddingTop: 12, marginTop: 'auto' }}><T s={16}>{a.garansi_bulan ? `Garansi ${a.garansi_bulan} bulan` : 'Tanpa garansi'}</T><Hitung alas={n ? 'putih' : 'abu'} nama={a.nama} n={n} onUbah={(x) => onUbah('barang', a.kunci, x)} /></Kotak></Kotak>; })}</Petak>
  </>;
}
function FormPesan({ pilih, onBeres }: { pilih: Pilih; onBeres: (p: PesananAlat) => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [yakin, aturYakin] = useState(false);
  const beda = alatNggakCocok(pecahAlat(pilih));
  const isi = [...Object.entries(pilih.set).map(([k, n]) => [cariSet(k)!.nama, String(n)] as const), ...Object.entries(pilih.barang).map(([k, n]) => [cariAlat(k)!.nama, String(n)] as const)];
  return (
    <Formulir<PesananAlat> tombol="Kirim pesanan" onBeres={onBeres} kirim={(d) => layanan.pesanAlat(bisnis.id, { ...pilih, alamat: d('alamat'), catatan: d('catatan'), yakin, id_kirim })}>
      {(salah) => <>
        <Kotak alas="abu" r={24} px={18} py={10}><Rinci isi={isi} /></Kotak>
        {beda.length > 0 && <View style={{ gap: 6 }}><Centang alas="peach" judul={`${beda[0]!.nama} perlu pasangannya`} ket={`Cuma jalan sama ${beda[0]!.cocok.map((c) => cariAlat(c)?.nama ?? c).join(' atau ')}. Centang kalau kamu udah punya.`} nyala={yakin} onUbah={aturYakin} /><Galat>{salah.yakin ? 'Centang dulu, atau pilih pasangannya.' : null}</Galat></View>}
        <Isian panjang label="Alamat lengkap" name="alamat" maks={300} isiOtomatis="street-address" awal={bisnis.nota.alamat} salah={salah.alamat} />
        <Isian label="Catatan" opsional name="catatan" maks={300} contoh="Misalnya: tolong sekalian dipasangin" />
        <Galat>{salah.barang}</Galat>
      </>}
    </Formulir>
  );
}
function BayarAlat({ pesanan, onTagihan, onBasi }: { pesanan: string; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`tawar-alat|${pesanan}`, () => layanan.tawarAlat(bisnis.id, pesanan));
  return <>
    {dari.data ? <RincianBayar isi={dari.data} label="Totalnya" /> : !!dari.galat && <Catatan>{dari.galat.pesan}</Catatan>}
    <MulaiBayar untuk={{ jenis: 'alat', pesanan }} tawaran={dari.data} onTagihan={onTagihan} onBasi={() => { dari.ulang(); onBasi(); }} />
  </>;
}

function RincianPesanan({ p, onUbah }: { p: PesananAlat; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const [lapor, aturLapor] = useState(false);
  const aksi = async (a: 'batal' | 'terima' | 'tes_cetak', pesan: string) => { const h = await layanan.ubahPesananAlat(bisnis.id, p.id, a); if (h.ok) { onUbah(); kabari(pesan); } else ingatkan(h.galat.pesan); };
  /* Batas 15 menit dihitung dari layar ini dibuka. */
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={() => { aturTagihan(null); onUbah(); }} onUlang={() => aturTagihan(null)} />;
  if (lapor) return <><Formulir<PesananAlat> tombol="Kirim laporan" onBeres={() => { aturLapor(false); onUbah(); kabari('Laporannya udah dikirim'); }} kirim={(d) => layanan.klaimAlat(bisnis.id, p.id, { alat: d('alat'), masalah: d('masalah') })}>{(salah) => <><IsianPilih label="Alat yang mana?" name="alat" salah={salah.alat} opsi={p.garansi.map((g) => ({ nilai: g.alat, teks: cariAlat(g.alat)?.nama ?? g.alat }))} /><Isian panjang label="Rusaknya kayak gimana?" name="masalah" maks={500} salah={salah.masalah} /></>}</Formulir><Tombol gaya="polos" teks="Kembali" onTekan={() => aturLapor(false)} /></>;
  const ke = JALAN_ALAT.findIndex(([k]) => k === p.status);
  return <>
    <Kotak alas="abu" r={24} px={18} py={10}><Rinci isi={p.baris.map((b) => [b.nama, String(b.jumlah)] as const)} /></Kotak>
    {p.status !== 'batal' && <View style={{ gap: 14 }}>{JALAN_ALAT.map(([k, t], n) => { const kapan = p.riwayat.find((r) => r.status === k); return <Kotak key={k} baris gap={14} style={{ alignItems: 'flex-start' }}><Kotak tengah alas={n <= ke ? 'terang' : 'abu'} r={14} style={{ width: 28, height: 28 }}>{n <= ke && <CheckIcon size={16} color={W.teks} strokeWidth={3.5} />}</Kotak><Kotak isi><B w={n > ke ? 'sekunder' : 'teks'}>{t}</B>{!!kapan && <T s={16} w="sekunder">{formatPanjang(kapan.waktu)}</T>}</Kotak></Kotak>; })}</View>}
    {!!p.resi && <Kotak alas="biru" r={18} px={18} py={13}><B>{p.kurir}</B><T>Resi {p.resi}</T></Kotak>}
    <View><T s={16} w="sekunder">Dikirim ke</T><T>{p.alamat}</T></View>
    {p.status === 'menunggu' && (p.total ? <BayarAlat pesanan={p.id} onTagihan={aturTagihan} onBasi={onUbah} /> : <Catatan>Harga dan ongkirnya lagi disiapin tim.</Catatan>)}
    {p.status === 'dikirim' && <Tombol u="besar" teks="Udah sampai" onTekan={() => void aksi('terima', 'Sip, udah diterima')} />}
    {p.status === 'diterima' && <Kotak alas="krem" r={24} p={18} gap={12}><View><B>Coba cetak satu nota</B><T>Kalau hasilnya jelas, tekan tombol ini. Garansinya mulai dihitung hari itu.</T></View><Tombol teks="Cetaknya berhasil" onTekan={() => void aksi('tes_cetak', 'Garansinya udah jalan')} /></Kotak>}
    {p.garansi.length > 0 && <View style={{ gap: 8 }}><B>Garansi</B><Rinci isi={p.garansi.map((g) => [cariAlat(g.alat)?.nama ?? g.alat, `sampai ${formatPanjang(g.sampai)}`] as const)} /><Tombol gaya="kedua" teks="Lapor rusak" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturLapor(true)} /></View>}
    {p.klaim.map((k) => <Kotak key={k.id} alas="abu" r={24} p={18} gap={6}><Kotak baris antara lipat gap={8}><B>{cariAlat(k.alat)?.nama}</B><Lencana nada={k.status === 'dicek' ? 'tunggu' : k.status === 'ditolak' ? 'penting' : 'aman'} teks={{ dicek: 'Lagi dicek', diperbaiki: 'Diperbaiki', diganti: 'Diganti baru', ditolak: 'Ditolak' }[k.status]} /></Kotak><T>{k.masalah}</T>{!!k.jawaban && <B>{k.jawaban}</B>}</Kotak>)}
    {/* Khusus versi percobaan: langkah tim BantuUMKM. */}
    {['diminta', 'menunggu', 'dibayar', 'disiapkan'].includes(p.status) && !(p.status === 'menunggu' && p.total) && <Kotak alas="krem" r={24} p={18} gap={12}><View><B>Masih simulasi</B><T>Langkah berikutnya nanti dikerjain tim kami.</T></View><Tombol gaya="putih" teks="Lompat ke langkah berikutnya" onTekan={() => { contoh.majukanAlat(bisnis.id, p.id); onUbah(); }} /></Kotak>}
    {['diminta', 'menunggu'].includes(p.status) && <TombolYakin teks="Batalin pesanan" yakin="Yakin? Tekan lagi buat batalin" onYakin={() => aksi('batal', 'Pesanannya dibatalin')} />}
  </>;
}
