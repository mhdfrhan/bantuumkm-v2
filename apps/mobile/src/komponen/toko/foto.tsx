import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { CheckIcon, ImagePlusIcon, Trash2Icon, XIcon } from 'lucide-react-native';
import { ADA_FOTO, pilihFotoToko } from '@/lib/alat-hp';
import { layanan } from '@/lib/layanan';
import { B, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { ingatkan } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { Ambil, useAmbil, useRuang } from '../ruang';

/* Fotonya butuh izin orang tokonya, jadi diambil lewat layanan. Yang disimpan paling banyak 60, supaya HP murah nggak kehabisan memori. */
const LACI = new Map<string, Promise<string | null>>();
function ambil(cabang: string, id: string) {
  const k = `${cabang}|${id}`, ada = LACI.get(k);
  if (ada) return ada;
  const isi = layanan.gambarToko(cabang, id, false).then((h) => { if (h.ok) return h.data; LACI.delete(k); return null; });
  LACI.set(k, isi);
  if (LACI.size > 60) LACI.delete(LACI.keys().next().value!);
  return isi;
}
export function FotoToko({ id, u, r = 18, label }: { id: string; u?: number; r?: number; label?: string }) {
  const { cabang } = useRuang();
  const [isi, atur] = useState<string | null>(null);
  useEffect(() => { let hidup = true; void ambil(cabang, id).then((x) => { if (hidup) atur(x); }); return () => { hidup = false; }; }, [cabang, id]);
  return <View style={[{ borderRadius: r, overflow: 'hidden', backgroundColor: W.abu, aspectRatio: 1 }, u ? { width: u } : { width: '100%' }]}>{!!isi && <Image source={{ uri: isi }} contentFit="cover" accessibilityLabel={label} style={{ flex: 1 }} />}</View>;
}

/** Deretan foto yang dipilih, plus tombol nambah. Yang pertama jadi foto utama. */
export function IsianFoto({ label, bantu, nilai, maks, onUbah }: { label: string; bantu?: string; nilai: string[]; maks: number; onUbah: (id: string[]) => void }) {
  const [buka, atur] = useState(false);
  return (
    <View style={{ gap: 9 }}>
      <B>{label}</B>
      <Petak kolom={3} gap={8}>
        {nilai.map((id, n) => <View key={id}><FotoToko id={id} label={`${label} ${n + 1}`} /><View style={{ position: 'absolute', top: 0, right: 0 }}><Tekan label={`Lepas foto ${n + 1}`} onTekan={() => onUbah(nilai.filter((x) => x !== id))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Kotak tengah alas="putih" r={16} style={{ width: 32, height: 32 }}><XIcon size={19} color={W.teks} strokeWidth={2.4} /></Kotak></Tekan></View></View>)}
        {nilai.length < maks && <Tekan label={`Tambah ${label.toLowerCase()}`} onTekan={() => atur(true)} style={{ aspectRatio: 1, borderRadius: 18, backgroundColor: W.mint, alignItems: 'center', justifyContent: 'center', gap: 4 }}><ImagePlusIcon size={24} color={W.teks} /><B s={16}>Tambah</B></Tekan>}
      </Petak>
      {!!bantu && <T s={16} w="sekunder">{bantu}</T>}
      <Panel buka={buka} onBuka={atur} judul="Pilih foto" ket={maks > 1 ? `Bisa sampai ${maks}.` : undefined}>{buka && <PilihFoto {...{ nilai, maks }} onUbah={(x) => { onUbah(x); if (maks === 1 && x.length) atur(false); }} onBeres={() => atur(false)} />}</Panel>
    </View>
  );
}
function PilihFoto({ nilai, maks, onUbah, onBeres }: { nilai: string[]; maks: number; onUbah: (id: string[]) => void; onBeres: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`foto-toko|${cabang}`, () => layanan.daftarFotoToko(cabang));
  const [sibuk, aturSibuk] = useState(false);
  const [hapus, aturHapus] = useState(false);
  async function unggah() {
    aturSibuk(true);
    const f = await pilihFotoToko();
    if (f === null) ingatkan('Fotonya nggak kebaca. Pakai JPG atau PNG, ya.');
    if (f) {
      const h = await layanan.tambahFotoToko(cabang, f);
      if (h.ok) { dari.ulang(); if (maks === 1) onUbah([h.data.id]); else if (nilai.length < maks) onUbah([...nilai, h.data.id]); } else ingatkan(h.galat.pesan);
    }
    aturSibuk(false);
  }
  return <>
    {ADA_FOTO ? <Tombol u="besar" Ikon={ImagePlusIcon} mati={sibuk} teks={sibuk ? 'Lagi diunggah' : 'Ambil dari galeri'} onTekan={() => void unggah()} /> : <Kotak alas="krem" r={22} p={18}><T>Foto baru diunggah dari dashboard di web dulu, ya. Yang udah ada bisa dipilih di sini.</T></Kotak>}
    <Ambil dari={dari}>{(d) => d.items.length ? <>
      <Kotak baris antara gap={10}><T s={16} w="sekunder">{d.items.length} dari {d.limit} foto</T><Tombol u="kecil" gaya="kedua" teks={hapus ? 'Selesai hapus' : 'Hapus foto'} onTekan={() => aturHapus(!hapus)} /></Kotak>
      <Petak kolom={3} gap={8}>{d.items.map((f, n) => {
        const ke = nilai.indexOf(f.id), tanda = hapus ? !f.used && ke < 0 : ke >= 0;
        return <Tekan key={f.id} label={hapus ? `Hapus foto ${n + 1}` : `Foto ${n + 1}`} keadaan={{ selected: !hapus && ke >= 0 }} mati={hapus && (f.used || ke >= 0)} style={{ borderRadius: 18, borderWidth: 4, borderColor: ke >= 0 && !hapus ? W.hijau : W.kosong }} onTekan={async () => {
          if (hapus) { const h = await layanan.hapusFotoToko(cabang, f.id); if (h.ok) dari.ulang(); else ingatkan(h.galat.pesan); return; }
          if (ke >= 0) onUbah(nilai.filter((x) => x !== f.id)); else if (maks === 1) onUbah([f.id]); else if (nilai.length < maks) onUbah([...nilai, f.id]); else ingatkan(`Paling banyak ${maks} foto. Lepas satu dulu, ya.`);
        }}><FotoToko id={f.id} r={14} />{tanda && <Kotak tengah r={15} style={{ position: 'absolute', top: 6, right: 6, width: 30, height: 30, backgroundColor: hapus ? W.bahaya : W.hijau }}>{hapus ? <Trash2Icon size={17} color={W.putih} /> : maks > 1 ? <B s={16} w="putih">{ke + 1}</B> : <CheckIcon size={18} color={W.putih} strokeWidth={3} />}</Kotak>}</Tekan>;
      })}</Petak>
      {hapus && <T s={16} w="sekunder">Yang pudar masih dipakai di tokomu, jadi lepas dulu dari sana.</T>}
      {!hapus && maks > 1 && <Tombol gaya="kedua" teks={`Pakai ${nilai.length} foto`} onTekan={onBeres} />}
    </> : <Kotak alas="abu" r={22} p={18}><T>Belum ada foto. Yang kamu unggah disimpan di sini, jadi bisa dipakai lagi.</T></Kotak>}</Ambil>
  </>;
}
