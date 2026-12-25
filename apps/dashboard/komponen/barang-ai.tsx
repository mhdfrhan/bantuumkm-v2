'use client';
import { useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { contohTingkat, dariTingkat, jumlahBenar } from '@bantu/data/hitung';
import type { Barang, IsiAI as Hasil, KirimBarang } from '@bantu/data/tipe';
import { angkaSaja, desimal } from './alat';
import { GalatUmum } from './galat-umum';
import { IsiAI, KabarAI } from './isi-ai';
import { layanan } from './layanan';
import { useRuang } from './ruang';

type Satu = { nama: string; satuan: string; harga: string; modal: string; stok: string; asal: Hasil['baris'][number] };
const uang = (n: string) => (n ? rupiah(Number(n)) : '');

/** Banyak barang sekaligus dari satu tulisan. Semuanya diperiksa dulu di sini, baru disimpan sekali. */
export function BarangAI({ awal: [jenis, satuanAwal], semua, onBeres }: { awal: [Barang['jenis'], string]; semua: Barang[]; onBeres: (masuk: number) => void }) {
  const { cabang, aktif, khusus } = useRuang();
  const [hasil, aturHasil] = useState<Hasil | null>(null);
  const [isi, aturIsi] = useState<Satu[]>([]);
  const [teks, aturTeks] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!hasil) return <IsiAI form="barang" teksAwal={teks} onHasil={(h, t) => { aturTeks(t); aturHasil(h); aturIsi(h.baris.map((x) => ({ nama: x.nama, satuan: x.satuan || satuanAwal, harga: x.harga ?? '', modal: x.modal ?? '', stok: x.jumlah?.replace('.', ',') ?? '', asal: x }))); }} />;
  const ada = new Set(semua.map((b) => b.nama.trim().toLowerCase()));
  const ubah = (i: number, x: Partial<Satu>) => { aturGalat(null); aturIsi(isi.map((y, n) => (n === i ? { ...y, ...x } : y))); };
  const kunci = (x: Satu) => x.nama.trim().toLowerCase();
  const salah = isi.map((x, i) => ({
    nama: !x.nama.trim() ? 'Isi namanya dulu.' : ada.has(kunci(x)) ? 'Udah ada di daftar barang. Ganti namanya atau hapus dari sini.' : isi.findIndex((y) => kunci(y) === kunci(x)) !== i ? 'Namanya dobel.' : undefined,
    harga: Number(x.harga) > 0 ? undefined : 'Isi harganya.',
    satuan: x.satuan.trim() ? undefined : 'Isi satuannya.',
    stok: x.stok && !jumlahBenar(desimal(x.stok)) ? 'Angkanya belum benar.' : undefined,
  }));
  const kurang = salah.filter((x) => Object.values(x).some(Boolean)).length;
  /** Angkanya tidak ada di tulisannya dan belum disentuh orangnya. */
  const cek = (x: Satu, k: Hasil['baris'][number]['cek'][number], kini: string, dulu: string | null) => (x.asal.cek.includes(k) && kini === (dulu ?? '') ? 'Cek lagi, angkanya nggak ada di tulisanmu.' : undefined);
  async function simpan() {
    aturSibuk(true); aturGalat(null);
    const kirim = isi.map((x): KirimBarang => ({
      jenis: jenis === 'jasa' && x.stok ? 'barang' : jenis, nama: x.nama.trim(), satuan_dasar: x.satuan.trim(), harga: x.harga, stok: x.stok ? desimal(x.stok) : null, kelompok: x.asal.kelompok || null,
      ...(khusus('modal') && { modal: x.modal || '0' }), ...(aktif('harga_bertingkat') && { grosir: x.asal.tingkat }),
    }));
    const h = await layanan.imporBarang(cabang, kirim);
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    if (!h.data.ditolak.length) { onBeres(h.data.masuk); return; }
    const tolak = new Set(h.data.ditolak.map((x) => x.nama.toLowerCase()));
    aturIsi(isi.filter((x) => tolak.has(kunci(x))));
    aturGalat(`${h.data.masuk ? `${h.data.masuk} udah masuk. ` : ''}Yang belum: ${h.data.ditolak.map((x) => `${x.nama} (${x.sebab})`).join(', ')}`);
  }
  return (
    <div className="grid gap-5">
      <KabarAI h={hasil} />
      <ul className="grid gap-3">{isi.map((x, i) => (
        <li key={i} className="grid gap-4 rounded-3xl bg-abu p-4">
          <div className="flex items-start gap-2">
            <Isian className="min-w-0 flex-1" label="Nama" maxLength={80} autoComplete="off" value={x.nama} onChange={(e) => ubah(i, { nama: e.target.value })} salah={salah[i]!.nama} />
            <Button type="button" variant="putih" size="icon" className="mt-8 size-[60px] shrink-0 rounded-[20px]" aria-label={`Hapus ${x.nama || 'barang ini'} dari daftar`} onClick={() => aturIsi(isi.filter((_, n) => n !== i))}><Trash2Icon /></Button>
          </div>
          <div className="grid grid-cols-2 items-start gap-3">
            <Isian label="Harga" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={uang(x.harga)} onChange={(e) => ubah(i, { harga: angkaSaja(e.target.value).slice(0, 11) })} salah={salah[i]!.harga ?? cek(x, 'harga', x.harga, x.asal.harga)} />
            <Isian label="Satuan" maxLength={20} autoComplete="off" value={x.satuan} onChange={(e) => ubah(i, { satuan: e.target.value })} salah={salah[i]!.satuan} />
            <Isian label="Stok" inputMode="decimal" autoComplete="off" placeholder="Kosong" value={x.stok} onChange={(e) => ubah(i, { stok: e.target.value.slice(0, 12) })} salah={salah[i]!.stok ?? cek(x, 'jumlah', x.stok, x.asal.jumlah?.replace('.', ',') ?? null)} />
            {khusus('modal') && <Isian label="Modal" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={uang(x.modal)} onChange={(e) => ubah(i, { modal: angkaSaja(e.target.value).slice(0, 11) })} salah={cek(x, 'modal', x.modal, x.asal.modal)} />}
          </div>
          {x.asal.tingkat.length > 0 && <p className={x.asal.cek.includes('tingkat') && aktif('harga_bertingkat') ? 'font-bold text-bahaya' : ''}>{aktif('harga_bertingkat')
            ? <>{x.asal.cek.includes('tingkat') && 'Cek lagi: '}{contohTingkat(dariTingkat(x.asal.tingkat)).map((g) => `beli ${g.beli} jadi ${rupiah(g.jadi)}`).join(', ')}. <button type="button" className="min-h-11 font-bold underline" onClick={() => ubah(i, { asal: { ...x.asal, tingkat: [] } })}>Nggak usah dipakai</button></>
            : 'Harga beli banyaknya nggak disimpan karena fiturnya lagi mati.'}</p>}
        </li>
      ))}</ul>
      <GalatUmum pesan={galat} />
      <div className="grid gap-2">
        <Button size="lg" disabled={sibuk || !isi.length || kurang > 0} onClick={simpan}>{sibuk ? 'Lagi disimpan' : kurang ? `${kurang} belum lengkap` : `Simpan ${isi.length} barang`}</Button>
        <Button variant="ghost" disabled={sibuk} onClick={() => { aturHasil(null); aturGalat(null); }}>Tulis ulang</Button>
      </div>
    </div>
  );
}
