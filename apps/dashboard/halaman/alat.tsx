'use client';
import { useState } from 'react';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Centang } from '@bantu/ui/components/checkbox';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { ALAT, alatNggakCocok, bisaLapor, cariAlat, cariSet, gambarAlat, gambarSet, langkahAlat, namaAlatStatus as namaStatus, pecahAlat, SET_ALAT, STATUS_LAPOR, type SetAlat } from '@bantu/data/alat';
import { idBaru } from '@bantu/data/hitung';
import { PENGATURAN } from '@bantu/data/pengaturan';
import type { LaporanAlat, Pembayaran, PesananAlat } from '@bantu/data/tipe';
import { Formulir, formatPanjang, TombolYakin } from '@/komponen/alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from '@/komponen/bayar-tagihan';
import { GalatUmum } from '@/komponen/galat-umum';
import { contoh, layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

type Pilih = { set: Record<string, number>; barang: Record<string, number> };
const KOSONG: Pilih = { set: {}, barang: {} };
const isiSet = (s: SetAlat) => Object.entries(s.isi).map(([k, n]) => `${n > 1 ? `${n} ` : ''}${cariAlat(k)?.nama ?? k}`);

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
  const ubah = (jenis: keyof Pilih, k: string, n: number) => aturPilih((p) => { const isi = { ...p[jenis], [k]: n }; if (n < 1) delete isi[k]; return { ...p, [jenis]: isi }; });
  return (
    <div className="grid gap-5">
      <Pilihan nama="bagian_alat" label="Bagian" labelTersembunyi alas="putih" opsi={[{ nilai: 'pilih', teks: 'Pilih alat' }, { nilai: 'pesanan', teks: dari.data?.length ? `Pesananku (${dari.data.length})` : 'Pesananku' }]} nilai={tab} onUbah={aturTab} className="grid-cols-2 sm:grid-cols-[repeat(2,auto)] sm:justify-start" kelasOpsi="sm:px-8" />
      {tab === 'pilih' ? <PilihAlat pilih={pilih} onUbah={ubah} /> : <Ambil dari={dari}>{(isi) => (isi.length ? <Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.baris.map((b) => `${b.jumlah > 1 ? `${b.jumlah} ` : ''}${b.nama}`).join(', ')} ket={`${p.nomor}, ${formatPanjang(p.dibuat)}`} kanan={<Lencana nada={p.status === 'selesai' ? 'aman' : p.status === 'batal' ? 'biasa' : 'tunggu'}>{namaStatus(p.status)}</Lencana>} onTekan={() => aturLihat(p.id)} />)}</Daftar> : <Keadaan gambar="dus" judul="Belum pernah pesan" tindakan={<Button onClick={() => aturTab('pilih')}>Lihat alatnya</Button>}>Alat yang kamu pesan nanti muncul di sini, sampai garansinya.</Keadaan>)}</Ambil>}
      {tab === 'pilih' && jumlah > 0 && <div className="sticky bottom-28 z-20 flex animate-naik flex-wrap items-center justify-between gap-3 rounded-[2rem] bg-hijau p-4 pl-7 text-white lg:bottom-5"><b className="text-lg">{jumlah} dipilih</b><Button variant="terang" onClick={() => aturKirim(true)}>Lanjut pesan</Button></div>}
      <Panel buka={kirim} onBuka={aturKirim} tengah judul="Kirim ke mana?" ket="Tim kami ngabarin harga dan ongkirnya dulu. Kamu baru bayar kalau setuju.">
        {kirim && <FormPesan pilih={pilih} onBeres={(p) => { aturKirim(false); aturPilih(KOSONG); aturTab('pesanan'); dari.ulang(); aturLihat(p.id); kabari('Pesanannya udah dikirim'); }} />}
      </Panel>
      <Panel buka={!!dibuka} onBuka={() => aturLihat(null)} judul={dibuka?.nomor ?? ''} ket={dibuka ? namaStatus(dibuka.status) : undefined}>{dibuka && <RincianPesanan p={dibuka} onUbah={dari.ulang} />}</Panel>
    </div>
  );
}

