import { useState } from 'react';
import { View } from 'react-native';
import { KATA_PIN, pinGampang } from '@bantu/data/absensi';
import type { Absen, IsiAbsensi } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { T, Tombol } from '@/ui/dasar';
import { Isian } from '@/ui/isian';
import { IsianPin } from '@/ui/isian-pin';
import { getar, kabari } from '@/ui/kabar';
import { Catatan } from './alat';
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
/** Kamera buat foto muka dipasang bareng sambungan servernya di Fase 8. Sebelum itu, yang wajib foto menulis alasannya. */
export function LayarAbsen({ aksi, d, onBeres }: { aksi: 'masuk' | 'pulang'; d: IsiAbsensi; onBeres: (a: Absen) => void }) {
  const { bisnis } = useRuang();
  const [adaPin, aturAdaPin] = useState(() => !!d.orang.find((o) => o.id === d.aku)?.pin);
  const [alasan, aturAlasan] = useState('');
  const [lanjut, aturLanjut] = useState(!d.wajib_foto);
  const [pin, aturPin] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  async function kirim(n: string) {
    aturSibuk(true); aturSalah(undefined);
    const h = await layanan.absenKerja(bisnis.id, { aksi, pin: n, ...(d.wajib_foto && { tanpa_foto: alasan.trim() }) });
    aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    aturPin(''); aturSalah(h.galat.pesan);
    if (h.galat.kode === 'perlu_pin') aturAdaPin(false);
  }
  if (!adaPin) return <BikinPin onBeres={() => { aturSalah(undefined); aturAdaPin(true); }} />;
  if (!lanjut) return (
    <View style={{ gap: 18 }}>
      <Catatan>Foto muka di aplikasi belum siap. Absen lewat web dulu, atau tulis alasannya. {aksi === 'masuk' ? 'Nanti dicek' : 'Alasannya kelihatan sama'} pemilik atau manajermu.</Catatan>
      <Isian label="Kenapa tanpa foto?" nilai={alasan} onUbah={aturAlasan} maks={200} salah={salah} />
      <Tombol u="besar" teks="Lanjut isi PIN" onTekan={() => { if (alasan.trim()) { aturSalah(undefined); aturLanjut(true); } else aturSalah('Tulis dulu alasannya.'); }} />
    </View>
  );
  return <View style={{ gap: 16 }}>{d.wajib_foto && <T>Tanpa foto: {alasan}</T>}<IsianPin label="PIN absenmu" ket={aksi === 'masuk' ? 'Jam masuknya dicatat begitu PIN-nya cocok.' : 'Jam pulangnya dicatat begitu PIN-nya cocok.'} nilai={pin} onUbah={(n) => { aturPin(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void kirim(n)} salah={salah} sibuk={sibuk} /></View>;
}
