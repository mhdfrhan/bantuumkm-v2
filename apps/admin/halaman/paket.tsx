'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { RILIS } from '@bantu/data/admin-tambahan';
import type { FiturPaketAdmin, PaketAdmin, Promo, RilisTambahan } from '@bantu/data/tipe-admin';
import { Bagian, Judul, Saring, useBagian } from '@/komponen/alat';
import { FormKoleksi, Huruf, IsiKolom, KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';
import { PaketKhusus } from './khusus';
import { BAYAR, NADA_RILIS } from './tambahan/bagian';
import { TAMBAHAN_KOSONG, useKolomTambahan } from './tambahan/rincian';
import { SIKLUS } from './usaha/status';

const BAGIAN = [{ kunci: 'paket', nama: 'Paket' }, { kunci: 'isi', nama: 'Isi paket' }, { kunci: 'khusus', nama: 'Modul khusus' }, { kunci: 'tambahan', nama: 'Fitur tambahan' }, { kunci: 'promo', nama: 'Kode promo' }];
const Nggak = () => <Lencana>Nggak dijual</Lencana>;
const angka = (n: number) => n.toLocaleString('id-ID');

export function HalamanPaket() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Ganti harga dan isi paket kapan aja. Yang udah bayar tetap pakai harga lama sampai waktunya habis.">Fitur dan paket</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'paket' && <Paket />}{kini === 'isi' && <IsiPaket />}{kini === 'khusus' && <PaketKhusus />}{kini === 'tambahan' && <Tambahan />}{kini === 'promo' && <KodePromo />}
    </>
  );
}
function Paket() {
  const usaha = usePilihan('usaha');
  const pakai = (id: string) => usaha.filter((u) => u.paket === id && !u.henti).length;
  const kolom: Kolom<PaketAdmin>[] = [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 40 },
    { n: 'harga', gambar: (x, ubah, s) => <fieldset className="grid gap-4"><legend className="pb-3 font-bold">Harga</legend>{SIKLUS.map(({ nilai: n, teks }) => { const satu = Number(x.harga[1]) * Number(n); const h = Number(x.harga[n]); return <Isian key={n} label={teks} name={`harga_${n}`} inputMode="numeric" autoComplete="off" salah={s[`harga_${n}`]} bantu={n !== '1' && satu > h && h > 0 ? `Lebih hemat ${rupiah(satu - h)} dari bayar bulanan.` : undefined} value={x.harga[n] ? rupiah(Number(x.harga[n])) : ''} onChange={(e) => ubah({ harga: { ...x.harga, [n]: angkaSaja(e.target.value).slice(0, 10) } })} />; })}</fieldset> },
    { n: 'cabang', label: 'Jatah cabang', jenis: 'angka' }, { n: 'karyawan', label: 'Jatah karyawan', jenis: 'angka' }, { n: 'dijual', label: 'Dijual', jenis: 'saklar', bantu: 'Kalau mati, yang udah pakai tetap jalan.' },
  ];
  return <KelolaKoleksi koleksi="paket" jadwal tambah="Tambah paket" kosong={{ nama: '', harga: { 1: '', 6: '', 12: '' }, cabang: 1, karyawan: 3, dijual: true }} kolom={() => kolom} cari={(p) => p.nama} baris={(p) => ({ judul: p.nama, ket: `${angka(p.cabang)} cabang, ${angka(p.karyawan)} karyawan. Dipakai ${pakai(p.id)} usaha.`, depan: <Huruf teks={p.nama} mati={!p.dijual} />, kanan: <><b>{rupiah(Number(p.harga[1]))}</b>{p.dijual ? <span className="text-base text-sekunder">per bulan</span> : <Nggak />}</> })}
    samping={(x) => (x.id && pakai(x.id) ? <p className="rounded-2xl bg-krem px-5 py-4">{pakai(x.id)} usaha pakai paket ini. Harga baru mulai kena waktu mereka bayar lagi, tapi jatah cabang dan karyawan langsung berubah.</p> : null)} />;
}
/** Yang dikunci tetap kelihatan di dashboard pelanggan, lengkap sama tombol naik paketnya. */
function IsiPaket() {
  const paket = usePilihan('paket');
  const kolom: Kolom<FiturPaketAdmin>[] = [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 40 }, { n: 'guna', label: 'Buat apa?', jenis: 'teks', maks: 100 },
    { n: 'paket', label: 'Kebuka mulai paket', jenis: 'pilih', kosong: 'Semua paket', opsi: paket.map((p) => ({ nilai: p.id, teks: p.nama })) },
  ];
  const nama = (id: string) => (id ? `Mulai paket ${paket.find((p) => p.id === id)?.nama ?? id}` : 'Semua paket');
  return <><p className="mb-5 rounded-3xl bg-krem px-6 py-4">Kasir, stok, nota, laporan, dan unduh data selalu ada di semua paket, jadi nggak muncul di sini.</p><KelolaKoleksi koleksi="fitur_paket" jadwal kosong={{}} kolom={() => kolom} cari={(f) => `${f.nama} ${f.guna}`} kelompok={(f) => nama(f.paket)} baris={(f) => ({ judul: f.nama, ket: f.guna, depan: <Huruf teks={f.nama} mati={!f.paket} /> })} samping={() => <p className="rounded-2xl bg-krem px-5 py-4">Kalau paketnya dinaikin, usaha di paket bawahnya nggak bisa pakai fitur ini lagi. Catatan lamanya tetap aman.</p>} /></>;
}
function Tambahan() {
  const { boleh } = useAdmin();
  const router = useRouter();
  const dari = useKoleksi('tambahan');
  const pantau = useAmbil('tambahan-pantau', () => layanan.pantauTambahan()).data;
  const kolom = useKolomTambahan();
  const [rilis, aturRilis] = useState<RilisTambahan | 'semua'>('semua');
  const [teks, aturTeks] = useState('');
  const [baru, aturBaru] = useState(false);
  const pakai = (id: string) => new Set([...(pantau?.punya.filter((p) => p.tambahan === id && p.status === 'aktif') ?? []), ...(pantau?.dompet.filter((d) => d.tambahan === id && d.saldo > 0) ?? [])].map((x) => x.usaha_id)).size;
  return (
    <Ambil dari={dari}>{(semua) => {
      const cocok = semua.filter((t) => (rilis === 'semua' || t.rilis === rilis) && `${t.nama} ${t.guna}`.toLowerCase().includes(teks.trim().toLowerCase()));
      return (
        <>
          <Bilah><Cari nilai={teks} onUbah={aturTeks} teks="Cari fitur" />{boleh('paket', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Tambah fitur</Button>}</Bilah>
          <Saring label="Rilis" nilai={rilis} onUbah={aturRilis} opsi={[{ nilai: 'semua', teks: 'Semua' }, ...(Object.keys(RILIS) as RilisTambahan[]).filter((r) => semua.some((t) => t.rilis === r)).map((r) => ({ nilai: r, teks: `${RILIS[r].nama} (${semua.filter((t) => t.rilis === r).length})` }))]} />
          {cocok.length ? <div className="grid gap-5">{BAYAR.map(({ nilai, teks: g }) => { const isi = cocok.filter((t) => t.tagihan === nilai); return isi.length > 0 && <section key={nilai} aria-label={g}><h2 className="px-3 pb-2 text-lg font-extrabold tracking-[-0.02em]">{g}</h2><Daftar>{isi.map((t, n) => <Baris key={t.id} n={Math.min(n, 12)} onTekan={() => router.push(`/paket/${t.id}`)} depan={<Huruf teks={t.nama} mati={t.rilis === 'draf' || t.rilis === 'henti'} />} judul={t.nama} ket={pakai(t.id) ? `${t.guna} Dipakai ${pakai(t.id)} usaha.` : t.guna} kanan={<><b>{rupiah(Number(t.harga))}</b><Lencana nada={NADA_RILIS[t.rilis]}>{RILIS[t.rilis].nama}</Lencana></>} />)}</Daftar></section>; })}</div> : <Keadaan gambar="label" judul="Nggak ketemu">Coba kata lain, atau pilih rilis yang beda.</Keadaan>}
          <Panel buka={baru} onBuka={aturBaru} judul="Fitur tambahan baru">{baru && <FormKoleksi koleksi="tambahan" awal={null} kosong={TAMBAHAN_KOSONG} kolom={kolom} onBeres={() => { aturBaru(false); dari.ulang(); }} />}</Panel>
        </>
      );
    }}</Ambil>
  );
}
function KodePromo() {
  const paket = usePilihan('paket');
  const tagihan = usePilihan('tagihan');
  const [kini] = useState(() => new Date().toLocaleDateString('sv'));
  const pakai = (id: string) => tagihan.filter((t) => t.promo === id && t.status !== 'batal').length;
  const kolom = (baru: boolean): Kolom<Promo>[] => [
    baru ? { n: 'id', gambar: (x, ubah, s) => <Isian label="Kodenya" name="id" autoComplete="off" autoCapitalize="characters" maxLength={20} bantu="Huruf dan angka aja, nggak bisa diganti lagi." value={x.id ?? ''} onChange={(e) => ubah({ id: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} salah={s.id} /> } : { n: 'id', label: 'Kodenya', jenis: 'teks', tetap: true },
    { n: 'nama', label: 'Nama promo', jenis: 'teks', bantu: 'Muncul di tagihannya.', maks: 60 }, { n: 'jenis', label: 'Potongannya', jenis: 'pilih', opsi: [{ nilai: 'persen', teks: 'Persen' }, { nilai: 'rupiah', teks: 'Rupiah' }] },
    { n: 'nilai', gambar: (x, ubah, salah) => <IsiKolom<Promo> k={x.jenis === 'rupiah' ? { n: 'nilai', label: 'Potong berapa rupiah?', jenis: 'uang' } : { n: 'nilai', gambar: (y, u, s) => <Isian label="Potong berapa persen?" name="nilai" inputMode="numeric" value={y.nilai} salah={s.nilai} onChange={(e) => u({ nilai: angkaSaja(e.target.value).slice(0, 3) })} /> }} x={x} ubah={ubah} salah={salah} /> },
    { n: 'paket', label: 'Buat paket', jenis: 'banyak', bantu: 'Kosongin kalau buat semua.', opsi: paket.map((p) => ({ nilai: p.id, teks: p.nama })) }, { n: 'mulai', label: 'Mulai', jenis: 'tanggal' }, { n: 'selesai', label: 'Sampai', jenis: 'tanggal' }, { n: 'jatah', label: 'Bisa dipakai berapa kali?', jenis: 'angka', opsional: true, bantu: 'Kosongin kalau nggak dibatasin.' }, { n: 'nyala', label: 'Nyala', jenis: 'saklar' },
  ];
  return <KelolaKoleksi koleksi="promo" tambah="Bikin kode" keadaan="Bikin kode potongan buat tagihan langganan." kosong={{ id: '', nama: '', jenis: 'persen', nilai: '', paket: [], mulai: kini, selesai: '', jatah: null, nyala: true }} kolom={kolom} cari={(p) => `${p.id} ${p.nama}`} baris={(p) => ({ judul: p.id, ket: `${p.nama}. Dipakai ${pakai(p.id)}${p.jatah ? ` dari ${p.jatah}` : ''} kali.`, kanan: <><b>{p.jenis === 'persen' ? `${p.nilai}%` : rupiah(Number(p.nilai))}</b><Lencana nada={p.nyala && p.selesai >= kini && p.mulai <= kini ? 'aman' : 'biasa'}>{!p.nyala ? 'Mati' : p.mulai > kini ? 'Belum mulai' : p.selesai < kini ? 'Udah lewat' : 'Jalan'}</Lencana></> })} />;
}
