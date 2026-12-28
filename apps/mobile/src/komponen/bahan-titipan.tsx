import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { angkaBiasa } from '@bantu/data/hitung';
import { bahanBelum } from '@bantu/data/titip';
import type { BahanTitipan, Kerjaan } from '@bantu/data/tipe';
import { desimal } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Samping } from '@/ui/gerak';
import { Formulir, Ketikan } from '@/ui/isian';
import { useRuang } from './ruang';

const rapi = (n: string) => n.replace(/[^\d,.]/g, '').slice(0, 10);
export const BAHAN_KOSONG: BahanTitipan = { nama: '', satuan: '', diterima: '' };
/** Angkanya diketik pakai koma, dikirim pakai titik. */
export const kirimBahan = (bahan: BahanTitipan[]): BahanTitipan[] => bahan.map((b) => ({ ...b, diterima: desimal(b.diterima), ...(b.dipakai && { dipakai: desimal(b.dipakai) }), ...(b.sisa && { sisa: desimal(b.sisa) }), ...(b.rusak && { rusak: desimal(b.rusak) }) }));

/** Bahan yang dibawa pelanggan. Nggak masuk stok, jadi namanya ditulis sendiri. */
export function IsianBahan({ nilai, onUbah, salah }: { nilai: BahanTitipan[]; onUbah: (n: BahanTitipan[]) => void; salah?: string }) {
  const ubah = (i: number, isi: Partial<BahanTitipan>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  return (
    <View style={{ gap: 8 }}>
      <B>Bahan dari pelanggan</B><T s={16} w="sekunder">Nggak masuk stokmu. Sisanya nanti dihitung bareng.</T>
      {nilai.map((x, i) => <Samping key={i}><Kotak alas="abu" r={22} p={12} gap={8}>
        <Kotak baris gap={8}><View style={{ flex: 1, minWidth: 0 }}><Ketikan label={`Nama bahan ${i + 1}`} jenis="teks" rata="left" contoh="Kain katun" maks={80} nilai={x.nama} onUbah={(nama) => ubah(i, { nama })} style={{ paddingHorizontal: 15 }} /></View>{nilai.length > 1 && <TombolIkon Ikon={Trash2Icon} label={`Hapus bahan ${i + 1}`} alas="putih" onTekan={() => onUbah(nilai.filter((_, n) => n !== i))} />}</Kotak>
        <Kotak baris gap={8}><View style={{ flex: 1, minWidth: 0 }}><Ketikan label={`Jumlah bahan ${i + 1}`} contoh="Jumlah" nilai={x.diterima} onUbah={(t) => ubah(i, { diterima: rapi(t) })} /></View><View style={{ flex: 1, minWidth: 0 }}><Ketikan label={`Satuan bahan ${i + 1}`} jenis="teks" contoh="meter" maks={20} nilai={x.satuan} onUbah={(satuan) => ubah(i, { satuan })} /></View></Kotak>
      </Kotak></Samping>)}
      {nilai.length < 20 && <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah bahan" luar={{ alignSelf: 'flex-start' }} onTekan={() => onUbah([...nilai, BAHAN_KOSONG])} />}
      <Galat>{salah}</Galat>
    </View>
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
    <Kotak alas="abu" r={24} p={16} gap={12}><T x s={20}>Hitung bahannya</T>
      <Formulir tombol="Simpan hitungannya" kirim={() => layanan.catatBahan(cabang, k.id, kirimBahan(isi))} onBeres={(h) => onBeres('Bahan titipannya udah dihitung', h)}>{(salah) => <>
        {isi.map((x, i) => <View key={x.nama} style={{ gap: 8 }}><T><T b>{x.nama}</T>, diterima {x.diterima} {x.satuan}</T><Kotak baris gap={8}>{BAGIAN.map(([kunci, teks]) => <View key={kunci} style={{ flex: 1, minWidth: 0, gap: 4 }}><T s={16}>{teks}</T><Ketikan label={`${teks}, ${x.nama}`} contoh="0" nilai={x[kunci] ?? ''} onUbah={(t) => aturIsi(isi.map((y, n) => (n === i ? { ...y, [kunci]: rapi(t) } : y)))} /></View>)}</Kotak></View>)}
        <Galat>{salah.bahan}</Galat>
      </>}</Formulir>
    </Kotak>
  );
  const koma = (n: string | undefined) => n?.replace('.', ',');
  return (
    <Kotak alas="abu" r={22} px={18} py={14} gap={11}><B>Bahan dari pelanggan</B>
      {k.bahan.map((b) => <View key={b.nama}><T><T b>{b.nama}</T>, {angkaBiasa(b.diterima)} {b.satuan}</T><T s={16} w="sekunder">{b.dipakai === undefined ? 'Sisanya belum dihitung' : `Dipakai ${angkaBiasa(b.dipakai)}, sisa ${angkaBiasa(b.sisa!)}${Number(b.rusak) ? `, rusak ${angkaBiasa(b.rusak!)}` : ''}`}</T></View>)}
      {bisaHitung && <Tombol gaya={belum ? 'utama' : 'kedua'} teks={belum ? 'Hitung sisanya' : 'Betulin hitungannya'} onTekan={() => aturIsi(k.bahan!.map((b) => ({ ...b, diterima: koma(b.diterima)!, dipakai: koma(b.dipakai), sisa: koma(b.sisa), rusak: koma(b.rusak) })))} />}
    </Kotak>
  );
}
