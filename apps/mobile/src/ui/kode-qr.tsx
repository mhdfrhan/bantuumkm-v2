import { useMemo, useRef } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { buatQr, jalurQr } from '@bantu/data/qr';
import { bagikanBerkas } from '@/lib/unduh';
import { W } from './warna';

/** Digambar di HP ini. Isinya nggak pernah dikirim ke layanan gambar mana pun. `simpan` membagikan gambarnya, buat yang bayar dari HP yang sama. */
export function useKodeQr(isi: string) {
  const m = useMemo(() => { const q = buatQr(isi); return q && { sisi: q.length + 8, jalur: jalurQr(q) }; }, [isi]);
  const svg = useRef<Svg>(null);
  const simpan = (nama: string) => new Promise<boolean>((jadi) => {
    const s = svg.current;
    if (!s || Platform.OS === 'web') { jadi(false); return; }
    const batas = setTimeout(() => jadi(false), 8000);
    s.toDataURL((png) => { clearTimeout(batas); void bagikanBerkas(Uint8Array.from(atob(png.replace(/\s/g, '')), (c) => c.charCodeAt(0)), `${nama}.png`, 'image/png').then(jadi); }, { width: 900, height: 900 });
  });
  const gambar = (u: number, label: string) => m && <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: W.putih }}><Svg ref={svg} width={u} height={u} viewBox={`-4 -4 ${m.sisi} ${m.sisi}`}><Rect x={-4} y={-4} width={m.sisi} height={m.sisi} fill="#fff" /><Path d={m.jalur} fill="#000" /></Svg></View>;
  return { gambar, simpan };
}
