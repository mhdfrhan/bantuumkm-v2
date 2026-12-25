import { useState } from 'react';
import { View } from 'react-native';
import type { Permintaan } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { rupiah, Samping } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { useLayar } from '@/ui/warna';
import { useAmbil, useRuang } from './ruang';

type Satu = Permintaan & { cabang: string; tempat: string };
const angka = (p: Permintaan) => (p.jenis === 'retur' ? `Uang kembali ${rupiah(Math.abs(Number(p.total)))}` : p.jenis === 'putus' ? `Yang dibayar ${rupiah(Number(p.total))}` : `${rupiah(Number(p.awal))} jadi ${rupiah(Number(p.total))}`);
/** Diskon dan pengembalian yang menunggu kata atasan. Hilang sendiri kalau tidak ada. */
export function DaftarPermintaan() {
  const { bisnis, cabangId, peran } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil(`minta|${bisnis.id}|${cabangId}|${peran}`, async () => {
    const cabang = bisnis.cabang.filter((c) => !cabangId || c.id === cabangId);
    const h = await Promise.all(cabang.map((c) => layanan.permintaan(c.id)));
    return { ok: true as const, data: h.flatMap((x, n) => (x.ok ? x.data.isi.map((p): Satu => ({ ...p, cabang: cabang[n]!.id, tempat: cabang[n]!.nama })) : [])) };
  });
  const isi = dari.data ?? [];
  if (!isi.length) return null;
  const nunggu = isi.filter((p) => p.boleh).length;
  return <Kartu judul={nunggu ? `${nunggu} nunggu persetujuanmu` : 'Permintaanmu masih dicek'}><Petak kolom={lebar >= 820 && isi.length > 1 ? 2 : 1} gap={10}>{isi.map((p, n) => <Samping key={p.id} n={n}><Satuan p={p} banyakCabang={bisnis.cabang.length > 1} onBeres={dari.ulang} /></Samping>)}</Petak></Kartu>;
}
function Satuan({ p, banyakCabang, onBeres }: { p: Satu; banyakCabang: boolean; onBeres: () => void }) {
  const [tolak, aturTolak] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  async function setuju() {
    aturSibuk(true);
    const h = await layanan.putuskan(p.cabang, p.id, true, '');
    aturSibuk(false);
    if (h.ok) kabari('Disetujui'); else ingatkan(h.galat.pesan);
    if (h.ok) onBeres();
  }
  return (
    <Kotak alas="abu" r={24} p={18} gap={12}>
      <Kotak baris antara lipat gap={8}><Lencana nada="tunggu" teks={p.jenis === 'retur' ? 'Kembaliin uang' : p.jenis === 'putus' ? 'Nota tanpa internet' : 'Harga khusus'} /><T s={15} w="sekunder">{p.oleh}{banyakCabang && `, ${p.tempat}`}, {kapan(p.waktu)}</T></Kotak>
      <View><B>{p.judul}</B><T angka>{angka(p)}</T></View>
      <T w="sekunder">Alasannya: {p.alasan}</T>
      {!p.boleh ? <B>Nunggu dicek</B> : tolak
        ? <Formulir tombol="Tolak" kirim={(d) => layanan.putuskan(p.cabang, p.id, false, d('catatan'))} onBeres={() => { kabari('Ditolak'); onBeres(); }}>{(salah) => <Isian label="Kenapa ditolak?" name="catatan" maks={160} salah={salah.catatan} />}</Formulir>
        : <Kotak baris gap={8}><Tombol penuh teks="Setujui" mati={sibuk} onTekan={setuju} /><Tombol penuh gaya="putih" teks="Tolak" onTekan={() => aturTolak(true)} /></Kotak>}
    </Kotak>
  );
}
