'use client';
import { useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { kapan } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { LANGKAH_TETAP } from '@bantu/data/admin-periksa';
import { peta } from '@bantu/data/peta';
import type { JenisAdmin, ModulAdmin, Pengajuan, PolaAdmin } from '@bantu/data/tipe-admin';
import { Bagian, DaftarUrut, Judul, KolomKecil, useBagian } from '@/komponen/alat';
import { FormKoleksi, Huruf, KelolaKoleksi, PilihBanyak, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';

const GUDANG = [{ nilai: 'stok_di_tempat', teks: 'Punya stok' }, { nilai: 'tanpa_stok', teks: 'Nggak pakai stok' }];
const KOSONG: Partial<JenisAdmin> = { nama: '', kategori: 'retail', pola: 'retail', tahap: 'P1', gudang: 'stok_di_tempat', khas: '', harga_per: '', modul_tambahan: [], modul_opsional: [], kata_kunci: [], perhatian: null, kemampuan: ['online', 'customers', 'staff', 'reports', 'receipt', 'support'], disarankan: [], tampil: true };
const useDipakai = () => {
  const { boleh } = useAdmin();
  const usaha = useAmbil('dipakai', () => layanan.semua('profil')).data ?? [];
  const jenis = usePilihan('jenis');
  return { tahu: boleh('usaha'), jenis: (id: string) => usaha.filter((u) => u.jenis === id).length, pola: (id: string) => ({ jenis: jenis.filter((j) => j.pola === id).length, usaha: usaha.filter((u) => jenis.find((j) => j.id === u.jenis)?.pola === id).length }) };
};

export function HalamanJenis() {
  const baru = usePilihan('pengajuan').filter((p) => p.status === 'baru').length;
  const semua = [{ kunci: 'jenis', nama: 'Jenis usaha' }, { kunci: 'kerja', nama: 'Cara kerja' }, { kunci: 'fitur', nama: 'Menu dan fitur' }, { kunci: 'kelompok', nama: 'Kelompok' }, { kunci: 'pengajuan', nama: 'Pengajuan', jumlah: baru }];
  const kini = useBagian(semua);
  return (
    <>
      <Judul ket="Tambah jenis usaha, ganti menunya, atau ubah urutan kerjanya tanpa coding.">Jenis usaha</Judul>
      <Bagian semua={semua} kini={kini} />
      {kini === 'jenis' && <SemuaJenis />}{kini === 'kerja' && <CaraKerja />}{kini === 'fitur' && <SemuaFitur />}{kini === 'kelompok' && <Kelompok />}{kini === 'pengajuan' && <SemuaPengajuan />}
    </>
  );
}

function useKolomJenis(): Kolom<JenisAdmin>[] {
  const kategori = usePilihan('kategori');
  const pola = usePilihan('pola');
  const modul = usePilihan('modul').filter((m) => !peta.modul_inti.includes(m.id));
  const tambahan = usePilihan('tambahan');
  const opsiModul = modul.map((m) => ({ nilai: m.id, teks: m.nama }));
  return [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 },
    { n: 'kategori', label: 'Kelompok', jenis: 'pilih', opsi: kategori.map((k) => ({ nilai: k.id, teks: k.nama })) },
    { n: 'pola', label: 'Cara kerja', jenis: 'pilih', opsi: pola.map((p) => ({ nilai: p.id, teks: p.nama })), bantu: 'Nentuin menu utama dan urutan kerjanya.' },
    { n: 'modul_tambahan', gambar: (x, ubah, s) => <PilihBanyak label="Fitur yang langsung nyala" opsi={opsiModul} nilai={x.modul_tambahan} salah={s.modul_tambahan} onUbah={(n) => ubah({ modul_tambahan: n, modul_opsional: x.modul_opsional.filter((m) => !n.includes(m)) })} /> },
    { n: 'modul_opsional', gambar: (x, ubah) => <PilihBanyak label="Fitur yang bisa dinyalain sendiri" bantu="Mati dulu. Pemiliknya yang milih." opsi={opsiModul.filter((o) => !x.modul_tambahan.includes(o.nilai))} nilai={x.modul_opsional} onUbah={(n) => ubah({ modul_opsional: n })} /> },
    { n: 'harga_per', label: 'Dijual per', jenis: 'teks', bantu: 'Misalnya: pcs, kg, meter' }, { n: 'gudang', label: 'Stok', jenis: 'pilih', opsi: GUDANG },
    { n: 'kata_kunci', label: 'Kata yang sering dipakai orang', jenis: 'kata', bantu: 'Supaya ketemu waktu daftar. Tekan Enter tiap selesai satu.' },
    { n: 'khas', label: 'Yang khas dari usaha ini', jenis: 'panjang', opsional: true }, { n: 'disarankan', label: 'Fitur tambahan yang ditawarin', jenis: 'banyak', bantu: 'Paling banyak tiga.', opsi: tambahan.map((t) => ({ nilai: t.id, teks: t.nama })) },
    { n: 'tampil', label: 'Tampil waktu daftar', jenis: 'saklar', bantu: 'Kalau mati, yang udah pakai tetap jalan.' },
  ];
}
function SemuaJenis() {
  const kolom = useKolomJenis();
  const kategori = usePilihan('kategori');
  const dipakai = useDipakai();
  return <KelolaKoleksi koleksi="jenis" tambah="Tambah jenis usaha" kosong={KOSONG} kolom={() => kolom} cari={(j) => `${j.nama} ${j.kata_kunci.join(' ')}`} kelompok={(j) => kategori.find((k) => k.id === j.kategori)?.nama ?? 'Lainnya'}
    baris={(j) => { const n = dipakai.jenis(j.id); return { judul: j.nama, ket: !dipakai.tahu ? j.khas : n ? `Dipakai ${n} usaha` : 'Belum ada yang pakai', kanan: j.tampil ? undefined : <Lencana>Disembunyiin</Lencana>, depan: <Huruf teks={j.nama} mati={!j.tampil} /> }; }}
    samping={(x) => <Pratinjau pola={x.pola} tambahan={x.modul_tambahan ?? []} />} />;
}

/** Yang bakal dilihat pedagang, dihitung dari isian yang belum disimpan. */
function Pratinjau({ pola: id, tambahan, langsung }: { pola: string; tambahan: string[]; langsung?: PolaAdmin }) {
  const semuaPola = usePilihan('pola');
  const modul = usePilihan('modul');
  const pola = langsung ?? semuaPola.find((p) => p.id === id);
  if (!pola || !modul.length) return null;
  const aktif = new Set([...peta.modul_inti, ...pola.modul, ...tambahan]);
  for (const k of aktif) modul.find((m) => m.id === k)?.butuh.forEach((b) => aktif.add(b));
  const nyala = (k: string) => aktif.has(k) && modul.find((m) => m.id === k)?.nyala;
  const menu = ['Beranda', ...pola.menu_utama.filter((m) => nyala(m.modul)).map((m) => m.label)];
  const lain = modul.filter((m) => m.halaman && nyala(m.id) && m.id !== 'ringkasan' && !pola.menu_utama.some((x) => x.modul === m.id)).map((m) => m.nama);
  return (
    <section aria-label="Jadinya kayak gini" className="rounded-3xl bg-mint p-5">
      <h3 className="font-extrabold">Jadinya kayak gini</h3>
      <div className="mt-3 rounded-[1.75rem] bg-white p-4">
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-base" aria-label="Urutan kerja">{pola.alur.map((a, n) => <li key={n} className="flex items-center gap-1">{n > 0 && <ChevronRightIcon className="size-4 text-sekunder" aria-hidden />}<span className="font-bold">{a || 'Belum diisi'}</span></li>)}</ol>
        <div className="mt-4 flex gap-1 rounded-2xl bg-abu p-1.5" aria-label="Menu utama">{menu.slice(0, 5).map((m, n) => <span key={n} className="grid min-h-12 min-w-0 flex-1 place-items-center rounded-xl px-1 text-center text-[0.8125rem] leading-tight font-bold first:bg-hijau first:text-white">{m}</span>)}</div>
      </div>
      <p className="pt-3 text-base">Menu lainnya: {lain.join(', ')}.</p>
    </section>
  );
}

function CaraKerja() {
  const modul = usePilihan('modul');
  const dipakai = useDipakai();
  const halaman = modul.filter((m) => m.halaman);
  const opsiModul = modul.filter((m) => !peta.modul_inti.includes(m.id)).map((m) => ({ nilai: m.id, teks: m.nama }));
  const kolom: Kolom<PolaAdmin>[] = [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 },
    { n: 'alur', gambar: (x, ubah, s) => <DaftarUrut judul="Urutan kerja" bantu="Yang ada gemboknya dipakai sistem buat ngatur stok dan uang, jadi tetap di urutannya. Langkahmu sendiri bebas ditaruh di antaranya." isi={x.alur} atur={(alur) => ubah({ alur })} baru={() => ''} tambah="Tambah langkah" salah={s.alur} terkunci={(a) => LANGKAH_TETAP.has(a)}>{(a, ganti, n) => <input aria-label={`Langkah ${n + 1}`} value={a} readOnly={LANGKAH_TETAP.has(a) && !baruDiketik(x, a)} maxLength={30} placeholder="Nama langkah" onChange={(e) => ganti(e.target.value)} className={KolomKecil} />}</DaftarUrut> },
    { n: 'menu_utama', gambar: (x, ubah, s) => <DaftarUrut<PolaAdmin['menu_utama'][number]> judul="Menu utama" bantu="Tiga pertama muncul di bagian bawah layar HP." isi={x.menu_utama} atur={(menu_utama) => ubah({ menu_utama })} baru={() => ({ label: '', modul: halaman[0]?.id ?? 'kasir' })} lebar tambah="Tambah menu" salah={s.menu_utama} maks={8}>{(m, ganti, n) => <><input aria-label={`Nama menu ${n + 1}`} value={m.label} maxLength={24} placeholder="Nama menu" onChange={(e) => ganti({ ...m, label: e.target.value })} className={KolomKecil} /><select aria-label={`Halaman menu ${n + 1}`} value={m.modul} onChange={(e) => ganti({ label: m.label, modul: e.target.value })} className={KolomKecil}>{halaman.map((h) => <option key={h.id} value={h.id}>Buka {h.nama}</option>)}</select>{x.papan === m.modul && <select aria-label={`Isi menu ${n + 1}`} value={m.tahap?.join('|') ?? ''} onChange={(e) => { const { tahap: _t, ...sisa } = m; ganti(e.target.value ? { ...sisa, tahap: e.target.value.split('|') } : sisa); }} className={KolomKecil}><option value="">Semua langkah</option>{m.tahap && m.tahap.length > 1 && <option value={m.tahap.join('|')}>{m.tahap.join(', ')}</option>}{x.alur.filter(Boolean).map((a) => <option key={a} value={a}>Cuma {a}</option>)}</select>}</>}</DaftarUrut> },
    { n: 'modul', label: 'Fitur bawaan', jenis: 'banyak', opsi: opsiModul },
    { n: 'tanya', gambar: (x, ubah, s) => <DaftarUrut judul="Pertanyaan waktu daftar" bantu="Kalau dijawab iya, fiturnya langsung nyala." isi={x.tanya} atur={(tanya) => ubah({ tanya })} baru={() => ({ modul: opsiModul[0]?.nilai ?? '', teks: '' })} lebar tambah="Tambah pertanyaan" salah={s.tanya} maks={5}>{(t, ganti, n) => <><input aria-label={`Pertanyaan ${n + 1}`} value={t.teks} maxLength={60} placeholder="Misalnya: Jual pakai timbangan?" onChange={(e) => ganti({ ...t, teks: e.target.value })} className={KolomKecil} /><select aria-label={`Fitur pertanyaan ${n + 1}`} value={t.modul} onChange={(e) => ganti({ ...t, modul: e.target.value })} className={KolomKecil}>{opsiModul.map((o) => <option key={o.nilai} value={o.nilai}>Nyalain {o.teks}</option>)}</select></>}</DaftarUrut> },
    { n: 'jabatan', gambar: (x, ubah, s) => <DaftarUrut judul="Pilihan jabatan" isi={x.jabatan} atur={(jabatan) => ubah({ jabatan })} baru={() => ({ nama: '', peran: 'kasir' as const })} lebar tambah="Tambah jabatan" salah={s.jabatan}>{(j, ganti, n) => <><input aria-label={`Jabatan ${n + 1}`} value={j.nama} maxLength={40} placeholder="Nama jabatan" onChange={(e) => ganti({ ...j, nama: e.target.value })} className={KolomKecil} /><select aria-label={`Akses jabatan ${n + 1}`} value={j.peran} onChange={(e) => ganti({ ...j, peran: e.target.value as typeof j.peran })} className={KolomKecil}>{peta.peran.filter((p) => p.kunci !== 'pemilik').map((p) => <option key={p.kunci} value={p.kunci}>Akses {p.nama}</option>)}</select></>}</DaftarUrut> },
  ];
  return <KelolaKoleksi koleksi="pola" kosong={{}} kolom={() => kolom} cari={(p) => p.nama} keadaan="" baris={(p) => { const d = dipakai.pola(p.id); return { judul: p.nama, ket: p.alur.join(', '), kanan: <span className="text-base text-sekunder">{d.jenis} jenis{d.usaha ? `, ${d.usaha} usaha` : ''}</span>, depan: <Huruf teks={p.nama} /> }; }} samping={(x) => <Pratinjau pola={x.id} tambahan={[]} langsung={x} />} />;
}
/** Langkah baru yang kebetulan sedang diketik sama dengan nama terkunci masih boleh diterusin. */
const baruDiketik = (x: PolaAdmin, a: string) => !peta.pola.find((p) => p.kunci === x.id)?.alur.includes(a);

