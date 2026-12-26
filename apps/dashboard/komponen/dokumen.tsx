'use client';
import { useRef, useState } from 'react';
import { PrinterIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { urut } from '@bantu/ui/lib/urut';
import { DOKUMEN } from '@bantu/data/nota';
import type { Dokumen, JenisDokumen, Kerjaan } from '@bantu/data/tipe';
import { formatPanjang, Formulir, kapan, keKolom } from './alat';
import { cetak } from './cetak';
import { KirimNota } from './kirim-nota';
import { layanan } from './layanan';
import { balikTanggal, LembarDokumen } from './lembar-dokumen';
import { useLogo } from './struk-nota';
import { Ambil, useAmbil, useRuang } from './ruang';

const JENIS = Object.keys(DOKUMEN) as JenisDokumen[];
const nantinya = (hari: number) => keKolom(new Date(Date.now() + hari * 86400000).toISOString()).slice(0, 10);

/** Dokumen dari satu pesanan. Yang udah dibuat nggak bisa diubah, jadi ngubah berarti bikin versi baru. */
export function DokumenKerjaan({ k, onBalik }: { k: Kerjaan; onBalik: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`dokumen|${cabang}|${k.id}`, () => layanan.dokumen(cabang, k.id));
  const [bikin, aturBikin] = useState<JenisDokumen | null>(null);
  return <>
    <Ambil dari={dari}>{({ isi, syarat }) => {
      const terbaru = (j: JenisDokumen) => isi.find((d) => d.jenis === j);
      if (bikin) return <FormDokumen k={k} jenis={bikin} lama={terbaru(bikin)} syarat={syarat} onBalik={() => aturBikin(null)} onBeres={(d) => { aturBikin(null); dari.ulang(); kabari(`${DOKUMEN[d.jenis].nama} ${d.nomor} udah jadi`); }} />;
      return <div className="grid gap-3">{JENIS.map((j) => {
        const d = terbaru(j);
        return d ? <KartuDokumen key={j} k={k} d={d} lama={isi.filter((x) => x.jenis === j && x !== d)} onBaru={() => aturBikin(j)} />
          : <section key={j} className="grid gap-3 rounded-3xl bg-abu p-5"><span><b className="text-lg">{DOKUMEN[j].nama}</b><span className="block text-sekunder">{DOKUMEN[j].guna}</span></span>{!k.dibatalkan && <Button variant="putih" onClick={() => aturBikin(j)}>Bikin</Button>}</section>;
      })}</div>;
    }}</Ambil>
    {!bikin && <Button variant="secondary" onClick={onBalik}>Balik</Button>}
  </>;
}

function KartuDokumen({ k, d, lama, onBaru }: { k: Kerjaan; d: Dokumen; lama: Dokumen[]; onBaru: () => void }) {
  const lewat = !!d.berlaku && d.berlaku < nantinya(0) && !d.disetujui;
  const beda = d.jenis !== 'serah_terima' && d.isi.total !== k.total;
  return (
    <section className="grid gap-3 rounded-3xl bg-abu p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><span><b className="text-lg">{DOKUMEN[d.jenis].nama} {d.nomor}</b><span className="block text-base text-sekunder">{d.versi > 1 && `Versi ${d.versi}, `}{kapan(d.dibuat)}, {d.oleh}</span></span>
        {d.disetujui ? <Lencana nada="aman">Disetujui {kapan(d.disetujui)}</Lencana> : d.berlaku && <Lencana nada={lewat ? 'penting' : 'biasa'}>{lewat ? 'Udah lewat' : 'Berlaku sampai'} {balikTanggal(d.berlaku)}</Lencana>}</div>
      {beda && <p className="rounded-2xl bg-krem px-4 py-3">Harga pesanannya udah berubah. Bikin versi baru biar pembeli lihat harga yang bener.</p>}
      <AksiDokumen k={k} d={d} />
      {!k.dibatalkan && <Button variant="putih" onClick={onBaru}>Bikin versi baru</Button>}
      {lama.length > 0 && <details><summary className="flex min-h-11 cursor-pointer items-center font-bold">Versi sebelumnya ({lama.length})</summary><ul className="grid gap-3">{lama.map((x) => <li key={x.id} className="grid gap-2 border-t-2 border-white pt-3"><span>Versi {x.versi}, {kapan(x.dibuat)}{x.disetujui && `, disetujui ${formatPanjang(x.disetujui)}`}</span><AksiDokumen k={k} d={x} /></li>)}</ul></details>}
    </section>
  );
}

function AksiDokumen({ k, d }: { k: Kerjaan; d: Dokumen }) {
  const logo = useLogo();
  const kertas = useRef<HTMLDivElement>(null);
  const [lihat, aturLihat] = useState(false);
  const [nota] = useState(() => ({ id: d.id, kerjaan_id: k.id, nama: DOKUMEN[d.jenis].nama, nomor: d.nomor, pelanggan: k.pelanggan }));
  return <>
    <div className="flex flex-wrap gap-2"><Button variant="putih" aria-expanded={lihat} onClick={() => aturLihat(!lihat)}>{lihat ? 'Tutup' : 'Lihat'}</Button><Button variant="putih" onClick={() => void cetak(kertas.current)}><PrinterIcon />Cetak</Button><KirimNota jenis="dokumen" nota={nota} teks="Kirim" bisaMatiin /></div>
    <div hidden={!lihat} className="overflow-hidden rounded-2xl"><div ref={kertas}><LembarDokumen d={d} logo={logo} /></div></div>
  </>;
}

function FormDokumen({ k, jenis, lama, syarat, onBalik, onBeres }: { k: Kerjaan; jenis: JenisDokumen; lama?: Dokumen; syarat: string; onBalik: () => void; onBeres: (d: Dokumen) => void }) {
  const { cabang } = useRuang();
  return <>
    <p className="rounded-3xl bg-krem px-6 py-4"><b>{DOKUMEN[jenis].nama}{lama && `, versi ${lama.versi + 1}`}</b><span className="block">Barang{jenis !== 'serah_terima' && ' dan harganya'} diambil dari pesanan. Sesudah jadi, isinya terkunci.</span></p>
    <Formulir tombol={lama ? 'Bikin versi baru' : 'Bikin'} kirim={(d) => layanan.buatDokumen(cabang, k.id, { jenis, catatan: d('catatan'), syarat: d('syarat'), berlaku: d('berlaku') || null, versi: lama?.versi ?? 0 })} onBeres={onBeres}>
      {(salah) => <>
        {jenis === 'penawaran' && <Isian label="Berlaku sampai" name="berlaku" type="date" min={nantinya(0)} max={nantinya(365)} defaultValue={nantinya(14)} salah={salah.berlaku} />}
        <IsianPanjang label="Catatan" opsional name="catatan" maxLength={1000} defaultValue={lama?.isi.catatan ?? ''} salah={salah.catatan} />
        <IsianPanjang label="Syarat" opsional name="syarat" maxLength={1000} defaultValue={lama?.isi.syarat ?? syarat} bantu="Isi bawaannya bisa diatur pemilik di Pengaturan." salah={salah.syarat} />
      </>}
    </Formulir>
    <Button variant="secondary" onClick={onBalik}>Balik</Button>
  </>;
}

export function AturDokumen() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`aturan-dokumen|${bisnis.id}`, () => layanan.aturanDokumen(bisnis.id));
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Dokumen</h2><p className="pt-1 pb-5 text-sekunder">Kepakai di penawaran, surat kerja, dan serah terima yang baru. Nama, alamat, dan logonya ikut Atur nota.</p>
      <Ambil dari={dari}>{(a) => <Formulir key={a.versi} tombol="Simpan" kirim={(d) => layanan.aturDokumen(bisnis.id, { syarat: d('syarat'), penanda: d('penanda'), versi: a.versi })} onBeres={() => { dari.ulang(); kabari('Isi dokumennya disimpan'); }}>{(salah) => <>
        <Isian label="Nama yang tanda tangan" opsional name="penanda" maxLength={60} autoComplete="off" defaultValue={a.penanda} salah={salah.penanda} />
        <IsianPanjang label="Syarat" opsional name="syarat" maxLength={1000} defaultValue={a.syarat} placeholder="Misalnya: uang muka separuh, sisanya waktu selesai." salah={salah.syarat} />
      </>}</Formulir>}</Ambil>
    </section>
  );
}
