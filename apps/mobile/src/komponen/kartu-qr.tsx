import { useMemo, useRef } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { ATAP, HIASAN, KARTU, kartuQr, KOTAK_QR, LEMBAR, LOGO_KARTU, WARNA_KARTU, type IsiKartu } from '@bantu/data/kartu-qr';
import { bagikanBerkas } from '@/lib/unduh';
import { Tombol } from '@/ui/dasar';
import { ingatkan } from '@/ui/kabar';
import { HURUF } from '@/ui/warna';

const U = 260;
/** Yang tampil di layar persis gambar yang dibagikan. Digambar di HP ini, isinya nggak dikirim ke layanan mana pun. */
export function KartuQr({ isi, judul, ajakan, bawah, nama }: IsiKartu & { nama: string }) {
  const k = useMemo(() => kartuQr({ isi, judul, ajakan, bawah }), [isi, judul, ajakan, bawah]);
  const svg = useRef<Svg>(null);
  const simpan = () => new Promise<boolean>((jadi) => {
    const s = svg.current;
    if (!s || Platform.OS === 'web') { jadi(false); return; }
    const batas = setTimeout(() => jadi(false), 8000);
    s.toDataURL((png) => { clearTimeout(batas); void bagikanBerkas(Uint8Array.from(atob(png.replace(/\s/g, '')), (c) => c.charCodeAt(0)), `${nama}.png`, 'image/png').then(jadi); }, { width: KARTU.lebar, height: KARTU.tinggi });
  });
  return k && <>
    <View accessible accessibilityRole="image" accessibilityLabel={`Kartu QR ${judul}`} style={{ alignSelf: 'center', borderRadius: 24, overflow: 'hidden' }}>
      <Svg ref={svg} width={U} height={(U * KARTU.tinggi) / KARTU.lebar} viewBox={`0 0 ${KARTU.lebar} ${KARTU.tinggi}`}>
        <Rect width={KARTU.lebar} height={KARTU.tinggi} fill={WARNA_KARTU.alas} />
        {HIASAN.map((h) => <Circle key={h.x} cx={h.x} cy={h.y} r={h.r} fill={WARNA_KARTU.terang} opacity={0.18} />)}
        {ATAP.map((a) => <Path key={a.jalur} d={a.jalur} fill={a.warna} />)}
        <Rect x={LEMBAR.x} y={LEMBAR.y} width={LEMBAR.lebar} height={LEMBAR.tinggi} rx={LEMBAR.sudut} fill={WARNA_KARTU.putih} />
        <G transform={`translate(${KOTAK_QR.x} ${KOTAK_QR.y}) scale(${k.qr.skala})`}><Path d={k.qr.jalur} fill="#000" /></G>
        <G transform={`translate(${LOGO_KARTU.x} ${LOGO_KARTU.y}) scale(${LOGO_KARTU.skala})`}>{LOGO_KARTU.jalur.map((l) => <Path key={l.warna} d={l.d} fill={l.warna} />)}</G>
        {k.tulisan.map((t) => <Text key={t.y} x={t.x} y={t.y} fontSize={t.besar} fontFamily={t.tebal ? HURUF.x : HURUF.m} fill={t.warna} textAnchor={t.kiri ? 'start' : 'middle'}>{t.teks}</Text>)}
      </Svg>
    </View>
    <Tombol u="besar" teks="Bagikan gambarnya" onTekan={async () => { if (!(await simpan())) ingatkan('Gambarnya belum bisa dibagikan dari sini. Bagikan tautannya aja.'); }} />
  </>;
}
