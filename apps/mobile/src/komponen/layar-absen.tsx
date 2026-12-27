import { useState } from 'react';
import { Image, View } from 'react-native';
import { CameraIcon } from 'lucide-react-native';
import { KATA_PIN, pinGampang } from '@bantu/data/absensi';
import type { Absen, IsiAbsensi } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Isian } from '@/ui/isian';
import { IsianPin } from '@/ui/isian-pin';
import { getar, kabari } from '@/ui/kabar';
import { W } from '@/ui/warna';
import { Catatan } from './alat';
import { KameraMuka } from './kamera';
import { useRuang } from './ruang';

/** Diketik dua kali, supaya nggak ada PIN yang salah pencet. `ganti` minta PIN lamanya dulu. */
export function BikinPin({ ganti, onBeres }: { ganti?: boolean; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [lama, aturLama] = useState<string | null>(ganti ? null : '');
  const [baru, aturBaru] = useState<string | null>(null);
  const [isi, aturIsi] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  async function lengkap(n: string) {
    aturSalah(undefined);
    if (lama === null) { aturIsi(''); aturLama(n); return; }
    if (baru === null) { aturIsi(''); if (pinGampang(n)) aturSalah(KATA_PIN); else aturBaru(n); return; }
    if (n !== baru) { aturIsi(''); aturBaru(null); aturSalah('Belum sama. Ulangi dari awal, ya.'); return; }
    aturSibuk(true);
    const h = await layanan.aturPinAbsen(bisnis.id, { pin: n, lama: lama || undefined });
    aturSibuk(false);
    if (h.ok) { getar('beres'); kabari(ganti ? 'PIN-nya udah diganti' : 'PIN-mu udah jadi'); onBeres(); return; }
    aturIsi(''); aturBaru(null);
    if (h.galat.isian.lama) aturLama(null);
    aturSalah(h.galat.isian.lama ?? h.galat.isian.pin ?? h.galat.pesan);
  }
  const [judul, ket] = lama === null ? ['PIN yang sekarang', 'Ketik dulu PIN absenmu.'] : baru === null ? [ganti ? 'PIN barunya' : 'Bikin PIN absen', 'Pilih 6 angka yang kamu ingat. Jangan kasih tahu siapa pun.'] : ['Ketik sekali lagi', 'Biar yakin nggak salah pencet.'];
  return <IsianPin label={judul!} ket={ket} nilai={isi} onUbah={(n) => { aturIsi(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void lengkap(n)} salah={salah} sibuk={sibuk} />;
}
/** Foto dulu kalau diwajibkan, terus PIN. Yang nggak bisa atau nggak mau difoto tetap bisa absen dengan menulis alasannya. */
export function LayarAbsen({ aksi, d, onBeres }: { aksi: 'masuk' | 'pulang'; d: IsiAbsensi; onBeres: (a: Absen) => void }) {
  const { bisnis } = useRuang();
  const [adaPin, aturAdaPin] = useState(() => !!d.orang.find((o) => o.id === d.aku)?.pin);
  const [wajib, aturWajib] = useState(d.wajib_foto);
  const [setuju, aturSetuju] = useState(d.setuju_foto);
  const [foto, aturFoto] = useState<string | null>(null);
  /** null berarti pakai kamera. Kalau diisi, absennya nunggu disetujui. */
  const [alasan, aturAlasan] = useState<string | null>(null);
  const [tulis, aturTulis] = useState<string | null>(null);
  const [ketik, aturKetik] = useState('');
  const [pin, aturPin] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim(n: string) {
    aturSibuk(true); aturSalah(undefined);
    const h = await layanan.absenKerja(bisnis.id, { aksi, pin: n, ...(wajib && (foto ? { foto, setuju_foto: true } : { tanpa_foto: alasan ?? '' })) });
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    aturPin(''); aturSalah(h.galat.pesan);
    /* Aturannya bisa berubah pas layar ini kebuka. */
    if (h.galat.kode === 'perlu_pin') aturAdaPin(false);
    if (h.galat.kode === 'perlu_foto' || h.galat.kode === 'foto_rusak') { aturWajib(true); aturFoto(null); aturAlasan(null); }
  }
  if (!adaPin) return <BikinPin onBeres={() => { aturSalah(undefined); aturAdaPin(true); }} />;
  if (wajib && tulis !== null) return (
    <View style={{ gap: 18 }}>
      <Catatan>{`${tulis} ${aksi === 'masuk' ? 'Kamu tetap bisa absen, nanti dicek dulu sama pemilik atau manajermu.' : 'Kamu tetap bisa absen pulang. Alasannya kelihatan sama pemilik atau manajermu.'}`}</Catatan>
      <Isian panjang label="Kenapa tanpa foto?" contoh="Misalnya: kameranya pecah" nilai={ketik} onUbah={aturKetik} maks={200} salah={salah} />
      <Tombol u="besar" teks="Lanjut isi PIN" onTekan={() => { if (ketik.trim()) { aturSalah(undefined); aturAlasan(ketik.trim()); aturTulis(null); } else aturSalah('Tulis dulu alasannya.'); }} />
      <Tombol gaya="polos" teks="Pakai kamera aja" onTekan={() => { aturSalah(undefined); aturTulis(null); }} />
    </View>
  );
  if (wajib && !setuju && alasan === null) return (
    <View style={{ gap: 16 }}>
      <Kotak alas="mint" r={24} p={22} gap={8}><CameraIcon size={34} color={W.teks} /><Judul>Mukamu difoto waktu absen</Judul><T>Fotonya cuma buat mastiin yang absen memang kamu. Disimpan {d.lama_foto} hari, terus dihapus. Yang bisa lihat cuma kamu, pemilik, dan yang ngurus absen.</T></Kotak>
      <Tombol u="besar" teks="Oke, aku setuju" onTekan={() => aturSetuju(true)} />
      <Tombol gaya="polos" teks="Aku nggak mau difoto" onTekan={() => aturTulis('Nggak apa-apa kalau kamu nggak mau difoto.')} />
    </View>
  );
  if (wajib && !foto && alasan === null) return (
    <View style={{ gap: 12 }}>
      {!!salah && <B w="bahaya" rata="center" accessibilityRole="alert">{salah}</B>}
      <KameraMuka onFoto={(f) => { aturSalah(undefined); aturFoto(f); }} onGagal={(k) => aturTulis(k === 'izin' ? 'Kameranya belum diizinin. Nyalain dari pengaturan HP, atau absen tanpa foto.' : 'Kameranya nggak bisa dipakai.')} />
      <Tombol gaya="polos" teks="Nggak bisa foto" onTekan={() => aturTulis('Kameranya lagi nggak bisa dipakai?')} />
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      {wajib && (foto ? <Kotak baris alas="mint" r={36} gap={12} style={{ padding: 8, paddingRight: 12 }}><Image source={{ uri: `data:image/jpeg;base64,${foto}` }} accessibilityLabel="Fotomu barusan" style={{ width: 56, height: 56, borderRadius: 28 }} /><B style={{ flex: 1 }}>Fotonya udah ada</B><Tombol gaya="putih" u="kecil" mati={sibuk} teks="Ulangi" onTekan={() => { aturPin(''); aturFoto(null); }} /></Kotak>
        : <Kotak alas="krem" r={20} px={18} py={13} gap={8}><T>Tanpa foto: {alasan}</T><Tombol gaya="putih" u="kecil" teks="Pakai kamera aja" luar={{ alignSelf: 'flex-start' }} onTekan={() => { aturPin(''); aturAlasan(null); }} /></Kotak>)}
      <IsianPin label="PIN absenmu" ket={wajib ? undefined : aksi === 'masuk' ? 'Jam masuknya dicatat begitu PIN-nya cocok.' : 'Jam pulangnya dicatat begitu PIN-nya cocok.'} nilai={pin} onUbah={(n) => { aturPin(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void kirim(n)} salah={salah} sibuk={sibuk} />
    </View>
  );
}
