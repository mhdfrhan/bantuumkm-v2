'use client';
import { useState } from 'react';
import { TabletIcon } from 'lucide-react';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { ALAMAT } from '@bantu/data/pengaturan';
import { PEMILIK } from '@bantu/data/peran';
import { Bilah, Formulir, kapan, TombolYakin } from './alat';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

/** Cuma pemilik yang bisa masang dan nyabut layar dapur. */
export function AturLayar() {
  const { peran } = useRuang();
  const [buka, aturBuka] = useState(false);
  if (peran !== PEMILIK) return null;
  return <>
    <Bilah><TombolFitur kunci="layar_dapur" teks="Layar dapur" ikon={<TabletIcon />} onBuka={() => aturBuka(true)} /></Bilah>
    <Panel buka={buka} onBuka={aturBuka} judul="Layar dapur" ket="Tablet di dapur cuma bisa lihat dan nandain pesanan. Harga dan menu lain nggak kebuka.">{buka && <DaftarLayar />}</Panel>
  </>;
}

function DaftarLayar() {
  const { cabang } = useRuang();
  const dari = useAmbil(`layar|${cabang}`, () => layanan.layarDapur(cabang));
  const [putaran, putar] = useState(0);
  const cabut = async (id: string) => { const h = await layanan.cabutLayar(cabang, id); if (h.ok) { dari.ulang(); kabari('Layarnya dicabut'); } else ingatkan(h.galat.pesan); };
  return <>
    <ol className="grid gap-2 rounded-3xl bg-krem px-6 py-5"><li>1. Di tablet dapur, buka <b className="break-all">{ALAMAT.dashboard.replace(/^https?:\/\//, '')}/layar</b></li><li>2. Masukin 6 angka yang tampil di sana ke sini.</li></ol>
    <Formulir key={putaran} tombol="Pasang" kirim={(d) => layanan.pasangLayar(cabang, { kode: d('kode'), nama: d('nama') })} onBeres={(l) => { putar(putaran + 1); dari.ulang(); kabari(`${l.nama} udah kepasang`); }}>
      {(salah) => <><Isian label="6 angka di tablet" name="kode" inputMode="numeric" autoComplete="off" maxLength={8} salah={salah.kode} /><Isian label="Nama layarnya" name="nama" autoComplete="off" maxLength={40} placeholder="Misalnya: Dapur depan" salah={salah.nama} /></>}
    </Formulir>
    <Ambil dari={dari}>{(isi) => isi.length > 0 && <section><h3 className="pb-2 font-bold">Yang udah kepasang</h3><ul className="grid gap-2">{isi.map((l) => (
      <li key={l.id} className="grid gap-3 rounded-3xl bg-abu p-5"><span><b className="block leading-snug">{l.nama}</b><span className="text-base text-sekunder">{l.terlihat ? `Terakhir nyambung ${kapan(l.terlihat)}` : 'Belum pernah nyambung'}</span></span><TombolYakin teks="Cabut" yakin="Yakin? Layarnya langsung berhenti" onYakin={() => cabut(l.id)} /></li>))}</ul></section>}</Ambil>
  </>;
}
