'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckIcon, ImagePlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { kecilkan } from '@bantu/ui/lib/kecilkan';
import { cn } from '@bantu/ui/lib/utils';
import type { FotoToko as RupaFoto } from '@bantu/ui/toko/alat';
import { DARI_SERVER, layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

/* Percobaan nyimpen di browser yang tempatnya sempit, jadi fotonya lebih kecil. */
const UKURAN = DARI_SERVER ? [{ sisi: 1600, paling: 1_190_000 }, { sisi: 640, paling: 260_000 }] : [{ sisi: 720, paling: 90_000 }, { sisi: 720, paling: 90_000 }];
const KOSONG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/* Foto yang belum terbit cuma bisa dibuka orang tokonya, jadi diambil lewat layanan. Sekali diambil, dipakai bareng semua layar. */
const LACI = new Map<string, Promise<string | null>>();
const ambil = (cabang: string, id: string, besar: boolean) => {
  const k = `${cabang}|${id}|${besar}`;
  let isi = LACI.get(k);
  if (!isi) { isi = layanan.gambarToko(cabang, id, besar).then((h) => { if (h.ok) return h.data; LACI.delete(k); return null; }); LACI.set(k, isi); }
  return isi;
};
/** Foto toko di layar pengaturan. Bentuknya sama dengan yang dipakai Etalase. */
export function useFoto(): RupaFoto {
  const { cabang } = useRuang();
  return useMemo<RupaFoto>(() => function Foto({ id, besar = false, alt, className }) {
    const [isi, atur] = useState<string | null>(null);
    useEffect(() => { let hidup = true; void ambil(cabang, id, besar).then((x) => { if (hidup) atur(x); }); return () => { hidup = false; }; }, [id, besar]);
    return <img src={isi ?? KOSONG} alt={alt} draggable={false} className={className} />;
  }, [cabang]);
}

/** Deretan foto yang dipilih, plus tombol nambah. Yang pertama jadi foto utama. */
export function IsianFoto({ label, bantu, nilai, maks, onUbah }: { label: string; bantu?: string; nilai: string[]; maks: number; onUbah: (id: string[]) => void }) {
  const Foto = useFoto();
  const [buka, atur] = useState(false);
  return (
    <div role="group" aria-label={label} className="grid gap-2">
      <b>{label}</b>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
        {nilai.map((id, n) => <li key={id} className="relative aspect-square overflow-hidden rounded-2xl bg-abu"><Foto id={id} alt={`${label} ${n + 1}`} className="size-full object-cover" /><button type="button" aria-label={`Lepas foto ${n + 1}`} onClick={() => onUbah(nilai.filter((x) => x !== id))} className="absolute top-0 right-0 grid size-11 place-items-center"><span className="grid size-8 place-items-center rounded-full bg-white shadow"><XIcon className="size-5" aria-hidden /></span></button></li>)}
        {nilai.length < maks && <li><button type="button" onClick={() => atur(true)} className="grid aspect-square w-full place-items-center content-center gap-1 rounded-2xl bg-mint text-base font-bold transition-[scale] ease-pegas active:scale-95"><ImagePlusIcon className="size-6" aria-hidden />Tambah</button></li>}
      </ul>
      {bantu && <p className="text-base text-sekunder">{bantu}</p>}
      <Panel buka={buka} onBuka={atur} judul="Pilih foto" ket={maks > 1 ? `Bisa sampai ${maks}.` : undefined}>{buka && <PilihFoto {...{ nilai, maks }} onUbah={(x) => { onUbah(x); if (maks === 1 && x.length) atur(false); }} onBeres={() => atur(false)} />}</Panel>
    </div>
  );
}

function PilihFoto({ nilai, maks, onUbah, onBeres }: { nilai: string[]; maks: number; onUbah: (id: string[]) => void; onBeres: () => void }) {
  const { cabang } = useRuang();
  const Foto = useFoto();
  const dari = useAmbil(`foto-toko|${cabang}`, () => layanan.daftarFotoToko(cabang));
  const [sibuk, aturSibuk] = useState(0);
  const [hapus, aturHapus] = useState(false);
  const berkas = useRef<HTMLInputElement>(null);
  async function unggah(daftar: File[]) {
    let pilih = nilai;
    for (const [n, f] of daftar.entries()) {
      aturSibuk(daftar.length - n);
      const isi = await kecilkan(f, UKURAN);
      if (!isi) { ingatkan(`${f.name} bukan foto yang bisa dibuka.`); continue; }
      const h = await layanan.tambahFotoToko(cabang, { large: isi[0]!, small: isi[1]! });
      if (!h.ok) { ingatkan(h.galat.pesan); break; }
      pilih = maks === 1 ? [h.data.id] : pilih.length < maks ? [...pilih, h.data.id] : pilih;
    }
    aturSibuk(0); dari.ulang();
    if (pilih !== nilai) onUbah(pilih);
  }
  return <>
    <input ref={berkas} type="file" accept="image/*" multiple={maks > 1} hidden aria-label="Berkas foto" onChange={(e) => { const f = [...(e.target.files ?? [])].slice(0, 12); e.target.value = ''; if (f.length) void unggah(f); }} />
    <Button size="lg" disabled={sibuk > 0} onClick={() => berkas.current?.click()}><ImagePlusIcon />{sibuk ? `Lagi diunggah, sisa ${sibuk}` : 'Ambil dari perangkat'}</Button>
    <Ambil dari={dari}>{(d) => d.items.length ? <>
      <div className="flex items-center justify-between gap-3"><p className="text-base text-sekunder">{d.items.length} dari {d.limit} foto</p><Button variant="secondary" size="sm" aria-pressed={hapus} onClick={() => aturHapus(!hapus)}>{hapus ? 'Selesai hapus' : 'Hapus foto'}</Button></div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">{d.items.map((f, n) => {
        const ke = nilai.indexOf(f.id);
        return <li key={f.id}><button type="button" aria-pressed={hapus ? undefined : ke >= 0} aria-label={hapus ? `Hapus foto ${n + 1}` : `Foto ${n + 1}`} disabled={hapus && (f.used || ke >= 0)} onClick={async () => {
          if (hapus) { const h = await layanan.hapusFotoToko(cabang, f.id); if (h.ok) dari.ulang(); else ingatkan(h.galat.pesan); return; }
          if (ke >= 0) onUbah(nilai.filter((x) => x !== f.id)); else if (maks === 1) onUbah([f.id]); else if (nilai.length < maks) onUbah([...nilai, f.id]); else ingatkan(`Paling banyak ${maks} foto. Lepas satu dulu, ya.`);
        }} className={cn('relative block aspect-square w-full overflow-hidden rounded-2xl bg-abu transition-[scale] ease-pegas active:scale-95 disabled:opacity-35', ke >= 0 && !hapus && 'outline-4 -outline-offset-4 outline-hijau')}>
          <Foto id={f.id} alt="" className="size-full object-cover" />{(hapus ? !f.used : ke >= 0) && <span aria-hidden className={cn('absolute top-2 right-2 grid size-8 place-items-center rounded-full font-extrabold text-white', hapus ? 'bg-bahaya' : 'bg-hijau')}>{hapus ? <Trash2Icon className="size-4.5" /> : maks > 1 ? ke + 1 : <CheckIcon className="size-5" />}</span>}</button></li>;
      })}</ul>
      {hapus && <p className="text-base text-sekunder">Yang pudar masih dipakai di tokomu, jadi lepas dulu dari sana.</p>}
      {!hapus && maks > 1 && <Button variant="secondary" onClick={onBeres}>Pakai {nilai.length} foto</Button>}
    </> : <p className="rounded-3xl bg-abu px-6 py-5">Belum ada foto. Yang kamu unggah disimpan di sini, jadi bisa dipakai lagi.</p>}</Ambil>
  </>;
}
