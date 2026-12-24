'use client';
import { useState } from 'react';
import Link from 'next/link';
import { kapan } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang } from '@bantu/ui/components/isian';
import type { Insiden } from '@bantu/data/tipe-admin';
import { Judul } from '@/komponen/alat';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { useAdmin, usePilihan } from '@/komponen/ruang';

const TINGKAT = [{ nilai: 'ringan', teks: 'Ringan' }, { nilai: 'sedang', teks: 'Sedang' }, { nilai: 'berat', teks: 'Berat' }];
const STATUS = { dicek: ['Lagi dicek', 'penting'], diperbaiki: ['Lagi diperbaiki', 'tunggu'], selesai: ['Selesai', 'aman'] } as const;
/** Yang harus diukur menurut rencana operasi. Batasnya diatur di Pengaturan sistem. */
const PANTAU: [nama: string, ket: string, batas?: string][] = [
  ['Kecepatan server', 'Waktu jawab yang dirasain 95 dari 100 permintaan', 'alarm_lambat'], ['Galat server', 'Permintaan yang gagal dari sisi server'], ['Antrean pesan', 'Umur pesan yang paling lama nunggu', 'alarm_antrean'],
  ['Kirim ulang yang gagal', 'Pesan dan data yang udah dicoba berkali-kali'], ['Cadangan data', 'Umur cadangan terakhir', 'alarm_cadangan'], ['Uji pulih', 'Dicoba tiap bulan di tempat terpisah', 'alarm_pulih'],
  ['Selisih kas', 'Nota dan uang yang jumlahnya beda'], ['Akses lintas usaha', 'Percobaan buka data usaha lain. Langsung jadi alarm'],
];

export function HalamanKesehatan() {
  const { boleh } = useAdmin();
  const luar = usePilihan('sambungan');
  const setelan = usePilihan('sistem');
  return (
    <>
      <Judul ket="Keadaan sistem dan catatan gangguan.">Kesehatan</Judul>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section aria-labelledby="layanan"><h2 id="layanan" className="px-3 pb-2 text-lg font-extrabold">Yang dipantau</h2>
          <Daftar>{PANTAU.map(([nama, ket, batas], n) => { const b = setelan.find((x) => x.id === batas); return <Baris key={nama} n={n} judul={nama} ket={`${ket}.${b ? ` Paling lama ${Number(b.nilai).toLocaleString('id-ID')} ${b.akhiran}.` : ''}`} kanan={<Lencana>Belum tersambung</Lencana>} />; })}{luar.map((s, n) => <Baris key={s.id} n={Math.min(n + PANTAU.length, 12)} judul={s.nama} kanan={<Lencana>{s.status === 'mati' ? 'Mati' : 'Belum dipantau'}</Lencana>} />)}</Daftar>
          <p className="px-3 pt-3 text-base text-sekunder">Belum ada yang bisa diukur sampai servernya jalan, jadi kami nggak nampilin angka karangan.</p>
          {boleh('sistem') && <div className="flex flex-wrap gap-3 pt-3"><Button asChild variant="secondary"><Link href="/sistem">Atur batasnya</Link></Button><Button asChild variant="secondary"><Link href="/sistem?bagian=sambungan">Atur sambungan luar</Link></Button></div>}
        </section>
        <section aria-labelledby="gangguan"><h2 id="gangguan" className="px-3 pb-2 text-lg font-extrabold">Gangguan</h2><Gangguan /></section>
      </div>
    </>
  );
}
function Gangguan() {
  const [kini] = useState(() => new Date().toISOString());
  const kolom = (baru: boolean): Kolom<Insiden>[] => [
    { n: 'judul', label: 'Apa yang terjadi?', jenis: 'teks' }, { n: 'tingkat', label: 'Separah apa?', jenis: 'pilih', opsi: TINGKAT }, ...(baru ? [] : [{ n: 'status', label: 'Status', jenis: 'pilih' as const, opsi: Object.entries(STATUS).map(([nilai, [teks]]) => ({ nilai, teks })) }]),
    { n: 'kabar', gambar: (x, ubah) => <Kabar x={x} ubah={ubah} /> },
  ];
  return <KelolaKoleksi koleksi="insiden" tambah="Catat gangguan" keadaan="Semoga tetap kosong." kosong={{ judul: '', tingkat: 'ringan', status: 'dicek', mulai: kini, selesai: null, kabar: [] }} kolom={kolom} cari={(i) => i.judul} baris={(i) => ({ judul: i.judul, ket: `Mulai ${kapan(i.mulai)}`, kanan: <Lencana nada={STATUS[i.status][1]}>{STATUS[i.status][0]}</Lencana> })} />;
}
/** Kabar lama tidak bisa diubah, yang baru ditaruh paling akhir. */
function Kabar({ x, ubah }: { x: Insiden; ubah: (p: Partial<Insiden>) => void }) {
  const lama = x.kabar.filter((k) => k.waktu);
  return <div className="grid gap-4">{lama.length > 0 && <ol className="grid gap-2" aria-label="Kabar sebelumnya">{lama.map((k, n) => <li key={n} className="rounded-2xl bg-abu px-5 py-3.5">{k.isi}<span className="block text-base text-sekunder">{k.oleh}, {kapan(k.waktu)}</span></li>)}</ol>}<IsianPanjang label="Kabar terbaru" opsional maxLength={500} value={x.kabar.find((k) => !k.waktu)?.isi ?? ''} onChange={(e) => ubah({ kabar: e.target.value ? [...lama, { waktu: '', oleh: '', isi: e.target.value }] : lama })} /></div>;
}
