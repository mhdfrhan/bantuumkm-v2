import { View } from 'react-native';
import { KODE_CONTOH } from '@bantu/data/layanan-contoh';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Lompat, Naik } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { useLayar } from '@/ui/warna';

/** Muncul saat pemilik pertama kali membuka bagian yang sensitif. */
export function PasangMfa({ onBeres }: { onBeres: () => void }) {
  const { isi } = useLayar();
  const lebar = isi >= 720;
  return (
    <Naik><Kotak alas="putih" r={28} p={lebar ? 28 : 18} gap={lebar ? 28 : 18} style={{ flexDirection: lebar ? 'row' : 'column', alignItems: lebar ? 'center' : 'stretch' }}>
      <Kotak alas="krem" r={24} p={18} tengah style={lebar && { flex: 1, minHeight: 280 }}><Lompat><Gambar nama="laptop" u={lebar ? 200 : 120} kecil={!lebar} /></Lompat></Kotak>
      <View style={[{ gap: 14 }, lebar && { flex: 1.1 }]}>
        <Judul s={28}>Amanin akunmu dulu, ya</Judul>
        <T w="sekunder">Bagian ini isinya penting. Jadi selain kata sandi, kamu perlu kode dari aplikasi autentikator, misalnya Google Authenticator. Pasangnya sekali aja.</T>
        <Kotak alas="abu" r={16} px={18} py={13}><T s={16}>Masih percobaan, jadi belum perlu pasang aplikasinya. Pakai kode <B>{KODE_CONTOH}</B>.</T></Kotak>
        <Formulir tombol="Aktifkan" kirim={(d) => layanan.aktifkanMfa(d('kode'))} onBeres={() => { kabari('Akunmu udah lebih aman'); onBeres(); }}>{(salah) => <Isian label="Kode 6 angka" name="kode" jenis="angka" maks={6} isiOtomatis="one-time-code" salah={salah.kode} />}</Formulir>
      </View>
    </Kotak></Naik>
  );
}