const Hitung = ({ nama, n, onUbah }: { nama: string; n: number; onUbah: (n: number) => void }) => n
  ? <span className="flex items-center gap-1.5"><Button variant="putih" size="icon" aria-label={`Kurangi ${nama}`} onClick={() => onUbah(n - 1)}><MinusIcon /></Button><output className="w-7 text-center text-lg font-extrabold">{n}</output><Button variant="putih" size="icon" aria-label={`Tambah ${nama}`} disabled={n >= 20} onClick={() => onUbah(n + 1)}><PlusIcon /></Button></span>
  : <Button variant="putih" aria-label={`Pilih ${nama}`} onClick={() => onUbah(1)}>Pilih</Button>;
function PilihAlat({ pilih, onUbah }: { pilih: Pilih; onUbah: (jenis: keyof Pilih, k: string, n: number) => void }) {
  const { bisnis } = useRuang();
  const [semua, aturSemua] = useState(false);
  const cocok = SET_ALAT.filter((s) => s.pola.includes(bisnis.pola));
  const set = semua || !cocok.length ? SET_ALAT : cocok;
  return <>
    <section><h2 className="px-2 pt-3 text-2xl font-extrabold tracking-[-0.035em]">Set yang cocok buat usahamu</h2><p className="px-2 pt-1 pb-4 text-sekunder">Isinya udah pasti cocok satu sama lain. Udah punya alat? Beli yang kurang aja.</p>
      <ul className="grid gap-4 md:grid-cols-2">{set.map((s, n) => (
        <li key={s.kunci} style={urut(n)} className={cn('flex animate-naik flex-col rounded-[2rem] p-7', pilih.set[s.kunci] ? 'bg-mint' : ['bg-krem', 'bg-biru', 'bg-peach'][n % 3])}>
          <div className="flex items-center justify-between gap-4 max-sm:flex-col-reverse max-sm:items-start"><div><h3 className="text-2xl font-extrabold tracking-[-0.035em]">{s.nama}</h3><p className="pt-1">{s.untuk}</p></div><Gambar nama={gambarSet(s.kunci)} className="size-40 shrink-0 object-contain max-sm:self-center xl:size-48" /></div>
          <ul className="grid gap-2 py-6">{isiSet(s).map((t) => <li key={t} className="flex items-start gap-3"><CheckIcon className="mt-1 size-5 shrink-0" strokeWidth={3} aria-hidden />{t}</li>)}</ul>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3"><p className="text-base">{s.minta ? 'Harga dikabarin tim' : 'Belum bisa dipesan'}</p>{s.minta ? <Hitung nama={s.nama} n={pilih.set[s.kunci] ?? 0} onUbah={(x) => onUbah('set', s.kunci, x)} /> : <Lencana>Segera</Lencana>}</div>
        </li>
      ))}</ul>
      {!semua && cocok.length > 0 && cocok.length < SET_ALAT.length && <Button variant="secondary" className="mt-4" onClick={() => aturSemua(true)}>Lihat semua set</Button>}
    </section>
    <section><h2 className="px-2 pt-5 pb-4 text-2xl font-extrabold tracking-[-0.035em]">Satuan</h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{ALAT.map((a, n) => <li key={a.kunci} style={urut(Math.min(n, 9))} className={cn('flex animate-naik flex-col gap-1 rounded-[1.75rem] p-6 transition-colors', pilih.barang[a.kunci] ? 'bg-mint' : 'bg-white')}><div className="flex items-start gap-4"><Gambar nama={gambarAlat(a.kunci)} kecil className="size-20 shrink-0 object-contain" /><div className="min-w-0"><b className="block text-lg leading-snug">{a.nama}</b><p className="pt-1 text-base text-sekunder">{a.guna}</p></div></div><div className="mt-auto flex items-center justify-between gap-3 pt-5 [&_button]:bg-abu"><span className="text-base">{a.garansi_bulan ? `Garansi ${a.garansi_bulan} bulan` : 'Tanpa garansi'}</span>{a.minta ? <Hitung nama={a.nama} n={pilih.barang[a.kunci] ?? 0} onUbah={(x) => onUbah('barang', a.kunci, x)} /> : <Lencana>Segera</Lencana>}</div></li>)}</ul>
    </section>
  </>;
}
function FormPesan({ pilih, onBeres }: { pilih: Pilih; onBeres: (p: PesananAlat) => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  const [yakin, aturYakin] = useState(false);
  const beda = alatNggakCocok(pecahAlat(pilih));
  return (
    <Formulir<PesananAlat> tombol="Kirim pesanan" onBeres={onBeres} kirim={(d) => layanan.pesanAlat(bisnis.id, { ...pilih, alamat: d('alamat'), catatan: d('catatan'), yakin, id_kirim })}>
      {(salah) => <>
        <ul className="rounded-3xl bg-abu px-5 py-2">{[...Object.entries(pilih.set).map(([k, n]) => [cariSet(k)!.nama, n] as const), ...Object.entries(pilih.barang).map(([k, n]) => [cariAlat(k)!.nama, n] as const)].map(([nama, n]) => <li key={nama} className="flex justify-between gap-4 border-b-2 border-white py-3 last:border-0"><b>{nama}</b><span>{n}</span></li>)}</ul>
        {beda.length > 0 && <div><Centang name="yakin" nyala={yakin} onUbah={aturYakin} className="rounded-3xl bg-peach p-5" aria-invalid={salah.yakin ? true : undefined} ket={<>Cuma jalan sama {beda[0]!.cocok.map((c) => cariAlat(c)?.nama ?? c).join(' atau ')}. Centang kalau kamu udah punya.</>}>{beda[0]!.nama} perlu pasangannya</Centang>{salah.yakin && <p role="alert" className="animate-goyang pt-2 font-bold text-bahaya">Centang dulu, atau pilih pasangannya.</p>}</div>}
        <IsianPanjang label="Alamat lengkap" name="alamat" rows={3} maxLength={300} autoComplete="street-address" defaultValue={bisnis.nota.alamat} salah={salah.alamat} />
        <Isian label="Catatan" opsional name="catatan" maxLength={300} placeholder="Misalnya: tolong sekalian dipasangin" />
        {salah.barang && <p role="alert" className="font-bold text-bahaya">{salah.barang}</p>}
      </>}
    </Formulir>
  );
}

function BayarAlat({ pesanan, onTagihan, onBasi }: { pesanan: string; onTagihan: (p: Pembayaran) => void; onBasi: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`tawar-alat|${pesanan}`, () => layanan.tawarAlat(bisnis.id, pesanan));
  return <>
    {dari.data ? <RincianBayar isi={dari.data} label="Totalnya" /> : dari.galat ? <GalatUmum pesan={dari.galat.pesan} /> : <Memuat />}
    <MulaiBayar untuk={{ jenis: 'alat', pesanan }} tawaran={dari.data} onTagihan={onTagihan} onBasi={() => { dari.ulang(); onBasi(); }} />
  </>;
}

function RincianPesanan({ p, onUbah }: { p: PesananAlat; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const [lapor, aturLapor] = useState(false);
  const aksi = async (a: 'batal' | 'terima' | 'tes_cetak', pesan: string) => { const h = await layanan.ubahPesananAlat(bisnis.id, p.id, a); if (h.ok) { onUbah(); kabari(pesan); } else ingatkan(h.galat.pesan); };
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={() => { aturTagihan(null); onUbah(); }} onUlang={() => aturTagihan(null)} />;
  if (lapor) return <FormLapor p={p} onBatal={() => aturLapor(false)} onBeres={() => { aturLapor(false); onUbah(); kabari('Laporannya udah dikirim'); }} />;
  const jalan = langkahAlat(p), ke = jalan.findIndex(([k]) => k === p.status), lapor_apa = bisaLapor(p);
  const lagiUji = p.status === 'disiapkan' && p.uji.length > 0;
  return <>
    <ul className="rounded-3xl bg-abu px-5 py-2">{p.baris.map((b) => <li key={b.nama} className="flex justify-between gap-4 border-b-2 border-white py-3 last:border-0"><b>{b.nama}{b.jumlah > 1 && ` x ${b.jumlah}`}</b><span className="shrink-0 tabular-nums">{Number(b.harga) > 0 ? rupiah(Number(b.harga) * b.jumlah) : b.jumlah}</span></li>)}{Number(p.ongkir) > 0 && <li className="flex justify-between gap-4 py-3"><b>Ongkir</b><span className="tabular-nums">{rupiah(Number(p.ongkir))}</span></li>}</ul>
    {p.status !== 'batal' && <ol className="grid gap-4">{jalan.map(([k, t], n) => { const kapan = p.riwayat.find((r) => r.status === k); return <li key={k} className={cn('flex items-start gap-4', n > ke && 'text-sekunder')}><span className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', n <= ke ? 'bg-terang text-teks' : 'bg-abu')}>{n <= ke && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span><span><b className="block leading-snug">{t}</b>{kapan && <span className="text-base text-sekunder">{formatPanjang(kapan.waktu)}</span>}</span></li>; })}</ol>}
    {p.status === 'dibeli' && p.datang && <p className="rounded-3xl bg-krem p-5">Barangnya datang ke kami sekitar {formatPanjang(p.datang)}. Habis itu kami setel dan tes dulu.</p>}
    {p.perkiraan && !['diterima', 'selesai', 'batal'].includes(p.status) && <p><span className="block text-base text-sekunder">Perkiraan sampai</span><b>{formatPanjang(p.perkiraan)}</b></p>}
    {lagiUji && <details className="rounded-3xl bg-abu px-5 py-4"><summary className="cursor-pointer font-bold">Udah lulus {p.uji.filter((x) => x.beres).length} dari {p.uji.length} tes</summary><ul className="mt-3 grid gap-2.5">{p.uji.map((x, n) => <li key={n} className={cn('flex items-start gap-3', !x.beres && 'text-sekunder')}><span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', x.beres ? 'bg-terang text-teks' : 'bg-white')}>{x.beres && <CheckIcon className="size-3.5" strokeWidth={3.5} aria-label="Lulus" />}</span>{x.alat && `${cariAlat(x.alat)?.nama}: `}{x.teks}</li>)}</ul></details>}
    {p.resi && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-biru px-5 py-4"><p><b className="block">{p.kurir}</b>Resi {p.resi}</p>{p.lacak.startsWith('https://') && <Button asChild variant="putih"><a href={p.lacak} target="_blank" rel="noopener noreferrer">Lacak kiriman</a></Button>}</div>}
    <p><span className="block text-base text-sekunder">Dikirim ke</span>{p.alamat}</p>
    {p.status === 'menunggu' && p.total && <BayarAlat pesanan={p.id} onTagihan={aturTagihan} onBasi={onUbah} />}
    {p.status === 'menunggu' && !p.total && <p className="rounded-2xl bg-krem px-5 py-4">Harga dan ongkirnya lagi disiapin tim.</p>}
    {p.status === 'dikirim' && <Button size="lg" onClick={() => void aksi('terima', 'Sip, udah diterima')}>Udah sampai</Button>}
    {p.status === 'diterima' && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Coba cetak satu nota</b>Kalau hasilnya jelas, tekan tombol ini. Garansinya mulai dihitung hari itu.</p><Button onClick={() => void aksi('tes_cetak', 'Garansinya udah jalan')}>Cetaknya berhasil</Button></div>}
    {(p.status === 'diterima' || p.status === 'selesai') && <Panduan p={p} />}
    {p.garansi.length > 0 && <div><b>Garansi</b><ul className="mt-2 grid gap-1">{p.garansi.map((g) => <li key={g.alat} className="flex flex-wrap justify-between gap-x-4"><span>{cariAlat(g.alat)?.nama}</span><span className="text-sekunder">sampai {formatPanjang(g.sampai)}</span></li>)}</ul></div>}
    {(lapor_apa.datang || lapor_apa.garansi.length > 0) && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sekunder">{lapor_apa.datang ? `Ada yang rusak, salah, atau kurang? Lapor paling lama ${PENGATURAN.alat.laporHari} hari sejak sampai.` : 'Rusak dan masih garansi?'}</p><Button variant="secondary" onClick={() => aturLapor(true)}>Lapor rusak</Button></div>}
    {p.klaim.map((k) => <Laporan key={k.id} p={p} k={k} onUbah={onUbah} />)}
    {/* Khusus versi percobaan: langkah tim BantuUMKM. */}
    {contoh && ['diminta', 'menunggu', 'dibayar', 'dibeli', 'disiapkan'].includes(p.status) && !(p.status === 'menunggu' && p.total) && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Masih simulasi</b>Langkah berikutnya nanti dikerjain tim kami.</p><Button variant="putih" onClick={() => { contoh?.majukanAlat(bisnis.id, p.id); onUbah(); }}>Lompat ke langkah berikutnya</Button></div>}
    {['diminta', 'menunggu'].includes(p.status) && <TombolYakin teks="Batalin pesanan" yakin="Yakin? Tekan lagi buat batalin" onYakin={() => aksi('batal', 'Pesanannya dibatalin')} />}
  </>;
}

/** Langkah pasang tiap alat, dan yang dicoba dulu kalau nggak jalan. */
function Panduan({ p }: { p: PesananAlat }) {
  const isi = Object.keys(p.isi).flatMap((k) => { const a = cariAlat(k); return a?.panduan.length ? [a] : []; });
  return isi.length ? <div className="grid gap-2"><b>Cara pasangnya</b>{isi.map((a) => <details key={a.kunci} className="group rounded-3xl bg-abu px-5 py-4"><summary className="cursor-pointer font-bold">{a.nama}</summary><ol className="grid list-decimal gap-2 pt-3 pl-5">{a.panduan.map((t) => <li key={t}>{t}</li>)}</ol>{a.macet.length > 0 && <><p className="pt-4 font-bold">Kalau nggak jalan</p><ul className="grid list-disc gap-2 pt-2 pl-5">{a.macet.map((t) => <li key={t}>{t}</li>)}</ul></>}</details>)}</div> : null;
}
const JENIS = [{ nilai: 'datang', teks: 'Dari awal datang' }, { nilai: 'garansi', teks: 'Baru sekarang' }] as const;
const RUSAK = [{ nilai: 'rusak', teks: 'Rusak' }, { nilai: 'salah', teks: 'Salah' }, { nilai: 'kurang', teks: 'Kurang' }] as const;
function FormLapor({ p, onBatal, onBeres }: { p: PesananAlat; onBatal: () => void; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const bisa = bisaLapor(p);
  const [jenis, aturJenis] = useState<LaporanAlat['jenis']>(bisa.datang ? 'datang' : 'garansi');
  const [rusaknya, aturRusaknya] = useState<LaporanAlat['rusaknya']>('rusak');
  const pilihan = jenis === 'datang' ? Object.keys(p.isi) : bisa.garansi;
  const [alat, aturAlat] = useState('');
  const kini = pilihan.includes(alat) ? alat : pilihan[0] ?? '';
  const seri = p.seri.filter((x) => x.alat === kini);
  return (
    <Formulir<PesananAlat> tombol="Kirim laporan" onBeres={onBeres} kirim={(d) => layanan.klaimAlat(bisnis.id, p.id, { alat: kini, masalah: d('masalah'), jenis, rusaknya: jenis === 'datang' ? rusaknya : 'rusak', seri: d('seri') })}>
      {(salah) => <>
        {bisa.datang && bisa.garansi.length > 0 && <Pilihan nama="jenis_lapor" label="Rusaknya sejak kapan?" opsi={JENIS} nilai={jenis} onUbah={aturJenis} className="grid-cols-2 [&>legend]:col-span-2" />}
        {jenis === 'datang' && <Pilihan nama="rusaknya" label="Masalahnya apa?" opsi={RUSAK} nilai={rusaknya} onUbah={aturRusaknya} className="grid-cols-3 [&>legend]:col-span-3" />}
        {salah.jenis && <p role="alert" className="font-bold text-bahaya">{salah.jenis}</p>}
        <IsianPilih label="Alat yang mana?" value={kini} onChange={(e) => aturAlat(e.target.value)} salah={salah.alat}>{pilihan.map((k) => <option key={k} value={k}>{cariAlat(k)?.nama ?? k}</option>)}</IsianPilih>
        {seri.length > 0 && rusaknya !== 'kurang' && <IsianPilih label="Nomor serinya" name="seri" bantu="Ada di stiker belakang atau bawah alatnya." salah={salah.seri}>{seri.map((x) => <option key={x.nomor}>{x.nomor}</option>)}</IsianPilih>}
        <IsianPanjang label="Ceritain masalahnya" name="masalah" rows={4} maxLength={500} placeholder="Kelihatannya gimana, dan udah coba apa?" salah={salah.masalah} />
        <Button type="button" variant="ghost" onClick={onBatal}>Kembali</Button>
      </>}
    </Formulir>
  );
}
function Laporan({ p, k, onUbah }: { p: PesananAlat; k: LaporanAlat; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [isi, aturIsi] = useState(false);
  const jalan = async () => { const h = await layanan.langkahLapor(bisnis.id, p.id, k.id, { apa: 'jalan' }); onUbah(); if (h.ok) kabari('Sip, laporannya ditutup'); else ingatkan(h.galat.pesan); };
  return (
    <div className="grid gap-3 rounded-3xl bg-abu p-5">
      <p className="flex flex-wrap items-center justify-between gap-2"><b>{cariAlat(k.alat)?.nama}</b><Lencana nada={STATUS_LAPOR[k.status][1]}>{STATUS_LAPOR[k.status][0]}</Lencana></p>
      <p>{k.masalah}</p>
      {k.jawaban && <p className="rounded-2xl bg-white px-5 py-4"><span className="block text-base text-sekunder">Jawaban kami</span>{k.jawaban}</p>}
      {k.resi_pergi && <p className="text-base text-sekunder">Kamu kirim lewat {k.kurir_pergi}, resi {k.resi_pergi}</p>}
      {k.resi_pulang && <p><b>Dikirim balik ke kamu</b><span className="block">{k.kurir_pulang}, resi {k.resi_pulang}</span></p>}
      {k.seri_baru && <p className="text-base text-sekunder">Nomor seri barunya {k.seri_baru}</p>}
      {k.status === 'uang' && <p className="text-base text-sekunder">Lihat jalannya di Paket dan tagihan, bagian Uang balik.</p>}
      {['jauh', 'diperbaiki', 'diganti'].includes(k.status) && <Button className="justify-self-start" onClick={() => void jalan()}>Udah jalan</Button>}
      {((k.status === 'kirim' && !k.resi_pergi) || k.bisa_ulang) && !isi && <Button variant={k.bisa_ulang ? 'putih' : 'default'} className="justify-self-start" onClick={() => aturIsi(true)}>{k.bisa_ulang ? 'Minta cek ulang' : 'Isi resinya'}</Button>}
      {isi && <Formulir<PesananAlat> tombol="Kirim" onBeres={() => { aturIsi(false); onUbah(); kabari('Udah kami catat'); }} kirim={(d) => layanan.langkahLapor(bisnis.id, p.id, k.id, k.bisa_ulang ? { apa: 'ulang', catatan: d('catatan') } : { apa: 'kirim', kurir: d('kurir'), resi: d('resi') })}>{(salah) => k.bisa_ulang ? <IsianPanjang label="Apa yang kelewat?" name="catatan" rows={3} maxLength={500} salah={salah.catatan} /> : <><Isian label="Kurirnya" name="kurir" maxLength={40} salah={salah.kurir} /><Isian label="Nomor resi" name="resi" maxLength={60} autoComplete="off" salah={salah.resi} /></>}</Formulir>}
    </div>
  );
}
