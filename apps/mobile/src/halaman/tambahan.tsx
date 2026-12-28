import { kabarHargaFitur } from '@bantu/data/harga-naik';
import { useState } from 'react';
import { View } from 'react-native';
import { angkaBiasa } from '@bantu/data/hitung';
import { cariSub } from '@bantu/data/peta';
import { aturanBalik, bisaDibeli, bisaDitambah, cariTambahan, cocokBuat, induknya, katalogTambahan, kelompokTambahan, layakTampil, masihJalan, perKelompok, satuanHarga, sisaBeli, type TambahanJual } from '@bantu/data/tambahan';
import type { Pembayaran, TambahanKu, TambahanUsaha } from '@bantu/data/tipe';
import { ContohFitur } from '@/komponen/contoh-fitur';
import { formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { Susun } from '@/ui/susun';
import { B, Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana, Memuat, Rinci } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { rupiah } from '@/ui/gerak';
import { Bingkai, GalatUmum } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Keping, Pilihan, Saklar } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan } from '@/komponen/alat';
import { BayarDitutup, BayarTagihan, MulaiBayar, RincianBayar } from '@/komponen/bayar-tagihan';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { Hitungan } from '@/komponen/wadah';

const cari = cariTambahan;
const ALAS = ['krem', 'biru', 'peach'] as const;
type Buka = { t: TambahanJual; langkah: 'lihat' | 'beli'; punya?: TambahanKu };

/** Toko fitur tambahan. Cuma pemilik yang bisa lihat, dan yang ditawarin cuma yang cocok sama jenis usahanya. */
export default function Tambahan() {
  const { bisnis, muatUlang } = useRuang();
  const dari = useAmbil(`tambahan|${bisnis.id}`, () => layanan.tambahanUsaha(bisnis.id));
  const [tab, aturTab] = useState<'pilih' | 'punya'>('pilih');
  const [buka, aturBuka] = useState<Buka | null>(null);
  const punya = dari.data?.punya ?? [];
  const jalan = punya.filter((p) => masihJalan(p));
  const beres = async (pesan: string) => { aturBuka(null); aturTab('punya'); dari.ulang(); kabari(pesan); await muatUlang(); };
  return (
    <Halaman>
      <Pilihan tanpaLabel label="Bagian" alas="putih" opsi={[{ nilai: 'pilih', teks: 'Pilih fitur' }, { nilai: 'punya', teks: jalan.length ? `Punyaku (${jalan.length})` : 'Punyaku' }]} nilai={tab} onUbah={aturTab} style={{ maxWidth: 420, width: '100%' }} />
      {!!contoh && <Catatan>{tab === 'pilih' ? 'Masih simulasi, nggak ada uang yang kepotong.' : 'Masih simulasi, jadi fiturnya belum jalan beneran.'}</Catatan>}
      <Ambil dari={dari}>{(d) => <>{d.dibuka === false && <BayarDitutup />}{tab === 'pilih' ? <Pilih dijual={d.dijual} punya={jalan} onLihat={(t) => aturBuka({ t, langkah: 'lihat' })} /> : <Punyaku d={d} onPilih={() => aturTab('pilih')} onBeli={(p) => aturBuka({ t: cari(p.kunci), langkah: 'beli', punya: p })} onUbah={(x) => dari.ubah(() => x)} />}</>}</Ambil>
      <PanelFitur buka={buka} punya={jalan} dijual={dari.data?.dijual} onBuka={aturBuka} onBeres={beres} />
    </Halaman>
  );
}

