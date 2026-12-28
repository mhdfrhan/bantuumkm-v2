import { useState } from 'react';
import { SparklesIcon } from 'lucide-react-native';
import { CONTOH_AI, kabarAI, MAKS_TULISAN } from '@bantu/data/isi-ai';
import type { FormAI, IsiAI as Hasil } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { GalatUmum, Isian } from '@/ui/isian';
import { useRuang } from './ruang';

/** Tulis bebas, terus dibaca jadi isian. Mau ngomong? Papan ketik HP sudah punya tombol mikrofon. Nggak ada yang tersimpan sebelum diperiksa. */
export function IsiAI({ form, teksAwal = '', onHasil }: { form: FormAI; teksAwal?: string; onHasil: (h: Hasil, teks: string) => void }) {
  const { cabang } = useRuang();
  const [teks, aturTeks] = useState(teksAwal);
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  async function baca() {
    if (teks.trim().length < 3) { aturGalat('Tulis dulu isinya.'); return; }
    aturSibuk(true); aturGalat(null);
    const h = await layanan.isiOtomatis(cabang, form, teks.trim());
    aturSibuk(false);
    if (h.ok) onHasil(h.data, teks.trim()); else aturGalat(h.galat.isian.teks ?? h.galat.pesan);
  }
  return <>
    <Isian panjang label="Tulis aja semuanya" maks={MAKS_TULISAN} contoh={CONTOH_AI[form]} nilai={teks} onUbah={aturTeks} bantu="Boleh banyak sekaligus. Mau ngomong? Tekan mikrofon di papan ketikmu. Jangan tulis nomor HP atau data pribadi, soalnya dibaca layanan AI dari luar." />
    <GalatUmum pesan={galat} />
    <Tombol u="besar" Ikon={SparklesIcon} mati={sibuk} teks={sibuk ? 'Lagi dibaca' : 'Baca tulisanku'} onTekan={() => void baca()} />
  </>;
}
/** Dipakai di dalam formulir biasa. Hasilnya masuk ke kolomnya, dan tetap harus ditekan Simpan. */
export function PakaiAI({ form, onHasil }: { form: FormAI; onHasil: (h: Hasil) => void }) {
  const [buka, aturBuka] = useState(false);
  const [teks, aturTeks] = useState('');
  const [hasil, aturHasil] = useState<Hasil | null>(null);
  if (buka) return <Kotak alas="abu" r={24} p={16} gap={14}><IsiAI form={form} teksAwal={teks} onHasil={(h, t) => { aturTeks(t); aturHasil(h); aturBuka(false); onHasil(h); }} /><Tombol gaya="polos" teks="Isi manual aja" onTekan={() => aturBuka(false)} /></Kotak>;
  return <><Tombol gaya="kedua" Ikon={SparklesIcon} teks={hasil ? 'Tulis ulang pakai AI' : 'Isi pakai AI'} onTekan={() => aturBuka(true)} />{hasil && <KabarAI h={hasil} />}</>;
}
export const KabarAI = ({ h }: { h: Hasil }) => <Kotak alas="biru" r={22} px={18} py={14}><T><B>Cek dulu sebelum disimpan.</B> {kabarAI(h)}</T></Kotak>;
