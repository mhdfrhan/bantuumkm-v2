'use client';
import { useState } from 'react';
import { DownloadIcon, UploadIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { rupiah } from '@bantu/ui/gerak';
import { tulisCsv } from '@bantu/data/csv';
import { angkaBiasa } from '@bantu/data/hitung';
import { bacaImpor, CONTOH_IMPOR, JUDUL_IMPOR, MAKS_BERKAS, type SatuImpor } from '@bantu/data/impor-barang';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { useRuang } from './ruang';

export function ImporBarang({ onBeres }: { onBeres: (masuk: number) => void }) {
  const { cabang, khusus } = useRuang();
  const [isi, aturIsi] = useState<SatuImpor[] | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [hasil, aturHasil] = useState<{ masuk: number; ditolak: { nama: string; sebab: string }[] } | null>(null);
  const bagus = isi?.filter((x) => !x.salah) ?? [];
  const jelek = isi?.filter((x) => x.salah) ?? [];
  async function baca(f: File | undefined) {
    aturGalat(null); aturIsi(null);
    if (!f) return;
    if (f.size > MAKS_BERKAS) { aturGalat('Berkasnya kegedean. Paling besar 1 MB.'); return; }
    const h = bacaImpor(await f.text(), khusus('modal'));
    if (typeof h === 'string') aturGalat(h); else aturIsi(h);
  }
  function contoh() {
    const url = URL.createObjectURL(new Blob([tulisCsv(CONTOH_IMPOR)], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'contoh-barang.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (hasil) return (
    <div className="grid gap-4"><p className="rounded-3xl bg-mint px-6 py-5 text-lg"><b>{hasil.masuk} barang</b> udah masuk.</p>
      {hasil.ditolak.length > 0 && <Ditolak isi={hasil.ditolak} />}
      <Button size="lg" onClick={() => onBeres(hasil.masuk)}>Selesai</Button></div>
  );
  return (
    <div className="grid gap-5">
      <p>Bikin daftarnya di Excel atau Google Sheets, terus simpan sebagai CSV. Kolomnya: {JUDUL_IMPOR.join(', ')}.</p>
      <Button variant="secondary" onClick={contoh}><DownloadIcon />Unduh contoh berkas</Button>
      <label className="grid min-h-32 cursor-pointer place-items-center gap-2 rounded-3xl border-2 border-dashed border-tepi-isian p-5 text-center font-bold transition-colors focus-within:border-hijau hover:bg-abu"><UploadIcon aria-hidden />{isi ? 'Ganti berkas' : 'Pilih berkas CSV'}<input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { void baca(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <GalatUmum pesan={galat} />
      {isi && <>
        <section><h3 className="pb-2 font-bold">{bagus.length} siap masuk</h3>{bagus.length > 0 && <ul className="max-h-64 overflow-y-auto rounded-3xl bg-abu px-5 py-2" tabIndex={0} aria-label="Barang yang siap masuk">{bagus.map(({ isi: x }, n) => <li key={n} className="flex justify-between gap-4 py-2"><span className="min-w-0"><b className="block leading-snug">{x.nama}</b><span className="text-base text-sekunder">{x.stok === null ? 'Tanpa stok' : `Stok ${angkaBiasa(x.stok)} ${x.satuan_dasar}`}</span></span><span className="tabular-nums">{rupiah(Number(x.harga))}</span></li>)}</ul>}</section>
        {jelek.length > 0 && <Ditolak isi={jelek.map((x) => ({ nama: x.isi.nama || 'Tanpa nama', sebab: x.salah! }))} />}
        <Button size="lg" disabled={sibuk || !bagus.length} onClick={async () => { aturSibuk(true); const h = await layanan.imporBarang(cabang, bagus.map((x) => x.isi)); aturSibuk(false); if (h.ok) aturHasil(h.data); else aturGalat(h.galat.pesan); }}>{sibuk ? 'Lagi dimasukin' : `Masukin ${bagus.length} barang`}</Button>
      </>}
    </div>
  );
}
const Ditolak = ({ isi }: { isi: { nama: string; sebab: string }[] }) => <section className="rounded-3xl bg-peach px-5 py-4"><h3 className="font-bold">{isi.length} dilewatin</h3><ul className="max-h-48 overflow-y-auto pt-1" tabIndex={0} aria-label="Barang yang dilewatin">{isi.map((x, n) => <li key={n} className="py-1 leading-snug">{x.nama}: {x.sebab}</li>)}</ul></section>;
