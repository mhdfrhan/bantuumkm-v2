'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
import { PlusIcon, XIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { Tabel, type KolomTabel } from '@bantu/ui/components/tabel';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { MENU_KOLEKSI } from '@bantu/data/admin-izin';
import { BISA_TAMBAH } from '@bantu/data/admin-periksa';
import type { IsiKoleksi, Koleksi } from '@bantu/data/tipe-admin';
import { Saklar } from './alat';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { Ambil, useAdmin, useKoleksi } from './ruang';

/** Yang ini bagian dari cara aplikasi jalan, jadi ditambah lewat pembaruan aplikasi. */
const LEWAT_PEMBARUAN: Koleksi[] = ['kategori', 'jenis', 'pola', 'modul'];
type Opsi = { nilai: string; teks: string };
type Salah = Record<string, string>;
type Ubah<T> = (x: Partial<T>) => void;
export type Kolom<T> = { n: string; bila?: (x: T) => boolean } & (
  | { label: string; jenis: 'teks' | 'panjang' | 'uang' | 'angka' | 'tanggal' | 'saklar' | 'kata'; bantu?: string; opsional?: boolean; maks?: number; tetap?: boolean }
  | { label: string; jenis: 'pilih' | 'banyak'; opsi: Opsi[]; bantu?: string; kosong?: string }
  | { gambar: (x: T, ubah: Ubah<T>, salah: Salah) => ReactNode }
);

export function PilihBanyak({ label, bantu, opsi, nilai, onUbah, salah }: { label: string; bantu?: string; opsi: Opsi[]; nilai: string[]; onUbah: (n: string[]) => void; salah?: string }) {
  const [cari, aturCari] = useState('');
  const t = cari.toLowerCase();
  /* Yang sudah dipilih selalu tampil, supaya tidak ada pilihan yang tersembunyi. */
  const tampil = opsi.filter((o) => nilai.includes(o.nilai) || !t || o.teks.toLowerCase().includes(t));
  return (
    <fieldset>
      <legend className="font-bold">{label}</legend>
      {bantu && <p className="pt-1 text-base text-sekunder">{bantu}</p>}
      {opsi.length > 14 && <input type="search" aria-label={`Cari ${label}`} placeholder="Cari" value={cari} onChange={(e) => aturCari(e.target.value)} className="mt-3 min-h-12 w-full rounded-2xl bg-abu px-4 placeholder:text-sekunder" />}
      <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-1 pt-3">{tampil.map((o) => <button key={o.nilai} type="button" aria-pressed={nilai.includes(o.nilai)} onClick={() => onUbah(nilai.includes(o.nilai) ? nilai.filter((x) => x !== o.nilai) : [...nilai, o.nilai])} className="min-h-11 rounded-full bg-abu px-4 text-left text-base font-bold transition-[background-color,color,scale] duration-200 ease-pegas active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{o.teks}</button>)}</div>
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
    </fieldset>
  );
}
function Kata({ label, bantu, nilai, onUbah }: { label: string; bantu?: string; nilai: string[]; onUbah: (n: string[]) => void }) {
  const [teks, atur] = useState('');
  const masuk = () => { const baru = teks.split(',').map((x) => x.trim().toLowerCase()).filter((x) => x && !nilai.includes(x)); if (baru.length) onUbah([...nilai, ...baru]); atur(''); };
  return (
    <div>
      <Isian label={label} bantu={bantu ?? 'Tekan Enter tiap selesai satu.'} value={teks} onChange={(e) => atur(e.target.value)} onBlur={masuk} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); masuk(); } }} />
      {nilai.length > 0 && <ul className="flex flex-wrap gap-2 pt-3">{nilai.map((k) => <li key={k}><button type="button" onClick={() => onUbah(nilai.filter((x) => x !== k))} aria-label={`Hapus ${k}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-mint pr-3 pl-4 text-base font-bold">{k}<XIcon className="size-4" aria-hidden /></button></li>)}</ul>}
    </div>
  );
}
export function IsiKolom<T>({ k, x, ubah, salah }: { k: Kolom<T>; x: T; ubah: Ubah<T>; salah: Salah }) {
  if ('gambar' in k) return k.gambar(x, ubah, salah);
  const nilai = (x as Record<string, unknown>)[k.n];
  const atur = (v: unknown) => ubah({ [k.n]: v } as Partial<T>);
  const dasar = { label: k.label, bantu: k.bantu, name: k.n, salah: salah[k.n] };
  switch (k.jenis) {
    case 'pilih': return <IsianPilih {...dasar} value={String(nilai ?? '')} onChange={(e) => atur(e.target.value)}>{k.kosong !== undefined && <option value="">{k.kosong}</option>}{k.opsi.map((o) => <option key={o.nilai} value={o.nilai}>{o.teks}</option>)}</IsianPilih>;
    case 'banyak': return <PilihBanyak label={k.label} bantu={k.bantu} opsi={k.opsi} nilai={(nilai as string[]) ?? []} onUbah={atur} salah={salah[k.n]} />;
    case 'saklar': return <div><Saklar nama={k.label} ket={k.bantu} nyala={!!nilai} onUbah={atur} /><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah[k.n]}</p></div>;
    case 'kata': return <Kata label={k.label} bantu={k.bantu} nilai={(nilai as string[]) ?? []} onUbah={atur} />;
    case 'panjang': return <IsianPanjang {...dasar} opsional={k.opsional} maxLength={k.maks ?? 600} value={String(nilai ?? '')} onChange={(e) => atur(e.target.value)} />;
    case 'uang': return <Isian {...dasar} opsional={k.opsional} inputMode="numeric" autoComplete="off" value={nilai ? `Rp${Number(nilai).toLocaleString('id-ID')}` : nilai === '0' ? 'Rp0' : ''} onChange={(e) => atur(angkaSaja(e.target.value).slice(0, 12) || (k.opsional ? null : ''))} />;
    case 'angka': return <Isian {...dasar} opsional={k.opsional} inputMode="numeric" autoComplete="off" value={nilai === null || nilai === undefined ? '' : String(nilai)} onChange={(e) => { const a = angkaSaja(e.target.value).slice(0, 9); atur(a ? Number(a) : null); }} />;
    case 'tanggal': return <Isian {...dasar} type="date" value={String(nilai ?? '')} onChange={(e) => atur(e.target.value)} />;
    default: return <Isian {...dasar} opsional={k.opsional} maxLength={k.maks ?? 120} autoComplete="off" readOnly={k.tetap} value={String(nilai ?? '')} onChange={(e) => atur(e.target.value)} />;
  }
}

/** Formulir untuk koleksi apa pun. Yang dikirim cuma kolom yang berubah. */
export function FormKoleksi<K extends Koleksi>({ koleksi, awal, kosong, kolom, jadwal, samping, onBeres }: { koleksi: K; awal: IsiKoleksi[K] | null; kosong: Partial<IsiKoleksi[K]>; kolom: Kolom<IsiKoleksi[K]>[]; jadwal?: boolean; samping?: (x: IsiKoleksi[K]) => ReactNode; onBeres: () => void }) {
  type T = IsiKoleksi[K];
  const { jalankan, beres, boleh } = useAdmin();
  const menu = MENU_KOLEKSI[koleksi];
  const bolehUbah = boleh(menu, 'ubah');
  const [x, aturX] = useState<T>(() => (awal ?? kosong) as T);
  const [salah, aturSalah] = useState<Salah>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [mulai, aturMulai] = useState<string | null>(null);
  const ubah: Ubah<T> = (p) => { aturX((l) => ({ ...l, ...p })); };
  const berubah = Object.fromEntries(Object.entries(x).filter(([n, v]) => !awal || JSON.stringify(v) !== JSON.stringify((awal as unknown as Record<string, unknown>)[n]))) as Partial<T>;
  const ada = !awal || Object.keys(berubah).length > 0;
  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); e.stopPropagation();
    const form = e.currentTarget;
    if (mulai !== null && !(new Date(mulai) > new Date())) { aturUmum('Pilih waktu mulai yang belum lewat.'); return; }
    aturSibuk(true); aturUmum(null); aturSalah({});
    const h = await jalankan(() => layanan.simpan(koleksi, (awal as { id: string } | null)?.id ?? null, berubah, { mulai: mulai ? new Date(mulai).toISOString() : null }));
    aturSibuk(false);
    if (!h.ok) {
      aturSalah(h.galat.isian);
      const n = Object.keys(h.galat.isian).find((y) => form.querySelector(`[name="${y}"]`));
      if (n) form.querySelector<HTMLElement>(`[name="${n}"]`)!.focus(); else aturUmum(h.galat.pesan);
      return;
    }
    beres(h.data.antre === 'setuju' ? 'Udah dikirim, nunggu disetujui' : h.data.antre === 'waktu' ? 'Udah dijadwalkan' : 'Udah disimpan', h.data.antre ? null : h.data.catatan, onBeres);
    onBeres();
  }
  async function hapus() {
    aturSibuk(true);
    const h = await jalankan(() => layanan.hapus(koleksi, (awal as unknown as { id: string }).id));
    aturSibuk(false);
    if (h.ok) { beres('Udah masuk Sampah', h.data.catatan, onBeres); onBeres(); } else aturUmum(h.galat.pesan);
  }
  return (
    <form onSubmit={kirim} noValidate className="grid gap-6">
      {!bolehUbah && <p className="rounded-2xl bg-krem px-5 py-4">Peranmu cuma bisa lihat bagian ini.</p>}
      <fieldset disabled={!bolehUbah} className="grid gap-6">
        {kolom.filter((k) => !k.bila || k.bila(x)).map((k) => <IsiKolom key={k.n} k={k} x={x} ubah={ubah} salah={salah} />)}
        {samping?.(x)}
        {jadwal && awal && bolehUbah && <div className="grid gap-3"><Saklar nama="Berlaku nanti" ket="Pilih kapan mulainya. Sebelum itu masih pakai yang lama." nyala={mulai !== null} onUbah={(ya) => aturMulai(ya ? '' : null)} />{mulai !== null && <Isian label="Mulai kapan?" type="datetime-local" value={mulai} onChange={(e) => aturMulai(e.target.value)} />}</div>}
      </fieldset>
      <GalatUmum pesan={umum} />
      {bolehUbah && <Button type="submit" size="lg" disabled={sibuk || !ada}>{sibuk ? 'Lagi disimpan' : 'Simpan'}</Button>}
      {awal && BISA_TAMBAH.has(koleksi) && boleh(menu, 'atur') && !['tiket', 'pengajuan', 'khusus', ...LEWAT_PEMBARUAN].includes(koleksi) && <Button type="button" variant="ghost" className="text-bahaya" disabled={sibuk} onClick={hapus}>Hapus</Button>}
    </form>
  );
}

type TampilBaris = { judul: ReactNode; ket?: ReactNode; kanan?: ReactNode; depan?: ReactNode };
export function KelolaKoleksi<K extends Koleksi>({ koleksi, tambah, judulBaru, kosong, kolom, baris, tabel, cari, kelompok, jadwal, samping, keadaan, lebar, awalCari = '', onUbah }: {
  koleksi: K; tambah?: string; judulBaru?: string; kosong: Partial<IsiKoleksi[K]>; kolom: (baru: boolean) => Kolom<IsiKoleksi[K]>[]; baris?: (x: IsiKoleksi[K]) => TampilBaris; /** Diisi kalau tulisannya panjang dan lebih enak dibaca sebagai tabel. */ tabel?: KolomTabel<IsiKoleksi[K]>[]; cari: (x: IsiKoleksi[K]) => string; kelompok?: (x: IsiKoleksi[K]) => string;
  jadwal?: boolean; samping?: (x: IsiKoleksi[K]) => ReactNode; keadaan?: string; lebar?: ReactNode; awalCari?: string; onUbah?: () => void;
}) {
  type T = IsiKoleksi[K];
  const { boleh } = useAdmin();
  const dari = useKoleksi(koleksi);
  const [teks, aturTeks] = useState(awalCari);
  const [dibuka, aturDibuka] = useState<T | null>(null);
  const [tampil, aturTampil] = useState(false);
  const buka = (x: T | null) => { aturDibuka(x); aturTampil(true); };
  const selesai = () => { aturTampil(false); dari.ulang(); onUbah?.(); };
  return (
    <Ambil dari={dari}>{(semua) => {
      const t = teks.trim().toLowerCase();
      const cocok = semua.filter((x) => !t || cari(x).toLowerCase().includes(t));
      const grup = new Map<string, T[]>();
      cocok.forEach((x) => { const g = kelompok?.(x) ?? ''; grup.set(g, [...(grup.get(g) ?? []), x]); });
      return (
        <>
          {(semua.length > 5 || tambah) && <Bilah>{semua.length > 5 ? <Cari nilai={teks} onUbah={aturTeks} teks="Cari" /> : <span className="flex-1" />}{lebar}{tambah && boleh(MENU_KOLEKSI[koleksi], 'ubah') && <Button onClick={() => buka(null)}><PlusIcon />{tambah}</Button>}</Bilah>}
          {!cocok.length ? <Keadaan gambar="label" judul={t ? 'Nggak ketemu' : 'Masih kosong'}>{t ? `Nggak ada yang cocok sama “${teks}”.` : keadaan}</Keadaan>
            : tabel ? <Tabel label={tambah ?? 'Daftar'} kolom={tabel as KolomTabel<T & { id: string }>[]} isi={[...grup] as [string, (T & { id: string })[]][]} onTekan={buka} />
            : <div className="grid gap-5">{[...grup].map(([g, isi]) => <section key={g} aria-label={g || undefined}>{g && <h2 className="px-3 pb-2 text-lg font-extrabold tracking-[-0.02em]">{g}</h2>}<Daftar>{isi.map((x, n) => <Baris key={(x as { id: string }).id} n={Math.min(n, 12)} {...baris!(x)} onTekan={() => buka(x)} />)}</Daftar></section>)}</div>}
          <Panel buka={tampil} onBuka={aturTampil} judul={dibuka ? judulItem(dibuka) : judulBaru ?? tambah ?? 'Ubah'}><FormKoleksi key={(dibuka as { id: string } | null)?.id ?? 'baru'} koleksi={koleksi} awal={dibuka} kosong={kosong} kolom={kolom(!dibuka)} jadwal={jadwal} samping={samping} onBeres={selesai} /></Panel>
        </>
      );
    }}</Ambil>
  );
}
export const judulItem = (x: unknown) => { const o = x as Record<string, string>; return o.nama ?? o.nama_usaha ?? o.judul ?? o.tanya ?? 'Ubah'; };
export const Huruf = ({ teks, mati }: { teks: string; mati?: boolean }) => <span aria-hidden className={cn('grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold', mati ? 'bg-abu text-sekunder' : 'bg-mint')}>{teks.slice(0, 1).toUpperCase()}</span>;
