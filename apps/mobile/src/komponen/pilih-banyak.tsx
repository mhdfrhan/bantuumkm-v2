import { useState } from 'react';
import { View } from 'react-native';
import { ChevronDownIcon, PlusIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react-native';
import { nilaiAwal, persenPotongan } from '@bantu/data/harga';
import { angkaBiasa, dariRibu } from '@bantu/data/hitung';
import type { Barang, BarisNota, Potongan } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { hitungKeranjang, jumlahSah, kirimBaris, NOTA_POLOS, type BarisKeranjang } from '@/lib/keranjang';
import { B, Galat, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { rupiah, Samping } from '@/ui/gerak';
import { Isian, Ketikan, PilihKecil } from '@/ui/isian';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { IsianUang } from './alat';
import { AturBarang } from './keranjang';
import { IsianPotongan } from './potongan';
import { useRuang } from './ruang';

/** `jumlah` disimpan seperti yang diketik, jadi koma tetap koma. */
export type Pilih = { barang_id: string; jumlah: string; total: string; /** Kosong berarti satuan pertamanya. */ satuan_id?: string } & Pick<BarisKeranjang, 'diskon' | 'harga' | 'alasan' | 'catatan'>;
const keBaris = (x: Pilih, barang: Barang[]): BarisKeranjang | null => { const b = barang.find((y) => y.id === x.barang_id); const s = b?.satuan.find((y) => y.id === x.satuan_id) ?? b?.satuan[0]; return b && s ? { barang: b, satuan: s.id, jumlah: x.jumlah, diskon: x.diskon, harga: x.harga, alasan: x.alasan, catatan: x.catatan } : null; };
export const kirimPilih = (isi: Pilih[], barang: Barang[]) => kirimBaris(isi.flatMap((x) => keBaris(x, barang) ?? []));
/** Nota yang sudah ada dibuka lagi, lengkap dengan diskon dan harga tawarnya. */
export const dariNota = (baris: BarisNota[], barang: Barang[]): Pilih[] => baris.flatMap((x) => {
  const b = barang.find((y) => y.id === x.barang_id);
  const s = b?.satuan.find((y) => y.nama === x.satuan) ?? b?.satuan[0];
  return b && s ? [{ barang_id: b.id, satuan_id: s.id, jumlah: x.jumlah.replace('.', ','), total: '', catatan: x.catatan, diskon: x.diskon && { ...x.diskon, nilai: x.diskon.nilai.replace('.', ',') }, ...(x.harga_awal && { harga: x.harga }), alasan: x.alasan }] : [];
});
export type HitunganPilih = { /** Urutannya sama dengan pilihannya. Yang belum dipilih kosong. */ baris: (BarisNota | undefined)[]; awal: number; total: number; persen: number; salah: string | null };
export function useHitungPilih(isi: Pilih[], barang: Barang[], diskon: Potongan | null, kelompok?: string | null, waktu?: { mulai: string | null; tenggat: string | null }): HitunganPilih {
  const { aktif, bisnis } = useRuang();
  const ada = isi.map((x) => keBaris(x, barang));
  const h = hitungKeranjang(ada.filter((x) => x !== null), { ...NOTA_POLOS, diskon }, { bertingkat: aktif('harga_bertingkat'), kelompok, ramai: waktu && { aturan: bisnis.jam_ramai, ...waktu } });
  let n = 0;
  return { ...h, persen: persenPotongan(h.baris), baris: ada.map((x) => (x ? h.baris[n++] : undefined)) };
}
/** Memilih beberapa barang sekaligus. Belanja memakai total harga, sisanya cuma jumlah. `baris` menyalakan pilihan satuan dan pengaturan harganya. */
export function PilihBanyak({ label, bantu, barang, nilai, onUbah, belanja, salah, baris }: { baris?: (BarisNota | undefined)[]; label: string; bantu?: string; barang: Barang[]; nilai: Pilih[]; onUbah: (n: Pilih[]) => void; belanja?: boolean; salah?: string }) {
  const ubah = (i: number, isi: Partial<Pilih>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  const opsi = barang.map((b) => ({ nilai: b.id, teks: b.nama, ...(baris && b.satuan[0] && { ket: `${rupiah(Number(b.satuan[0].harga))} per ${b.satuan[0].nama}` }) }));
  const [atur, aturAtur] = useState<number | null>(null);
  const dibuka = atur === null || !nilai[atur] ? null : keBaris(nilai[atur], barang);
  return (
    <View style={{ gap: 8 }}>
      <B>{label}</B>{bantu && <T s={16} w="sekunder" style={{ paddingBottom: 4 }}>{bantu}</T>}
      {nilai.map((x, i) => {
        const b = barang.find((y) => y.id === x.barang_id);
        const h = baris?.[i];
        const satuan = b?.satuan.find((s) => s.id === x.satuan_id) ?? b?.satuan[0];
        const ket = h && [h.jenis_harga === 'ramai' && `Harga jam ramai, ${rupiah(Number(h.harga))} per ${h.satuan}`, h.ditagih && `Ditagih minimal ${angkaBiasa(h.ditagih)} ${h.satuan}`, Number(h.total) < nilaiAwal(h) && `Hemat ${rupiah(nilaiAwal(h) - Number(h.total))}`, Number(h.total) > nilaiAwal(h) && `Tambahan harga ${rupiah(Number(h.total) - nilaiAwal(h))}`, x.alasan].filter(Boolean).join(', ');
        return (
          <Samping key={i}><Kotak alas="abu" r={24} p={12} gap={8}>
            <Kotak baris gap={8}><PilihKecil style={{ flex: 1, minWidth: 0 }} label={`${label} baris ${i + 1}`} opsi={opsi} nilai={x.barang_id} onUbah={(id) => ubah(i, { barang_id: id, satuan_id: undefined, diskon: null, harga: undefined, alasan: undefined })} /><TombolIkon Ikon={Trash2Icon} label={`Hapus baris ${i + 1}`} alas="putih" u={48} onTekan={() => onUbah(nilai.filter((_, n) => n !== i))} /></Kotak>
            {b && <Kotak baris gap={10}><Ketikan label={`Jumlah ${b.nama}`} nilai={x.jumlah} salah={!jumlahSah(x.jumlah)} maks={10} onUbah={(t) => ubah(i, { jumlah: t })} style={{ width: 92 }} />{baris && b.satuan.length > 1 ? <PilihKecil style={{ flex: 1, minWidth: 0 }} label={`Satuan ${b.nama}`} opsi={b.satuan.map((s) => ({ nilai: s.id, teks: s.nama, ket: rupiah(Number(s.harga)) }))} nilai={satuan!.id} onUbah={(id) => ubah(i, { satuan_id: id, harga: undefined, alasan: undefined, diskon: null })} /> : <T w="sekunder" style={{ flex: 1 }}>{baris ? satuan?.nama : b.satuan_dasar}</T>}{belanja && <Ketikan label={`Total harga ${b.nama}`} jenis="angka" contoh="Total Rp0" maks={16} rata="right" nilai={x.total ? rupiah(Number(x.total)) : ''} onUbah={(t) => ubah(i, { total: angkaSaja(t).slice(0, 11) })} style={{ width: 148 }} />}</Kotak>}
            {b && h && <Tekan skala={0.98} label={`Atur harga ${b.nama}, sekarang ${rupiah(Number(h.total))}`} onTekan={() => aturAtur(i)} style={{ minHeight: 46, borderRadius: 14, backgroundColor: W.putih, paddingHorizontal: 14, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}><T s={16} w="sekunder" style={{ flex: 1 }}>{ket || 'Harganya'}</T><B angka>{rupiah(Number(h.total))}</B><SlidersHorizontalIcon size={16} color={W.sekunder} /></Tekan>}
          </Kotak></Samping>
        );
      })}
      <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks={nilai.length ? 'Tambah lagi' : 'Pilih'} luar={{ alignSelf: 'flex-start' }} onTekan={() => onUbah([...nilai, { barang_id: '', jumlah: '1', total: '' }])} />
      <Galat>{salah}</Galat>
      <Panel buka={!!dibuka && !!baris?.[atur!]} onBuka={() => aturAtur(null)} judul={dibuka?.barang.nama ?? ''} ket="Diskon atau harga tawar buat barang ini.">{dibuka && baris?.[atur!] && <AturBarang b={dibuka} n={baris[atur!]!} onUbah={(x) => ubah(atur!, x)} onTutup={() => aturAtur(null)} />}</Panel>
    </View>
  );
}
/** Jumlah semuanya, dengan diskon dan biaya tambahan yang baru muncul kalau dibutuhkan. */
export function RincianBiaya({ hitung, diskon, onDiskon, lain, onLain, salah, cumaDiskon, namaLain = 'Biaya tambahan', bantuLain = 'Misalnya ongkos jalan atau biaya mendadak.' }: { cumaDiskon?: boolean; namaLain?: string; bantuLain?: string; hitung: HitunganPilih; diskon: Potongan | null; onDiskon: (p: Potongan | null) => void; lain: string; onLain: (n: string) => void; salah: Record<string, string> }) {
  const { batasDiskon } = useRuang();
  const [buka, aturBuka] = useState(cumaDiskon || !!diskon || Number(lain) > 0);
  const dari = hitung.baris.reduce((a, b) => a + Number(b?.total ?? 0) + Number(b?.potong_nota ?? 0), 0);
  const total = hitung.total + Number(lain || 0);
  return (
    <Kotak alas="abu" r={24} p={16} gap={16}>
      <Kotak baris antara gap={12}><View><T>Total</T>{total < hitung.awal && <T s={16} w="sekunder" angka style={{ textDecorationLine: 'line-through' }}>{rupiah(hitung.awal)}</T>}</View><T x s={26} angka accessibilityLiveRegion="polite">{rupiah(total)}</T></Kotak>
      {!cumaDiskon && <Tekan skala={0.98} keadaan={{ expanded: buka }} onTekan={() => aturBuka(!buka)} style={{ minHeight: 48, borderRadius: 16, backgroundColor: W.putih, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}><B style={{ flex: 1 }}>Diskon atau {namaLain.toLowerCase()}</B><ChevronDownIcon size={20} color={W.teks} style={{ transform: [{ rotate: buka ? '180deg' : '0deg' }] }} /></Tekan>}
      {buka && <><IsianPotongan label="Diskon semuanya" dari={dari} nilai={diskon} onUbah={onDiskon} salah={salah.diskon} />{!cumaDiskon && <IsianUang label={namaLain} opsional nilai={lain} onUbah={onLain} bantu={bantuLain} />}</>}
      {(hitung.persen > batasDiskon || !!salah.alasan) && <Isian label="Kenapa perlu diskon segini?" name="alasan" maks={200} bantu="Ini lewat batasmu, jadi nunggu disetujui dulu." salah={salah.alasan} />}
      <Galat>{salah.total}</Galat>
    </Kotak>
  );
}
/** Sisa dalam seperseribu jadi tulisan awal kolom jumlahnya. */
export const teksJumlah = (sisa: number[]) => sisa.map((n) => dariRibu(n).replace('.', ','));
/** Isian jumlah untuk tiap barang, dipakai waktu yang balik, datang, atau dihitung cuma sebagian. `sisa` dalam seperseribu. */
export function JumlahBaris({ judul, sisa, kata, barang, nilai, onUbah, salah, bawah }: { judul: string; kata: string; barang: { nama: string; satuan: string }[]; sisa: number[]; nilai: string[]; onUbah: (n: string[]) => void; salah?: string; bawah?: (n: number) => React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}><B>{judul}</B>
      {barang.map((b, i) => <Kotak key={i} alas="abu" r={24} p={12} gap={8}><Kotak baris gap={12} style={{ paddingLeft: 6 }}><Kotak isi><B>{b.nama}</B><T s={16} w="sekunder">{sisa[i] ? `${kata} ${angkaBiasa(dariRibu(sisa[i]!))} ${b.satuan}` : 'Udah semua'}</T></Kotak><Ketikan label={`Jumlah ${b.nama}`} mati={!sisa[i]} nilai={nilai[i]!} besar maks={13} onUbah={(t) => onUbah(nilai.map((x, n) => (n === i ? t : x)))} style={{ width: 96, height: 52 }} /></Kotak>{bawah?.(i)}</Kotak>)}
      <Galat>{salah}</Galat>
    </View>
  );
}
