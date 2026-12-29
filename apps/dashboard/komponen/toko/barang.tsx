'use client';
import { useState } from 'react';
import { StarIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import type { AturBarangToko, BarangToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja, Bilah, Cari, Formulir } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { IsianFoto, useFoto } from './foto';
import { useLanjut } from './lanjut';
import { IsianTautan } from './tautan';

const isian = (b: BarangToko): AturBarangToko => ({ shown: b.shown, featured: b.featured, story: b.story, images: b.images, links: b.links, ...(b.weight && { weight: b.weight }) });

/** Barang mana yang tampil di toko, lengkap dengan foto dan ceritanya. Nama dan harganya tetap dari Katalog. */
export function Barang({ toko, onUbah }: { toko: TokoKu; onUbah: () => void }) {
  const { cabang } = useRuang();
  const Foto = useFoto();
  const [cari, aturCari] = useState('');
  const [buka, aturBuka] = useState<BarangToko | null>(null);
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const kata = cari.trim();
  const dari = useAmbil(`barang-toko|${cabang}|${kata}`, () => layanan.barangToko(cabang, { cari: kata }));
  const { isi, lagi, sibuk: ambilLagi } = useLanjut(dari.data, (lanjut) => layanan.barangToko(cabang, { cari: kata, lanjut }));
  const beres = () => { dari.ulang(); onUbah(); };
  const tampil = async (b: BarangToko, shown: boolean) => { aturSibuk(b.product_id); const h = await layanan.aturBarangToko(cabang, b.product_id, { ...isian(b), shown }); aturSibuk(null); if (h.ok) beres(); else ingatkan(h.galat.pesan); };
  return (
    <div className="grid gap-4">
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari barang" /><p className="px-2 font-bold">{toko.shown} dari {toko.shown_limit} tampil</p></Bilah>
      <Ambil dari={dari}>{() => isi.length ? <Daftar>{isi.map((b, n) => (
        <Baris key={b.product_id} n={n} depan={b.images[0] ? <Foto id={b.images[0]} alt="" className="size-16 shrink-0 rounded-2xl object-cover" /> : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-2xl bg-mint text-2xl font-extrabold">{b.name[0]?.toUpperCase()}</span>}
          judul={<button type="button" onClick={() => aturBuka(b)} className="-my-2 min-h-11 text-left underline-offset-4 hover:underline">{b.name}</button>} ket={<>{rupiah(Number(b.price))}{b.shown && !b.images.length && '. Belum ada foto'}</>}
          kanan={<Switch aria-label={`Tampilkan ${b.name}`} checked={b.shown} disabled={sibuk !== null} onCheckedChange={(x) => void tampil(b, x)} />} bawah={b.shown && <div className="flex flex-wrap items-center gap-2">{b.featured && <Lencana nada="tunggu"><StarIcon aria-hidden />Pilihan</Lencana>}<Button variant="secondary" size="sm" onClick={() => aturBuka(b)}>{b.images.length ? 'Atur' : 'Kasih foto'}</Button></div>} />
      ))}</Daftar> : <Keadaan gambar="label" judul={kata ? 'Nggak ketemu' : 'Belum ada barang'}>{kata ? 'Coba kata yang lain.' : 'Isi dulu barangnya di Katalog, nanti muncul di sini.'}</Keadaan>}</Ambil>
      {lagi && <Button variant="putih" className="justify-self-center" disabled={ambilLagi} onClick={() => void lagi()}>{ambilLagi ? 'Sebentar' : 'Lihat lagi'}</Button>}
      <Panel buka={!!buka} onBuka={(y) => { if (!y) aturBuka(null); }} judul={buka?.name ?? ''} ket={buka ? `${rupiah(Number(buka.price))}. Nama dan harganya diubah di Katalog.` : undefined}>{buka && <SatuBarang key={buka.product_id} b={buka} toko={toko} onBeres={() => { aturBuka(null); beres(); kabari('Barangnya disimpan'); }} />}</Panel>
    </div>
  );
}
function SatuBarang({ b, toko, onBeres }: { b: BarangToko; toko: TokoKu; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [x, atur] = useState(isian(b));
  const set = (y: Partial<AturBarangToko>) => atur((z) => ({ ...z, ...y }));
  return (
    <Formulir tombol="Simpan" kirim={(d) => { const { weight: _w, ...sisa } = x, w = Number(angkaSaja(d('weight'))); return layanan.aturBarangToko(cabang, b.product_id, { ...sisa, story: d('story'), ...(w > 0 && { weight: w }) }); }} onBeres={onBeres}>{(salah) => <>
      <div className="grid gap-2">{([['shown', 'Tampil di toko', 'Pembeli bisa lihat dan pesan.'], ['featured', 'Tandai pilihan', 'Muncul di bagian Barang pilihan.']] as const).map(([k, nama, ket]) => <label key={k} className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">{nama}</b><span className="text-base">{ket}</span></span><Switch checked={x[k]} onCheckedChange={(y) => set({ [k]: y })} /></label>)}</div>
      <IsianFoto label="Foto barang" nilai={x.images} maks={6} bantu="Yang pertama jadi foto depannya. Paling bagus fotonya kotak dan terang." onUbah={(images) => set({ images })} />
      <IsianPanjang label="Cerita barangnya" opsional name="story" defaultValue={b.story} maxLength={1000} placeholder="Bahannya apa, ukurannya berapa, enaknya dipakai kapan" className="[&_textarea]:min-h-32" salah={salah.story} />
      <fieldset className="grid gap-3"><legend className="pb-1 font-bold">Barang ini juga dijual di mana?</legend><p className="text-base text-sekunder">Kalau dikosongin, ikut tempat jualan tokomu.</p><IsianTautan tanpaWa nilai={x.links} onUbah={(links) => set({ links })} salah={salah} /></fieldset>
      {(toko.draft.receive.parcel || toko.courier_connected) && <Isian label="Berat per buah" opsional name="weight" inputMode="numeric" defaultValue={b.weight ?? ''} bantu="Dalam gram, sama bungkusnya." salah={salah.weight} />}
    </>}</Formulir>
  );
}
