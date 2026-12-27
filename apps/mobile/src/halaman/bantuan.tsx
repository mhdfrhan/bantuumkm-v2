import { useState } from 'react';
import { View } from 'react-native';
import { KELOMPOK_BANTUAN } from '@bantu/data/pengaturan';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { sesiKini } from '@bantu/data/atur-usaha';
import { rp } from '@bantu/data/tambahan';
import type { Bantuan } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { Formulir, Isian, IsianPilih } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Centang } from '@/ui/pilihan';
import { Panel } from '@/ui/panel';
import { useLayar } from '@/ui/warna';
import { Catatan } from '@/komponen/alat';
import { Halaman } from '@/komponen/kerangka';
import { TawaranModul } from '@/komponen/khusus';
import { SesiAturUsaha } from '@/komponen/sesi-atur';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const STATUS: Record<Bantuan['status'], [string, 'aman' | 'tunggu' | 'biasa']> = { baru: ['Udah dikirim', 'tunggu'], proses: ['Lagi dibantu', 'tunggu'], tunggu: ['Nunggu kamu', 'tunggu'], selesai: ['Selesai', 'biasa'] };
/** Ngobrol sama tim BantuUMKM, termasuk ngajuin modul khusus. */
export default function HalamanBantuan() {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil('bantuan', () => layanan.bantuan(bisnis.id));
  const [tulis, aturTulis] = useState<string | null>(null);
  const [mendesak, aturMendesak] = useState(false);
  const [lihat, aturLihat] = useState<string | null>(null);
  const dibuka = dari.data?.find((x) => x.id === lihat);
  const khusus = tulis === 'Modul khusus';
  return (
    <Halaman>
      <Petak kolom={lebar >= 720 ? 2 : 1} gap={14}>
        <Kartu alas="terang" style={{ flex: 1 }}><Judul s={26}>Ada yang bingung?</Judul><T>Tulis aja pakai bahasa sehari-hari. Jawabannya muncul di halaman ini.</T><Tombol teks="Tanya tim kami" luar={{ alignSelf: 'flex-start', marginTop: 'auto' }} onTekan={() => aturTulis(KELOMPOK_BANTUAN[0]!)} /></Kartu>
        <Kartu alas="biru" n={1} style={{ flex: 1 }}><Judul s={26}>Alur usahamu beda sendiri?</Judul><T>Kami buatin modulnya. Mulai dari {rp(PENGATURAN.khusus.dari)} {PENGATURAN.khusus.ket}.</T><Tombol gaya="putih" teks="Ceritain alurnya" luar={{ alignSelf: 'flex-start', marginTop: 'auto' }} onTekan={() => aturTulis('Modul khusus')} /></Kartu>
      </Petak>
      <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Obrolanmu</Judul>
      <Ambil dari={dari}>{(isi) => (isi.length
        ? <Daftar>{isi.map((t, n) => <Baris key={t.id} n={n} judul={t.judul} ket={`${t.kelompok}, ${kapan(t.pesan.at(-1)!.waktu)}`} kanan={<><Lencana nada={STATUS[t.status][1]} teks={STATUS[t.status][0]} />{t.mendesak && t.status !== 'selesai' && <Lencana nada="penting" teks="Mendesak" />}</>} onTekan={() => aturLihat(t.id)} />)}</Daftar>
        : <Keadaan gambar="kopi" judul="Belum ada obrolan">Kalau ada yang bikin bingung, tanya aja. Nggak ada pertanyaan yang terlalu gampang.</Keadaan>)}</Ambil>
      <Panel buka={!!tulis} onBuka={() => aturTulis(null)} judul={khusus ? 'Ceritain alurnya' : 'Mau tanya apa?'} ket={khusus ? 'Dari pelanggan datang sampai uangnya masuk.' : 'Jangan tulis kata sandi atau kode rahasia, ya.'}>
        {!!tulis && <Formulir<Bantuan> key={tulis} tombol="Kirim" kirim={(d) => layanan.kirimBantuan(bisnis.id, { kelompok: khusus ? 'Modul khusus' : d('kelompok'), judul: d('judul'), isi: d('isi'), mendesak: !khusus && mendesak })} onBeres={(t) => { aturTulis(null); aturMendesak(false); dari.ulang(); aturLihat(t.id); kabari('Udah dikirim'); }}>{(salah) => <>
          {!khusus && <IsianPilih label="Soal apa?" name="kelompok" salah={salah.kelompok} opsi={KELOMPOK_BANTUAN.filter((k) => k !== 'Modul khusus').map((k) => ({ nilai: k as string, teks: k as string }))} />}
          <Isian label={khusus ? 'Nama alurnya' : 'Singkatnya'} name="judul" maks={80} contoh={khusus ? 'Misalnya: sewa meja per jam' : 'Misalnya: struknya kepotong'} salah={salah.judul} />
          <Isian panjang label="Ceritanya" name="isi" maks={2000} salah={salah.isi} />
          {!khusus && <Centang alas="peach" nyala={mendesak} onUbah={aturMendesak} judul="Mendesak, jualanku lagi keganggu" ket="Misalnya kasirnya nggak bisa dibuka. Kami dahuluin yang begini." />}
        </>}</Formulir>}
      </Panel>
      <Panel buka={!!dibuka} onBuka={() => aturLihat(null)} judul={dibuka?.judul ?? ''} ket={dibuka ? `${dibuka.nomor}, ${STATUS[dibuka.status][0].toLowerCase()}` : undefined}>{dibuka && <Obrolan t={dibuka} onUbah={dari.ulang} />}</Panel>
    </Halaman>
  );
}
function Obrolan({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const tutup = async () => { const h = await layanan.tutupBantuan(bisnis.id, t.id); if (h.ok) { onUbah(); kabari('Ditandai selesai'); } else ingatkan(h.galat.pesan); };
  return <>
    <View style={{ gap: 10 }}>{t.pesan.map((p) => <Kotak key={p.id} alas={p.dari === 'tim' ? 'abu' : 'mint'} r={22} px={18} py={13} style={{ maxWidth: '88%', alignSelf: p.dari === 'tim' ? 'flex-start' : 'flex-end' }}><T>{p.isi}</T><T s={15} w="sekunder" style={{ paddingTop: 3 }}>{p.dari === 'tim' ? (p.oleh === 'BantuUMKM' ? 'Tim BantuUMKM' : `${p.oleh}, tim BantuUMKM`) : 'Kamu'}, {kapan(p.waktu)}</T></Kotak>)}</View>
    {t.kelompok === 'Modul khusus' && <TawaranModul t={t} onUbah={onUbah} />}
    <SesiAturUsaha t={t} onUbah={onUbah} />
    {!!contoh && !t.sesi && t.kelompok !== 'Modul khusus' && t.pesan.every((p) => p.dari === 'pelanggan') && <Catatan>Masih versi percobaan, jadi belum ada yang balas.</Catatan>}
    <Formulir<Bantuan> key={t.pesan.length} tombol="Kirim balasan" kirim={(d) => layanan.balasBantuan(bisnis.id, t.id, d('isi'))} onBeres={onUbah}>{(salah) => <Isian panjang label={t.status === 'selesai' ? 'Masih ada masalah?' : 'Balas'} name="isi" maks={2000} salah={salah.isi} />}</Formulir>
    {t.status !== 'selesai' && !sesiKini(t.sesi) && <Tombol gaya="kedua" teks="Udah beres" onTekan={() => void tutup()} />}
  </>;
}
