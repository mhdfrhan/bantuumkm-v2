import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { CalendarClockIcon, LockIcon } from 'lucide-react-native';
import { absenKini, jamDi, menitKerja, tanggalDi, tulisLama } from '@bantu/data/absensi';
import type { FiturPaket } from '@bantu/data/langganan';
import type { Absen } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Naik } from '@/ui/gerak';
import { Formulir, Isian, IsianTanggal } from '@/ui/isian';
import { getar, ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { PanelKunciPaket } from './kunci-paket';
import { LayarAbsen } from './layar-absen';
import { useAmbil, useRuang } from './ruang';

/** Satu tombol besar: absen masuk, lalu absen pulang. Nggak muncul buat pemilik. */
export function KartuAbsen({ onUbah }: { onUbah?: () => void }) {
  const { bisnis } = useRuang();
  const bulan = tanggalDi(bisnis.cabang[0]!.zona_waktu).slice(0, 7);
  const dari = useAmbil(`absensi|${bulan}`, () => layanan.absensi(bisnis.id, bulan));
  const [buka, aturBuka] = useState(false);
  const [aksi, aturAksi] = useState<'masuk' | 'pulang'>('masuk');
  const d = dari.data;
  const aku = d?.orang.find((o) => o.id === d.aku);
  if (!d || !aku) return null;
  const zona = (bisnis.cabang.find((c) => c.nama === aku.cabang) ?? bisnis.cabang[0]!).zona_waktu;
  const a = absenKini(d);
  const jam = (w: string) => jamDi(zona, w).replace(':', '.');
  const cek = a?.jenis === 'hadir' && a.status === 'menunggu' ? '. Tanpa foto, jadi nunggu dicek dulu' : '';
  function beres(h: Absen) {
    aturBuka(false); dari.ulang(); onUbah?.(); getar('beres');
    kabari(aksi === 'masuk' ? `Masuk jam ${jam(h.masuk!)}` : 'Makasih buat hari ini');
  }
  const [judul, ket, tombol] = !a ? ['Udah siap kerja?', aku.jam ? `Jadwalmu ${aku.jam.mulai.replace(':', '.')} sampai ${aku.jam.selesai.replace(':', '.')}` : 'Absen dulu, ya.', 'masuk' as const]
    : a.jenis !== 'hadir' ? [a.jenis === 'izin' ? 'Hari ini kamu izin' : 'Cepat sembuh, ya', a.status === 'menunggu' ? 'Masih nunggu disetujui.' : 'Udah disetujui.', null]
      : a.pulang ? ['Kerjamu hari ini beres', `${jam(a.masuk!)} sampai ${jam(a.pulang)}, ${tulisLama(menitKerja(a))}${cek}`, null] : ['Lagi kerja', `Masuk jam ${jam(a.masuk!)}${a.telat ? `, telat ${tulisLama(a.telat)}` : ''}${cek}`, 'pulang' as const];
  return (
    <Naik style={{ backgroundColor: W.krem, borderRadius: 28, padding: 20, gap: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexShrink: 1 }}><Judul s={26}>{judul}</Judul><T>{ket}</T></View>
      {tombol && <Tombol u="besar" teks={tombol === 'masuk' ? 'Absen masuk' : 'Absen pulang'} luar={{ flexGrow: 1 }} onTekan={() => { aturAksi(tombol); aturBuka(true); }} />}
      <Panel buka={buka} onBuka={aturBuka} judul={aksi === 'masuk' ? 'Absen masuk' : 'Absen pulang'}>{buka && <LayarAbsen aksi={aksi} d={d} onBeres={beres} />}</Panel>
    </Naik>
  );
}
export function FormIzin({ onBeres }: { onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [jenis, aturJenis] = useState<'izin' | 'sakit'>('izin');
  return (
    <Formulir<Absen> tombol="Kirim" onBeres={onBeres} kirim={(d) => layanan.ajukanIzin(bisnis.id, { tanggal: d('tanggal'), jenis, alasan: d('alasan') })}>{(salah) => <>
      <Pilihan label="Kenapa?" opsi={[{ nilai: 'izin', teks: 'Izin' }, { nilai: 'sakit', teks: 'Sakit' }] as const} nilai={jenis} onUbah={aturJenis} />
      <IsianTanggal label="Tanggalnya" name="tanggal" awal={tanggalDi(bisnis.cabang[0]!.zona_waktu)} salah={salah.tanggal} />
      <Isian label="Alasannya" name="alasan" maks={200} salah={salah.alasan} />
    </>}</Formulir>
  );
}
/** Ajakan di halaman Karyawan. Absensi mati dari awal, jadi yang nggak butuh nggak perlu lihat menunya. */
export function AjakanAbsensi() {
  const { bisnis, aktif, kunciPaket, muatUlang } = useRuang();
  const router = useRouter();
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const kunci = kunciPaket('absensi');
  const nyala = aktif('absensi');
  async function nyalain() {
    aturSibuk(true);
    const h = await layanan.aturFitur(bisnis.id, 'absensi', true);
    if (h.ok) await muatUlang();
    aturSibuk(false);
    if (h.ok) kabari('Absensi udah nyala'); else ingatkan(h.galat.pesan);
  }
  return <>
    <Naik style={{ backgroundColor: W.putih, borderRadius: 28, padding: 18, gap: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
      <Kotak tengah alas="krem" r={18} style={{ width: 52, height: 52 }}><CalendarClockIcon size={26} color={W.teks} strokeWidth={2.2} /></Kotak>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 190, minWidth: 190 }}><Judul s={19}>Absensi karyawan</Judul><T s={16} w="sekunder">{nyala ? 'Lihat siapa yang masuk, telat, atau izin.' : 'Catat jam masuk, pulang, dan izin. Nyalain kalau kamu butuh.'}</T></View>
      {nyala ? <Tombol gaya="kedua" teks="Buka absensi" onTekan={() => router.replace('/absensi' as never)} /> : kunci ? <Tombol gaya="kedua" Ikon={LockIcon} teks={`Paket ${kunci.paket}`} onTekan={() => aturNaik(kunci)} /> : <Tombol mati={sibuk} teks="Nyalain" onTekan={() => void nyalain()} />}
    </Naik>
    <PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={nyalain} />
  </>;
}
