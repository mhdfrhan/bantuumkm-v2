'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { habisGaransi, LAMA_BON } from '@bantu/data/alur';
import type { Hasil } from '@bantu/data/tipe';
import { hariIniTeks } from '@bantu/data/waktu';
import { angkaSaja } from '@bantu/ui/components/alat';
import { GalatUmum } from './galat-umum';

export { dariKolom, formatHari, formatHariPanjang, formatJam, formatPanjang, formatTanggal, kapan, keKolom } from '@bantu/data/waktu';
export { Cari, Bilah, angkaSaja, desimal } from '@bantu/ui/components/alat';

/** Formulir yang mengirim ke layanan, menampilkan galat tiap kolom, dan mengunci tombol selama mengirim. */
export function Formulir<T>({ kirim, onBeres, tombol, children }: { kirim: (d: (nama: string) => string) => Promise<Hasil<T>>; onBeres: (data: T) => void; tombol: string; children: (salah: Record<string, string>) => ReactNode }) {
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  /** Datanya udah diubah orang lain. Isian lama nggak boleh menimpa, misalnya menghidupkan lagi akses yang baru dicabut. */
  const [basi, aturBasi] = useState(false);
  async function ajukan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    aturSibuk(true); aturUmum(null); aturSalah({});
    const h = await kirim((n) => String(d.get(n) ?? '').trim());
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    if (h.galat.kode === 'berubah') { aturBasi(true); aturUmum('Datanya baru diubah orang lain, jadi yang ini belum disimpan. Tutup dulu, terus buka lagi biar dapat yang terbaru.'); return; }
    aturSalah(h.galat.isian);
    const awal = Object.keys(h.galat.isian)[0];
    if (!awal) { aturUmum(h.galat.pesan); return; }
    form.querySelector<HTMLElement>(`[data-kolom="${awal}"], [name="${awal}"]:not([type="hidden"])`)?.focus();
    /* Isian yang ditolak bisa jadi nggak punya kolom di layar ini. Alasannya tetap harus kebaca. */
    /* Isinya kadang kode, misalnya nama fitur tambahan. Yang itu pakai kalimat umumnya. */
    const alasan = h.galat.isian[awal]!.includes(' ') ? h.galat.isian[awal]! : h.galat.pesan;
    setTimeout(() => { if (!form.textContent?.includes(alasan)) aturUmum(alasan); }, 60);
  }
  return <form method="post" onSubmit={ajukan} noValidate className="grid gap-6">{children(salah)}<GalatUmum pesan={umum} /><Button type="submit" size="lg" disabled={sibuk || basi}>{sibuk ? 'Lagi disimpan' : tombol}</Button></form>;
}

/** Tindakan yang susah dibalikin selalu minta ditekan dua kali. */
export function TombolYakin({ teks, yakin, onYakin, variant = 'secondary' }: { teks: string; yakin: string; onYakin: () => Promise<unknown> | void; variant?: 'secondary' | 'putih' }) {
  const [tanya, aturTanya] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  return <Button type="button" variant={variant} className="shrink py-2.5 leading-snug whitespace-normal" disabled={sibuk} onBlur={() => aturTanya(false)} onClick={async () => { if (!tanya) { aturTanya(true); return; } aturSibuk(true); await onYakin(); aturSibuk(false); aturTanya(false); }}>{tanya ? yakin : teks}</Button>;
}

const CARA_UANG = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }] as const;
export type CaraUang = (typeof CARA_UANG)[number]['nilai'];
export const PilihCara = ({ nilai, onUbah, label = 'Bayar pakai apa?' }: { nilai: CaraUang; onUbah: (c: CaraUang) => void; label?: string }) => <Pilihan nama="cara_bayar" label={label} opsi={CARA_UANG} nilai={nilai} onUbah={onUbah} className="grid-cols-3" />;
/** Uang muka dibiarkan kosong, supaya nggak kecatat lunas cuma karena langsung ditekan. */
/** Kapan bonnya dijanjiin dibayar. Boleh dikosongin. */
export function JanjiBayar({ nilai, onUbah, salah }: { nilai: string; onUbah: (t: string) => void; salah?: string }) {
  return <div><Isian label="Janji bayarnya kapan?" opsional type="date" min={hariIniTeks()} value={nilai} onChange={(e) => onUbah(e.target.value)} bantu="Di hari itu kamu dikabarin." salah={salah} /><div className="grid grid-cols-3 gap-2 pt-2">{LAMA_BON.map((h) => <Button key={h} type="button" size="sm" variant="ghost" aria-pressed={nilai === habisGaransi(h)} className="bg-abu aria-pressed:bg-hijau aria-pressed:text-white" onClick={() => onUbah(nilai === habisGaransi(h) ? '' : habisGaransi(h))}>{h} hari</Button>)}</div></div>;
}
export function TerimaBayaran<T>({ sisa, muka, kirim, onBeres }: { sisa: number; muka?: boolean; kirim: (jumlah: string, cara: CaraUang) => Promise<Hasil<T>>; onBeres: (d: T) => void }) {
  const [cara, aturCara] = useState<CaraUang>('tunai');
  return (
    <Formulir tombol="Uangnya udah diterima" kirim={(d) => kirim(angkaSaja(d('jumlah')), cara)} onBeres={onBeres}>
      {(salah) => <><Isian label={muka ? 'Uang mukanya berapa?' : 'Berapa yang dibayar?'} name="jumlah" inputMode="numeric" defaultValue={muka ? '' : String(sisa)} placeholder="Rp0" bantu={muka ? `Biayanya ${rupiah(sisa)}. Langsung lunas juga boleh.` : `Sisa tagihannya ${rupiah(sisa)}. Boleh dibayar sebagian.`} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}
    </Formulir>
  );
}
