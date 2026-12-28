'use client';
import { useEffect, useRef, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { STATUS_BULANAN } from '@bantu/data/titip';
import type { Bulanan, Kerjaan } from '@bantu/data/tipe';
import type { Kerja } from '@/halaman/kerja/dasar';
import { angkaSaja, formatPanjang, Formulir } from './alat';
import { BiayaKerja, useTagihan } from './biaya';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

const TANGGAL = Array.from({ length: 31 }, (_, n) => n + 1);
/** Langganan yang ditagih tiap bulan. Tagihannya dibuat server, uangnya tetap diterima orang. */
export function DaftarBulanan({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, modul } = kerja;
  const dari = useAmbil(`bulanan|${modul}|${cabang}`, () => layanan.bulanan(cabang, modul));
  const [buka, aturBuka] = useState<'baru' | string | null>(null);
  const tagihan = isi.filter((k) => k.bulanan_id);
  /* Bayaran dan tagihan baru datang lewat papannya, jadi daftarnya ikut diambil lagi. */
  const sidik = tagihan.map((k) => k.id + k.dibayar + !!k.dibatalkan).join();
  const lalu = useRef(sidik);
  useEffect(() => { if (lalu.current !== sidik) { lalu.current = sidik; dari.ulang(); } });
  const beres = (pesan: string) => { aturBuka(null); kabari(pesan); dari.ulang(); kerja.dari.ulang(); };
  const tambah = <Button className="min-h-[52px]" onClick={() => aturBuka('baru')}><PlusIcon />Langganan baru</Button>;
  return <Ambil dari={dari}>{({ isi: semua }) => {
    const jalan = semua.filter((x) => x.status !== 'berhenti'), berhenti = semua.filter((x) => x.status === 'berhenti');
    const dibuka = semua.find((x) => x.id === buka);
    const kartu = (x: Bulanan, n: number) => {
      const [nada, teks] = STATUS_BULANAN[x.status], belum = Number(x.belum_bayar);
      const tertagih = tagihan.filter((k) => k.bulanan_id === x.id && !k.dibatalkan && k.status_bayar !== 'lunas');
      return (
        <li key={x.id} style={urut(n)} className="flex animate-naik flex-col rounded-[2rem] bg-white p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block text-xl leading-tight font-extrabold tracking-[-0.03em]">{x.pelanggan}</b><span className="text-base text-sekunder">{x.judul}{x.petugas && `, sama ${x.petugas}`}</span></span><Lencana nada={nada}>{teks}</Lencana></div>
          <p className="pt-5"><b className="block text-3xl leading-none font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(x.harga))}</b>tiap tanggal {x.tanggal}</p>
          {x.status === 'jalan' && <p className="pt-3 text-base text-sekunder">Tagihan berikutnya {formatPanjang(`${x.berikutnya}T12:00:00`)}</p>}
          {belum > 0 ? <div className="mt-4 rounded-3xl bg-krem p-4"><p className="pb-2 font-bold">Belum dibayar {rupiah(belum)}</p><ul className="grid gap-2">{tertagih.map((k) => <li key={k.id}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: kerja.bisaTerimaUang ? 'bayar' : 'lihat' })} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2 text-left"><span className="min-w-0">{k.judul}</span><b className="shrink-0 tabular-nums">{rupiah(Number(k.total) - Number(k.dibayar))}</b></button></li>)}</ul></div>
            : <p className="pt-4 text-base font-bold">Semua tagihannya lunas</p>}
          {x.status !== 'berhenti' && <Button variant="secondary" className="mt-5" onClick={() => aturBuka(x.id)}>Atur</Button>}
        </li>
      );
    };
    return (
      <>
        {!semua.length ? <Keadaan gambar="label" judul="Belum ada langganan" tindakan={tambah}>Tagihannya kami buatin tiap bulan. Kamu tinggal terima bayarannya.</Keadaan> : <>
          <div className="mb-5 flex justify-end">{tambah}</div>
          <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{jalan.map(kartu)}</ul>
          {berhenti.length > 0 && <details className={jalan.length ? 'mt-6' : ''} open={!jalan.length}><summary className="flex min-h-12 cursor-pointer items-center px-4 text-lg font-extrabold">Udah berhenti ({berhenti.length})</summary><ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{berhenti.map(kartu)}</ul></details>}
        </>}
        <Panel buka={buka === 'baru' || !!dibuka} onBuka={() => aturBuka(null)} judul={dibuka ? dibuka.pelanggan : 'Langganan baru'} ket={dibuka ? 'Harga baru dipakai mulai tagihan berikutnya.' : 'Tagihan bulan ini langsung dibuat.'}>
          {buka === 'baru' ? <FormBulanan kerja={kerja} onBeres={() => beres('Langganannya mulai, tagihan pertamanya udah ada')} /> : dibuka && <FormBulanan key={dibuka.id} kerja={kerja} awal={dibuka} onBeres={() => beres('Langganannya udah diubah')} />}
        </Panel>
      </>
    );
  }}</Ambil>;
}

