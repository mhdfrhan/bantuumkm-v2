'use client';
import { useState } from 'react';
import { formatPanjang } from '@bantu/data/waktu';
import { Lencana } from '@bantu/ui/components/daftar';
import type { Pengumuman, PesanOtomatis, TanyaAdmin, Tulisan } from '@bantu/data/tipe-admin';
import { Bagian, Judul, useBagian } from '@/komponen/alat';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { usePilihan } from '@/komponen/ruang';

const BAGIAN = [{ kunci: 'situs', nama: 'Tulisan situs' }, { kunci: 'tanya', nama: 'Tanya jawab' }, { kunci: 'pengumuman', nama: 'Pengumuman' }, { kunci: 'pesan', nama: 'Pesan otomatis' }];
export function HalamanTulisan() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Semua kata yang dilihat orang bisa kamu ganti dari sini.">Tulisan</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'situs' && <Situs />}{kini === 'tanya' && <Tanya />}{kini === 'pengumuman' && <SemuaPengumuman />}{kini === 'pesan' && <Pesan />}
    </>
  );
}
function Situs() {
  const hari = usePilihan('sistem').find((s) => s.id === 'trial_hari')?.nilai ?? '14';
  const kolom: Kolom<Tulisan>[] = [{ n: 'nilai', label: 'Tulisannya', jenis: 'panjang', maks: 300, bantu: '{hari} diganti lama masa coba. Tanda | buat pindah baris.' }];
  return <KelolaKoleksi koleksi="tulisan" jadwal kosong={{}} kolom={() => kolom} cari={(t) => `${t.nama} ${t.nilai}`} kelompok={(t) => t.halaman} baris={(t) => ({ judul: t.nama, ket: t.nilai })}
    samping={(x) => <section aria-label="Jadinya" className="rounded-3xl bg-mint p-5"><p className="text-base">Jadinya</p><p className="pt-1 text-xl leading-snug font-extrabold">{x.nilai.replaceAll('{hari}', hari).split('|').map((b, n) => <span key={n} className="block">{b.trim()}</span>)}</p><p className="pt-2 text-base tabular-nums">{x.nilai.length} dari {x.maks} huruf</p></section>} />;
}
function Tanya() {
  const halaman = [...new Set(usePilihan('tanya').map((t) => t.halaman))].map((h) => ({ nilai: h, teks: h }));
  const kolom: Kolom<TanyaAdmin>[] = [{ n: 'halaman', label: 'Muncul di', jenis: 'pilih', opsi: halaman, kosong: 'Pilih dulu' }, { n: 'kelompok', label: 'Kelompok', jenis: 'teks', maks: 40 }, { n: 'tanya', label: 'Pertanyaan', jenis: 'teks', maks: 120 }, { n: 'jawab', label: 'Jawaban', jenis: 'panjang', maks: 600 }];
  return <KelolaKoleksi koleksi="tanya" tambah="Tambah pertanyaan" kosong={{ halaman: '', kelompok: '', tanya: '', jawab: '' }} kolom={() => kolom} cari={(t) => `${t.tanya} ${t.jawab}`} kelompok={(t) => (t.kelompok && t.kelompok !== t.halaman ? `${t.halaman}, ${t.kelompok}` : t.halaman)} baris={(t) => ({ judul: t.tanya, ket: <span className="line-clamp-2">{t.jawab}</span> })} />;
}
function SemuaPengumuman() {
  const kategori = usePilihan('kategori');
  const [kini] = useState(() => new Date().toLocaleDateString('sv'));
  const kolom: Kolom<Pengumuman>[] = [
    { n: 'judul', label: 'Judul', jenis: 'teks', maks: 80 }, { n: 'isi', label: 'Isinya', jenis: 'panjang', maks: 400 }, { n: 'nada', label: 'Seberapa penting?', jenis: 'pilih', opsi: [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'penting', teks: 'Penting' }] },
    { n: 'untuk', label: 'Buat siapa?', jenis: 'banyak', bantu: 'Kosongin kalau buat semua usaha.', opsi: kategori.map((k) => ({ nilai: k.id, teks: k.nama })) }, { n: 'mulai', label: 'Mulai tampil', jenis: 'tanggal' }, { n: 'selesai', label: 'Sampai', jenis: 'tanggal' }, { n: 'nyala', label: 'Tampilin', jenis: 'saklar' },
  ];
  return <KelolaKoleksi koleksi="pengumuman" tambah="Bikin pengumuman" keadaan="Pengumuman muncul di beranda dashboard pelanggan." kosong={{ judul: '', isi: '', nada: 'biasa', untuk: [], mulai: kini, selesai: '', nyala: true }} kolom={() => kolom} cari={(p) => p.judul} baris={(p) => ({ judul: p.judul, ket: `${formatPanjang(p.mulai)} sampai ${formatPanjang(p.selesai)}`, kanan: <Lencana nada={p.nyala && p.mulai <= kini && p.selesai >= kini ? 'aman' : 'biasa'}>{!p.nyala ? 'Mati' : p.mulai > kini ? 'Belum mulai' : p.selesai < kini ? 'Udah lewat' : 'Tampil'}</Lencana> })}
    samping={(x) => (x.judul || x.isi ? <section aria-label="Jadinya" className={`rounded-3xl p-5 ${x.nada === 'penting' ? 'bg-peach' : 'bg-mint'}`}><b className="text-lg">{x.judul}</b><p className="whitespace-pre-wrap">{x.isi}</p></section> : null)} />;
}
function Pesan() {
  const kolom: Kolom<PesanOtomatis>[] = [
    { n: 'lewat', label: 'Dikirim lewat', jenis: 'pilih', opsi: [{ nilai: 'email', teks: 'Email' }, { nilai: 'wa', teks: 'WA' }] }, { n: 'subjek', bila: (x) => x.lewat === 'email', label: 'Judul email', jenis: 'teks', maks: 100 }, { n: 'isi', label: 'Isi pesan', jenis: 'panjang', maks: 800 },
    { n: 'wajib', gambar: (x) => <p className="rounded-2xl bg-abu px-5 py-4">Harus tetap ada: <b>{x.wajib.join(', ')}</b>. Nanti diganti isinya sendiri.</p> }, { n: 'nyala', label: 'Nyala', jenis: 'saklar' },
  ];
  return <><p className="mb-4 rounded-3xl bg-krem px-6 py-4">Email baru kekirim setelah pengirim email dipasang di server. WA nyusul setelah WhatsApp resminya tersambung.</p><KelolaKoleksi koleksi="pesan" kosong={{}} kolom={() => kolom} cari={(p) => p.nama} baris={(p) => ({ judul: p.nama, ket: <span className="line-clamp-2">{p.isi}</span>, kanan: <Lencana nada={p.nyala ? 'aman' : 'biasa'}>{p.nyala ? (p.lewat === 'wa' ? 'WA' : 'Email') : 'Mati'}</Lencana> })} /></>;
}
