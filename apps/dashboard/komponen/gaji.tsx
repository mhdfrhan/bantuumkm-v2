'use client';
import { useState } from 'react';
import { PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { UangBesar } from '@bantu/ui/components/uang';
import { rupiah } from '@bantu/ui/gerak';
import { tanggalDi } from '@bantu/data/absensi';
import { bulanGaji, hitungGaji, KATA_CARA, namaBulan, pokokSlip, TANPA_PAJAK } from '@bantu/data/gaji';
import type { GajiCabang, JenisGaji, OrangGaji, SlipGaji } from '@bantu/data/tipe';
import { angkaSaja, Formulir, formatPanjang, PilihCara, type CaraUang } from './alat';
import { ContohFitur } from '@bantu/ui/components/contoh-fitur';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

const tulis = (n: number) => (n < 0 ? `-${rupiah(-n)}` : rupiah(n));
const Isi = ({ nama, jumlah }: { nama: string; jumlah: number }) => <div className="flex justify-between gap-4 py-2"><dt>{nama}</dt><dd className="shrink-0 font-bold tabular-nums">{tulis(jumlah)}</dd></div>;
export function IsiSlip({ s }: { s: SlipGaji }) {
  const beda = s.hari !== null && s.hari_absen !== null && s.hari !== s.hari_absen;
  return (
    <div className="grid gap-4">
      <section className={s.batal ? 'rounded-[2rem] bg-peach p-6' : 'rounded-[2rem] bg-krem p-6'}><h3>{s.batal ? 'Slip ini dibatalin' : 'Yang diterima'}</h3><UangBesar nilai={Number(s.total)} paling={3} /><p className="pt-2">{s.nama}, {s.cabang}. {KATA_CARA[s.cara]}, {formatPanjang(s.waktu)}.</p></section>
      <dl className="divide-y-2 divide-abu"><Isi nama={s.jenis === 'harian' ? `${pokokSlip(s)} × ${rupiah(Number(s.tarif))}` : pokokSlip(s)} jumlah={Number(s.pokok)} />{s.komisi !== '0' && <Isi nama="Komisi" jumlah={Number(s.komisi)} />}{s.baris.map((b, n) => <Isi key={n} nama={b.nama} jumlah={Number(b.jumlah)} />)}</dl>
      <p className="text-base text-sekunder">{beda && `Di absensi tercatat ${s.hari_absen} hari. `}{TANPA_PAJAK}</p>
    </div>
  );
}
function FormGaji({ o, onBeres }: { o: OrangGaji; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [jenis, aturJenis] = useState<JenisGaji>(o.gaji?.jenis ?? 'bulanan');
  const [jumlah, aturJumlah] = useState(o.gaji?.jumlah ?? '');
  return (
    <Formulir tombol="Simpan" kirim={() => layanan.aturGaji(cabang, o.id, { jenis, jumlah })} onBeres={() => { kabari(`Gaji ${o.nama} disimpan`); onBeres(); }}>{(salah) => <>
      <Pilihan nama="jenis" label="Dibayar gimana?" opsi={[{ nilai: 'bulanan', teks: 'Bulanan' }, { nilai: 'harian', teks: 'Harian' }]} nilai={jenis} onUbah={aturJenis} className="grid-cols-2" />
      <Isian label={jenis === 'harian' ? 'Upah sehari' : 'Gaji sebulan'} name="jumlah" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={jumlah ? rupiah(Number(jumlah)) : ''} onChange={(e) => aturJumlah(angkaSaja(e.target.value).slice(0, 10))} bantu={jenis === 'harian' ? 'Dikali hari masuknya tiap bulan.' : undefined} salah={salah.jumlah} />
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
  const kolom = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
  return <>
    <Formulir tombol={h.total > 0 ? `Bayar ${rupiah(h.total)}` : 'Bayar'} kirim={() => layanan.bayarGaji(cabang, o.id, { bulan, hari: harian && hari ? Number(hari) : null, baris, total: String(h.total), cara })} onBeres={() => { kabari(`Gaji ${o.nama} udah dibayar`); onBeres(); }}>{(salah) => <>
      {harian && <Isian label="Hari masuk" name="hari" inputMode="numeric" autoComplete="off" value={hari} onChange={(e) => aturHari(angkaSaja(e.target.value).slice(0, 2))} bantu={o.hari === null ? 'Absensinya mati, jadi diisi sendiri.' : `Dari absensi: ${o.hari} hari. Betulin kalau ada yang lupa absen.`} salah={salah.hari} />}
      {o.menunggu > 0 && <p className="rounded-3xl bg-krem px-5 py-4">Ada {o.menunggu} absen yang belum kamu setujui, jadi belum dihitung.</p>}
      <dl className="divide-y-2 divide-abu"><Isi nama={harian ? `${hari || 0} hari × ${rupiah(Number(o.gaji.jumlah))}` : 'Gaji pokok'} jumlah={h.pokok} />{h.komisi > 0 && <Isi nama="Komisi yang belum dibayar" jumlah={h.komisi} />}</dl>
      {Number(o.komisi) < 0 && <p className="text-base text-sekunder">Komisinya minus {rupiah(-Number(o.komisi))}. Nggak dipotong dari gaji, tapi dari komisi berikutnya.</p>}
      {baris.length > 0 && <ul className="grid gap-2">{baris.map((b, n) => <li key={n} className="grid gap-2 rounded-3xl bg-abu p-3"><div className="grid grid-cols-[1fr_3rem] gap-2"><input aria-label={`${b.potong ? 'Potongan' : 'Tambahan'} ${n + 1}`} placeholder={b.potong ? 'Misalnya: kasbon' : 'Misalnya: lembur'} maxLength={60} value={b.nama} onChange={(e) => ubah(n, { nama: e.target.value })} className={kolom} /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus baris ${n + 1}`} onClick={() => aturBaris(baris.filter((_, i) => i !== n))}><Trash2Icon /></Button></div><input aria-label={`Jumlah baris ${n + 1}`} inputMode="numeric" placeholder={b.potong ? 'Dipotong Rp0' : 'Ditambah Rp0'} value={b.jumlah ? tulis(Number(b.jumlah) * (b.potong ? -1 : 1)) : ''} onChange={(e) => ubah(n, { jumlah: angkaSaja(e.target.value).slice(0, 10) })} className={kolom} /></li>)}</ul>}
      {baris.length < 10 && <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" size="sm" onClick={() => aturBaris([...baris, { nama: '', jumlah: '', potong: false }])}><PlusIcon />Tambahan</Button><Button type="button" variant="secondary" size="sm" onClick={() => aturBaris([...baris, { nama: '', jumlah: '', potong: true }])}><PlusIcon />Potongan</Button></div>}
      <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.baris}</p>
      <p className="flex items-baseline justify-between gap-4 rounded-3xl bg-krem px-5 py-4">Dibayar<b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{tulis(h.total)}</b></p>
      <PilihCara nilai={cara} onUbah={aturCara} />
      <p className="text-base text-sekunder">{cara === 'tunai' ? 'Diambil dari uang di laci.' : 'Kirim dulu uangnya, terus tekan tombolnya.'} Masuk pengeluaran tanpa nama orangnya. {TANPA_PAJAK}</p>
    </>}</Formulir>
    <Button variant="secondary" onClick={onAtur}>Ganti gaji pokoknya</Button>
  </>;
}
const ketOrang = (o: OrangGaji) => [!o.kerja && 'Udah nggak kerja di sini', !o.gaji ? 'Gajinya belum diatur' : o.gaji.jenis === 'bulanan' ? `Bulanan ${rupiah(Number(o.gaji.jumlah))}` : `${o.hari === null ? 'Harian' : `${o.hari} hari ×`} ${rupiah(Number(o.gaji.jumlah))}`, Number(o.komisi) > 0 && `komisi ${rupiah(Number(o.komisi))}`].filter(Boolean).join(', ');
function DaftarGaji({ g, bulan, onUbah }: { g: GajiCabang; bulan: string; onUbah: () => void }) {
  const [pilih, aturPilih] = useState<string | null>(null);
  const [atur, aturAtur] = useState(false);
  const [lihat, aturLihat] = useState<SlipGaji | null>(null);
  const slipnya = (id: string) => g.slip.find((s) => s.karyawan_id === id && !s.batal);
  const o = g.orang.find((x) => x.id === pilih);
  const batal = g.slip.filter((s) => s.batal);
  const tutup = () => { aturPilih(null); aturAtur(false); };
  if (!g.orang.length) return <Keadaan gambar="toko" judul="Belum ada karyawan di cabang ini">Tambah dulu orangnya di tab Karyawan.</Keadaan>;
  return <>
    <section className="animate-naik rounded-[2rem] bg-krem p-7 sm:p-9"><h2>Gaji {namaBulan(bulan)} yang udah dibayar</h2><UangBesar nilai={g.slip.filter((s) => !s.batal).reduce((a, s) => a + Number(s.total), 0)} paling={3.75} />{g.berhenti && <p className="max-w-[34rem] pt-2">Paketmu nggak punya slip gaji lagi. Yang lama tetap bisa dibaca.</p>}</section>
    <Daftar>{g.orang.map((x, n) => { const s = slipnya(x.id); return <Baris key={x.id} n={n} judul={x.nama} ket={ketOrang(x)} kanan={s ? <><b className="text-lg">{rupiah(Number(s.total))}</b><Lencana nada="aman">Udah dibayar</Lencana></> : undefined} onTekan={s ? () => aturLihat(s) : g.berhenti ? undefined : () => aturPilih(x.id)} />; })}</Daftar>
    {batal.length > 0 && <Daftar>{batal.map((s, n) => <Baris key={s.id} n={n} ringkas judul={s.nama} ket={`Dibatalin. ${formatPanjang(s.waktu)}`} kanan={<s>{rupiah(Number(s.total))}</s>} onTekan={() => aturLihat(s)} />)}</Daftar>}
    <Panel buka={!!o} onBuka={tutup} judul={o ? o.nama : ''} ket={o?.gaji && !atur ? `Gaji ${namaBulan(bulan)}` : undefined}>{o && (o.gaji && !atur ? <BayarGaji o={{ ...o, gaji: o.gaji }} bulan={bulan} onAtur={() => aturAtur(true)} onBeres={() => { tutup(); onUbah(); }} /> : <><FormGaji o={o} onBeres={() => { aturAtur(false); onUbah(); }} />{atur && <Button variant="secondary" onClick={() => aturAtur(false)}>Balik</Button>}</>)}</Panel>
    <Panel buka={!!lihat} onBuka={() => aturLihat(null)} judul={lihat ? `Gaji ${namaBulan(lihat.bulan)}` : ''} ket={lihat && !lihat.batal ? 'Salah bayar? Batalin pengeluarannya di menu Pengeluaran.' : undefined}>{lihat && <IsiSlip s={lihat} />}</Panel>
  </>;
}
/** Tab Gaji di Karyawan, cuma buat pemilik. */
export function Gaji() {
  const { cabang, zona, muatUlang } = useRuang();
  const kini = tanggalDi(zona);
  /* Awal bulan biasanya masih ngurus gaji bulan lalu. */
  const [bulan, aturBulan] = useState(() => bulanGaji(kini)[Number(kini.slice(8)) <= 10 ? 1 : 0]!);
  const dari = useAmbil(`gaji|${cabang}|${bulan}`, () => layanan.gajiCabang(cabang, bulan));
  if (dari.galat?.kode === 'perlu_paket') return <div className="grid gap-4"><ContohFitur kunci="gaji" /><div><TombolFitur kunci="gaji" teks="Nyalain slip gaji" ikon={<WalletIcon />} onBuka={() => { void muatUlang(); dari.ulang(); }} /></div></div>;
  return (
    <div className="grid gap-4">
      <div className="max-w-xs"><IsianPilih label="Bulan" value={bulan} onChange={(e) => aturBulan(e.target.value)}>{bulanGaji(kini).map((b) => <option key={b} value={b}>{namaBulan(b)}</option>)}</IsianPilih></div>
      <Ambil dari={dari}>{(g) => <DaftarGaji key={bulan} g={g} bulan={bulan} onUbah={dari.ulang} />}</Ambil>
    </div>
  );
}
/** Slip milik yang masuk. Nggak muncul sama sekali kalau belum pernah ada. */
export function Slipku() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`slipku|${bisnis.id}`, () => layanan.slipku(bisnis.id));
  const [lihat, aturLihat] = useState<SlipGaji | null>(null);
  if (!dari.data?.length) return null;
  return (
    <section className="mt-5 border-t-2 border-abu pt-5"><h3 className="pb-2 font-bold">Slip gajiku</h3>
      <Daftar className="p-0! sm:p-0!">{dari.data.map((s, n) => <Baris key={s.id} n={n} ringkas judul={namaBulan(s.bulan)} ket={s.batal ? 'Dibatalin' : `Dibayar ${formatPanjang(s.waktu)}`} kanan={s.batal ? <s>{rupiah(Number(s.total))}</s> : <b>{rupiah(Number(s.total))}</b>} onTekan={() => aturLihat(s)} />)}</Daftar>
      <Panel buka={!!lihat} onBuka={() => aturLihat(null)} tengah judul={lihat ? `Gaji ${namaBulan(lihat.bulan)}` : ''}>{lihat && <IsiSlip s={lihat} />}</Panel>
    </section>
  );
}
