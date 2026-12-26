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
import { ALAT, alatNggakCocok, cariAlat, cariSet, gambarAlat, gambarSet, JALAN_ALAT, pecahAlat, SET_ALAT, type SetAlat } from '@bantu/data/alat';
import { idBaru } from '@bantu/data/hitung';
import type { Pembayaran, PesananAlat } from '@bantu/data/tipe';
import { Formulir, formatPanjang, TombolYakin } from '@/komponen/alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from '@/komponen/bayar-tagihan';
import { GalatUmum } from '@/komponen/galat-umum';
import { contoh, layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

type Pilih = { set: Record<string, number>; barang: Record<string, number> };
const KOSONG: Pilih = { set: {}, barang: {} };
const isiSet = (s: SetAlat) => Object.entries(s.isi).map(([k, n]) => `${n > 1 ? `${n} ` : ''}${cariAlat(k)?.nama ?? k}`);
export const namaStatus = (s: PesananAlat['status']) => (s === 'batal' ? 'Dibatalin' : JALAN_ALAT.find(([k]) => k === s)![1]);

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
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3"><p className="text-base">Harga dikabarin tim</p><Hitung nama={s.nama} n={pilih.set[s.kunci] ?? 0} onUbah={(x) => onUbah('set', s.kunci, x)} /></div>
        </li>
      ))}</ul>
      {!semua && cocok.length > 0 && cocok.length < SET_ALAT.length && <Button variant="secondary" className="mt-4" onClick={() => aturSemua(true)}>Lihat semua set</Button>}
    </section>
    <section><h2 className="px-2 pt-5 pb-4 text-2xl font-extrabold tracking-[-0.035em]">Satuan</h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{ALAT.map((a, n) => <li key={a.kunci} style={urut(Math.min(n, 9))} className={cn('flex animate-naik flex-col gap-1 rounded-[1.75rem] p-6 transition-colors', pilih.barang[a.kunci] ? 'bg-mint' : 'bg-white')}><div className="flex items-start gap-4"><Gambar nama={gambarAlat(a.kunci)} kecil className="size-20 shrink-0 object-contain" /><div className="min-w-0"><b className="block text-lg leading-snug">{a.nama}</b><p className="pt-1 text-base text-sekunder">{a.guna}</p></div></div><div className="mt-auto flex items-center justify-between gap-3 pt-5 [&_button]:bg-abu"><span className="text-base">{a.garansi_bulan ? `Garansi ${a.garansi_bulan} bulan` : 'Tanpa garansi'}</span><Hitung nama={a.nama} n={pilih.barang[a.kunci] ?? 0} onUbah={(x) => onUbah('barang', a.kunci, x)} /></div></li>)}</ul>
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
  if (lapor) return <Formulir<PesananAlat> tombol="Kirim laporan" onBeres={() => { aturLapor(false); onUbah(); kabari('Laporannya udah dikirim'); }} kirim={(d) => layanan.klaimAlat(bisnis.id, p.id, { alat: d('alat'), masalah: d('masalah') })}>{(salah) => <><IsianPilih label="Alat yang mana?" name="alat" salah={salah.alat}>{p.garansi.map((g) => <option key={g.alat} value={g.alat}>{cariAlat(g.alat)?.nama ?? g.alat}</option>)}</IsianPilih><IsianPanjang label="Rusaknya kayak gimana?" name="masalah" rows={4} maxLength={500} salah={salah.masalah} /><Button type="button" variant="ghost" onClick={() => aturLapor(false)}>Kembali</Button></>}</Formulir>;
  const ke = JALAN_ALAT.findIndex(([k]) => k === p.status);
  return <>
    <ul className="rounded-3xl bg-abu px-5 py-2">{p.baris.map((b) => <li key={b.nama} className="flex justify-between gap-4 border-b-2 border-white py-3 last:border-0"><b>{b.nama}</b><span>{b.jumlah}</span></li>)}</ul>
    {p.status !== 'batal' && <ol className="grid gap-4">{JALAN_ALAT.map(([k, t], n) => { const kapan = p.riwayat.find((r) => r.status === k); return <li key={k} className={cn('flex items-start gap-4', n > ke && 'text-sekunder')}><span className={cn('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', n <= ke ? 'bg-terang text-teks' : 'bg-abu')}>{n <= ke && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span><span><b className="block leading-snug">{t}</b>{kapan && <span className="text-base text-sekunder">{formatPanjang(kapan.waktu)}</span>}</span></li>; })}</ol>}
    {p.resi && <p className="rounded-2xl bg-biru px-5 py-4"><b className="block">{p.kurir}</b>Resi {p.resi}</p>}
    <p><span className="block text-base text-sekunder">Dikirim ke</span>{p.alamat}</p>
    {p.status === 'menunggu' && p.total && <BayarAlat pesanan={p.id} onTagihan={aturTagihan} onBasi={onUbah} />}
    {p.status === 'menunggu' && !p.total && <p className="rounded-2xl bg-krem px-5 py-4">Harga dan ongkirnya lagi disiapin tim.</p>}
    {p.status === 'dikirim' && <Button size="lg" onClick={() => void aksi('terima', 'Sip, udah diterima')}>Udah sampai</Button>}
    {p.status === 'diterima' && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Coba cetak satu nota</b>Kalau hasilnya jelas, tekan tombol ini. Garansinya mulai dihitung hari itu.</p><Button onClick={() => void aksi('tes_cetak', 'Garansinya udah jalan')}>Cetaknya berhasil</Button></div>}
    {p.garansi.length > 0 && <div><b>Garansi</b><ul className="mt-2 grid gap-1">{p.garansi.map((g) => <li key={g.alat} className="flex flex-wrap justify-between gap-x-4"><span>{cariAlat(g.alat)?.nama}</span><span className="text-sekunder">sampai {formatPanjang(g.sampai)}</span></li>)}</ul><Button variant="secondary" className="mt-4" onClick={() => aturLapor(true)}>Lapor rusak</Button></div>}
    {p.klaim.map((k) => <div key={k.id} className="rounded-3xl bg-abu p-5"><p className="flex flex-wrap items-center justify-between gap-2"><b>{cariAlat(k.alat)?.nama}</b><Lencana nada={k.status === 'dicek' ? 'tunggu' : k.status === 'ditolak' ? 'penting' : 'aman'}>{{ dicek: 'Lagi dicek', diperbaiki: 'Diperbaiki', diganti: 'Diganti baru', ditolak: 'Ditolak' }[k.status]}</Lencana></p><p className="pt-1">{k.masalah}</p>{k.jawaban && <p className="pt-2 font-bold">{k.jawaban}</p>}</div>)}
    {/* Khusus versi percobaan: langkah tim BantuUMKM. */}
    {contoh && ['diminta', 'menunggu', 'dibayar', 'disiapkan'].includes(p.status) && !(p.status === 'menunggu' && p.total) && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Masih simulasi</b>Langkah berikutnya nanti dikerjain tim kami.</p><Button variant="putih" onClick={() => { contoh?.majukanAlat(bisnis.id, p.id); onUbah(); }}>Lompat ke langkah berikutnya</Button></div>}
    {['diminta', 'menunggu'].includes(p.status) && <TombolYakin teks="Batalin pesanan" yakin="Yakin? Tekan lagi buat batalin" onYakin={() => aksi('batal', 'Pesanannya dibatalin')} />}
  </>;
}
