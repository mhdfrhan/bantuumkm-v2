'use client';
import { useRef, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { formatPanjang } from '@bantu/data/waktu';
import { Lencana } from '@bantu/ui/components/daftar';
import type { Pengumuman, PesanOtomatis, PosterAdmin, TanyaAdmin, Tulisan } from '@bantu/data/tipe-admin';
import { Bagian, Judul, useBagian } from '@/komponen/alat';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { JawabanAiAdmin } from './jawaban-ai';
import { siapkanGambar } from '@/komponen/gambar';
import { alamatGambar, layanan } from '@/komponen/layanan';
import { useAdmin, usePilihan } from '@/komponen/ruang';

const BAGIAN = [{ kunci: 'situs', nama: 'Tulisan situs' }, { kunci: 'tanya', nama: 'Tanya jawab' }, { kunci: 'poster', nama: 'Poster' }, { kunci: 'pengumuman', nama: 'Pengumuman' }, { kunci: 'pesan', nama: 'Pesan otomatis' }, { kunci: 'ai', nama: 'Jawaban AI' }];
export function HalamanTulisan() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Semua kata yang dilihat orang bisa kamu ganti dari sini.">Tulisan</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'situs' && <Situs />}{kini === 'tanya' && <Tanya />}{kini === 'poster' && <SemuaPoster />}{kini === 'pengumuman' && <SemuaPengumuman />}{kini === 'pesan' && <Pesan />}{kini === 'ai' && <JawabanAiAdmin />}
    </>
  );
}
function Situs() {
  const hari = usePilihan('sistem').find((s) => s.id === 'trial_hari')?.nilai ?? '14';
  const kolom: Kolom<Tulisan>[] = [{ n: 'nilai', label: 'Tulisannya', jenis: 'panjang', maks: 300, bantu: '{hari} diganti lama masa coba. Tanda | buat pindah baris.' }];
  return <KelolaKoleksi koleksi="tulisan" jadwal kosong={{}} kolom={() => kolom} cari={(t) => `${t.nama} ${t.nilai}`} kelompok={(t) => t.halaman} tabel={[{ judul: 'Letaknya', isi: (t) => t.nama, lebar: 'w-1/3' }, { judul: 'Tulisannya sekarang', isi: (t) => t.nilai }]}
    samping={(x) => <section aria-label="Jadinya" className="rounded-3xl bg-mint p-5"><p className="text-base">Jadinya</p><p className="pt-1 text-xl leading-snug font-extrabold">{x.nilai.replaceAll('{hari}', hari).split('|').map((b, n) => <span key={n} className="block">{b.trim()}</span>)}</p><p className="pt-2 text-base tabular-nums">{x.nilai.length} dari {x.maks} huruf</p></section>} />;
}
function Tanya() {
  const halaman = [...new Set(usePilihan('tanya').map((t) => t.halaman))].map((h) => ({ nilai: h, teks: h }));
  const kolom: Kolom<TanyaAdmin>[] = [{ n: 'halaman', label: 'Muncul di', jenis: 'pilih', opsi: halaman, kosong: 'Pilih dulu' }, { n: 'kelompok', label: 'Kelompok', jenis: 'teks', maks: 40 }, { n: 'tanya', label: 'Pertanyaan', jenis: 'teks', maks: 120 }, { n: 'jawab', label: 'Jawaban', jenis: 'panjang', maks: 600 }];
  return <KelolaKoleksi koleksi="tanya" tambah="Tambah pertanyaan" kosong={{ halaman: '', kelompok: '', tanya: '', jawab: '' }} kolom={() => kolom} cari={(t) => `${t.tanya} ${t.jawab}`} kelompok={(t) => (t.kelompok && t.kelompok !== t.halaman ? `${t.halaman}, ${t.kelompok}` : t.halaman)} tabel={[{ judul: 'Pertanyaan', isi: (t) => t.tanya, lebar: 'w-2/5' }, { judul: 'Jawabannya', isi: (t) => <span className="line-clamp-2">{t.jawab}</span> }]} />;
}
const TEMPAT = [{ nilai: 'situs', teks: 'Halaman depan situs' }, { nilai: 'dashboard', teks: 'Dashboard pelanggan' }, { nilai: 'dua', teks: 'Dua-duanya' }];
/** Gambar tampil utuh, sama seperti yang dilihat orang. */
function PilihGambar({ nilai, onUbah, salah }: { nilai: string; onUbah: (id: string) => void; salah?: string }) {
  const { jalankan } = useAdmin();
  const berkas = useRef<HTMLInputElement>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [gagal, aturGagal] = useState('');
  async function unggah(f: File) {
    aturSibuk(true); aturGagal('');
    const jpeg = await siapkanGambar(f);
    const h = jpeg ? await jalankan(() => layanan.unggahPoster(jpeg)) : null;
    aturSibuk(false);
    if (h?.ok) onUbah(h.data.id); else aturGagal(h ? h.galat.isian.gambar ?? h.galat.pesan : 'Gambarnya nggak bisa dibuka. Coba pakai JPG atau PNG.');
  }
  return (
    <div>
      <p className="font-bold">Gambar posternya</p>
      <p className="pt-1 text-base text-sekunder">Paling pas 1080 x 1350. Tulisannya dibikin besar, soalnya di HP tampilnya kecil.</p>
      <button type="button" name="gambar" disabled={sibuk} onClick={() => berkas.current?.click()} className="mt-3 grid min-h-48 w-full place-items-center overflow-hidden rounded-3xl bg-abu p-4 text-sekunder transition-[scale] ease-pegas active:scale-98">{nilai && !sibuk ? <img src={alamatGambar(nilai)} alt="Poster yang dipilih" className="max-h-96 w-auto max-w-full rounded-2xl" /> : <span className="grid justify-items-center gap-1 font-bold"><ImageIcon className="size-7" aria-hidden />{sibuk ? 'Lagi diunggah' : 'Pilih gambar'}</span>}</button>
      <input ref={berkas} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void unggah(f); }} />
      {nilai && !sibuk && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => berkas.current?.click()}>Ganti gambar</Button>}
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{gagal || salah}</p>
    </div>
  );
}
function SemuaPoster() {
  const [kini] = useState(() => new Date().toLocaleDateString('sv'));
  const kolom: Kolom<PosterAdmin>[] = [
    { n: 'gambar', gambar: (x, ubah, salah) => <PilihGambar nilai={x.gambar} onUbah={(gambar) => ubah({ gambar })} salah={salah.gambar} /> },
    { n: 'nama', label: 'Nama poster', jenis: 'teks', maks: 80, bantu: 'Cuma dilihat tim.' },
    { n: 'teks', label: 'Tulisan di gambarnya', jenis: 'panjang', maks: 200, bantu: 'Dibacain ke orang yang nggak bisa lihat gambar.' },
    { n: 'tampil', label: 'Tampil di mana?', jenis: 'pilih', opsi: TEMPAT },
    { n: 'tautan', label: 'Tautan', jenis: 'teks', opsional: true, maks: 500, bantu: 'Kebuka kalau gambarnya ditekan. Kosongin kalau nggak perlu.' },
    { n: 'mulai', label: 'Mulai tampil', jenis: 'tanggal' }, { n: 'selesai', label: 'Sampai', jenis: 'tanggal', bantu: 'Kosongin kalau mau tampil terus sampai kamu matiin.' }, { n: 'nyala', label: 'Tampilin', jenis: 'saklar' },
  ];
  return <KelolaKoleksi koleksi="poster" tambah="Pasang poster" keadaan="Di dashboard poster langsung muncul. Di situs muncul begitu orang mulai menggulir." kosong={{ nama: '', gambar: '', teks: '', tampil: 'dua', tautan: '', mulai: kini, selesai: '', nyala: true }} kolom={() => kolom} cari={(p) => p.nama} baris={(p) => {
    const tampil = p.nyala && p.mulai <= kini && (!p.selesai || p.selesai >= kini);
    return { judul: p.nama, ket: `${TEMPAT.find((t) => t.nilai === p.tampil)?.teks}, ${p.selesai ? `sampai ${formatPanjang(p.selesai)}` : 'sampai dimatiin'}`, depan: <img src={alamatGambar(p.gambar)} alt="" className="h-16 w-13 shrink-0 rounded-xl bg-abu object-cover" />, kanan: <Lencana nada={tampil ? 'aman' : 'biasa'}>{!p.nyala ? 'Mati' : p.mulai > kini ? 'Belum mulai' : tampil ? 'Tampil' : 'Udah lewat'}</Lencana> };
  }} />;
}
function SemuaPengumuman() {
  const kategori = usePilihan('kategori');
  const [kini] = useState(() => new Date().toLocaleDateString('sv'));
  const kolom: Kolom<Pengumuman>[] = [
    { n: 'judul', label: 'Judul', jenis: 'teks', maks: 80 }, { n: 'isi', label: 'Isinya', jenis: 'panjang', maks: 400 }, { n: 'nada', label: 'Seberapa penting?', jenis: 'pilih', opsi: [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'penting', teks: 'Penting' }] },
    { n: 'untuk', label: 'Buat siapa?', jenis: 'banyak', bantu: 'Kosongin kalau buat semua usaha.', opsi: kategori.map((k) => ({ nilai: k.id, teks: k.nama })) }, { n: 'mulai', label: 'Mulai tampil', jenis: 'tanggal' }, { n: 'selesai', label: 'Sampai', jenis: 'tanggal' }, { n: 'nyala', label: 'Tampilin', jenis: 'saklar' },
  ];
  return <KelolaKoleksi koleksi="pengumuman" tambah="Bikin pengumuman" keadaan="Pengumuman muncul di beranda dashboard pelanggan." kosong={{ judul: '', isi: '', nada: 'biasa', untuk: [], mulai: kini, selesai: '', nyala: true }} kolom={() => kolom} cari={(p) => p.judul} tabel={[{ judul: 'Judul', isi: (p) => p.judul }, { judul: 'Tampil', isi: (p) => `${formatPanjang(p.mulai)} sampai ${formatPanjang(p.selesai)}`, lebar: 'w-1/3' }, { judul: 'Keadaan', lebar: 'w-40', isi: (p) => <Lencana nada={p.nyala && p.mulai <= kini && p.selesai >= kini ? 'aman' : 'biasa'}>{!p.nyala ? 'Mati' : p.mulai > kini ? 'Belum mulai' : p.selesai < kini ? 'Udah lewat' : 'Tampil'}</Lencana> }]}
    samping={(x) => (x.judul || x.isi ? <section aria-label="Jadinya" className={`rounded-3xl p-5 ${x.nada === 'penting' ? 'bg-peach' : 'bg-mint'}`}><b className="text-lg">{x.judul}</b><p className="whitespace-pre-wrap">{x.isi}</p></section> : null)} />;
}
function Pesan() {
  const kolom: Kolom<PesanOtomatis>[] = [
    { n: 'lewat', label: 'Dikirim lewat', jenis: 'pilih', opsi: [{ nilai: 'email', teks: 'Email' }, { nilai: 'wa', teks: 'WA' }] }, { n: 'subjek', bila: (x) => x.lewat === 'email', label: 'Judul email', jenis: 'teks', maks: 100 }, { n: 'isi', label: 'Isi pesan', jenis: 'panjang', maks: 800 },
    { n: 'wajib', gambar: (x) => <p className="rounded-2xl bg-abu px-5 py-4">Harus tetap ada: <b>{x.wajib.join(', ')}</b>. Nanti diganti isinya sendiri.</p> }, { n: 'nyala', label: 'Nyala', jenis: 'saklar' },
  ];
  return <><p className="mb-4 rounded-3xl bg-krem px-6 py-4">Email baru kekirim setelah pengirim email dipasang di server. WA nyusul setelah WhatsApp resminya tersambung.</p><KelolaKoleksi koleksi="pesan" kosong={{}} kolom={() => kolom} cari={(p) => p.nama} tabel={[{ judul: 'Pesan', isi: (p) => p.nama, lebar: 'w-1/3' }, { judul: 'Isinya', isi: (p) => <span className="line-clamp-2">{p.isi}</span> }, { judul: 'Lewat', lebar: 'w-32', isi: (p) => <Lencana nada={p.nyala ? 'aman' : 'biasa'}>{p.nyala ? (p.lewat === 'wa' ? 'WA' : 'Email') : 'Mati'}</Lencana> }]} /></>;
}
