import { View } from 'react-native';
import { contohFitur, type BagianContoh } from '@bantu/data/contoh-fitur';
import { B, Judul, Kotak, T } from '@/ui/dasar';
import { Gelembung } from '@/ui/obrolan';
import { W } from '@/ui/warna';

/** Gambaran fitur yang belum dipunyai, pakai angka karangan. Nggak muncul kalau fiturnya nggak punya contoh. */
export function ContohFitur({ kunci }: { kunci: string }) {
  const isi = contohFitur(kunci);
  if (!isi) return null;
  return (
    <Kotak alas="abu" r={28} p={18} gap={14}>
      <View><Judul s={20}>Nanti tampilannya begini</Judul><T s={16} w="sekunder">Cuma contoh, bukan catatan usahamu.</T></View>
      {isi.map((b, n) => <Bagian key={n} b={b} />)}
    </Kotak>
  );
}
function Bagian({ b }: { b: BagianContoh }) {
  if (b.jenis === 'obrolan') return <View style={{ gap: 10 }}>{b.isi.map((x) => <Gelembung key={x.teks} dari={x.dari} alas="putih">{x.teks}</Gelembung>)}</View>;
  if (b.jenis === 'angka') return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{b.isi.map((x) => <Kotak key={x.nama} alas="putih" r={22} px={16} py={13} style={{ flexGrow: 1, flexBasis: 130 }}><T s={16} w="sekunder">{x.nama}</T><T x s={21}>{x.nilai}</T></Kotak>)}</View>;
  return (
    <Kotak alas="putih" r={22} p={16} gap={14}>
      {!!b.judul && <B>{b.judul}</B>}
      {b.jenis === 'batang'
        ? b.isi.map((x) => <View key={x.nama} style={{ gap: 7 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}><T>{x.nama}</T><B>{x.nilai}</B></View><View style={{ height: 11, borderRadius: 6, backgroundColor: W.abu, overflow: 'hidden' }}><View style={{ width: `${x.isi}%`, height: 11, borderRadius: 6, backgroundColor: W.hijau }} /></View></View>)
        : b.isi.map((x) => <View key={x.nama} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><View style={{ flex: 1 }}><B>{x.nama}</B><T s={16} w="sekunder">{x.ket}</T></View>{!!x.kanan && <B rata="right" style={{ maxWidth: '45%' }}>{x.kanan}</B>}</View>)}
    </Kotak>
  );
}
