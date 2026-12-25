'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import type { Permintaan } from '@bantu/data/tipe';
import { Formulir, kapan } from './alat';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

type Satu = Permintaan & { cabang: string; tempat: string };
const angka = (p: Permintaan) => (p.jenis === 'retur' ? `Uang kembali ${rupiah(Math.abs(Number(p.total)))}` : p.jenis === 'putus' ? `Yang dibayar ${rupiah(Number(p.total))}` : `${rupiah(Number(p.awal))} jadi ${rupiah(Number(p.total))}`);
/** Diskon dan pengembalian yang menunggu kata atasan. Hilang sendiri kalau tidak ada. */
export function DaftarPermintaan() {
  const { bisnis, cabangId, peran } = useRuang();
  const dari = useAmbil(`minta|${bisnis.id}|${cabangId}|${peran}`, async () => {
    const cabang = bisnis.cabang.filter((c) => !cabangId || c.id === cabangId);
    const h = await Promise.all(cabang.map((c) => layanan.permintaan(c.id)));
    return { ok: true as const, data: h.flatMap((x, n) => (x.ok ? x.data.isi.map((p): Satu => ({ ...p, cabang: cabang[n]!.id, tempat: cabang[n]!.nama })) : [])) };
  });
  const isi = dari.data ?? [];
  if (!isi.length) return null;
  const nunggu = isi.filter((p) => p.boleh).length;
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-5 sm:p-7 xl:col-span-3">
      <h2 className="px-1 pb-4 text-xl font-extrabold tracking-[-0.03em]">{nunggu ? `${nunggu} nunggu persetujuanmu` : 'Permintaanmu masih dicek'}</h2>
      <ul className="grid gap-3 lg:grid-cols-2">{isi.map((p, n) => <Kartu key={p.id} p={p} n={n} banyakCabang={bisnis.cabang.length > 1} onBeres={dari.ulang} />)}</ul>
    </section>
  );
}
function Kartu({ p, n, banyakCabang, onBeres }: { p: Satu; n: number; banyakCabang: boolean; onBeres: () => void }) {
  const [tolak, aturTolak] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  async function setuju() {
    aturSibuk(true);
    const h = await layanan.putuskan(p.cabang, p.id, true, '');
    aturSibuk(false);
    (h.ok ? kabari : ingatkan)(h.ok ? (p.jenis === 'putus' ? 'Notanya udah masuk' : 'Disetujui') : h.galat.pesan);
    if (h.ok) onBeres();
  }
  return (
    <li className="grid animate-naik content-start gap-3 rounded-3xl bg-abu p-5" style={urut(n)}>
      <p className="flex flex-wrap items-center justify-between gap-2"><Lencana nada="tunggu">{p.jenis === 'retur' ? 'Kembaliin uang' : p.jenis === 'putus' ? 'Nota tanpa internet' : 'Harga khusus'}</Lencana><span className="text-base text-sekunder">{p.oleh}{banyakCabang && `, ${p.tempat}`}, {kapan(p.waktu)}</span></p>
      <p><b className="block leading-snug">{p.judul}</b><span className="tabular-nums">{angka(p)}</span></p>
      <p className="text-sekunder">{p.jenis === 'putus' ? p.alasan : `Alasannya: ${p.alasan}`}</p>
      {!p.boleh ? <p className="font-bold">Nunggu dicek</p> : tolak ? (
        <Formulir tombol="Tolak" kirim={(d) => layanan.putuskan(p.cabang, p.id, false, d('catatan'))} onBeres={() => { kabari('Ditolak'); onBeres(); }}>
          {(salah) => <Isian label="Kenapa ditolak?" name="catatan" maxLength={160} autoComplete="off" salah={salah.catatan} />}
        </Formulir>
      ) : <div className="flex gap-2"><Button className="flex-1" disabled={sibuk} onClick={setuju}>{p.jenis === 'putus' ? 'Masukin' : 'Setujui'}</Button><Button variant="ghost" className="flex-1 bg-white" onClick={() => aturTolak(true)}>Tolak</Button></div>}
    </li>
  );
}
