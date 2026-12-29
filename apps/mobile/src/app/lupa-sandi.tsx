import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ALAMAT } from '@bantu/data/pengaturan';
import { jalanPulih, TAHAP_PULIH as TAHAP, TULISAN_PULIH, WA_BERHENTI, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih, Hasil, PesanWa } from '@bantu/data/tipe';
import { KODE_CONTOH } from '@/lib/sumber';
import { RuangAkun } from '@/komponen/akun';
import { KirimWa } from '@/komponen/kirim-wa';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { ingatkan } from '@/ui/kabar';

const KONTAK = `${ALAMAT.web}/kontak`;
const keTim = () => void Linking.openURL(KONTAK).catch(() => ingatkan(`Buka ${KONTAK} dari browser, ya.`));
export default function LupaSandi() {
  const router = useRouter();
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  /** null berarti masih dicek jalan mana yang bisa ngirim kode. */
  const [tahap, aturTahap] = useState<TahapPulih | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [email, aturEmail] = useState('');
  const [nomor, aturNomor] = useState('');
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  const cek = async () => { aturSibuk(true); const h = await layanan.caraPulih(); aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); aturSibuk(false); };
  useEffect(() => { void layanan.caraPulih().then((h) => { aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); }); }, []);
  /** Salah satunya bisa aja baru mati. Yang masih bisa ngirim langsung dibukain. */
  const jaga = async <X,>(h: Promise<Hasil<X>>) => { const x = await h; if (!x.ok && (x.galat.kode === 'wa_mati' || x.galat.kode === 'email_mati')) { ingatkan(x.galat.pesan); await cek(); } return x; };
  const baru = (salah: Record<string, string>, dari: string) => <><Isian label={`Kode dari ${dari}`} name="kode" jenis="angka" maks={8} isiOtomatis="one-time-code" salah={salah.kode} /><IsianSandi label="Kata sandi baru" name="kata_sandi" baru bantu="Minimal 8 karakter." salah={salah.kata_sandi} /></>;
  if (!tahap) return <RuangAkun judul={TAHAP.nomor.judul} ket="Tunggu sebentar, ya." gambar={['laptop', 'label', 'koin']} alas="biru"><View style={{ height: 160 }} /></RuangAkun>;
  const berhenti = tahap === 'wa' && !!cara && !cara.wa;
  return (
    <RuangAkun {...(berhenti ? WA_BERHENTI : TAHAP[tahap])} gambar={['laptop', 'label', 'koin']} alas="biru">
      {tahap === 'beres' && <Tombol u="besar" teks="Masuk" onTekan={() => router.replace('/masuk')} />}
      {(tahap === 'mati' || tahap === 'putus') && <View style={{ gap: 16 }}>
        {tahap === 'mati' && <Kotak alas="krem" r={24} p={18} gap={10}><T>{TULISAN_PULIH.masih_masuk}</T><T>{TULISAN_PULIH.tim}</T></Kotak>}
        <Tombol u="besar" teks={sibuk ? 'Lagi dicek' : 'Coba lagi'} mati={sibuk} onTekan={() => void cek()} />
        {tahap === 'mati' && <Tautan teks="Hubungi tim" onTekan={keTim} />}
        <Tautan teks="Balik ke halaman masuk" onTekan={() => router.replace('/masuk')} />
      </View>}
      {tahap === 'email' && !!cara?.wa_berhenti && <Kotak alas="krem" r={16} px={18} py={13} style={{ marginBottom: 16 }}><T>{TULISAN_PULIH.pindah_email}</T></Kotak>}
      {tahap === 'nomor' && <Formulir key="nomor" tombol="Lanjut" kirim={() => jaga(layanan.mintaKodeWa(nomor.trim()))} onBeres={(p) => { aturPesan(p); aturTahap('wa'); }}>{(salah) => <Isian label="Nomor WA" name="nomor_wa" jenis="tel" isiOtomatis="tel" nilai={nomor} onUbah={aturNomor} contoh="0812 3456 7890" salah={salah.nomor_wa} />}</Formulir>}
      {tahap === 'wa' && !!pesan && <Formulir key="wa" tombol="Ganti kata sandi" kirim={(d) => layanan.gantiSandiWa(nomor.trim(), d('kode'), d('kata_sandi'))} onBeres={() => aturTahap('beres')}>{(salah) => <><KirimWa pesan={pesan} dari={nomor.trim()} onCara={aturCara} lain={(c) => (c.email ? <Tombol gaya="kedua" teks="Pakai email" onTekan={() => aturTahap('email')} /> : <Tombol gaya="kedua" teks="Hubungi tim" onTekan={keTim} />)} />{baru(salah, 'WA')}</>}</Formulir>}
      {tahap === 'email' && <Formulir key="email" tombol="Kirim kodenya" kirim={() => jaga(layanan.mintaKodeSandi(email.trim()))} onBeres={() => aturTahap('kode')}>{(salah) => <Isian label="Email" name="email" jenis="email" isiOtomatis="email" nilai={email} onUbah={aturEmail} contoh="nama@email.com" salah={salah.email} />}</Formulir>}
      {tahap === 'kode' && <Formulir key="kode" tombol="Ganti kata sandi" kirim={(d) => layanan.gantiSandi(email.trim(), d('kode'), d('kata_sandi'))} onBeres={() => aturTahap('beres')}>{(salah) => <>{!!KODE_CONTOH && <Kotak alas="krem" r={16} px={18} py={13}><T>Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <B>{KODE_CONTOH}</B>.</T></Kotak>}{baru(salah, 'email')}</>}</Formulir>}
      {tahap === 'wa' && !berhenti && <T s={16} w="sekunder" style={{ paddingTop: 18 }}>Nggak dibalas? Berarti nomornya beda, atau belum pernah dicek di Akunku. {cara?.email ? 'Pakai email, atau hubungi tim.' : 'Hubungi tim, ya.'}</T>}
      {tahap === 'email' && <T s={16} w="sekunder" style={{ paddingTop: 18 }}>Nggak pernah isi email? Hubungi tim, ya.</T>}
      {(tahap === 'email' || (tahap === 'wa' && !berhenti)) && <Tautan teks="Hubungi tim" onTekan={keTim} />}
      {tahap === 'wa' && !berhenti && <Tautan teks="Ganti nomor" onTekan={() => aturTahap('nomor')} />}
      {tahap === 'kode' && <Tautan teks="Ganti email" onTekan={() => aturTahap('email')} />}
      {(tahap === 'nomor' || tahap === 'wa') && !berhenti && !!cara?.email && <Tautan teks="Pakai email aja" onTekan={() => aturTahap('email')} />}
      {tahap === 'email' && !!cara?.wa && <Tautan teks="Pakai WA aja" onTekan={() => aturTahap('nomor')} />}
      {(tahap === 'nomor' || tahap === 'email') && <Tautan teks="Balik ke halaman masuk" onTekan={() => router.replace('/masuk')} />}
    </RuangAkun>
  );
}
