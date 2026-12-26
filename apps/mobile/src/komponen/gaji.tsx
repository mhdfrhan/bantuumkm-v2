import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react-native';
import { tanggalDi } from '@bantu/data/absensi';
import { bulanGaji, hitungGaji, KATA_CARA, namaBulan, pokokSlip, TANPA_PAJAK } from '@bantu/data/gaji';
import type { GajiCabang, JenisGaji, OrangGaji, SlipGaji } from '@bantu/data/tipe';
import { angkaSaja, formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { PilihCara, type CaraUang } from './alat';
import { ContohFitur } from './contoh-fitur';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

const tulis = (n: number) => (n < 0 ? `-${rupiah(-n)}` : rupiah(n));
const Isi = ({ nama, jumlah }: { nama: string; jumlah: number }) => <Kotak baris antara gap={12}><Kotak isi><T>{nama}</T></Kotak><B angka>{tulis(jumlah)}</B></Kotak>;
export function IsiSlip({ s }: { s: SlipGaji }) {
  const beda = s.hari !== null && s.hari_absen !== null && s.hari !== s.hari_absen;
  return (
    <View style={{ gap: 14 }}>
      <Kotak alas={s.batal ? 'peach' : 'krem'} r={28} p={20}><T>{s.batal ? 'Slip ini dibatalin' : 'Yang diterima'}</T><Besar nilai={Number(s.total)} /><T s={16}>{s.nama}, {s.cabang}. {KATA_CARA[s.cara]}, {formatPanjang(s.waktu)}.</T></Kotak>
      <Isi nama={s.jenis === 'harian' ? `${pokokSlip(s)} × ${rupiah(Number(s.tarif))}` : pokokSlip(s)} jumlah={Number(s.pokok)} />
      {s.komisi !== '0' && <Isi nama="Komisi" jumlah={Number(s.komisi)} />}
      {s.baris.map((b, n) => <Isi key={n} nama={b.nama} jumlah={Number(b.jumlah)} />)}
      <T s={16} w="sekunder">{beda ? `Di absensi tercatat ${s.hari_absen} hari. ` : ''}{TANPA_PAJAK}</T>
    </View>
  );
}
function FormGaji({ o, onBeres }: { o: OrangGaji; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [jenis, aturJenis] = useState<JenisGaji>(o.gaji?.jenis ?? 'bulanan');
  const [jumlah, aturJumlah] = useState(o.gaji?.jumlah ?? '');
  return (
    <Formulir tombol="Simpan" kirim={() => layanan.aturGaji(cabang, o.id, { jenis, jumlah })} onBeres={() => { kabari(`Gaji ${o.nama} disimpan`); onBeres(); }}>{(salah) => <>
      <Pilihan label="Dibayar gimana?" opsi={[{ nilai: 'bulanan', teks: 'Bulanan' }, { nilai: 'harian', teks: 'Harian' }]} nilai={jenis} onUbah={(n) => aturJenis(n as JenisGaji)} />
      <Isian label={jenis === 'harian' ? 'Upah sehari' : 'Gaji sebulan'} name="jumlah" jenis="angka" contoh="Rp0" nilai={jumlah ? rupiah(Number(jumlah)) : ''} onUbah={(t) => aturJumlah(angkaSaja(t).slice(0, 10))} bantu={jenis === 'harian' ? 'Dikali hari masuknya tiap bulan.' : undefined} salah={salah.jumlah} />
    </>}</Formulir>
  );
}
function BayarGaji({ o, bulan, onAtur, onBeres }: { o: OrangGaji & { gaji: NonNullable<OrangGaji['gaji']> }; bulan: string; onAtur: () => void; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [hari, aturHari] = useState(o.hari === null ? '' : String(o.hari));
  const [baris, aturBaris] = useState<{ nama: string; jumlah: string; potong: boolean }[]>([]);
  const [cara, aturCara] = useState<CaraUang>('transfer');
  const harian = o.gaji.jenis === 'harian';
  const h = hitungGaji({ gaji: o.gaji, hari: harian ? Number(hari || 0) : null, komisi: o.komisi, baris });
  const ubah = (n: number, x: Partial<(typeof baris)[number]>) => aturBaris(baris.map((y, i) => (i === n ? { ...y, ...x } : y)));
  return <>
    <Formulir tombol={h.total > 0 ? `Bayar ${rupiah(h.total)}` : 'Bayar'} kirim={() => layanan.bayarGaji(cabang, o.id, { bulan, hari: harian && hari ? Number(hari) : null, baris, total: String(h.total), cara })} onBeres={() => { kabari(`Gaji ${o.nama} udah dibayar`); onBeres(); }}>{(salah) => <>
      {harian && <Isian label="Hari masuk" name="hari" jenis="angka" nilai={hari} onUbah={(t) => aturHari(angkaSaja(t).slice(0, 2))} bantu={o.hari === null ? 'Absensinya mati, jadi diisi sendiri.' : `Dari absensi: ${o.hari} hari. Betulin kalau ada yang lupa absen.`} salah={salah.hari} />}
      {o.menunggu > 0 && <Kotak alas="krem" r={22} px={18} py={13}><T>Ada {o.menunggu} absen yang belum kamu setujui, jadi belum dihitung.</T></Kotak>}
      <Isi nama={harian ? `${hari || 0} hari × ${rupiah(Number(o.gaji.jumlah))}` : 'Gaji pokok'} jumlah={h.pokok} />
      {h.komisi > 0 && <Isi nama="Komisi yang belum dibayar" jumlah={h.komisi} />}
      {Number(o.komisi) < 0 && <T s={16} w="sekunder">Komisinya minus {rupiah(-Number(o.komisi))}. Nggak dipotong dari gaji, tapi dari komisi berikutnya.</T>}
      {baris.map((b, n) => <Kotak key={n} alas="abu" r={24} p={12} gap={8}><Kotak baris gap={8}><Ketikan label={`${b.potong ? 'Potongan' : 'Tambahan'} ${n + 1}`} jenis="teks" rata="left" contoh={b.potong ? 'Misalnya: kasbon' : 'Misalnya: lembur'} maks={60} nilai={b.nama} onUbah={(t) => ubah(n, { nama: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus baris ${n + 1}`} onTekan={() => aturBaris(baris.filter((_, i) => i !== n))} /></Kotak><Ketikan label={`Jumlah baris ${n + 1}`} jenis="angka" rata="left" contoh={b.potong ? 'Dipotong Rp0' : 'Ditambah Rp0'} maks={16} nilai={b.jumlah ? tulis(Number(b.jumlah) * (b.potong ? -1 : 1)) : ''} onUbah={(t) => ubah(n, { jumlah: angkaSaja(t).slice(0, 10) })} /></Kotak>)}
      {baris.length < 10 && <Kotak baris gap={8}><Tombol u="kecil" gaya="kedua" Ikon={PlusIcon} teks="Tambahan" onTekan={() => aturBaris([...baris, { nama: '', jumlah: '', potong: false }])} /><Tombol u="kecil" gaya="kedua" Ikon={PlusIcon} teks="Potongan" onTekan={() => aturBaris([...baris, { nama: '', jumlah: '', potong: true }])} /></Kotak>}
      <Galat>{salah.baris}</Galat>
      <Kotak baris antara alas="krem" r={22} px={18} py={13}><T>Dibayar</T><B s={22} angka>{tulis(h.total)}</B></Kotak>
      <PilihCara nilai={cara} onUbah={aturCara} />
      <T s={16} w="sekunder">{cara === 'tunai' ? 'Diambil dari uang di laci.' : 'Kirim dulu uangnya, terus tekan tombolnya.'} Masuk pengeluaran tanpa nama orangnya. {TANPA_PAJAK}</T>
    </>}</Formulir>
    <Tombol gaya="kedua" teks="Ganti gaji pokoknya" onTekan={onAtur} />
  </>;
}
const ketOrang = (o: OrangGaji) => [!o.kerja && 'Udah nggak kerja di sini', !o.gaji ? 'Gajinya belum diatur' : o.gaji.jenis === 'bulanan' ? `Bulanan ${rupiah(Number(o.gaji.jumlah))}` : `${o.hari === null ? 'Harian' : `${o.hari} hari ×`} ${rupiah(Number(o.gaji.jumlah))}`, Number(o.komisi) > 0 && `komisi ${rupiah(Number(o.komisi))}`].filter(Boolean).join(', ');
function DaftarGaji({ g, bulan, onUbah }: { g: GajiCabang; bulan: string; onUbah: () => void }) {
  const [pilih, aturPilih] = useState<string | null>(null);
  const [atur, aturAtur] = useState(false);
  const [lihat, aturLihat] = useState<SlipGaji | null>(null);
  const o = g.orang.find((x) => x.id === pilih);
  const batal = g.slip.filter((s) => s.batal);
  const tutup = () => { aturPilih(null); aturAtur(false); };
  if (!g.orang.length) return <Keadaan gambar="toko" judul="Belum ada karyawan di cabang ini">Tambah dulu orangnya.</Keadaan>;
  return <>
    <Kotak alas="krem" r={30} p={22}><T>Gaji {namaBulan(bulan)} yang udah dibayar</T><Besar nilai={g.slip.filter((s) => !s.batal).reduce((a, s) => a + Number(s.total), 0)} />{g.berhenti && <T>Paketmu nggak punya slip gaji lagi. Yang lama tetap bisa dibaca.</T>}</Kotak>
    <Daftar>{g.orang.map((x, n) => { const s = g.slip.find((y) => y.karyawan_id === x.id && !y.batal); return <Baris key={x.id} n={n} judul={x.nama} ket={ketOrang(x)} kanan={s ? <View style={{ alignItems: 'flex-end', gap: 4 }}><B angka>{rupiah(Number(s.total))}</B><Lencana nada="aman" teks="Udah dibayar" /></View> : undefined} onTekan={s ? () => aturLihat(s) : g.berhenti ? undefined : () => aturPilih(x.id)} />; })}</Daftar>
    {batal.length > 0 && <Daftar>{batal.map((s, n) => <Baris key={s.id} n={n} ringkas judul={s.nama} ket={`Dibatalin. ${formatPanjang(s.waktu)}`} kanan={<T style={{ textDecorationLine: 'line-through' }}>{rupiah(Number(s.total))}</T>} onTekan={() => aturLihat(s)} />)}</Daftar>}
    <Panel buka={!!o} onBuka={tutup} judul={o?.nama ?? ''} ket={o?.gaji && !atur ? `Gaji ${namaBulan(bulan)}` : undefined}>{o && (o.gaji && !atur ? <BayarGaji o={{ ...o, gaji: o.gaji }} bulan={bulan} onAtur={() => aturAtur(true)} onBeres={() => { tutup(); onUbah(); }} /> : <><FormGaji o={o} onBeres={() => { aturAtur(false); onUbah(); }} />{atur && <Tombol gaya="kedua" teks="Balik" onTekan={() => aturAtur(false)} />}</>)}</Panel>
    <Panel buka={!!lihat} onBuka={() => aturLihat(null)} judul={lihat ? `Gaji ${namaBulan(lihat.bulan)}` : ''} ket={lihat && !lihat.batal ? 'Salah bayar? Batalin pengeluarannya di menu Pengeluaran.' : undefined}>{lihat && <IsiSlip s={lihat} />}</Panel>
  </>;
}
/** Bagian Gaji di Karyawan, cuma buat pemilik. */
export function Gaji() {
  const { cabang, zona, muatUlang } = useRuang();
  const kini = tanggalDi(zona);
  /* Awal bulan biasanya masih ngurus gaji bulan lalu. */
  const [bulan, aturBulan] = useState(() => bulanGaji(kini)[Number(kini.slice(8)) <= 10 ? 1 : 0]!);
  const dari = useAmbil(`gaji|${cabang}|${bulan}`, () => layanan.gajiCabang(cabang, bulan));
  if (dari.galat?.kode === 'perlu_paket') return <><ContohFitur kunci="gaji" /><TombolFitur kunci="gaji" teks="Nyalain slip gaji" Ikon={WalletIcon} onBuka={() => { void muatUlang(); dari.ulang(); }} /></>;
  return <>
    <View style={{ maxWidth: 340, width: '100%' }}><IsianPilih label="Bulan" nilai={bulan} onUbah={aturBulan} opsi={bulanGaji(kini).map((b) => ({ nilai: b, teks: namaBulan(b) }))} /></View>
    <Ambil dari={dari}>{(g) => <DaftarGaji key={bulan} g={g} bulan={bulan} onUbah={dari.ulang} />}</Ambil>
  </>;
}
/** Slip milik yang masuk. Nggak muncul sama sekali kalau belum pernah ada. */
export function Slipku() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`slipku|${bisnis.id}`, () => layanan.slipku(bisnis.id));
  const [lihat, aturLihat] = useState<SlipGaji | null>(null);
  if (!dari.data?.length) return null;
  if (lihat) return <View style={{ gap: 14 }}><B>Gaji {namaBulan(lihat.bulan)}</B><IsiSlip s={lihat} /><Tombol gaya="kedua" teks="Balik" onTekan={() => aturLihat(null)} /></View>;
  return <View style={{ gap: 6, paddingTop: 8 }}><B>Slip gajiku</B>{dari.data.map((s, n) => <Baris key={s.id} n={n} ringkas judul={namaBulan(s.bulan)} ket={s.batal ? 'Dibatalin' : `Dibayar ${formatPanjang(s.waktu)}`} kanan={s.batal ? <T style={{ textDecorationLine: 'line-through' }}>{rupiah(Number(s.total))}</T> : <B angka>{rupiah(Number(s.total))}</B>} onTekan={() => aturLihat(s)} />)}</View>;
}
