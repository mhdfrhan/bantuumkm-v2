import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ALAMAT } from '@bantu/data/pengaturan';
import { isiTahap, jalanPulih, kodeDimatikan, LANGKAH_PULIH, TAHAP_PULIH as TAHAP, TULISAN_PULIH, WA_BERHENTI, type KeLain, type TahapPulih } from '@bantu/data/pulih';
import type { CaraPulih, Hasil, PesanWa } from '@bantu/data/tipe';
import { KODE_CONTOH } from '@/lib/sumber';
import { CheckIcon } from 'lucide-react-native';
import { RuangAkun } from '@/komponen/akun';
import { JalanLain } from '@/komponen/jalan-lain';
import { KirimWa } from '@/komponen/kirim-wa';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { Lompat } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { W } from '@/ui/warna';

const KONTAK = `${ALAMAT.web}/kontak`;
const keTim = () => void Linking.openURL(KONTAK).catch(() => ingatkan(`Buka ${KONTAK} dari browser, ya.`));
export default function LupaSandi() {
  const router = useRouter();
  const [cara, aturCara] = useState<CaraPulih | null>(null);
  /** null berarti masih dicek jalan mana yang bisa ngirim kode. */
  const [tahap, taruhTahap] = useState<TahapPulih | null>(null);
  const [arah, aturArah] = useState(1);
  const aturTahap = (ke: TahapPulih) => { aturArah((LANGKAH_PULIH[ke] ?? 0) < (LANGKAH_PULIH[tahap ?? 'nomor'] ?? 0) ? -1 : 1); taruhTahap(ke); };
  /** Kode yang udah dicek server, dan layar asalnya. Kata sandi baru cuma ditanya sesudah ini ada. */
  const [bukti, aturBukti] = useState<{ dari: 'wa' | 'kode' | 'tim'; kode: string } | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [email, aturEmail] = useState('');
  const [nomor, aturNomor] = useState('');
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  const cek = async () => { aturSibuk(true); const h = await layanan.caraPulih(); aturCara(h.ok ? h.data : null); aturTahap(jalanPulih(h)); aturSibuk(false); };
  useEffect(() => { void layanan.caraPulih().then((h) => { aturCara(h.ok ? h.data : null); taruhTahap(jalanPulih(h)); }); }, []);
  /** Salah satunya bisa aja baru mati. Yang masih bisa ngirim langsung dibukain. */
  const jaga = async <X,>(h: Promise<Hasil<X>>) => { const x = await h; if (!x.ok && (x.galat.kode === 'wa_mati' || x.galat.kode === 'email_mati')) { ingatkan(x.galat.pesan); await cek(); } return x; };
  /** Server langsung ngasih sesi baru, jadi nggak perlu masuk lagi. */
  const beres = () => { kabari(TULISAN_PULIH.beres); router.replace('/ringkasan'); };
  const pilih = (ke: KeLain) => { if (ke === 'kontak') keTim(); else if (ke === 'masuk') router.replace('/masuk'); else aturTahap(ke); };
  /** Kode yang diketik dicek dulu. Yang lolos dibawa ke langkah berikutnya. */
  const cekKode = async (dari: 'wa' | 'kode' | 'tim', kode: string): Promise<Hasil<{ dari: 'wa' | 'kode' | 'tim'; kode: string }>> => { const h = await layanan.cekKode(dari === 'kode' ? 'email' : dari, dari === 'kode' ? email.trim() : nomor.trim(), kode); return h.ok ? { ok: true, data: { dari, kode } } : h; };
  const cocok = (b: { dari: 'wa' | 'kode' | 'tim'; kode: string }) => { aturBukti(b); aturTahap('sandi'); };
  const simpan = async (sandi: string) => {
    const { dari, kode } = bukti!;
    const h = dari === 'wa' ? await layanan.gantiSandiWa(nomor.trim(), kode, sandi) : dari === 'tim' ? await layanan.gantiSandiTim(nomor.trim(), kode, sandi) : await layanan.gantiSandi(email.trim(), kode, sandi);
    /* Kodenya keburu lewat waktu selagi mikirin kata sandi. */
    if (!h.ok && h.galat.isian.kode) { ingatkan(h.galat.isian.kode); aturTahap(dari); }
    return h;
  };
  const isianKode = (salah: Record<string, string>, dari: string) => <Isian label={`Kode dari ${dari}`} name="kode" jenis="angka" maks={8} isiOtomatis="one-time-code" salah={salah.kode} />;
  if (!tahap) return <RuangAkun judul={TAHAP.nomor.judul} ket="Tunggu sebentar, ya." gambar={['laptop', 'label', 'koin']} alas="biru"><View style={{ height: 160 }} /></RuangAkun>;
  const berhenti = tahap === 'wa' && !!cara && !cara.wa;
  return (
    <RuangAkun kunci={tahap} arah={arah} langkah={LANGKAH_PULIH[tahap]} {...(berhenti ? WA_BERHENTI : isiTahap(tahap))} gambar={['laptop', 'label', 'koin']} alas="biru">
      {(tahap === 'mati' || tahap === 'putus') && <View style={{ gap: 16 }}>
        {tahap === 'mati' && <Kotak alas="krem" r={24} p={18} gap={10}><T>{TULISAN_PULIH.masih_masuk}</T><T>{TULISAN_PULIH.tim}</T></Kotak>}
        {!(tahap === 'mati' && kodeDimatikan()) && <Tombol u="besar" teks={sibuk ? 'Lagi dicek' : 'Coba lagi'} mati={sibuk} onTekan={() => void cek()} />}
        {tahap === 'mati' && <Tombol gaya={kodeDimatikan() ? undefined : 'kedua'} u="besar" teks="Hubungi tim" onTekan={keTim} />}
      </View>}
      {tahap === 'email' && !!cara?.wa_berhenti && <Kotak alas="krem" r={16} px={18} py={13} style={{ marginBottom: 16 }}><T>{TULISAN_PULIH.pindah_email}</T></Kotak>}
      {tahap === 'nomor' && <Formulir key="nomor" tombol="Lanjut" sibukTeks="Tunggu sebentar" kirim={() => jaga(layanan.mintaKodeWa(nomor.trim()))} onBeres={(p) => { aturPesan(p); aturTahap('wa'); }}>{(salah) => <Isian label="Nomor WA" name="nomor_wa" jenis="tel" isiOtomatis="tel" nilai={nomor} onUbah={aturNomor} contoh="0812 3456 7890" salah={salah.nomor_wa} />}</Formulir>}
      {tahap === 'wa' && !!pesan && <Formulir key="wa" tombol="Cek kodenya" sibukTeks="Lagi dicek" kirim={(d) => cekKode('wa', d('kode'))} onBeres={cocok}>{(salah) => <><KirimWa pesan={pesan} dari={nomor.trim()} onCara={aturCara} lain={(c) => (c.email ? <Tombol gaya="kedua" teks="Pakai email" onTekan={() => aturTahap('email')} /> : <Tombol gaya="kedua" teks="Hubungi tim" onTekan={keTim} />)} />{isianKode(salah, 'WA')}</>}</Formulir>}
      {tahap === 'email' && <Formulir key="email" tombol="Kirim kodenya" sibukTeks="Lagi dikirim" kirim={() => jaga(layanan.mintaKodeSandi(email.trim()))} onBeres={() => aturTahap('kode')}>{(salah) => <Isian label="Email" name="email" jenis="email" isiOtomatis="email" nilai={email} onUbah={aturEmail} contoh="nama@email.com" salah={salah.email} />}</Formulir>}
      {tahap === 'kode' && <Formulir key="kode" tombol="Cek kodenya" sibukTeks="Lagi dicek" kirim={(d) => cekKode('kode', d('kode'))} onBeres={cocok}>{(salah) => <>{!!KODE_CONTOH && <Kotak alas="krem" r={16} px={18} py={13}><T>Masih percobaan, jadi emailnya belum beneran dikirim. Kode contohnya <B>{KODE_CONTOH}</B>.</T></Kotak>}{isianKode(salah, 'email')}</>}</Formulir>}
      {tahap === 'sandi' && <Formulir key="sandi" tombol="Simpan dan masuk" kirim={(d) => simpan(d('kata_sandi'))} onBeres={beres}>{(salah) => <>
        <Lompat n={6} style={{ alignSelf: 'flex-start' }}><Kotak baris gap={10} alas="mint" r={24} style={{ paddingVertical: 6, paddingLeft: 7, paddingRight: 18 }} accessibilityRole="alert"><View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: W.hijau, alignItems: 'center', justifyContent: 'center' }}><CheckIcon size={20} color={W.putih} strokeWidth={3} /></View><B>{TULISAN_PULIH.cocok}</B></Kotak></Lompat>
        <IsianSandi label="Kata sandi baru" name="kata_sandi" baru bantu="Minimal 8 karakter." salah={salah.kata_sandi} />
      </>}</Formulir>}
      {tahap === 'tim' && <Formulir key="tim" tombol="Cek kodenya" sibukTeks="Lagi dicek" kirim={(d) => cekKode('tim', d('kode'))} onBeres={cocok}>{(salah) => <><Isian label="Nomor WA" name="nomor_wa" jenis="tel" isiOtomatis="tel" nilai={nomor} onUbah={aturNomor} contoh="0812 3456 7890" salah={salah.nomor_wa} /><Isian label="Kode dari tim" name="kode" maks={16} contoh="ABCDE-FGH23" salah={salah.kode} /></>}</Formulir>}
      {!berhenti && <JalanLain tahap={tahap} cara={cara} onPilih={pilih} />}
    </RuangAkun>
  );
}