function Pilih({ punya, dijual, onLihat }: { dijual?: string[]; punya: TambahanKu[]; onLihat: (t: TambahanJual) => void }) {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const [kelompok, aturKelompok] = useState<string>('semua');
  const { tepi } = useLayar();
  const sub = cariSub(bisnis.subkategori)!;
  const cocok = katalogTambahan().filter((t) => layakTampil(t, dijual) && cocokBuat(t, sub));
  const saran = sub.disarankan.map(cari).filter((t) => bisaDibeli(dijual, t.kunci) && !punya.some((p) => p.kunci === t.kunci)).slice(0, 3);
  /* Yang udah bisa dibeli didahulukan, yang masih disiapin di bawahnya. */
  const nanti = (t: TambahanJual) => Number(!bisaDibeli(dijual, t.kunci));
  const isi = perKelompok([...cocok].sort((a, b) => nanti(a) - nanti(b))).sort((a, b) => nanti(a.isi[0]!) - nanti(b.isi[0]!));
  const dua = lebar >= 720;
  const tampil = isi.filter((k) => kelompok === 'semua' || k.kunci === kelompok);
  const kartu = (k: (typeof isi)[number]) => (
    <Daftar key={k.kunci} style={{ paddingTop: 12 }}>
      <Kotak baris gap={12} style={{ paddingHorizontal: 12, paddingBottom: 4 }}><Gambar nama={k.gambar} u={48} /><Judul s={20} style={{ flex: 1 }}>{k.nama}</Judul></Kotak>
      {k.isi.map((t, n) => <Baris key={t.kunci} n={n} judul={t.nama} ket={<T s={16} w="sekunder"><B>{rupiah(t.harga)}</B> {satuanHarga(t)}</T>} kanan={punya.some((p) => p.kunci === t.kunci) ? <Lencana nada="aman" teks="Punyamu" /> : !bisaDibeli(dijual, t.kunci) && <Lencana nada="biasa" teks="Segera" />} onTekan={() => onLihat(t)} />)}
    </Daftar>
  );
  return <>
    {saran.length > 0 && <View style={{ gap: 12 }}><Judul style={{ paddingHorizontal: 12, paddingTop: 4 }}>Cocok buat {sub.nama}</Judul>
      <Petak kolom={lebar >= 900 ? saran.length : lebar >= 600 ? 2 : 1}>{saran.map((t, n) => <Kartu key={t.kunci} n={n} alas={ALAS[n]} judul={t.nama} kanan={<Gambar nama={kelompokTambahan(t.kunci).gambar} u={52} />}><T>{t.guna}</T><Kotak baris antara lipat gap={12} style={{ marginTop: 'auto' }}><View><T x s={26} angka>{rupiah(t.harga)}</T><T s={16}>{satuanHarga(t)}</T></View><Tombol gaya="putih" teks="Lihat" label={`Lihat ${t.nama}`} onTekan={() => onLihat(t)} /></Kotak></Kartu>)}</Petak></View>}
    <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Semua fitur tambahan</Judul>
    <Keping label="Kelompok" tepi={tepi} nyala="hijau" opsi={[{ nilai: 'semua', teks: 'Semua' }, ...isi.map((k) => ({ nilai: k.kunci as string, teks: k.nama }))]} nilai={kelompok} onUbah={aturKelompok} />
    <Susun dua={dua} isi={tampil.map((k) => ({ kunci: k.kunci, berat: k.isi.length, kartu: kartu(k) }))} />
    <T s={16} w="sekunder" style={{ paddingHorizontal: 12 }}>Kasir, stok, untung, nota, dan ekspor data nggak pernah dijual terpisah.</T>
  </>;
}