function FormBulanan({ kerja, awal, onBeres }: { kerja: Kerja; awal?: Bulanan; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const { cabang, modul } = kerja;
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [harga, aturHarga] = useState(awal?.harga ?? '');
  const [status, aturStatus] = useState<Bulanan['status']>(awal?.status ?? 'jalan');
  const tagih = useTagihan(modul, Number(harga || 0), undefined, true);
  const petugas = [...new Set([...(orang.data ?? []), ...(awal?.petugas ? [awal.petugas] : [])])];
  return (
    <Formulir tombol={status === 'berhenti' ? 'Berhentiin langganannya' : awal ? 'Simpan' : 'Mulai langganan'} onBeres={onBeres} kirim={(d) => {
      const isi = { judul: d('judul'), petugas: d('petugas') || null, harga, tanggal: Number(d('tanggal')) };
      return awal ? layanan.ubahBulanan(cabang, awal.id, { ...isi, status }) : layanan.tambahBulanan(cabang, modul, { ...isi, pelanggan_id: d('pelanggan_id') });
    }}>
      {(salah) => <>
        {!awal && (kenal.data && !kenal.data.isi.length ? <p className="rounded-2xl bg-krem px-5 py-4">Belum ada pelanggan. Catat dulu orangnya di menu Pelanggan, ya.</p>
          : <IsianPilih label="Siapa yang langganan?" name="pelanggan_id" defaultValue="" salah={salah.pelanggan_id}><option value="" disabled>Pilih pelanggan</option>{kenal.data?.isi.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih>)}
        <Isian label="Langganan apa?" name="judul" maxLength={120} autoComplete="off" placeholder={modul === 'jadwal' ? 'Misalnya: Les matematika' : 'Misalnya: Rawat website'} defaultValue={awal?.judul} salah={salah.judul} />
        <Isian label="Harganya sebulan" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={harga ? rupiah(Number(harga)) : ''} onChange={(e) => aturHarga(angkaSaja(e.target.value).slice(0, 11).replace(/^0+/, ''))} salah={salah.harga} />
        <BiayaKerja t={tagih} />
        <IsianPilih label="Ditagih tiap tanggal" name="tanggal" defaultValue={awal?.tanggal ?? new Date().getDate()} bantu="Kalau bulannya lebih pendek, ditagih di hari terakhirnya." salah={salah.tanggal}>{TANGGAL.map((n) => <option key={n} value={n}>{n}</option>)}</IsianPilih>
        {petugas.length > 0 && <IsianPilih label="Siapa yang pegang?" opsional name="petugas" defaultValue={awal?.petugas ?? ''} salah={salah.petugas}><option value="">Belum ditentuin</option>{petugas.map((n) => <option key={n}>{n}</option>)}</IsianPilih>}
        {awal && <><Pilihan nama="status" label="Lagi gimana?" opsi={[{ nilai: 'jalan', teks: 'Jalan' }, { nilai: 'jeda', teks: 'Jeda dulu' }, { nilai: 'berhenti', teks: 'Berhenti' }]} nilai={status} onUbah={aturStatus} className="grid-cols-3" kelasOpsi="px-1" />
          {status !== 'jalan' && <p className="rounded-2xl bg-krem px-5 py-4">{status === 'jeda' ? 'Selama dijeda nggak ada tagihan baru, dan bulan yang lewat nggak ditagih belakangan.' : 'Nggak ada tagihan baru lagi, dan nggak bisa dijalanin lagi. Tagihan yang udah ada tetap bisa dibayar.'}</p>}</>}
      </>}
    </Formulir>
  );
}
