'use client';
import { useState } from 'react';
import { CopyIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { kapan } from '@bantu/data/waktu';
import { Lencana } from '@bantu/ui/components/daftar';
import { IZIN_ADMIN, MENU_ADMIN, NAMA_HAK_ADMIN, pilihanHakAdmin, UTAMA } from '@bantu/data/admin-izin';
import type { Anggota, HakAdmin, PeranTim } from '@bantu/data/tipe-admin';
import { Bagian, Judul, Saklar, useBagian } from '@/komponen/alat';
import { Huruf, KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { useAdmin, usePilihan } from '@/komponen/ruang';

const BAGIAN = [{ kunci: 'orang', nama: 'Orangnya' }, { kunci: 'peran', nama: 'Peran' }];
export function HalamanTim() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Siapa aja yang bisa masuk ke admin dan bisa ngapain.">Tim</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'orang' ? <Orang /> : <Peran />}
    </>
  );
}
function Orang() {
  const { sesi } = useAdmin();
  const peran = usePilihan('peran');
  const kolom: Kolom<Anggota>[] = [{ n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 }, { n: 'email', label: 'Email', jenis: 'teks', maks: 120 }, { n: 'peran', label: 'Peran', jenis: 'pilih', kosong: 'Pilih dulu', opsi: peran.map((p) => ({ nilai: p.id, teks: p.nama })) }, { n: 'aktif', label: 'Bisa masuk', jenis: 'saklar' }];
  return <KelolaKoleksi koleksi="anggota" tambah="Tambah orang" kosong={{ nama: '', email: '', peran: '', aktif: true }} kolom={() => kolom} cari={(a) => `${a.nama} ${a.email}`} baris={(a) => ({ judul: a.id === sesi.anggota.id ? `${a.nama} (kamu)` : a.nama, ket: a.terakhir ? `${a.email}. Terakhir masuk ${kapan(a.terakhir)}.` : `${a.email}. Belum pernah masuk.`, depan: <Huruf teks={a.nama} mati={!a.aktif} />, kanan: a.aktif ? <b>{peran.find((p) => p.id === a.peran)?.nama}</b> : <Lencana>Nggak aktif</Lencana> })}
    samping={(x) => (x.id ? x.id !== sesi.anggota.id && x.aktif && <Undangan key={x.id} orang={x} /> : <p className="rounded-2xl bg-abu px-5 py-4 text-base">Habis disimpan, buka lagi namanya buat bikin tautan undangan.</p>)} />;
}
/** Tautannya cuma tampil sekali di sini, terus dikirim sendiri ke orangnya. Bikin baru berarti yang lama mati. */
function Undangan({ orang }: { orang: Anggota }) {
  const { boleh, jalankan } = useAdmin();
  const [tautan, aturTautan] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!boleh('tim', 'ubah')) return null;
  const bikin = async () => { aturSibuk(true); aturGalat(null); const h = await jalankan(() => layanan.undang(orang.id)); aturSibuk(false); if (h.ok) aturTautan(`${location.origin}/undangan#${h.data.kode}`); else aturGalat(h.galat.pesan); };
  const salin = () => void navigator.clipboard.writeText(tautan).then(() => kabari('Tautannya udah disalin'), () => ingatkan('Belum bisa disalin. Pilih tulisannya, terus salin manual.'));
  return (
    <section aria-label="Tautan undangan" className="grid gap-4 rounded-3xl bg-abu p-5">
      <p><b className="block">{orang.terakhir ? 'Lupa sandi atau HP-nya hilang?' : 'Undang dia masuk'}</b><span className="text-base text-sekunder">{orang.terakhir ? 'Bikin tautan baru. Dia ngulang kata sandi dan autentikatornya, dan yang lama langsung mati.' : 'Bikin tautannya, terus kirim langsung ke orangnya. Berlaku tiga hari, sekali pakai.'}</span></p>
      {tautan ? <><Isian label="Tautan buat dia" readOnly value={tautan} onFocus={(e) => e.target.select()} bantu="Cuma tampil sekarang. Jangan taruh di grup." /><Button type="button" onClick={salin}><CopyIcon />Salin tautan</Button></> : <Button type="button" variant="secondary" disabled={sibuk} onClick={bikin}>{sibuk ? 'Lagi dibikin' : 'Bikin tautan'}</Button>}
      <GalatUmum pesan={galat} />
    </section>
  );
}
function Peran() {
  const orang = usePilihan('anggota');
  const kolom: Kolom<PeranTim>[] = [
    { n: 'nama', label: 'Nama peran', jenis: 'teks', maks: 40 }, { n: 'keterangan', label: 'Tugasnya', jenis: 'teks', opsional: true, maks: 120 },
    { n: 'hak', gambar: (x, ubah, s) => <fieldset disabled={x.id === UTAMA}><legend className="font-bold">Bisa buka apa aja?</legend><div className="grid gap-2 pt-3">{MENU_ADMIN.map((m) => <label key={m.kunci} className="grid items-center gap-x-4 gap-y-2 rounded-2xl bg-abu p-3 pl-5 sm:grid-cols-[minmax(0,1fr)_11rem]"><span className="leading-snug"><b className="block">{m.nama}</b><span className="text-base text-sekunder">{m.guna}</span></span><select value={x.hak[m.kunci] ?? ''} onChange={(e) => { const hak = { ...x.hak }; if (e.target.value) hak[m.kunci] = e.target.value as HakAdmin; else delete hak[m.kunci]; ubah({ hak }); }} className="min-h-12 w-full rounded-xl bg-white px-3 font-bold"><option value="">Nggak bisa</option>{pilihanHakAdmin(m.kunci).map((h) => <option key={h} value={h}>{NAMA_HAK_ADMIN[h]}</option>)}</select></label>)}</div><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{s.hak}</p></fieldset> },
    { n: 'khusus', gambar: (x, ubah) => <fieldset disabled={x.id === UTAMA} className="grid gap-2"><legend className="pb-3 font-bold">Izin khusus</legend>{IZIN_ADMIN.map((i) => <Saklar key={i.kunci} nama={i.nama} ket={i.ket} disabled={x.id === UTAMA} nyala={x.khusus.includes(i.kunci)} onUbah={(ya) => ubah({ khusus: ya ? [...x.khusus, i.kunci] : x.khusus.filter((y) => y !== i.kunci) })} />)}</fieldset> },
  ];
  return <KelolaKoleksi koleksi="peran" tambah="Bikin peran" kosong={{ nama: '', keterangan: '', hak: {}, khusus: [] }} kolom={() => kolom} cari={(p) => p.nama} baris={(p) => ({ judul: p.nama, ket: p.keterangan, depan: <Huruf teks={p.nama} />, kanan: <span className="text-base text-sekunder">{orang.filter((a) => a.peran === p.id).length} orang</span> })}
    samping={(x) => (x.id === UTAMA ? <p className="rounded-2xl bg-krem px-5 py-4">Admin Utama selalu bisa semuanya, jadi nggak bisa diubah.</p> : null)} />;
}
