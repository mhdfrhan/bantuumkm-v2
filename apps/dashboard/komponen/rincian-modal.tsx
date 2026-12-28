'use client';
import { useState, type ReactNode } from 'react';
import { ChevronDownIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { hargaDariModal, hitungHpp } from '@bantu/data/harga';
import { jumlahBenar, lebihNol, uangModal } from '@bantu/data/hitung';
import type { Barang, Hpp } from '@bantu/data/tipe';
import { angkaSaja, desimal } from './alat';

const KOLOM = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
/** Bagian formulir yang dilipat. Terbuka sendiri kalau ada yang salah di dalamnya, supaya tidak tersembunyi. */
export function Lipat({ judul, ket, buka, salah, children }: { judul: string; ket?: string; buka?: boolean; salah?: boolean; children: ReactNode }) {
  const [terbuka, atur] = useState(!!buka);
  return (
    <details open={terbuka || salah} onToggle={(e) => atur(e.currentTarget.open)} className="group min-w-0 rounded-3xl border-2 border-abu">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-3xl px-5 py-3 [&::-webkit-details-marker]:hidden"><span className="flex-1"><b className="block">{judul}</b>{ket && <span className="text-base text-sekunder">{ket}</span>}</span><ChevronDownIcon className="size-5 shrink-0 transition-[rotate] duration-200 group-open:rotate-180" aria-hidden /></summary>
      <div className="grid gap-5 px-4 pt-1 pb-5 sm:px-5">{children}</div>
    </details>
  );
}

const JENIS = [['kemasan', 'Kemasan'], ['upah', 'Upah'], ['pihak_lain', 'Jasa orang lain'], ['bahan', 'Bahan lepas'], ['lain', 'Lainnya']] as const;
export type IsiHpp = { biaya: { jenis: Hpp['biaya'][number]['jenis']; nama: string; biaya: string }[]; susut: string; hasil: string };
export const HPP_KOSONG: IsiHpp = { biaya: [], susut: '', hasil: '1' };
export const dariHpp = (h: Hpp): IsiHpp => ({ biaya: h.biaya.map((x) => ({ jenis: x.jenis, nama: x.nama, biaya: x.biaya })), susut: Number(h.susut) ? h.susut.replace('.', ',') : '', hasil: h.hasil.replace('.', ',') });
export const kirimHpp = (h: IsiHpp): Pick<Hpp, 'biaya' | 'susut' | 'hasil'> => ({ biaya: h.biaya.map((x) => ({ ...x, biaya: x.biaya || '0', jumlah: '1', satuan: '' })), susut: desimal(h.susut) || '0', hasil: desimal(h.hasil) });
/** Modal dari rincian yang sedang diketik. null berarti belum bisa dihitung. */
export const hitungRincian = (h: IsiHpp, resep: Barang['resep'], semua: Barang[], id = '') => { const k = kirimHpp(h); return hitungHpp({ id, resep, hpp: { ...k, susut: jumlahBenar(k.susut) ? k.susut : '0', hasil: lebihNol(k.hasil) ? k.hasil : '1', versi: 0, patokan: null } }, semua); };

export function FormRincian({ nilai, onUbah, resep, semua, satuan, id, salah }: { nilai: IsiHpp; onUbah: (h: IsiHpp) => void; resep: Barang['resep']; semua: Barang[]; satuan: string; id?: string; salah: Record<string, string> }) {
  const h = hitungRincian(nilai, resep, semua, id);
  const ubah = (i: number, isi: Partial<IsiHpp['biaya'][number]>) => onUbah({ ...nilai, biaya: nilai.biaya.map((x, n) => (n === i ? { ...x, ...isi } : x)) });
  const baris = ([['Bahan', h.bahan], ['Kemasan', h.kemasan], ['Biaya lain', h.lain], ['Susut', h.susut], ['Perkiraan upah', h.upah]] as const).filter(([, n]) => n > 0);
  return (
    <div className="grid gap-5">
      <Isian label="Sekali bikin jadi berapa?" name="hasil" inputMode="decimal" autoComplete="off" value={nilai.hasil} onChange={(e) => onUbah({ ...nilai, hasil: e.target.value.slice(0, 8) })} bantu={`Dalam ${satuan || 'satuan'}. Resep dan biaya di bawah buat sekali bikin ini.`} salah={salah.hasil} />
      <fieldset className="min-w-0"><legend className="pb-2 font-bold">Biaya selain bahan di resep</legend>
        <ul className="grid gap-2">{nilai.biaya.map((x, i) => (
          <li key={i} className="grid grid-cols-[1fr_3rem] gap-2 rounded-3xl bg-abu p-3">
            <input aria-label={`Nama biaya ${i + 1}`} placeholder="Gelas dan tutup" maxLength={60} value={x.nama} onChange={(e) => ubah(i, { nama: e.target.value })} className={KOLOM} />
            <Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus biaya ${i + 1}`} onClick={() => onUbah({ ...nilai, biaya: nilai.biaya.filter((_, n) => n !== i) })}><Trash2Icon /></Button>
            <div className="col-span-2 grid grid-cols-2 gap-2"><select aria-label={`Jenis biaya ${i + 1}`} value={x.jenis} onChange={(e) => ubah(i, { jenis: e.target.value as typeof x.jenis })} className={KOLOM}>{JENIS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              <input aria-label={`Jumlah biaya ${i + 1}`} placeholder="Rp0" inputMode="numeric" value={x.biaya ? rupiah(Number(x.biaya)) : ''} onChange={(e) => ubah(i, { biaya: angkaSaja(e.target.value).slice(0, 11) })} className={`${KOLOM} text-right`} /></div>
          </li>))}</ul>
        <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => onUbah({ ...nilai, biaya: [...nilai.biaya, { jenis: nilai.biaya.length ? 'upah' : 'kemasan', nama: '', biaya: '' }] })}><PlusIcon />Tambah biaya</Button>
        <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.hpp}</p>
      </fieldset>
      <Isian label="Susut" opsional name="susut" inputMode="decimal" autoComplete="off" placeholder="0" value={nilai.susut} onChange={(e) => onUbah({ ...nilai, susut: e.target.value.slice(0, 5) })} bantu="Dalam persen. Bagian bahan yang kebuang waktu dibikin." salah={salah.susut} />
      <div className="rounded-3xl bg-krem px-5 py-4" aria-live="polite">
        <p className="font-bold">Sekali bikin</p>
        <dl className="py-2">{baris.map(([l, n]) => <div key={l} className="flex justify-between gap-4 py-1"><dt>{l}</dt><dd className="tabular-nums">{uangModal(n)}</dd></div>)}{!baris.length && <p className="text-sekunder">Belum ada biayanya.</p>}</dl>
        <p className="flex items-baseline justify-between gap-4 border-t-2 border-dashed border-garis pt-3"><span>Modal tiap {satuan || 'satuan'}</span><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{h.total === null ? 'Belum bisa' : uangModal(h.total)}</b></p>
        {h.belum.length > 0 && <p className="pt-2 text-base">Modal {h.belum.join(', ')} belum diisi.</p>}
        {h.upah > 0 && <p className="pt-2 text-base text-sekunder">Upah di sini cuma perkiraan. Gaji yang beneran dibayar dicatat di Pengeluaran, dan laporan nggak ngitung dua kali.</p>}
      </div>
    </div>
  );
}

/** Menetapkan harga dari modalnya. Harganya baru berubah setelah tombolnya ditekan. */
export function HargaDariModal({ modal, onPakai }: { modal: number; onPakai: (harga: string) => void }) {
  const [jenis, aturJenis] = useState<'persen' | 'rupiah'>('persen');
  const [nilai, atur] = useState('');
  const n = desimal(nilai);
  const harga = nilai && (jenis === 'rupiah' || jumlahBenar(n)) ? hargaDariModal(modal, { jenis, nilai: n }) : 0;
  return (
    <div className="grid gap-3 rounded-3xl bg-abu p-4">
      <div className="flex items-end gap-2">
        <Isian className="min-w-0 flex-1" label="Mau naik berapa dari modal?" inputMode="decimal" autoComplete="off" placeholder={jenis === 'persen' ? '30%' : 'Rp0'} value={jenis === 'rupiah' ? (nilai ? rupiah(Number(nilai)) : '') : nilai} onChange={(e) => atur(jenis === 'rupiah' ? angkaSaja(e.target.value).slice(0, 11) : e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))} />
        <div role="group" aria-label="Naiknya dalam" className="grid h-[60px] shrink-0 grid-cols-2 gap-1 rounded-[20px] bg-white p-1">{(['rupiah', 'persen'] as const).map((j) => <button key={j} type="button" aria-pressed={jenis === j} onClick={() => { aturJenis(j); atur(''); }} className="min-w-12 rounded-2xl font-extrabold transition-[scale,background-color,color] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{j === 'rupiah' ? 'Rp' : '%'}</button>)}</div>
      </div>
      {harga > 0 && <Button type="button" variant="secondary" className="bg-white" onClick={() => onPakai(String(harga))}>Pakai harga {rupiah(harga)}</Button>}
    </div>
  );
}
