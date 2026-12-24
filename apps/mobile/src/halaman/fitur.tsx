import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { PEMILIK } from '@bantu/data/peran';
import type { FiturPaket } from '@bantu/data/langganan';
import { cariModul, cariSub, modulAktif, peta } from '@bantu/data/peta';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { ingatkan, kabari } from '@/ui/kabar';
import { Saklar } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { Halaman } from '@/komponen/kerangka';
import { TanpaIzin, useRuang } from '@/komponen/ruang';

export default function Fitur() {
  const { bisnis, modul, peran, aktif, kunciPaket, sesi, muatUlang } = useRuang();
  const { isi: lebar } = useLayar();
  const router = useRouter();
  const [ubah, aturUbah] = useState<string | null>(null);
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  if (peran !== PEMILIK) return <Halaman><TanpaIzin /></Halaman>;
  const sub = cariSub(bisnis.subkategori)!;
  const bawaan = new Set(modulAktif({ pola: sub.pola, modul_tambahan: [] }));
  const pilihan = [...new Set([...sub.modul_tambahan, ...sub.modul_opsional, ...peta.modul_pilihan])].filter((k) => !bawaan.has(k));
  async function atur(k: string, nyala: boolean) {
    aturUbah(k);
    const h = await layanan.aturFitur(bisnis.id, k, nyala);
    if (h.ok) { await muatUlang(); kabari(`${cariModul(k)!.nama} ${nyala ? 'nyala' : 'dimatiin'}`); } else ingatkan(h.galat.pesan);
    aturUbah(null);
  }
  const kepala = (judul: string, ket: string) => <View style={{ paddingHorizontal: 12, paddingTop: 4 }}><Judul>{judul}</Judul><T w="sekunder">{ket}</T></View>;
  return (
    <Halaman>
      {kepala('Udah termasuk, tinggal nyalain', `Pilihan ini khusus buat ${sub.nama}. Dimatiin pun, catatan lamanya nggak hilang.`)}
      <Petak kolom={lebar >= 760 ? 2 : 1} gap={8}>{pilihan.map((k) => {
        const m = cariModul(k)!;
        const kunci = kunciPaket(k);
        if (kunci) return <Tekan key={k} skala={0.985} label={`${m.nama}, ada di paket ${kunci.paket}`} onTekan={() => aturNaik(kunci)} style={{ minHeight: 62, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: W.putih, flexDirection: 'row', alignItems: 'center', gap: 16 }}><Kotak isi gap={1}><B>{m.nama}</B><T s={16} w="sekunder">{m.guna}</T></Kotak><Lencana nada="tunggu" teks={`Paket ${kunci.paket}`} /></Tekan>;
        /* Tetap nyala karena menu lain membutuhkannya. */
        const terkunci = aktif(k) && modul.some((x) => x.kunci !== k && cariModul(x.kunci)!.butuh.includes(k));
        return <Saklar key={k} alas="putih" judul={m.nama} ket={terkunci ? 'Dibutuhin menu lain, jadi tetap nyala.' : m.guna} nyala={aktif(k)} mati={ubah !== null || terkunci} onUbah={(v) => void atur(k, v)} />;
      })}</Petak>
      {!pilihan.length && <T style={{ paddingHorizontal: 12 }}>Semua yang kamu butuhin udah nyala.</T>}
      <Kartu alas="krem" judul="Butuh yang lebih?"><T>Ada fitur tambahan yang cocok buat {sub.nama}. Dibeli satu-satu, sesuai yang kamu perlu.</T><Tombol teks="Lihat fitur tambahan" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.replace('/tambahan' as never)} /></Kartu>
      <Kartu judul={`Paket ${sesi.langganan.paket}`}><T w="sekunder">Lihat isinya dan bandingin sama paket lain.</T><Tombol gaya="kedua" teks="Lihat paketku" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.replace('/paket' as never)} /></Kartu>
      <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={(f) => atur(f.kunci, true)} />
    </Halaman>
  );
}
