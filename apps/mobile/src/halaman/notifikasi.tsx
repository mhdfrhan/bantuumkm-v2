import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { BellIcon, TriangleAlertIcon } from 'lucide-react-native';
import { hariNotif, rincianNotif } from '@bantu/data/notifikasi';
import { formatJam } from '@bantu/data/waktu';
import { Halaman } from '@/komponen/kerangka';
import { useNotifikasi } from '@/komponen/notifikasi';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { W } from '@/ui/warna';

/** Riwayat notifikasi yang lagi masuk. Isinya beda tiap peran, dan rinciannya dibuka di panel. */
export default function HalamanNotifikasi() {
  const { isi, belum, baca } = useNotifikasi();
  const [saring, aturSaring] = useState<'semua' | 'belum'>('semua');
  const [lihat, aturLihat] = useState<string | null>(null);
  const x = isi.find((n) => n.id === lihat);
  const tampil = isi.filter((n) => saring === 'semua' || !n.dibaca);
  const hari = [...new Set(tampil.map((n) => hariNotif(n.waktu)))];
  return (
    <Halaman>
      <T s={16} w="sekunder" style={{ paddingHorizontal: 12 }}>Selama percobaan, isi notifikasinya karangan.</T>
      <Keping label="Saring" nyala="hijau" opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'belum', teks: belum ? `Belum dibaca (${belum})` : 'Belum dibaca' }] as const} nilai={saring} onUbah={aturSaring} />
      {!tampil.length && <Keadaan gambar="kopi" judul={isi.length ? 'Udah kebaca semua' : 'Belum ada notifikasi'}>Kabar baru bakal muncul di sini.</Keadaan>}
      {hari.map((h) => <View key={h} style={{ gap: 9 }}><Judul s={18} style={{ paddingHorizontal: 12, paddingTop: 4 }}>{h}</Judul><Daftar>{tampil.filter((n) => hariNotif(n.waktu) === h).map((n, i) => {
        const Ikon = n.penting ? TriangleAlertIcon : BellIcon;
        return <Baris key={n.id} n={i} depan={<Kotak alas={n.penting ? 'peach' : 'terang'} tengah r={22} style={{ width: 44, height: 44 }}><Ikon size={20} color={W.teks} /></Kotak>} judul={n.judul} ket={n.ringkas} kanan={<><T s={16} w="sekunder">{formatJam(n.waktu)}</T>{!n.dibaca && <Lencana nada="aman" teks="Baru" />}</>} onTekan={() => { aturLihat(n.id); baca([n.id]); }} />;
      })}</Daftar></View>)}
      {belum > 0 && <Tombol gaya="polos" teks="Tandai udah dibaca" onTekan={() => baca(isi.map((n) => n.id))} />}
      <Panel buka={!!x} onBuka={() => aturLihat(null)} judul={x?.judul ?? ''} ket={x?.ringkas} kaki={x?.buka ? <Tombol u="besar" teks={x.buka.teks} onTekan={() => { aturLihat(null); router.replace(`/${x.buka!.modul}` as never); }} /> : undefined}>
        {!!x && <View style={{ gap: 16 }}>{x.penting && <Lencana nada="tunggu" teks="Perlu dicek" />}{rincianNotif(x).map((r) => <View key={r.nama}><T s={16} w="sekunder">{r.nama}</T><B>{r.isi}</B></View>)}</View>}
      </Panel>
    </Halaman>
  );
}
