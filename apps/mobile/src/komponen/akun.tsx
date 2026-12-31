import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Judul, Kotak, T } from '@/ui/dasar';
import { Gambar, Logo, type NamaGambar } from '@/ui/gambar';
import { Batang, Langkah, Lompat, Maju, Naik } from '@/ui/gerak';
import { GulungKetik, useKetik } from '@/ui/ketik';
import { useLayar, W, type Warna } from '@/ui/warna';

/** Kerangka masuk, lupa kata sandi, dan daftar: isian di satu sisi, benda 3D di sisi lain. */
export function RuangAkun({ judul, ket, gambar, alas, atas, langkah, kunci, arah = 1, children }: { judul: string; ket: string; gambar: [NamaGambar, NamaGambar, NamaGambar]; alas: Warna; atas?: ReactNode; /** Langkah ke berapa dari tiga. */ langkah?: number; /** Diisi kalau isinya berganti di layar yang sama. */ kunci?: string; /** -1 waktu mundur. */ arah?: number; children: ReactNode }) {
  const { lebar, tinggi, aman, kecil } = useLayar();
  const ketik = useKetik();
  const dua = lebar >= 820 || (lebar > tinggi && lebar >= 640);
  const kepala = <><Judul s={kecil ? 34 : 44}>{judul}</Judul><T s={18} w="sekunder" style={{ paddingTop: 8, paddingBottom: 24 }}>{ket}</T></>;
  const luas = dua ? Math.min(lebar * 0.24, tinggi * 0.5) : 140;
  return (
    <View style={{ flex: 1, backgroundColor: W.putih, flexDirection: dua ? 'row-reverse' : 'column', paddingTop: aman.top + 10, paddingLeft: aman.left + 10, paddingRight: aman.right + 10, paddingBottom: dua ? aman.bottom + 10 : 0 }}>
      {(dua || !ketik) && (
        <View aria-hidden style={{ backgroundColor: W[alas], borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', height: dua ? undefined : 164, flex: dua ? 1 : undefined }}>
          <Lompat key={gambar[0]}><Gambar nama={gambar[0]} u={luas} kecil={!dua} /></Lompat>
          <Lompat n={4} style={{ position: 'absolute', top: '9%', right: '7%' }}><Gambar nama={gambar[1]} u={luas * 0.45} style={{ transform: [{ rotate: '12deg' }] }} /></Lompat>
          <Lompat n={6} style={{ position: 'absolute', bottom: '7%', left: '6%' }}><Gambar nama={gambar[2]} u={luas * 0.45} style={{ transform: [{ rotate: '-8deg' }] }} /></Lompat>
        </View>
      )}
      <GulungKetik ketik={ketik} tutup={dua ? Math.max(ketik - aman.bottom - 10, 0) : ketik} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: kecil ? 10 : 28, paddingTop: 20, paddingBottom: Math.max(aman.bottom, ketik) + 32 }}>
        <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1 }}>
          {atas ?? <Logo t={32} />}
          {langkah !== undefined && <Kotak baris gap={8} accessibilityLabel={`Langkah ${langkah} dari 3`} style={{ paddingTop: 20 }}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1 }}><Batang bagian={langkah >= n ? 1 : 0} warna="terang" t={10} /></View>)}</Kotak>}
          {kunci === undefined ? <View style={{ marginVertical: dua ? 'auto' : 0, paddingTop: 24 }}>
            <Naik key={judul}>{kepala}</Naik>
            <Naik n={2}>{children}</Naik>
          </View> : <Langkah key={kunci} arah={arah} style={{ marginVertical: dua ? 'auto' : 0, paddingTop: 24 }}>
            <Maju arah={arah}>{kepala}</Maju>
            <Maju n={2} arah={arah}>{children}</Maju>
          </Langkah>}
        </View>
      </GulungKetik>
    </View>
  );
}
