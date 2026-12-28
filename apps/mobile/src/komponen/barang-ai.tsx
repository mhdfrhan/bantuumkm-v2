import { useState } from 'react';
import { Trash2Icon } from 'lucide-react-native';
import { bacaModal, contohTingkat, dariTingkat, tulisModal } from '@bantu/data/hitung';
import { barisBarangAI, kirimBarangAI, periksaBarangAI, type BarisBarangAI } from '@bantu/data/isi-ai';
import type { Barang, IsiAI as Hasil } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { GalatUmum, Isian } from '@/ui/isian';
import { Duduk, IsianUang } from './alat';
import { IsiAI, KabarAI } from './isi-ai';
import { useRuang } from './ruang';

/** Banyak barang sekaligus dari satu tulisan. Semuanya diperiksa dulu di sini, baru disimpan sekali. */
export function BarangAI({ awal: [jenis, satuanAwal], semua, onBeres }: { awal: [Barang['jenis'], string]; semua: Barang[]; onBeres: (masuk: number) => void }) {
  const { cabang, aktif, khusus } = useRuang();
  const [hasil, aturHasil] = useState<Hasil | null>(null);
  const [isi, aturIsi] = useState<BarisBarangAI[]>([]);
  const [teks, aturTeks] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!hasil) return <IsiAI form="barang" teksAwal={teks} onHasil={(h, t) => { aturTeks(t); aturHasil(h); aturIsi(barisBarangAI(h, satuanAwal)); }} />;
  const ubah = (i: number, x: Partial<BarisBarangAI>) => { aturGalat(null); aturIsi(isi.map((y, n) => (n === i ? { ...y, ...x } : y))); };
  const salah = periksaBarangAI(isi, semua);
  const kurang = salah.filter((x) => x.kurang).length;
  async function simpan() {
    aturSibuk(true); aturGalat(null);
    const h = await layanan.imporBarang(cabang, kirimBarangAI(isi, jenis, { modal: khusus('modal'), grosir: aktif('harga_bertingkat') }));
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    if (!h.data.ditolak.length) { onBeres(h.data.masuk); return; }
    const tolak = new Set(h.data.ditolak.map((x) => x.nama.toLowerCase()));
    aturIsi(isi.filter((x) => tolak.has(x.nama.trim().toLowerCase())));
    aturGalat(`${h.data.masuk ? `${h.data.masuk} udah masuk. ` : ''}Yang belum: ${h.data.ditolak.map((x) => `${x.nama} (${x.sebab})`).join(', ')}`);
  }
  return <>
    <KabarAI h={hasil} />
    {isi.map((x, i) => <Kotak key={i} alas="abu" r={24} p={14} gap={14}>
      <Kotak baris gap={8} style={{ alignItems: 'flex-start' }}><Isian style={{ flex: 1, minWidth: 0 }} label="Nama" maks={80} nilai={x.nama} onUbah={(t) => ubah(i, { nama: t })} salah={salah[i]!.nama} /><TombolIkon Ikon={Trash2Icon} alas="putih" u={48} label={`Hapus ${x.nama || 'barang ini'} dari daftar`} onTekan={() => aturIsi(isi.filter((_, n) => n !== i))} /></Kotak>
      <Duduk><IsianUang label="Harga" nilai={x.harga} onUbah={(t) => ubah(i, { harga: t })} salah={salah[i]!.harga} /><Isian label="Satuan" maks={20} nilai={x.satuan} onUbah={(t) => ubah(i, { satuan: t })} salah={salah[i]!.satuan} /></Duduk>
      {khusus('modal') ? <Duduk><Isian label="Stok" jenis="desimal" contoh="Kosong" maks={12} nilai={x.stok} onUbah={(t) => ubah(i, { stok: t })} salah={salah[i]!.stok} /><Isian label="Modal" jenis="desimal" contoh="Rp0" nilai={tulisModal(x.modal)} onUbah={(t) => ubah(i, { modal: bacaModal(t) })} salah={salah[i]!.modal} /></Duduk>
        : <Isian label="Stok" jenis="desimal" contoh="Kosong" maks={12} nilai={x.stok} onUbah={(t) => ubah(i, { stok: t })} salah={salah[i]!.stok} />}
      {x.asal.tingkat.length > 0 && (aktif('harga_bertingkat') ? <><T b={x.asal.cek.includes('tingkat')} w={x.asal.cek.includes('tingkat') ? 'bahaya' : 'teks'}>{x.asal.cek.includes('tingkat') ? 'Cek lagi: ' : ''}{contohTingkat(dariTingkat(x.asal.tingkat)).map((g) => `beli ${g.beli} jadi ${rupiah(g.jadi)}`).join(', ')}.</T><Tombol gaya="putih" u="kecil" teks="Nggak usah dipakai" luar={{ alignSelf: 'flex-start' }} onTekan={() => ubah(i, { asal: { ...x.asal, tingkat: [] } })} /></> : <T>Harga beli banyaknya nggak disimpan karena fiturnya lagi mati.</T>)}
    </Kotak>)}
    <GalatUmum pesan={galat} />
    <Tombol u="besar" mati={sibuk || !isi.length || kurang > 0} teks={sibuk ? 'Lagi disimpan' : kurang ? `${kurang} belum lengkap` : `Simpan ${isi.length} barang`} onTekan={() => void simpan()} />
    <Tombol gaya="polos" mati={sibuk} teks="Tulis ulang" onTekan={() => { aturHasil(null); aturGalat(null); }} />
  </>;
}
