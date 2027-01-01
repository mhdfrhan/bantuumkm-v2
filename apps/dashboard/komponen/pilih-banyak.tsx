'use client';
import { useState } from 'react';
import { ChevronDownIcon, PlusIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { nilaiAwal, persenPotongan } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { cariKode, pakaiKode } from '@bantu/data/pindai';
import type { Barang, BarisNota, Potongan } from '@bantu/data/tipe';
import { angkaSaja, desimal } from './alat';
import { AturBarang, hitungKeranjang, jumlahSah, kirimBaris, NOTA_POLOS, type BarisKeranjang } from './keranjang';
import { usePindai } from './pindai';
import { IsianPotongan } from './potongan';
import { useRuang } from './ruang';

/** `jumlah` disimpan seperti yang diketik, jadi koma tetap koma. */
export type Pilih = { barang_id: string; satuan_id: string; jumlah: string; total: string } & Pick<BarisKeranjang, 'diskon' | 'harga' | 'alasan'>;
const keBaris = (x: Pilih, barang: Barang[]): BarisKeranjang | null => { const b = barang.find((y) => y.id === x.barang_id); return b?.satuan.some((s) => s.id === x.satuan_id) ? { barang: b, satuan: x.satuan_id, jumlah: x.jumlah, diskon: x.diskon, harga: x.harga, alasan: x.alasan } : null; };
export const kirimPilih = (isi: Pilih[], barang: Barang[]) => kirimBaris(isi.flatMap((x) => keBaris(x, barang) ?? []));
/** Nota yang sudah ada dibuka lagi, lengkap dengan diskon dan harga tawarnya. */
export const dariNota = (baris: BarisNota[], barang: Barang[]): Pilih[] => baris.flatMap((x) => {
  const b = barang.find((y) => y.id === x.barang_id);
  const s = b?.satuan.find((y) => y.nama === x.satuan) ?? b?.satuan[0];
  return b && s ? [{ barang_id: b.id, satuan_id: s.id, jumlah: x.jumlah.replace('.', ','), total: '', diskon: x.diskon && { ...x.diskon, nilai: x.diskon.nilai.replace('.', ',') }, ...(x.harga_awal && { harga: x.harga }), alasan: x.alasan }] : [];
});
export type HitunganPilih = { /** Urutannya sama dengan pilihannya. Yang belum dipilih kosong. */ baris: (BarisNota | undefined)[]; awal: number; total: number; persen: number; salah: string | null };
export function useHitungPilih(isi: Pilih[], barang: Barang[], diskon: Potongan | null, kelompok?: string | null, waktu?: { mulai: string | null; tenggat: string | null }): HitunganPilih {
  const { aktif, bisnis } = useRuang();
  const ada = isi.map((x) => keBaris(x, barang));
  const h = hitungKeranjang(ada.filter((x) => x !== null), { ...NOTA_POLOS, diskon }, { bertingkat: aktif('harga_bertingkat'), kelompok, ramai: waktu && { aturan: bisnis.jam_ramai, ...waktu } });
  let n = 0;
  return { ...h, persen: persenPotongan(h.baris), baris: ada.map((x) => (x ? h.baris[n++] : undefined)) };
}
const KOLOM = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';

/** Memilih beberapa barang sekaligus. `mode` belanja memakai total harga, resep cuma takaran. `baris` menyalakan pengaturan harganya, `pindai` menerima kode dari pemindai. */
export function PilihBanyak({ label, bantu, barang, nilai, onUbah, mode = 'nota', salah, baris, pindai }: { pindai?: boolean; label: string; bantu?: string; barang: Barang[]; nilai: Pilih[]; onUbah: (n: Pilih[]) => void; mode?: 'nota' | 'belanja' | 'resep'; salah?: string; baris?: (BarisNota | undefined)[] }) {
  const [atur, aturAtur] = useState<number | null>(null);
  const ubah = (i: number, isi: Partial<Pilih>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  const tambah = () => onUbah([...nilai, { barang_id: '', satuan_id: '', jumlah: '1', total: '' }]);
  const { bisnis } = useRuang();
  usePindai(!!pindai && pakaiKode(bisnis) && atur === null, (kode) => {
    const x = cariKode(barang, kode);
    if (!x) { ingatkan('Kode ini belum ada di daftar barang'); return; }
    /* Di luar nota jumlahnya pakai satuan dasar, jadi satu dus langsung dihitung isinya. */
    const satuan = mode === 'nota' ? x.satuan : x.barang.satuan[0]!.id;
    const isi = mode === 'nota' ? '1' : x.barang.satuan.find((s) => s.id === x.satuan)!.faktor;
    const ada = nilai.findIndex((y) => y.barang_id === x.barang.id && y.satuan_id === satuan);
    const baru: Pilih = { barang_id: x.barang.id, satuan_id: satuan, jumlah: isi.replace('.', ','), total: '' };
    const kosong = nilai.findIndex((y) => !y.barang_id);
    if (ada >= 0) ubah(ada, { jumlah: dariRibu((jumlahSah(nilai[ada]!.jumlah) ? keRibu(desimal(nilai[ada]!.jumlah)) : 0) + keRibu(isi)).replace('.', ',') });
    else if (kosong >= 0) ubah(kosong, baru); else onUbah([...nilai, baru]);
    kabari(`${x.barang.nama} ditambah`);
  });
  const dibuka = atur === null || !nilai[atur] ? null : keBaris(nilai[atur], barang);
  return (
    <fieldset className="min-w-0">
      <legend className="pb-2 font-bold">{label}</legend>
      {bantu && <p className="pb-3 text-base text-sekunder">{bantu}</p>}
      <ul className="grid gap-2">
        {nilai.map((x, i) => {
          const b = barang.find((y) => y.id === x.barang_id);
          const s = b?.satuan.find((y) => y.id === x.satuan_id);
          const h = baris?.[i];
          return (
            <li key={i} className="grid animate-samping gap-2 rounded-3xl bg-abu p-3">
              <div className="flex gap-2">
                <select aria-label={`${label}, baris ${i + 1}`} value={x.barang_id} onChange={(e) => { const y = barang.find((z) => z.id === e.target.value)!; ubah(i, { barang_id: y.id, satuan_id: y.satuan[0]!.id, diskon: null, harga: undefined, alasan: undefined }); }} className={`${KOLOM} flex-1`}>
                  <option value="" disabled>Pilih dulu</option>{barang.map((y) => <option key={y.id} value={y.id}>{y.nama}</option>)}
                </select>
                <Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus baris ${i + 1}`} onClick={() => onUbah(nilai.filter((_, n) => n !== i))}><Trash2Icon /></Button>
              </div>
              {b && <div className="flex items-center gap-2">
                <input aria-label={`Jumlah ${b.nama}`} inputMode="decimal" value={x.jumlah} onFocus={(e) => e.target.select()} onChange={(e) => ubah(i, { jumlah: e.target.value.slice(0, 10) })} aria-invalid={!jumlahSah(x.jumlah) || undefined} className={`${KOLOM} w-20 text-center aria-invalid:border-bahaya`} />
                {mode === 'nota' && b.satuan.length > 1 ? <select aria-label={`Satuan ${b.nama}`} value={x.satuan_id} onChange={(e) => ubah(i, { satuan_id: e.target.value, harga: undefined, alasan: undefined, diskon: null })} className={`${KOLOM} flex-1`}>{b.satuan.map((y) => <option key={y.id} value={y.id}>{y.nama}</option>)}</select> : <span className="min-w-0 flex-1 truncate text-sekunder">{mode === 'nota' ? s?.nama : b.satuan_dasar}</span>}
                {mode === 'belanja' && <input aria-label={`Total harga ${b.nama}`} inputMode="numeric" placeholder="Total Rp0" value={x.total ? rupiah(Number(x.total)) : ''} onChange={(e) => ubah(i, { total: angkaSaja(e.target.value).slice(0, 11) })} className={`${KOLOM} w-36 text-right placeholder:font-medium placeholder:text-sekunder`} />}
                {mode === 'nota' && h && <button type="button" onClick={() => aturAtur(i)} aria-label={`Atur harga ${b.nama}`} className="flex h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-3 font-bold tabular-nums transition-[scale] active:scale-95">{rupiah(Number(h.total))}<SlidersHorizontalIcon className="size-4 text-sekunder" aria-hidden /></button>}
              </div>}
              {h && Number(h.total) !== nilaiAwal(h) && <p className="px-2 text-base text-sekunder">{Number(h.total) < nilaiAwal(h) ? `Hemat ${rupiah(nilaiAwal(h) - Number(h.total))}` : `Tambahan harga ${rupiah(Number(h.total) - nilaiAwal(h))}`}{x.alasan && `, ${x.alasan}`}</p>}
              {h?.jenis_harga === 'ramai' && <p className="px-2 text-base font-bold">Harga jam ramai, {rupiah(Number(h.harga))} per {h.satuan}</p>}
              {h?.ditagih && <p className="px-2 text-base text-sekunder">Ditagih minimal {angkaBiasa(h.ditagih)} {h.satuan}</p>}
            </li>
          );
        })}
      </ul>
      <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={tambah}><PlusIcon />{nilai.length ? 'Tambah lagi' : 'Pilih'}</Button>
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
      <Panel buka={!!dibuka && !!baris?.[atur!]} onBuka={() => aturAtur(null)} tengah judul={dibuka?.barang.nama ?? ''} ket="Diskon atau harga tawar buat barang ini.">{dibuka && baris?.[atur!] && <AturBarang b={dibuka} n={baris[atur!]!} onUbah={(x) => ubah(atur!, x)} onTutup={() => aturAtur(null)} tanpaSenilai />}</Panel>
    </fieldset>
  );
}

/** Jumlah semuanya, dengan diskon dan biaya tambahan yang baru muncul kalau dibutuhkan. */
export function RincianBiaya({ hitung, diskon, onDiskon, lain, onLain, salah, cumaDiskon, namaLain = 'Biaya tambahan', bantuLain = 'Misalnya ongkos jalan atau biaya mendadak.' }: { cumaDiskon?: boolean; namaLain?: string; bantuLain?: string; hitung: HitunganPilih; diskon: Potongan | null; onDiskon: (p: Potongan | null) => void; lain: string; onLain: (n: string) => void; salah: Record<string, string> }) {
  const { batasDiskon } = useRuang();
  const [buka, aturBuka] = useState(cumaDiskon || !!diskon || Number(lain) > 0);
  const dari = hitung.baris.reduce((a, b) => a + Number(b?.total ?? 0) + Number(b?.potong_nota ?? 0), 0);
  const total = hitung.total + Number(lain || 0);
  return (
    <section className="grid gap-4 rounded-3xl bg-abu p-4">
      <div className="flex items-baseline justify-between gap-3 px-1"><span>Total{total < hitung.awal && <s className="block text-base text-sekunder tabular-nums">{rupiah(hitung.awal)}</s>}</span><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums" aria-live="polite">{rupiah(total)}</b></div>
      {!cumaDiskon && <Button type="button" variant="ghost" className="justify-between bg-white" aria-expanded={buka} onClick={() => aturBuka(!buka)}>{namaLain === 'Biaya tambahan' ? <span>Diskon atau biaya<span className="max-sm:sr-only"> tambahan</span></span> : `Diskon atau ${namaLain.toLowerCase()}`}<ChevronDownIcon className={cn('transition-[rotate] duration-200', buka && 'rotate-180')} /></Button>}
      {buka && <div className="grid gap-4"><IsianPotongan label="Diskon semuanya" dari={dari} nilai={diskon} onUbah={onDiskon} salah={salah.diskon} />{!cumaDiskon && <Isian label={namaLain} opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={lain ? rupiah(Number(lain)) : ''} onChange={(e) => onLain(angkaSaja(e.target.value).slice(0, 11))} bantu={bantuLain} />}</div>}
      {(hitung.persen > batasDiskon || salah.alasan) && <Isian label="Kenapa perlu diskon segini?" name="alasan" maxLength={200} autoComplete="off" bantu="Ini lewat batasmu, jadi nunggu disetujui dulu." salah={salah.alasan} />}
      <p role="alert" className="px-1 font-bold text-bahaya empty:hidden">{salah.total}</p>
    </section>
  );
}
