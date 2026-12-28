'use client';
import { useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { bacaModal, contohTingkat, dariTingkat, tulisModal } from '@bantu/data/hitung';
import { barisBarangAI, kirimBarangAI, periksaBarangAI, type BarisBarangAI } from '@bantu/data/isi-ai';
import type { Barang, IsiAI as Hasil } from '@bantu/data/tipe';
import { angkaSaja } from './alat';
import { GalatUmum } from './galat-umum';
import { IsiAI, KabarAI } from './isi-ai';
import { layanan } from './layanan';
import { useRuang } from './ruang';

const uang = (n: string) => (n ? rupiah(Number(n)) : '');

/** Banyak barang sekaligus dari satu tulisan. Semuanya diperiksa dulu di sini, baru disimpan sekali. */
export function BarangAI({ awal: [jenis, satuanAwal], semua, onBeres }: { awal: [Barang['jenis'], string]; semua: Barang[]; onBeres: (masuk: number) => void }) {
  const { cabang, aktif, khusus } = useRuang();
  const [hasil, aturHasil] = useState<Hasil | null>(null);
  const [isi, aturIsi] = useState<BarisBarangAI[]>([]);
  const [teks, aturTeks] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!hasil) return <IsiAI form="barang" teksAwal={teks} onHasil={(h, t) => { aturTeks(t); aturHasil(h); aturIsi(barisBarangAI(h, satuanAwal)); }} />;
  const kunci = (x: BarisBarangAI) => x.nama.trim().toLowerCase();
  const ubah = (i: number, x: Partial<BarisBarangAI>) => { aturGalat(null); aturIsi(isi.map((y, n) => (n === i ? { ...y, ...x } : y))); };
  const salah = periksaBarangAI(isi, semua);
  const kurang = salah.filter((x) => x.kurang).length;
  async function simpan() {
    aturSibuk(true); aturGalat(null);
    const kirim = kirimBarangAI(isi, jenis, { modal: khusus('modal'), grosir: aktif('harga_bertingkat') });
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
            <Isian label="Harga" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={uang(x.harga)} onChange={(e) => ubah(i, { harga: angkaSaja(e.target.value).slice(0, 11) })} salah={salah[i]!.harga} />
            <Isian label="Satuan" maxLength={20} autoComplete="off" value={x.satuan} onChange={(e) => ubah(i, { satuan: e.target.value })} salah={salah[i]!.satuan} />
            <Isian label="Stok" inputMode="decimal" autoComplete="off" placeholder="Kosong" value={x.stok} onChange={(e) => ubah(i, { stok: e.target.value.slice(0, 12) })} salah={salah[i]!.stok} />
            {khusus('modal') && <Isian label="Modal" inputMode="decimal" autoComplete="off" placeholder="Rp0" value={tulisModal(x.modal)} onChange={(e) => ubah(i, { modal: bacaModal(e.target.value) })} salah={salah[i]!.modal} />}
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
