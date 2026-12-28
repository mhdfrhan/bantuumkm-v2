'use client';
import { useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { BARIS_ISIAN } from '@bantu/ui/components/isian';
import { angkaBiasa } from '@bantu/data/hitung';
import { bahanBelum } from '@bantu/data/titip';
import type { BahanTitipan, Kerjaan } from '@bantu/data/tipe';
import { desimal, Formulir } from './alat';
import { layanan } from './layanan';
import { useRuang } from './ruang';

const KOLOM = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
const rapi = (n: string) => n.replace(/[^\d,.]/g, '').slice(0, 10);
export const BAHAN_KOSONG: BahanTitipan = { nama: '', satuan: '', diterima: '' };
/** Angkanya diketik pakai koma, dikirim pakai titik. */
export const kirimBahan = (bahan: BahanTitipan[]): BahanTitipan[] => bahan.map((b) => ({ ...b, diterima: desimal(b.diterima), ...(b.dipakai && { dipakai: desimal(b.dipakai) }), ...(b.sisa && { sisa: desimal(b.sisa) }), ...(b.rusak && { rusak: desimal(b.rusak) }) }));

/** Bahan yang dibawa pelanggan. Nggak masuk stok, jadi namanya ditulis sendiri. */
export function IsianBahan({ nilai, onUbah, salah }: { nilai: BahanTitipan[]; onUbah: (n: BahanTitipan[]) => void; salah?: string }) {
  const ubah = (i: number, isi: Partial<BahanTitipan>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  return (
    <fieldset className="min-w-0"><legend className="pb-2 font-bold">Bahan dari pelanggan</legend>
      <p className="pb-3 text-base text-sekunder">Nggak masuk stokmu. Sisanya nanti dihitung bareng.</p>
      <ul className="grid gap-2">{nilai.map((x, i) => <li key={i} className={BARIS_ISIAN}>
        <input aria-label={`Nama bahan ${i + 1}`} placeholder="Kain katun" maxLength={80} value={x.nama} onChange={(e) => ubah(i, { nama: e.target.value })} className={KOLOM} />
        <input aria-label={`Jumlah bahan ${i + 1}`} placeholder="Jumlah" inputMode="decimal" value={x.diterima} onChange={(e) => ubah(i, { diterima: rapi(e.target.value) })} className={KOLOM} />
        <input aria-label={`Satuan bahan ${i + 1}`} placeholder="meter" maxLength={20} value={x.satuan} onChange={(e) => ubah(i, { satuan: e.target.value })} className={KOLOM} />
        {nilai.length > 1 && <Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus bahan ${i + 1}`} onClick={() => onUbah(nilai.filter((_, n) => n !== i))}><Trash2Icon /></Button>}
      </li>)}</ul>
      {nilai.length < 20 && <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => onUbah([...nilai, BAHAN_KOSONG])}><PlusIcon />Tambah bahan</Button>}
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
    </fieldset>
  );
}

const BAGIAN = [['dipakai', 'Dipakai'], ['sisa', 'Sisa'], ['rusak', 'Rusak']] as const;
/** Isi bahan titipan di rincian pesanan, sekalian tempat menghitung sisanya. */
export function BahanTitipanKerja({ k, bisaHitung, onBeres }: { k: Kerjaan; bisaHitung: boolean; onBeres: (pesan: string, k?: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const [isi, aturIsi] = useState<BahanTitipan[] | null>(null);
  if (!k.bahan?.length) return null;
  const belum = !!bahanBelum(k.bahan);
  if (isi) return (
    <section className="rounded-3xl bg-abu p-5"><h3 className="pb-3 text-lg font-extrabold">Hitung bahannya</h3>
      <Formulir tombol="Simpan hitungannya" kirim={() => layanan.catatBahan(cabang, k.id, kirimBahan(isi))} onBeres={(h) => onBeres('Bahan titipannya udah dihitung', h)}>{(salah) => <>
        <ul className="grid gap-4">{isi.map((x, i) => <li key={x.nama}><p className="pb-2"><b>{x.nama}</b>, diterima {x.diterima} {x.satuan}</p><div className="grid grid-cols-3 gap-2">{BAGIAN.map(([kunci, teks]) => <label key={kunci} className="grid gap-1 text-base">{teks}<input inputMode="decimal" autoComplete="off" placeholder="0" value={x[kunci] ?? ''} onChange={(e) => aturIsi(isi.map((y, n) => (n === i ? { ...y, [kunci]: rapi(e.target.value) } : y)))} className={KOLOM} /></label>)}</div></li>)}</ul>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.bahan}</p>
      </>}</Formulir>
    </section>
  );
  const koma = (n: string | undefined) => n?.replace('.', ',');
  return (
    <section className="grid gap-3 rounded-3xl bg-abu px-5 py-4"><h3 className="font-bold">Bahan dari pelanggan</h3>
      <ul className="grid gap-2">{k.bahan.map((b) => <li key={b.nama}><b>{b.nama}</b>, {angkaBiasa(b.diterima)} {b.satuan}<span className="block text-base text-sekunder">{b.dipakai === undefined ? 'Sisanya belum dihitung' : `Dipakai ${angkaBiasa(b.dipakai)}, sisa ${angkaBiasa(b.sisa!)}${Number(b.rusak) ? `, rusak ${angkaBiasa(b.rusak!)}` : ''}`}</span></li>)}</ul>
      {bisaHitung && <Button variant={belum ? 'default' : 'putih'} onClick={() => aturIsi(k.bahan!.map((b) => ({ ...b, diterima: koma(b.diterima)!, dipakai: koma(b.dipakai), sisa: koma(b.sisa), rusak: koma(b.rusak) })))}>{belum ? 'Hitung sisanya' : 'Betulin hitungannya'}</Button>}
    </section>
  );
}
