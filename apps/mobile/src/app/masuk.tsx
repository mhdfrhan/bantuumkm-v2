import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { cariPola, cariSub } from '@bantu/data/peta';
import { RuangAkun } from '@/komponen/akun';
import { temaPola } from '@/komponen/tema';
import { contoh, layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tautan, Tekan } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Formulir, GalatUmum, Isian, IsianSandi } from '@/ui/isian';
import { W } from '@/ui/warna';

export default function Masuk() {
  const router = useRouter();
  return (
    <RuangAkun judul="Halo lagi!" ket="Masuk buat lanjut ngurus usahamu." gambar={['toko', 'koin', 'label']} alas="terang">
      <Formulir tombol="Masuk" kirim={(d) => layanan.masuk(d('wa'), d('sandi'))} onBeres={() => router.replace('/ringkasan')}>
        {() => <><Isian label="Nomor WA" name="wa" jenis="tel" isiOtomatis="tel" contoh="0812 0000 0000" /><IsianSandi label="Kata sandi" name="sandi" /></>}
      </Formulir>
      <Kotak baris antara lipat style={{ columnGap: 24, paddingTop: 10 }}><Tautan teks="Lupa kata sandi?" onTekan={() => router.push('/lupa-sandi')} /><Tautan teks="Belum punya akun? Daftar" onTekan={() => router.push('/daftar')} /><Tautan teks="Punya undangan kerja?" onTekan={() => router.push('/undangan' as never)} /></Kotak>
      <CobaCepat />
    </RuangAkun>
  );
}
/** Alat uji coba. Dihapus sebelum rilis, lihat docs/project/SEBELUM_RILIS.md. */
function CobaCepat() {
  const router = useRouter();
  const [galat, aturGalat] = useState<string | null>(null);
  return (
    <View style={{ gap: 12, marginTop: 14, paddingTop: 22, borderTopWidth: 2, borderColor: W.garis }}>
      <Judul s={20}>Mau lihat-lihat dulu?</Judul>
      <T s={16} w="sekunder">Langsung kebuka tanpa daftar. Bebas nambah, ubah, atau hapus isinya. Semuanya cuma tersimpan di HP ini.</T>
      {contoh.usaha.map((u) => {
        const { pola, nama } = cariSub(u.subkategori)!;
        return <Tekan key={u.kunci} skala={0.97} onTekan={() => { if (contoh.buka(u.kunci)) router.replace('/ringkasan'); else aturGalat('Penyimpanan HP nggak bisa dipakai, jadi usaha contohnya belum bisa dibuka.'); }} style={{ backgroundColor: W.mint, borderRadius: 24, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}><Gambar nama={temaPola(pola).gambar} u={60} /><Kotak isi><B s={18}>{u.nama}</B><T s={16} w="sekunder">{nama}, {cariPola(pola).nama.toLowerCase()}</T></Kotak></Tekan>;
      })}
      <GalatUmum pesan={galat} />
    </View>
  );
}
