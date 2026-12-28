import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { hargaDariModal, hitungHpp } from '@bantu/data/harga';
import { jumlahBenar, lebihNol, uangModal } from '@bantu/data/hitung';
import type { Barang, Hpp } from '@bantu/data/tipe';
import { angkaSaja, desimal } from '@/lib/format';
import { B, Galat, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Isian, Ketikan, PilihKecil } from '@/ui/isian';
import { W } from '@/ui/warna';

const JENIS = [{ nilai: 'kemasan', teks: 'Kemasan' }, { nilai: 'upah', teks: 'Upah' }, { nilai: 'pihak_lain', teks: 'Jasa orang lain' }, { nilai: 'bahan', teks: 'Bahan lepas' }, { nilai: 'lain', teks: 'Lainnya' }] as const;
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
  const satu = (l: string, n: string) => <Kotak key={l} baris antara gap={12}><T>{l}</T><T angka>{n}</T></Kotak>;
  return (
    <View style={{ gap: 20 }}>
      <Isian label="Sekali bikin jadi berapa?" name="hasil" jenis="desimal" maks={8} nilai={nilai.hasil} onUbah={(t) => onUbah({ ...nilai, hasil: t })} bantu={`Dalam ${satuan || 'satuan'}. Biaya di bawah buat sekali bikin ini.`} salah={salah.hasil} />
      <View style={{ gap: 8 }}><B>Biaya selain bahan</B>
        {nilai.biaya.map((x, i) => (
          <Kotak key={i} alas="abu" r={24} p={12} gap={8}>
            <Kotak baris gap={8}><Ketikan label={`Nama biaya ${i + 1}`} contoh="Gelas dan tutup" jenis="teks" rata="left" maks={60} nilai={x.nama} onUbah={(t) => ubah(i, { nama: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus biaya ${i + 1}`} alas="putih" u={48} onTekan={() => onUbah({ ...nilai, biaya: nilai.biaya.filter((_, n) => n !== i) })} /></Kotak>
            <Kotak baris gap={8}><PilihKecil style={{ flex: 1, minWidth: 0 }} label={`Jenis biaya ${i + 1}`} opsi={JENIS} nilai={x.jenis} onUbah={(j) => ubah(i, { jenis: j })} /><Ketikan label={`Jumlah biaya ${i + 1}`} contoh="Rp0" jenis="angka" rata="right" maks={16} nilai={x.biaya ? rupiah(Number(x.biaya)) : ''} onUbah={(t) => ubah(i, { biaya: angkaSaja(t).slice(0, 11) })} style={{ flex: 1 }} /></Kotak>
          </Kotak>))}
        <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah biaya" luar={{ alignSelf: 'flex-start' }} onTekan={() => onUbah({ ...nilai, biaya: [...nilai.biaya, { jenis: nilai.biaya.length ? 'upah' : 'kemasan', nama: '', biaya: '' }] })} />
        <Galat>{salah.hpp}</Galat>
      </View>
      <Isian label="Susut" opsional name="susut" jenis="desimal" contoh="0" maks={5} nilai={nilai.susut} onUbah={(t) => onUbah({ ...nilai, susut: t })} bantu="Dalam persen. Bagian bahan yang kebuang waktu dibikin." salah={salah.susut} />
      <Kotak alas="krem" r={22} px={18} py={15} gap={7}>
        <B>Sekali bikin</B>{baris.length ? baris.map(([l, n]) => satu(l, uangModal(n))) : <T w="sekunder">Belum ada biayanya.</T>}
        <Kotak baris antara gap={12} style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: W.garis, paddingTop: 11, marginTop: 3 }}><T>Modal tiap {satuan || 'satuan'}</T><T x s={22} angka>{h.total === null ? 'Belum bisa' : uangModal(h.total)}</T></Kotak>
        {h.belum.length > 0 && <T s={16}>Modal {h.belum.join(', ')} belum diisi.</T>}
        {h.upah > 0 && <T s={16} w="sekunder">Upah di sini cuma perkiraan. Gaji yang beneran dibayar dicatat di Pengeluaran, dan laporan nggak ngitung dua kali.</T>}
      </Kotak>
    </View>
  );
}
/** Menetapkan harga dari modalnya. Harganya baru berubah setelah tombolnya ditekan. */
export function HargaDariModal({ modal, onPakai }: { modal: number; onPakai: (harga: string) => void }) {
  const [jenis, aturJenis] = useState<'persen' | 'rupiah'>('persen');
  const [nilai, atur] = useState('');
  const n = desimal(nilai);
  const harga = nilai && (jenis === 'rupiah' || jumlahBenar(n)) ? hargaDariModal(modal, { jenis, nilai: n }) : 0;
  return (
    <Kotak alas="abu" r={24} p={16} gap={12}>
      <B>Mau naik berapa dari modal?</B>
      <Kotak baris gap={8}>
        <Ketikan label="Naik dari modal" jenis={jenis === 'rupiah' ? 'angka' : 'desimal'} rata="left" maks={16} contoh={jenis === 'persen' ? '30%' : 'Rp0'} nilai={jenis === 'rupiah' ? (nilai ? rupiah(Number(nilai)) : '') : nilai} onUbah={(t) => atur(jenis === 'rupiah' ? angkaSaja(t).slice(0, 11) : t.replace(/[^\d.,]/g, '').slice(0, 6))} style={{ flex: 1, height: 54 }} />
        <Kotak baris gap={4} p={4} alas="putih" r={18}>{(['rupiah', 'persen'] as const).map((j) => <Tekan key={j} label={j} keadaan={{ selected: jenis === j }} onTekan={() => { aturJenis(j); atur(''); }} style={{ width: 48, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: jenis === j ? W.hijau : W.kosong }}><T x w={jenis === j ? 'putih' : 'teks'}>{j === 'rupiah' ? 'Rp' : '%'}</T></Tekan>)}</Kotak>
      </Kotak>
      {harga > 0 && <Tombol gaya="putih" teks={`Pakai harga ${rupiah(harga)}`} onTekan={() => onPakai(String(harga))} />}
    </Kotak>
  );
}