function SemuaFitur() {
  const usaha = useAmbil('dipakai', () => layanan.semua('profil')).data ?? [];
  const modul = usePilihan('modul');
  const kolom = (baru: boolean): Kolom<ModulAdmin>[] => [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 40 }, { n: 'guna', label: 'Buat apa?', jenis: 'teks', maks: 120 },
    { n: 'nyala', label: 'Nyala di sistem', jenis: 'saklar', bantu: 'Kalau mati, fitur ini hilang dari semua usaha. Datanya tetap aman.' },
    { n: 'hanya', bila: (x) => x.nyala && usaha.length > 0, gambar: (x, ubah) => <PilihBanyak label="Coba di usaha tertentu dulu" bantu={x.hanya.length ? `Sekarang cuma buat ${x.hanya.length} usaha.` : 'Kosongin kalau buat semua usaha.'} opsi={usaha.map((u) => ({ nilai: u.id, teks: u.nama }))} nilai={x.hanya} onUbah={(hanya) => ubah({ hanya })} /> },
    { n: 'isian', bila: (x) => baru || !!x.isian, gambar: (x, ubah, s) => { const i = x.isian ?? { label: '', contoh: '', jenis: 'teks' as const, di: ['kasir' as const] }; const ganti = (p: Partial<typeof i>) => ubah({ isian: { ...i, ...p } }); return <div className="grid gap-5 rounded-3xl bg-abu p-5"><p><b>Kolom isian</b><span className="block text-base text-sekunder">Muncul waktu kasir atau petugas nyatat.</span></p><Isian label="Nama kolom" name="label" value={i.label} maxLength={40} onChange={(e) => ganti({ label: e.target.value })} salah={s.label} /><Isian label="Contoh isi" opsional value={i.contoh} maxLength={60} onChange={(e) => ganti({ contoh: e.target.value })} /><PilihBanyak label="Isinya" opsi={[{ nilai: 'teks', teks: 'Tulisan' }, { nilai: 'angka', teks: 'Angka' }, { nilai: 'uang', teks: 'Uang' }, { nilai: 'tanggal', teks: 'Tanggal' }]} nilai={[i.jenis]} onUbah={(n) => { const j = n.at(-1); if (j) ganti({ jenis: j as typeof i.jenis }); }} /><PilihBanyak label="Muncul di" opsi={[{ nilai: 'kasir', teks: 'Kasir' }, { nilai: 'papan', teks: 'Pesanan dan kerjaan' }]} nilai={i.di} onUbah={(n) => ganti({ di: n as typeof i.di })} salah={s.di} /></div>; } },
    { n: 'butuh', bila: (x) => x.butuh?.length > 0, gambar: (x) => <p className="rounded-2xl bg-abu px-5 py-4">Butuh {x.butuh.map((b) => modul.find((m) => m.id === b)?.nama ?? b).join(' dan ')}. Kalau dinyalain, itu ikut nyala.</p> },
  ];
  return <KelolaKoleksi koleksi="modul" tambah="Bikin kolom isian" judulBaru="Bikin kolom isian" kosong={{ nama: '', guna: '', nyala: true, hanya: [], isian: { label: '', contoh: '', jenis: 'teks', di: ['kasir'] }, butuh: [] }} kolom={kolom} cari={(m) => `${m.nama} ${m.guna}`} kelompok={(m) => (m.buatan ? 'Buatan tim' : m.kelompok)}
    baris={(m) => ({ judul: m.nama, ket: m.guna, depan: <Huruf teks={m.nama} mati={!m.nyala} />, kanan: !m.nyala ? <Lencana nada="penting">Mati</Lencana> : m.hanya.length ? <Lencana nada="tunggu">{m.hanya.length} usaha</Lencana> : undefined })} />;
}
function Kelompok() {
  const jenis = usePilihan('jenis');
  return <KelolaKoleksi koleksi="kategori" tambah="Tambah kelompok" kosong={{ nama: '', keterangan: '', tampil: true }} cari={(k) => k.nama} kolom={() => [{ n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 }, { n: 'keterangan', label: 'Penjelasan singkat', jenis: 'teks', maks: 100 }, { n: 'tampil', label: 'Tampil waktu daftar', jenis: 'saklar' }]} baris={(k) => ({ judul: k.nama, ket: k.keterangan, depan: <Huruf teks={k.nama} mati={!k.tampil} />, kanan: <span className="text-base text-sekunder">{jenis.filter((j) => j.kategori === k.id).length} jenis</span> })} />;
}
function SemuaPengajuan() {
  const { boleh, jalankan, beres } = useAdmin();
  const dari = useKoleksi('pengajuan');
  const jenis = usePilihan('jenis');
  const kolom = useKolomJenis();
  const [bikin, aturBikin] = useState<Pengajuan | null>(null);
  const tandai = async (p: Pengajuan, status: Pengajuan['status']) => { const h = await jalankan(() => layanan.simpan('pengajuan', p.id, { status })); if (h.ok) { dari.ulang(); if (status === 'ditolak') beres('Pengajuannya ditutup', h.data.catatan, dari.ulang); } };
  const mirip = jenis.find((j) => j.id === bikin?.sementara);
  return (
    <Ambil dari={dari}>{(isi) => isi.length ? <>
      <Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.nama_usaha} ket={`${kapan(p.waktu)}. Sementara pakai ${jenis.find((j) => j.id === p.sementara)?.nama ?? 'yang paling mirip'}.`} kanan={<Lencana nada={p.status === 'baru' ? 'tunggu' : p.status === 'dibuat' ? 'aman' : 'biasa'}>{{ baru: 'Baru', dibuat: 'Udah dibikin', ditolak: 'Ditutup' }[p.status]}</Lencana>} bawah={<><p className="rounded-2xl bg-abu px-5 py-4">{p.cerita}</p>{p.status === 'baru' && boleh('jenis', 'ubah') && <div className="flex flex-wrap gap-2 pt-3"><Button size="sm" onClick={() => aturBikin(p)}>Bikinin jenis usahanya</Button><Button size="sm" variant="ghost" onClick={() => tandai(p, 'ditolak')}>Cukup pakai yang mirip</Button></div>}</>} />)}</Daftar>
      <Panel buka={!!bikin} onBuka={() => aturBikin(null)} judul="Jenis usaha baru" ket={mirip ? `Isinya udah disalin dari ${mirip.nama}. Tinggal disesuaiin.` : undefined}>{bikin && jenis.length > 0 && <FormKoleksi key={bikin.id} koleksi="jenis" awal={null} kosong={{ ...KOSONG, ...mirip, id: undefined, nama: '', kata_kunci: [], tampil: true }} kolom={kolom} samping={(x) => <Pratinjau pola={x.pola} tambahan={x.modul_tambahan} />} onBeres={() => { void tandai(bikin, 'dibuat'); aturBikin(null); }} />}</Panel>
    </> : <Keadaan gambar="label" judul="Belum ada pengajuan">Kalau ada yang minta jenis usaha baru, munculnya di sini.</Keadaan>}</Ambil>
  );
}
