import { useState } from 'react';
import { View } from 'react-native';
import type { AturBarangToko, BarangToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Saklar } from '@/ui/pilihan';
import { FotoBarang } from '../foto-barang';
import { Ambil, useAmbil, useRuang } from '../ruang';
import { FotoToko, IsianFoto } from './foto';
import { useLanjut } from './lanjut';
import { IsianTautan } from './tautan';

const isian = (b: BarangToko): AturBarangToko => ({ shown: b.shown, featured: b.featured, story: b.story, images: b.images, links: b.links, ...(b.weight && { weight: b.weight }) });

/** Barang mana yang tampil di toko, lengkap dengan foto dan ceritanya. Nama dan harganya tetap dari Katalog. */
export function Barang({ toko, onUbah }: { toko: TokoKu; onUbah: () => void }) {
  const { cabang } = useRuang();
  const [cari, aturCari] = useState('');
  const [buka, aturBuka] = useState<BarangToko | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const kata = cari.trim();
  const dari = useAmbil(`barang-toko|${cabang}|${kata}`, () => layanan.barangToko(cabang, { cari: kata }));
  const { isi, lagi, sibuk: ambilLagi } = useLanjut(dari.data, (lanjut) => layanan.barangToko(cabang, { cari: kata, lanjut }));
  const beres = () => { dari.ulang(); onUbah(); };
  const tampil = async (b: BarangToko) => { aturSibuk(true); const h = await layanan.aturBarangToko(cabang, b.product_id, { ...isian(b), shown: !b.shown }); aturSibuk(false); if (h.ok) { beres(); kabari(b.shown ? `${b.name} disembunyikan` : `${b.name} tampil di toko`); } else ingatkan(h.galat.pesan); };
  return <>
    <Cari nilai={cari} onUbah={aturCari} teks="Cari barang" style={{ flexGrow: 0, flexBasis: 52 }} />
    <B style={{ paddingHorizontal: 6 }}>{toko.shown} dari {toko.shown_limit} tampil</B>
    <Ambil dari={dari}>{() => isi.length ? <Daftar>{isi.map((b, n) => (
      <Baris key={b.product_id} n={n} depan={b.images[0] ? <FotoToko id={b.images[0]} u={54} r={16} /> : <FotoBarang nama={b.name} />} judul={b.name} ket={`${rupiah(Number(b.price))}${b.shown && !b.images.length ? '. Belum ada foto' : ''}`}
        kanan={<Tekan mati={sibuk} label={b.shown ? `Sembunyikan ${b.name}` : `Tampilkan ${b.name}`} onTekan={() => void tampil(b)} style={{ minHeight: 44, justifyContent: 'center' }}><Kotak alas={b.shown ? 'mint' : 'abu'} r={16} px={14} py={7}><B s={16}>{b.shown ? 'Tampil' : 'Tampilin'}</B></Kotak></Tekan>} bawah={b.shown && <Kotak baris gap={8}><Tombol u="kecil" gaya="kedua" teks={b.images.length ? 'Atur' : 'Kasih foto'} label={`Atur ${b.name}`} onTekan={() => aturBuka(b)} />{b.featured && <Lencana nada="tunggu" teks="Pilihan" />}</Kotak>} />
    ))}</Daftar> : <Keadaan gambar="label" judul={kata ? 'Nggak ketemu' : 'Belum ada barang'}>{kata ? 'Coba kata yang lain.' : 'Isi dulu barangnya di Katalog, nanti muncul di sini.'}</Keadaan>}</Ambil>
    {lagi && <Tombol gaya="putih" luar={{ alignSelf: 'center' }} mati={ambilLagi} teks={ambilLagi ? 'Sebentar' : 'Lihat lagi'} onTekan={() => void lagi()} />}
    <Panel buka={!!buka} onBuka={(y) => { if (!y) aturBuka(null); }} judul={buka?.name ?? ''} ket={buka ? `${rupiah(Number(buka.price))}. Nama dan harganya diubah di Katalog.` : undefined}>{buka && <SatuBarang key={buka.product_id} b={buka} toko={toko} onBeres={() => { aturBuka(null); beres(); kabari('Barangnya disimpan'); }} />}</Panel>
  </>;
}
function SatuBarang({ b, toko, onBeres }: { b: BarangToko; toko: TokoKu; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [x, atur] = useState(isian(b));
  const set = (y: Partial<AturBarangToko>) => atur((z) => ({ ...z, ...y }));
  return (
    <Formulir tombol="Simpan" kirim={(d) => { const { weight: _w, ...sisa } = x, w = Number(angkaSaja(d('weight'))); return layanan.aturBarangToko(cabang, b.product_id, { ...sisa, story: d('story'), ...(w > 0 && { weight: w }) }); }} onBeres={onBeres}>{(salah) => <>
      <View style={{ gap: 8 }}><Saklar judul="Tampil di toko" ket="Pembeli bisa lihat dan pesan." nyala={x.shown} onUbah={(shown) => set({ shown })} /><Saklar judul="Tandai pilihan" ket="Muncul di bagian Barang pilihan." nyala={x.featured} onUbah={(featured) => set({ featured })} /></View>
      <IsianFoto label="Foto barang" nilai={x.images} maks={6} bantu="Yang pertama jadi foto depannya. Paling bagus fotonya kotak dan terang." onUbah={(images) => set({ images })} />
      <Isian label="Cerita barangnya" opsional name="story" awal={b.story} maks={1000} panjang contoh="Bahannya apa, ukurannya berapa, enaknya dipakai kapan" salah={salah.story} />
      <View style={{ gap: 12 }}><View><B>Barang ini juga dijual di mana?</B><T s={16} w="sekunder">Kalau dikosongin, ikut tempat jualan tokomu.</T></View><IsianTautan tanpaWa nilai={x.links} onUbah={(links) => set({ links })} salah={salah} /></View>
      {(toko.draft.receive.parcel || toko.courier_connected) && <Isian label="Berat per buah" opsional name="weight" jenis="angka" awal={b.weight ? String(b.weight) : ''} bantu="Dalam gram, sama bungkusnya." salah={salah.weight} />}
    </>}</Formulir>
  );
}
