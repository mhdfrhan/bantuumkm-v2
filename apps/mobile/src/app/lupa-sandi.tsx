import { useState } from 'react';
import { useRouter } from 'expo-router';
import { KODE_CONTOH } from '@/lib/sumber';
import { RuangAkun } from '@/komponen/akun';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';

const TAHAP = {
  email: { judul: 'Lupa kata sandi?', ket: 'Santai. Tulis email yang kamu isi waktu daftar, nanti kami kirim kodenya.' },
  kode: { judul: 'Cek email kamu', ket: 'Kalau emailnya terdaftar, kode 6 angka udah kami kirim.' },
  beres: { judul: 'Udah diganti!', ket: 'Sekarang masuk pakai kata sandi yang baru, ya.' },
} as const;
export default function LupaSandi() {
  const router = useRouter();
  const [tahap, aturTahap] = useState<keyof typeof TAHAP>('email');
  const [email, aturEmail] = useState('');
  return (
    <RuangAkun {...TAHAP[tahap]} gambar={['laptop', 'label', 'koin']} alas="biru">
      {tahap === 'beres' && <Tombol u="besar" teks="Masuk" onTekan={() => router.replace('/masuk')} />}
      {tahap === 'email' && <Formulir key="email" tombol="Kirim kodenya" kirim={() => layanan.mintaKodeSandi(email.trim())} onBeres={() => aturTahap('kode')}>{(salah) => <Isian label="Email" name="email" jenis="email" isiOtomatis="email" nilai={email} onUbah={aturEmail} contoh="nama@email.com" salah={salah.email} />}</Formulir>}
      {tahap === 'kode' && (
        <Formulir key="kode" tombol="Ganti kata sandi" kirim={(d) => layanan.gantiSandi(email.trim(), d('kode'), d('kata_sandi'))} onBeres={() => aturTahap('beres')}>
          {(salah) => <>{!!KODE_CONTOH && <Kotak alas="krem" r={16} px={18} py={13}><T>Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <B>{KODE_CONTOH}</B>.</T></Kotak>}<Isian label="Kode 6 angka" name="kode" jenis="angka" maks={6} isiOtomatis="one-time-code" salah={salah.kode} /><IsianSandi label="Kata sandi baru" name="kata_sandi" baru bantu="Minimal 8 karakter." salah={salah.kata_sandi} /></>}
        </Formulir>
      )}
      {tahap === 'kode' ? <Tautan teks="Ganti email" onTekan={() => aturTahap('email')} /> : tahap === 'email' && <><T s={16} w="sekunder" style={{ paddingTop: 18 }}>Nggak pernah isi email? Hubungi kami lewat halaman kontak di web.</T><Tautan teks="Balik ke halaman masuk" onTekan={() => router.replace('/masuk')} /></>}
    </RuangAkun>
  );
}
