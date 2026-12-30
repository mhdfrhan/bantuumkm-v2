import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { FingerprintIcon } from 'lucide-react-native';
import { cariPola, cariSub } from '@bantu/data/peta';
import { RuangAkun } from '@/komponen/akun';
import { temaPola } from '@/komponen/tema';
import { contoh, layanan, tungguSambungan, type contoh as Percobaan } from '@/lib/layanan';
import { useOrang } from '@/lib/orang';
import { masukSidik, useSidik } from '@/lib/sidik';
import { LayarPetugas } from '@/komponen/kunci-layar';
import { B, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Formulir, GalatUmum, Isian, IsianSandi } from '@/ui/isian';
import { W } from '@/ui/warna';

export default function Masuk() {
  const router = useRouter();
  /* Yang udah pernah masuk di HP ini cukup pakai PIN-nya. */
  const dikenal = useOrang().filter((x) => x.pin).length;
  const [pin, aturPin] = useState(false);
  if (pin) return <LayarPetugas memilih onBatal={() => aturPin(false)} onBeres={() => router.replace('/ringkasan')} />;
  return (
    <RuangAkun judul="Halo lagi!" ket="Masuk buat lanjut ngurus usahamu." gambar={['toko', 'koin', 'label']} alas="terang">
      <Formulir tombol="Masuk" sibukTeks="Lagi masuk" sambung={tungguSambungan} kirim={(d) => layanan.masuk(d('wa'), d('sandi'))} onBeres={() => router.replace('/ringkasan')}>
        {() => <><Isian label="Nomor WA" name="wa" jenis="tel" isiOtomatis="tel" contoh="0812 0000 0000" /><View><IsianSandi label="Kata sandi" name="sandi" /><View style={{ alignSelf: 'flex-end' }}><Tekan peran="link" onTekan={() => router.push('/lupa-sandi')} style={{ minHeight: 44, justifyContent: 'center' }}><B>Lupa kata sandi?</B></Tekan></View></View></>}
      </Formulir>
      {dikenal > 0 && <Tombol gaya="kedua" luar={{ marginTop: 12 }} teks="Masuk pakai PIN" onTekan={() => aturPin(true)} />}
      <PakaiSidik />
      <View style={{ paddingTop: 22, gap: 10 }}>
        <T rata="center" w="sekunder">Belum punya akun?</T>
        <Kotak baris gap={10}><Tombol gaya="kedua" luar={{ flex: 1 }} teks="Daftar" onTekan={() => router.push('/daftar')} /><Tombol gaya="kedua" luar={{ flex: 1 }} teks="Undangan" label="Punya undangan kerja" onTekan={() => router.push('/undangan' as never)} /></Kotak>
      </View>
      {!!contoh && <CobaCepat contoh={contoh} />}
    </RuangAkun>
  );
}
function PakaiSidik() {
  const router = useRouter();
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const daftar = useSidik();
  if (!daftar.length) return null;
  const masuk = async (user: string) => { aturSibuk(true); aturGalat(null); const h = await masukSidik(user); aturSibuk(false); if (h.ok) router.replace('/ringkasan'); else aturGalat(h.galat.pesan); };
  return <View style={{ gap: 12, marginTop: 12 }}>{daftar.map((x) => <Tombol key={x.user} gaya="kedua" Ikon={FingerprintIcon} mati={sibuk} teks={daftar.length > 1 ? `Sidik jari ${x.nama}` : 'Pakai sidik jari'} onTekan={() => void masuk(x.user)} />)}<GalatUmum pesan={galat} /></View>;
}
/** Alat uji coba. Dihapus sebelum rilis, lihat docs/project/SEBELUM_RILIS.md. */
function CobaCepat({ contoh }: { contoh: NonNullable<typeof Percobaan> }) {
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
