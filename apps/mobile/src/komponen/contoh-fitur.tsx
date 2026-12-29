import { Linking, ScrollView, View } from 'react-native';
import { contohFitur, type BagianContoh } from '@bantu/data/contoh-fitur';
import { ALAMAT } from '@bantu/data/pengaturan';
import { ATURAN_TOKO } from '@bantu/data/toko';
import { B, Judul, Kotak, T, Tekan } from '@/ui/dasar';
import { ingatkan } from '@/ui/kabar';
import { Gelembung } from '@/ui/obrolan';
import { PotretToko } from '@/ui/potret-toko';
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
  /* Toko contohnya kebuka di browser, jadi bisa dicoba dari milih barang sampai chat. */
  if (b.jenis === 'toko') return <View style={{ gap: 10 }}><B>Tekan salah satu buat nyoba tokonya</B><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 18 }}>{ATURAN_TOKO.template.map((t) => <Tekan key={t.kunci} peran="link" label={`Coba toko contoh ${t.nama}`} onTekan={() => void Linking.openURL(`${ALAMAT.web}/toko/contoh-${t.kunci}`).catch(() => ingatkan('Tokonya belum bisa dibuka'))} style={{ width: 148, gap: 6 }}><PotretToko kunci={t.kunci} tinggi={250} /><B rata="center">{t.nama}</B></Tekan>)}</ScrollView></View>;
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