function Punyaku({ d, onPilih, onBeli, onUbah }: { d: TambahanUsaha; onPilih: () => void; onBeli: (p: TambahanKu) => void; onUbah: (d: TambahanUsaha) => void }) {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const [nota, bukaNota] = useState<TambahanUsaha['tagihan'][number] | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!d.tagihan.length) return <Keadaan gambar="label" judul="Belum punya fitur tambahan" tindakan={<Tombol teks="Lihat pilihannya" onTekan={onPilih} />}>Nggak wajib kok. Semua menu dasar usahamu udah kebuka.</Keadaan>;
  const atur = async (p: TambahanKu, nyala: boolean) => { aturSibuk(true); const h = await layanan.aturPerpanjang(bisnis.id, p.id, nyala); aturSibuk(false); if (h.ok) onUbah(h.data); else ingatkan(h.galat.pesan); };
  const satu = (p: TambahanKu) => {
    const t = cari(p.kunci);
    const jalan = masihJalan(p);
    const banyak = p.jumlah * (p.isi ?? t.isi);
    const cabang = p.cabang_id && bisnis.cabang.length > 1 ? bisnis.cabang.find((c) => c.id === p.cabang_id)?.nama : null;
    const ket = p.saldo !== null ? `Sisa ${p.saldo} ${t.per.replace(/^\d+ /, '')}` : t.tagihan === 'jasa' ? `Buat ${banyak === 1 ? 'satu' : angkaBiasa(String(banyak))} ${t.per.replace(/^\d+ /, '')}, nunggu dijadwalin` : p.sampai ? `${t.jatah ? `+${banyak} ${t.jatah}. ` : ''}${jalan ? 'Sampai' : 'Selesai'} ${formatPanjang(p.sampai)}` : 'Punyamu terus';
    return (
      <Kartu key={p.id} judul={t.nama} kanan={<Lencana nada={jalan ? 'aman' : 'biasa'} teks={jalan ? 'Aktif' : 'Selesai'} />}>
        <View><B>{ket}</B>{!!cabang && <T w="sekunder">{cabang}</T>}</View>
        {p.sampai && jalan && <Saklar judul="Ingatkan perpanjang" ket={p.perpanjang ? 'Kami ingatkan 3 hari sebelum habis. Kamu tetap bayar sendiri, nggak kepotong otomatis.' : 'Mati. Berhenti sendiri di tanggal itu.'} nyala={p.perpanjang} mati={sibuk} onUbah={(n) => void atur(p, n)} />}
        {t.tagihan === 'bulan' ? <Tombol gaya="kedua" teks={jalan ? 'Tambah sebulan' : 'Beli lagi'} luar={{ alignSelf: 'flex-start' }} onTekan={() => onBeli(p)} /> : t.tagihan === 'kredit' && <Tombol gaya="kedua" teks="Isi kuota" luar={{ alignSelf: 'flex-start' }} onTekan={() => onBeli(p)} />}
      </Kartu>
    );
  };
  const urut = [...d.punya].sort((a, b) => Number(masihJalan(b)) - Number(masihJalan(a)));
  return <>
    <Petak kolom={lebar >= 720 ? 2 : 1}>{urut.map(satu)}</Petak>
    <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Riwayat bayar</Judul>
    <Daftar>{d.tagihan.map((x, n) => <Baris key={x.id} n={n} judul={x.baris[0]!.judul} ket={`${x.nomor}, ${formatPanjang(x.waktu)}`} kanan={<B angka>{rupiah(Number(x.total))}</B>} onTekan={() => bukaNota(x)} />)}</Daftar>
    <Panel buka={!!nota} onBuka={() => bukaNota(null)} judul={nota?.nomor ?? ''} ket={nota ? formatPanjang(nota.waktu) : undefined}>{nota && <><RincianBayar isi={nota} label="Totalnya" /><Lencana nada="tunggu" teks="Simulasi, nggak ada uang masuk" /></>}</Panel>
  </>;
}
function PanelFitur({ buka, punya, dijual, onBuka, onBeres }: { dijual?: string[]; buka: Buka | null; punya: TambahanKu[]; onBuka: (b: Buka | null) => void; onBeres: (pesan: string) => void }) {
  const t = buka?.t;
  /* Yang sekali beli cukup satu, dan yang bulanan ditambah dari Punyaku. */
  const { bisnis } = useRuang();
  const milik = t ? punya.filter((p) => p.kunci === t.kunci) : [];
  const penuh = !!t && !bisaDitambah(t) && (t.lingkup === 'cabang' ? bisnis.cabang.every((c) => c.istirahat || milik.some((p) => p.cabang_id === c.id)) : milik.length > 0);
  const belum = !!t && !bisaDibeli(dijual, t.kunci) && !milik.length;
  const kurang = t ? induknya(t).find((k) => !punya.some((p) => p.kunci === k)) : undefined;
  return (
    <Panel buka={!!buka} onBuka={() => onBuka(null)} judul={buka?.langkah === 'beli' ? `Beli ${t!.nama}` : t?.nama ?? ''} ket={buka?.langkah === 'lihat' ? t!.guna : undefined}
      kaki={buka?.langkah === 'lihat' ? belum ? <Catatan alas="abu">Belum bisa dibeli. Fitur ini lagi kami siapin, nanti dikabarin kalau udah ada.</Catatan> : kurang ? <Tombol u="besar" gaya="kedua" teks={`Lihat ${cari(kurang).nama}`} onTekan={() => onBuka({ t: cari(kurang), langkah: 'lihat' })} /> : penuh ? <B rata="center">Udah punyamu. Aturnya di Punyaku.</B> : <Tombol u="besar" teks="Lanjut beli" onTekan={() => onBuka({ t: buka.t, langkah: 'beli' })} /> : undefined}>
      {buka?.langkah === 'lihat' && <Lihat t={buka.t} kurang={kurang} />}
      {buka?.langkah === 'beli' && <Beli key={`${buka.t.kunci}|${buka.punya?.id}`} t={buka.t} milik={milik} punya={buka.punya} onBeres={() => onBeres(`${buka.t.nama} masuk ke Punyaku`)} />}
    </Panel>
  );
}
function Lihat({ t, kurang }: { t: TambahanJual; kurang?: string }) {
  const isi = [['Yang kamu dapat', t.hasil], ['Kalau berhenti', t.berhenti], ['Kalau batal', aturanBalik(t)], ...(t.biaya_lain ? [['Di luar harga ini', t.biaya_lain]] : [])] as [string, string][];
  return <>
    <View><T x s={34} angka>{rupiah(t.harga)}</T><T>{satuanHarga(t)}</T></View>
    {kabarHargaFitur(t.kunci) && <Catatan alas="krem">{kabarHargaFitur(t.kunci)}</Catatan>}
    {kurang && <Catatan alas="peach">Fitur ini perlu <B>{cari(kurang).nama}</B> yang masih aktif.</Catatan>}
    <ContohFitur kunci={t.kunci} />
    <View style={{ gap: 16 }}>{isi.map(([l, n]) => <View key={l}><T s={16} w="sekunder">{l}</T><B>{n}</B></View>)}</View>
  </>;
}
function Beli({ t, milik, punya, onBeres }: { t: TambahanJual; milik: TambahanKu[]; punya?: TambahanKu; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const bebas = bisnis.cabang.filter((c) => !c.istirahat && !milik.some((p) => p.cabang_id === c.id));
  const [cabang, aturCabang] = useState<string[]>(punya?.cabang_id ? [punya.cabang_id] : bebas.length === 1 ? [bebas[0]!.id] : []);
  const [jumlah, aturJumlah] = useState(1);
  const [perpanjang, aturPerpanjang] = useState(punya?.perpanjang ?? false);
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const perBulan = t.tagihan === 'bulan';
  const pilihCabang = t.lingkup === 'cabang' && !punya;
  const isi = { kunci: t.kunci, cabang: t.lingkup === 'cabang' ? cabang : [], jumlah, perpanjang, punya: perBulan ? punya?.id ?? null : null };
  const siap = !pilihCabang || cabang.length > 0;
  const tawar = useAmbil(`tawar|${bisnis.id}|${JSON.stringify(isi)}|${milik.length}`, () => layanan.tawarTambahan(bisnis.id, isi));
  /* Waktu pilihannya diganti, angka yang lama tetap tampil sampai yang baru datang. */
  const [akhir, simpanAkhir] = useState(tawar.data);
  if (tawar.data && tawar.data !== akhir) simpanAkhir(tawar.data);
  const h = tawar.data ?? akhir;
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); tawar.ulang(); }} />;
  return <>
    {!!t.jatah && !punya && <Catatan alas="abu">{sisaBeli(t, milik) ? `Paling banyak ${t.maks}. Kamu bisa nambah ${sisaBeli(t, milik)} lagi.` : `Kamu udah punya ${t.maks}, paling banyaknya. Kalau butuh lebih, naik paket atau kabarin kami.`}</Catatan>}
    {pilihCabang && bisnis.cabang.length > 1 && <Bingkai label="Buat cabang mana?"><Petak kolom={1} gap={8}>{bebas.map((c) => <Centang key={c.id} judul={c.nama} nyala={cabang.includes(c.id)} onUbah={(ya) => aturCabang(ya ? [...cabang, c.id] : cabang.filter((x) => x !== c.id))} />)}</Petak></Bingkai>}
    {bisaDitambah(t) && !(punya && perBulan) && <Hitungan label={t.tagihan === 'kredit' ? `Berapa kali ${t.per}?` : t.jatah ? `Berapa kali ${t.isi} ${t.jatah}?` : `Berapa kali ${t.per.replace('1000', '1.000')}?`} nilai={jumlah} maks={Math.max(1, sisaBeli(t, milik))} onUbah={(n) => aturJumlah(Math.max(1, n))} />}
    {perBulan && <Saklar judul="Ingatkan perpanjang" ket={perpanjang ? 'Kami ingatkan 3 hari sebelum habis. Kamu tetap bayar sendiri, nggak kepotong otomatis.' : 'Mati. Berhenti sendiri kalau masanya habis.'} nyala={perpanjang} onUbah={aturPerpanjang} />}
    {!siap ? <Catatan alas="abu">Pilih dulu cabangnya, nanti totalnya muncul di sini.</Catatan> : h ? <>
      <RincianBayar isi={h} label="Bayar hari ini" />
      <Rinci isi={[...(h.sampai ? [['Aktif sampai', formatPanjang(h.sampai)] as const] : []), ...(h.berikutnya ? [['Kalau mau lanjut', rupiah(Number(h.berikutnya.jumlah)), formatPanjang(h.berikutnya.tanggal)] as const] : [])]} />
      {h.biaya_lain && <T s={16} w="sekunder">{h.biaya_lain}</T>}
    </> : tawar.galat ? null : <Memuat />}
    <GalatUmum pesan={siap && tawar.galat ? Object.values(tawar.galat.isian)[0] ?? tawar.galat.pesan : null} />
    <MulaiBayar key={JSON.stringify(isi)} untuk={{ jenis: 'tambahan', ...isi }} tawaran={siap ? tawar.data : undefined} onTagihan={aturTagihan} onBasi={tawar.ulang} />
  </>;
}
