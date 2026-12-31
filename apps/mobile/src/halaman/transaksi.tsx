import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { BanknoteIcon, CloudOffIcon, HandCoinsIcon, LandmarkIcon, QrCodeIcon, type LucideIcon } from 'lucide-react-native';
import { jumlahTambahan, tambahanRetur } from '@bantu/data/biaya-nota';
import { bagianBayar, nilaiRetur, uangDiterima, uangLewat } from '@bantu/data/harga';
import { dariRibu, keRibu } from '@bantu/data/hitung';
import type { CaraBayar, Transaksi } from '@bantu/data/tipe';
import { desimal, formatJam, kapan } from '@/lib/format';
import { antrean, keTransaksi, layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { KepalaDaftar, useTampilan } from '@/ui/tampilan';
import { Angka, rupiah, Samping } from '@/ui/gerak';
import { Cari, Formulir, Isian, PilihKecil } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping, Pilihan } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { PilihCara, type CaraUang } from '@/komponen/alat';
import { Halaman } from '@/komponen/kerangka';
import { JumlahBaris } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { namaBayar, StrukNota } from '@/komponen/struk-nota';

const CARA: Record<CaraBayar, [string, LucideIcon, Warna]> = { tunai: ['Tunai', BanknoteIcon, 'mint'], qris: ['QRIS', QrCodeIcon, 'biru'], transfer: ['Transfer', LandmarkIcon, 'krem'], nanti: ['Bayar nanti', HandCoinsIcon, 'peach'] };
const JENIS = { jual: '', pelunasan: 'Pelunasan', retur: 'Uang kembali', titipan: 'Jaminan' } as const;
const WAKTU = [{ nilai: 'shift', teks: 'Shift ini' }, { nilai: 'semua', teks: 'Semua' }] as const;
const Simbol = ({ I, alas, label }: { I: LucideIcon; alas: Warna; label: string }) => <Kotak tengah alas={alas} r={16} accessibilityLabel={label} style={{ width: 48, height: 48 }}><I size={24} color={W.teks} strokeWidth={2.1} /></Kotak>;
/** Barang pertama saja, sisanya cukup jumlahnya. Rincian lengkapnya ada di dalam notanya. */
function BarisNota({ t, n, depan, tanda, ket, onTekan, ringkas }: { ringkas?: boolean; t: Transaksi; n: number; depan: ReactNode; tanda?: ReactNode; ket: string; onTekan: () => void }) {
  const { kecil } = useLayar();
  const isi = t.ringkas.replace(/^Kembali /, '');
  const [pertama, ...sisanya] = isi.split(', ');
  const lain = Math.max(t.baris.length - 1, sisanya.length);
  return (
    <Samping n={n}><Tekan skala={0.985} label={`${isi}, ${rupiah(Number(t.total))}, ${ket}`} onTekan={onTekan} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 22, paddingHorizontal: 12, paddingVertical: ringkas ? 5 : 12, minHeight: ringkas ? 54 : 72 }}>
      {!ringkas && depan}
      <Kotak isi gap={ringkas ? 0 : 3}>
        <Kotak baris gap={12}>
          <Kotak baris isi gap={8}><B numberOfLines={kecil ? 2 : 1} style={{ flexShrink: 1 }}>{!kecil ? isi : lain && t.baris[0] ? t.baris[0].nama : pertama}</B>{kecil && lain > 0 && <Kotak alas="abu" r={8} px={7} py={1}><B s={15}>+{lain}</B></Kotak>}</Kotak>
          {!kecil && <B s={18} angka>{rupiah(Number(t.total))}</B>}
        </Kotak>
        {/* Di HP harganya di baris kedua, jadi nama barangnya dapat selebar kartunya. */}
        <Kotak baris lipat style={{ columnGap: 12, rowGap: kecil ? 2 : 4, justifyContent: 'space-between' }}><T s={16} w="sekunder">{ket}</T>{kecil ? <B s={18} angka>{rupiah(Number(t.total))}</B> : tanda}</Kotak>
        {kecil && tanda}
      </Kotak>
    </Tekan></Samping>
  );
}
const hariNota = (w: string) => kapan(w).replace(/ [^ ]*$/, '');
export default function RiwayatTransaksi() {
  const { cabang, bisnis, user, aktif, hak } = useRuang();
  const tampilan = useTampilan('transaksi');
  const { tepi, kecil } = useLayar();
  const { isi: antre } = antrean.usePakai();
  const dari = useAmbil(`transaksi|${cabang}|${antre.length}`, () => layanan.transaksi(cabang));
  const shift = useAmbil(`shift|${cabang}`, () => layanan.shift(cabang)).data;
  const [cari, aturCari] = useState('');
  const [cara, aturCara] = useState('semua');
  const [waktu, aturWaktu] = useState<'shift' | 'semua'>('semua');
  const [detail, aturDetail] = useState<Transaksi | null>(null);
  const jalan = shift && !shift.ditutup ? shift : null;
  const cocok = (t: Transaksi) => (cara === 'semua' || bagianBayar(t).some((b) => b.cara === cara)) && `${t.nomor} ${t.ringkas}`.toLowerCase().includes(cari.trim().toLowerCase()) && (waktu === 'semua' || !jalan || t.waktu >= jalan.dibuka);
  const nunggu = antre.filter((x) => x.bisnis === bisnis.id && x.cabang === cabang && x.user === user).map((x) => ({ t: keTransaksi(x), periksa: x.status === 'periksa' })).filter((x) => cocok(x.t));
  return (
    <Halaman>
      <Kotak baris lipat gap={8}><Cari nilai={cari} onUbah={aturCari} teks="Cari nota" style={{ flexGrow: 100, flexShrink: 1, flexBasis: 160, minWidth: 160 }} />{jalan && hak('kas') && <PilihKecil label="Tampilkan" style={{ flexBasis: 128, flexGrow: 1 }} opsi={WAKTU} nilai={waktu} onUbah={aturWaktu} />}</Kotak>
      <Keping label="Cara bayar" tepi={tepi} nyala="hijau" opsi={[{ nilai: 'semua', teks: 'Semua' }, ...(['tunai', 'qris', 'transfer', ...(aktif('bayar_nanti') ? ['nanti' as const] : [])] as const).map((k) => ({ nilai: k as string, teks: CARA[k][0] }))]} nilai={cara} onUbah={aturCara} />
      {nunggu.length > 0 && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 12, paddingTop: 4 }}>Belum terkirim</Judul><Daftar>{nunggu.map(({ t, periksa }, n) => <BarisNota key={t.id} t={t} n={n} depan={<Simbol I={CloudOffIcon} alas="krem" label="Belum terkirim" />} ket={kapan(t.waktu)} tanda={<Lencana nada={periksa ? 'penting' : 'tunggu'} teks={periksa ? 'Perlu dicek' : 'Nunggu internet'} />} onTekan={() => aturDetail(t)} />)}</Daftar></View>}
      <Ambil dari={dari}>{({ isi }) => {
        if (!isi.length) return nunggu.length ? null : <Keadaan gambar="koin" judul="Belum ada transaksi">Begitu ada yang bayar, notanya langsung masuk sini.</Keadaan>;
        const tampil = isi.filter(cocok);
        const uang = (daftar: Transaksi[]) => daftar.reduce((a, t) => a + (t.jenis === 'titipan' ? 0 : cara === 'semua' ? uangDiterima(t) : cara === 'nanti' ? 0 : uangLewat(t, cara as CaraBayar)), 0);
        const perHari = [...new Set(tampil.map((t) => hariNota(t.waktu)))].map((hari): [string, Transaksi[]] => [hari, tampil.filter((t) => hariNota(t.waktu) === hari)]);
        return <>
          <View>
            <KepalaDaftar dari={tampilan}>
              <T>{tampil.length} nota, {cara === 'nanti' ? 'uangnya belum masuk' : 'uang yang masuk'}</T>
            </KepalaDaftar>
            <T x s={28} angka numberOfLines={1} adjustsFontSizeToFit style={{ paddingHorizontal: 12 }}>
              <Angka nilai={uang(tampil)} />
            </T>
          </View>
          {tampil.length ? perHari.map(([hari, nota]) => <View key={`${cara}${waktu}${hari}`} style={{ gap: 10 }}>
            <Kotak baris antara gap={12} style={{ paddingHorizontal: 12, paddingTop: 6 }}><Judul s={20}>{hari}</Judul>{perHari.length > 1 && cara !== 'nanti' && <T w="sekunder" angka>{rupiah(uang(nota))}</T>}</Kotak>
            <Daftar>{nota.map((t, n) => { const [nama, I, alas] = CARA[t.cara_bayar]; return <BarisNota ringkas={tampilan.ringkas} key={t.id} t={t} n={n} depan={<Simbol I={I} alas={alas} label={nama} />} ket={`${t.nomor}, ${formatJam(t.waktu)}${t.bayar ? `, ${namaBayar(t)}` : kecil ? '' : `, ${t.oleh}`}`} tanda={t.jenis !== 'jual' ? <Lencana nada={t.jenis === 'retur' ? 'penting' : 'aman'} teks={JENIS[t.jenis]} /> : t.status === 'dikembalikan' && <Lencana nada="penting" teks="Dikembaliin" />} onTekan={() => aturDetail(t)} />; })}</Daftar>
          </View>) : <T s={18} rata="center" style={{ paddingVertical: 32 }}>Nggak ada nota yang cocok.</T>}
        </>;
      }}</Ambil>
      <Panel buka={!!detail} onBuka={() => { aturDetail(null); dari.ulang(); }} judul={detail?.nomor === 'Belum terkirim' ? detail.nomor : `Nota ${detail?.nomor ?? ''}`} ket={detail ? `Dicatat ${detail.oleh}` : undefined}>{detail && (detail.nomor === 'Belum terkirim' ? <StrukNota t={detail} /> : <Detail key={detail.id} t={detail} onBeres={() => { aturDetail(null); dari.ulang(); }} />)}</Panel>
    </Halaman>
  );
}
function Detail({ t, onBeres }: { t: Transaksi; onBeres: () => void }) {
  const { cabang, hak, boleh } = useRuang();
  const router = useRouter();
  const [retur, aturRetur] = useState(false);
  const [tukar, aturTukar] = useState(false);
  const sisa = t.baris.map((b) => keRibu(b.jumlah) - keRibu(b.kembali));
  /* Nota yang isinya banyak mulai dari nol, supaya barang yang nggak dibalikin nggak ikut kebayar. */
  const [jumlah, aturJumlah] = useState(() => sisa.map((n) => (sisa.length > 1 ? '0' : dariRibu(n).replace('.', ','))));
  const [layak, aturLayak] = useState<'ya' | 'tidak'>('ya');
  const bisa = t.jenis === 'jual' && t.status === 'selesai' && !t.kerjaan_id;
  /* Yang belum berhak mengembalikan uang tetap bisa mengajukan, lalu atasannya yang memutuskan. */
  const langsung = boleh('transaksi') && hak('transaksi') !== 'sendiri';
  const [cara, aturCara] = useState<CaraUang>(() => ([...bagianBayar(t)].filter((b) => b.cara !== 'nanti').sort((a, b) => Number(b.jumlah) - Number(a.jumlah))[0]?.cara as CaraUang | undefined) ?? 'tunai');
  const ambil = jumlah.map((j) => (/^\d{1,6}([.,]\d{1,3})?$/.test(j) ? desimal(j) : '0'));
  const nilai = t.baris.length ? t.baris.reduce((a, b, n) => a + nilaiRetur(b, ambil[n]!), 0) + jumlahTambahan(tambahanRetur(t, ambil)) : Number(t.total);
  const potong = Math.min(nilai, Number(t.utang ?? (t.cara_bayar === 'nanti' ? t.total : 0)));
  if (tukar) return <View style={{ gap: 14 }}><Kotak alas="mint" r={24} px={20} py={18}><T s={18}>Udah dicatat. Pembelinya mau tukar barang lain?</T></Kotak>{boleh('kasir') && <Tombol u="besar" teks="Pilih barang penggantinya" onTekan={() => { onBeres(); router.replace('/kasir' as never); }} />}<Tombol gaya="kedua" teks="Nggak, selesai" onTekan={onBeres} /></View>;
  if (retur) return (
    <Formulir<Transaksi | null> tombol={!langsung ? 'Ajuin' : !nilai ? 'Kembaliin' : nilai > potong ? `Kembaliin ${rupiah(nilai - potong)}` : 'Kurangi tagihannya'} onBeres={(r) => { kabari(r ? `Dicatat di ${r.nomor}` : 'Udah diajuin. Tinggal nunggu dicek'); if (r) aturTukar(true); else onBeres(); }}
      kirim={async (d) => (langsung ? layanan.kembalikan : layanan.ajukanRetur)(cabang, t.id, { cara, baris: t.baris.length ? jumlah.map((j, urutan) => ({ urutan, jumlah: desimal(j) || '0' })) : null, layak: layak === 'ya', alasan: d('alasan') })}>
      {(salah) => <>
        {t.baris.length > 0 && <JumlahBaris judul="Yang dikembaliin" kata="Paling banyak" barang={t.baris} sisa={sisa} nilai={jumlah} onUbah={aturJumlah} salah={salah.baris} />}
        <Pilihan label="Barangnya masih bisa dijual?" opsi={[{ nilai: 'ya', teks: 'Masih bisa' }, { nilai: 'tidak', teks: 'Nggak bisa' }]} nilai={layak} onUbah={aturLayak} />
        {nilai > potong && <PilihCara label="Uangnya balik lewat apa?" nilai={cara} onUbah={aturCara} />}
        {potong > 0 && <Kotak alas="krem" r={16} px={18} py={13}><T>{rupiah(potong)} dipotong dari yang belum dibayar.</T></Kotak>}
        <Isian label="Kenapa dikembaliin?" name="alasan" maks={200} salah={salah.alasan} />
      </>}
    </Formulir>
  );
  return <><StrukNota t={t} lama />{t.catatan && <Kotak alas="krem" r={16} px={18} py={13}><T>{t.catatan}</T></Kotak>}{bisa && <Tombol gaya="abu" teks={langsung ? 'Kembaliin atau tukar barang' : 'Ajuin pengembalian'} onTekan={() => aturRetur(true)} />}</>;
}
