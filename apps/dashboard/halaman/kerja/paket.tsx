'use client';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang, berpaket, tertahan } from '@bantu/data/alur';
import { hariIni } from '@bantu/data/batch';
import { jatahKelas, paketHangus, SAMPAI, sisaPaket } from '@bantu/data/kelas';
import type { Kerjaan } from '@bantu/data/tipe';
import { Bilah, Cari, formatPanjang, kapan, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { useRuang } from '@/komponen/ruang';
import { PanelTambah, type Kerja } from './dasar';

const sampai = (k: Kerjaan) => (k.rincian[SAMPAI] ? formatPanjang(`${k.rincian[SAMPAI]}T12:00:00`) : '');

/* Paket beberapa kali datang. Sisanya paling besar, karena itu yang selalu ditanya pelanggan. */
export function DaftarPaket({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, cabang } = useRuang();
  const [cari, aturCari] = useState('');
  const [jual, aturJual] = useState(false);
  const [datang, aturDatang] = useState<string | null>(null);
  const paket = isi.filter(berpaket);
  const kata = cari.trim().toLowerCase();
  const cocok = paket.filter((k) => `${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata));
  const jalan = cocok.filter((k) => !k.dibatalkan && k.tahap !== 'Selesai').sort((a, b) => (a.rincian[SAMPAI] ?? '').localeCompare(b.rincian[SAMPAI] ?? ''));
  const beres = cocok.filter((k) => k.dibatalkan || k.tahap === 'Selesai');
  const bisaJual = kerja.bisaAtur && alurCabang(bisnis, cabang).some((a) => a.paket);
  const dibuka = paket.find((k) => k.id === datang);
  return (
    <>
      {paket.length > 0 && <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" />{bisaJual && <Button className="min-h-[52px]" onClick={() => aturJual(true)}><PlusIcon />Jual paket</Button>}</Bilah>}
      {!paket.length ? <Keadaan gambar="label" judul="Belum ada paket" tindakan={bisaJual && <Button onClick={() => aturJual(true)}>Jual paket pertama</Button>}>Pelanggan bayar sekali buat beberapa kali datang. Sisanya kami yang hitung.</Keadaan>
        : !cocok.length ? <p className="rounded-3xl border-2 border-dashed border-garis px-5 py-8 text-center text-sekunder">Nggak ada yang cocok</p> : <>
          <ul className="grid gap-4 md:grid-cols-2 md:*:only:col-span-full 2xl:grid-cols-3">{jalan.map((k, n) => {
            const sisa = sisaPaket(k);
            const hangus = paketHangus(k);
            const tahan = !!tertahan('booking', k, 'Konfirmasi');
            return (
              <li key={k.id} style={urut(n)} className="flex animate-naik flex-col rounded-[2rem] bg-white p-6 sm:p-7">
                <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="text-left"><b className="block text-xl leading-tight font-extrabold tracking-[-0.03em]">{k.pelanggan}</b><span className="text-base text-sekunder">{k.judul}</span></button>
                <p className="pt-5"><b className="block text-5xl leading-none font-extrabold tracking-[-0.05em] tabular-nums">{sisa}</b>kali lagi dari {jatahKelas(k)}</p>
                <div role="img" aria-label={`Kepakai ${k.hadir?.length ?? 0} dari ${jatahKelas(k)}`} className="mt-4 h-4 overflow-hidden rounded-full bg-abu"><span className="block h-full origin-left animate-panjang rounded-full bg-hijau" style={{ width: `${((k.hadir?.length ?? 0) / jatahKelas(k)) * 100}%` }} /></div>
                <div className="flex flex-wrap items-center gap-2 pt-4 pb-5">{hangus ? <Lencana nada="penting">Masa berlakunya lewat</Lencana> : <span className="text-base">Berlaku sampai {sampai(k)}</span>}{tahan && <Lencana nada="tunggu">Belum lunas</Lencana>}{k.mulai && <Lencana>Janji {kapan(k.mulai)}</Lencana>}</div>
                {kerja.bisaGerak && <Button size="lg" variant={hangus ? 'secondary' : 'default'} className="mt-auto" onClick={() => (tahan ? void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`) : aturDatang(k.id))}>{tahan ? 'Terima bayarannya' : hangus ? 'Lihat paketnya' : 'Catat datang'}</Button>}
              </li>
            );
          })}</ul>
          {beres.length > 0 && <details className={cn(jalan.length > 0 && 'mt-6')} open={!jalan.length || !!kata}><summary className="flex min-h-12 cursor-pointer items-center px-4 text-lg font-extrabold">Udah selesai ({beres.length})</summary><Daftar>{beres.map((k, n) => <Baris key={k.id} n={n} judul={k.pelanggan ?? k.judul} ket={`${k.judul}, kepakai ${k.hadir?.length ?? 0} dari ${jatahKelas(k)}`} kanan={<Lencana nada={k.dibatalkan ? 'penting' : 'aman'}>{k.dibatalkan ? 'Batal' : 'Selesai'}</Lencana>} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></details>}
        </>}
      <PanelTambah kerja={kerja} buka={jual} onBuka={aturJual} judul="Jual paket" ket="Dibayar lunas dulu, baru bisa dipakai." mula={{ alur: 'J6' }} sesudah={(k) => void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`)} />
      <Panel buka={!!dibuka && !kerja.buka} onBuka={() => aturDatang(null)} tengah judul={dibuka?.pelanggan ?? ''} ket={dibuka?.judul}>{dibuka && <Datang k={dibuka} kerja={kerja} sesudah={() => aturDatang(null)} />}</Panel>
    </>
  );
}

/** Satu hari satu kedatangan. Salah catat bisa dibatalin dari tanggal yang sama. */
export function Datang({ k, kerja, sesudah }: { k: Kerjaan; kerja: Kerja; sesudah?: () => void }) {
  const [tanggal, aturTanggal] = useState(hariIni());
  const ada = !!k.hadir?.includes(tanggal);
  const sisa = sisaPaket(k);
  const hangus = paketHangus(k);
  const selesai = k.tahap === 'Selesai';
  const tahan = tertahan('booking', k, 'Konfirmasi');
  if (k.dibatalkan || !kerja.bisaGerak) return null;
  if (tahan) return <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>Paketnya baru bisa dipakai sesudah lunas.</p><Button size="lg" onClick={() => void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`)}>Terima bayarannya</Button></div>;
  const catat = async () => { if (await kerja.jalankan(k, layanan.absen(kerja.cabang, k.id, tanggal, ada), ada ? 'Kedatangannya dibatalin' : sisa === 1 ? `Paket ${k.pelanggan} udah habis` : `Kecatat, sisa ${sisa - 1} kali`, 'Selesai')) sesudah?.(); };
  return (
    <div className="grid gap-4 rounded-3xl bg-abu p-5">
      <p><b className="block text-4xl leading-none font-extrabold tracking-[-0.045em] tabular-nums">{sisa} kali lagi</b><span className="block pt-1.5">{hangus ? `Masa berlakunya lewat ${sampai(k)}` : `Berlaku sampai ${sampai(k)}`}</span></p>
      <Isian label="Datangnya kapan?" type="date" max={hariIni()} value={tanggal} onChange={(e) => aturTanggal(e.target.value || hariIni())} bantu={ada ? 'Tanggal ini udah kecatat.' : undefined} />
      {ada ? <Button size="lg" variant="putih" disabled={kerja.sibuk === k.id} onClick={catat}>Batalin yang tanggal ini</Button> : !selesai && <Button size="lg" disabled={kerja.sibuk === k.id || !sisa} onClick={catat}>Catat datang</Button>}
      {hangus && !selesai && <TombolYakin teks="Tutup paketnya" yakin={sisa ? `Sisa ${sisa} kali hangus. Tekan lagi buat nutup` : 'Yakin? Tekan lagi buat nutup'} onYakin={async () => { if (await kerja.majukan(k, 'Selesai', `Paket ${k.pelanggan} ditutup`)) sesudah?.(); }} />}
    </div>
  );
}
