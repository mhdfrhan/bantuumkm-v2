'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { Hasil } from '@bantu/data/tipe';
import { angkaSaja } from '@bantu/ui/components/alat';
import { GalatUmum } from './galat-umum';

export { formatJam, formatTanggal, formatPanjang, kapan, Cari, Bilah, angkaSaja, desimal } from '@bantu/ui/components/alat';

/** Formulir yang mengirim ke layanan, menampilkan galat tiap kolom, dan mengunci tombol selama mengirim. */
export function Formulir<T>({ kirim, onBeres, tombol, children }: { kirim: (d: (nama: string) => string) => Promise<Hasil<T>>; onBeres: (data: T) => void; tombol: string; children: (salah: Record<string, string>) => ReactNode }) {
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function ajukan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    aturSibuk(true); aturUmum(null); aturSalah({});
    const h = await kirim((n) => String(d.get(n) ?? '').trim());
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    aturSalah(h.galat.isian);
    const awal = Object.keys(h.galat.isian)[0];
    if (awal) form.querySelector<HTMLElement>(`[name="${awal}"]`)?.focus(); else aturUmum(h.galat.pesan);
  }
  return <form onSubmit={ajukan} noValidate className="grid gap-5">{children(salah)}<GalatUmum pesan={umum} /><Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi disimpan' : tombol}</Button></form>;
}
/** ISO ke isi kolom tanggal dan jam, memakai jam di perangkat ini. */
export const keKolom = (w: string | null | undefined) => { if (!w) return ''; const d = new Date(w); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export const dariKolom = (n: string) => (n && !Number.isNaN(+new Date(n)) ? new Date(n).toISOString() : null);

/** Tindakan yang susah dibalikin selalu minta ditekan dua kali. */
export function TombolYakin({ teks, yakin, onYakin }: { teks: string; yakin: string; onYakin: () => Promise<unknown> | void }) {
  const [tanya, aturTanya] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  return <Button type="button" variant="secondary" disabled={sibuk} onBlur={() => aturTanya(false)} onClick={async () => { if (!tanya) { aturTanya(true); return; } aturSibuk(true); await onYakin(); aturSibuk(false); aturTanya(false); }}>{tanya ? yakin : teks}</Button>;
}

const CARA_UANG = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }] as const;
export type CaraUang = (typeof CARA_UANG)[number]['nilai'];
export const PilihCara = ({ nilai, onUbah, label = 'Bayar pakai apa?' }: { nilai: CaraUang; onUbah: (c: CaraUang) => void; label?: string }) => <Pilihan nama="cara_bayar" label={label} opsi={CARA_UANG} nilai={nilai} onUbah={onUbah} className="grid-cols-3" />;
export function TerimaBayaran<T>({ sisa, kirim, onBeres }: { sisa: number; kirim: (jumlah: string, cara: CaraUang) => Promise<Hasil<T>>; onBeres: (d: T) => void }) {
  const [cara, aturCara] = useState<CaraUang>('tunai');
  return (
    <Formulir tombol="Uangnya udah diterima" kirim={(d) => kirim(angkaSaja(d('jumlah')), cara)} onBeres={onBeres}>
      {(salah) => <><Isian label="Berapa yang dibayar?" name="jumlah" inputMode="numeric" defaultValue={String(sisa)} bantu={`Sisa tagihannya ${rupiah(sisa)}. Boleh dibayar sebagian.`} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}
    </Formulir>
  );
}
