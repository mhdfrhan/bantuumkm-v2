import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { alurCabang, berpaket, tertahan } from '@bantu/data/alur';
import { hariIni } from '@bantu/data/batch';
import { jatahKelas, paketHangus, SAMPAI, sisaPaket } from '@bantu/data/kelas';
import type { Kerjaan } from '@bantu/data/tipe';
import { formatPanjang, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { Judul, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Batang, Naik } from '@/ui/gerak';
import { Cari, IsianTanggal } from '@/ui/isian';
import { ingatkan } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { useLayar } from '@/ui/warna';
import { TombolYakin } from '@/komponen/alat';
import { Lipat } from '@/komponen/lipat';
import { useRuang } from '@/komponen/ruang';
import { PanelTambah, Sepi, type Kerja } from './dasar';

const sampai = (k: Kerjaan) => (k.rincian[SAMPAI] ? formatPanjang(`${k.rincian[SAMPAI]}T12:00:00`) : '');

/* Paket beberapa kali datang. Sisanya paling besar, karena itu yang selalu ditanya pelanggan. */
export function DaftarPaket({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, cabang } = useRuang();
  const { isi: lebar } = useLayar();
  const [cari, aturCari] = useState('');
  const [jual, aturJual] = useState(false);
  const [datang, aturDatang] = useState<string | null>(null);
  const paket = isi.filter(berpaket);
  const kata = cari.trim().toLowerCase();
  const cocok = paket.filter((k) => `${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata));
  const jalan = cocok.filter((k) => !k.dibatalkan && k.tahap !== 'Selesai').sort((a, b) => (a.rincian[SAMPAI] ?? '').localeCompare(b.rincian[SAMPAI] ?? ''));
  const beres = cocok.filter((k) => k.dibatalkan || k.tahap === 'Selesai');
  const bisaJual = kerja.bisaAtur && alurCabang(bisnis, cabang).some((a) => a.paket);
  const dibuka = paket.find((k) => k.id === datang);
  return (
    <>
      {!paket.length ? <Keadaan gambar="label" judul="Belum ada paket" tindakan={bisaJual && <Tombol teks="Jual paket pertama" onTekan={() => aturJual(true)} />}>Pelanggan bayar sekali buat beberapa kali datang. Sisanya kami yang hitung.</Keadaan> : <>
        <Kotak baris lipat gap={10}><View style={{ flexGrow: 1, flexBasis: 220 }}><Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari nama atau nomor" /></Kotak></View>{bisaJual && <Tombol Ikon={PlusIcon} teks="Jual paket" luar={lebar < 700 ? { flexGrow: 1 } : undefined} onTekan={() => aturJual(true)} />}</Kotak>
        {!cocok.length && <Sepi>Nggak ada yang cocok</Sepi>}
        <Petak kolom={lebar >= 1080 ? 3 : lebar >= 640 ? 2 : 1} gap={12}>{jalan.map((k, n) => {
          const hangus = paketHangus(k);
          const tahan = !!tertahan('booking', k, 'Konfirmasi');
          const pakai = k.hadir?.length ?? 0;
          return (
            <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={28} p={20} gap={16} style={{ flex: 1, justifyContent: 'space-between' }}>
              <Tekan skala={0.985} label={`Buka ${k.pelanggan}, ${k.judul}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 14 }}>
                <View><Judul s={21}>{k.pelanggan}</Judul><T s={16} w="sekunder">{k.judul}</T></View>
                <View><T x s={46} angka>{sisaPaket(k)}</T><T>kali lagi dari {jatahKelas(k)}</T></View>
                <View accessibilityLabel={`Kepakai ${pakai} dari ${jatahKelas(k)}`}><Batang t={16} bagian={pakai / jatahKelas(k)} /></View>
                <Kotak baris lipat gap={8}>{hangus ? <Lencana nada="penting" teks="Masa berlakunya lewat" /> : <T s={16}>Berlaku sampai {sampai(k)}</T>}{tahan && <Lencana nada="tunggu" teks="Belum lunas" />}{!!k.mulai && <Lencana teks={`Janji ${kapanKecil(k.mulai)}`} />}</Kotak>
              </Tekan>
              {kerja.bisaGerak && <Tombol u="besar" gaya={hangus ? 'kedua' : 'utama'} mati={kerja.sibuk === k.id} teks={tahan ? 'Terima bayarannya' : hangus ? 'Lihat paketnya' : 'Catat datang'} onTekan={() => (tahan ? void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`) : aturDatang(k.id))} />}
            </Kotak></Naik>
          );
        })}</Petak>
        {beres.length > 0 && <Lipat judul="Udah selesai" ket={`${beres.length} paket`}><Daftar>{beres.slice(0, 30).map((k) => <Baris key={k.id} judul={k.pelanggan ?? k.judul} ket={`${k.judul}, kepakai ${k.hadir?.length ?? 0} dari ${jatahKelas(k)}`} kanan={<Lencana nada={k.dibatalkan ? 'penting' : 'aman'} teks={k.dibatalkan ? 'Batal' : 'Selesai'} />} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></Lipat>}
      </>}
      <PanelTambah kerja={kerja} buka={jual} onBuka={aturJual} judul="Jual paket" ket="Dibayar lunas dulu, baru bisa dipakai." mula={{ alur: 'J6' }} sesudah={(k) => void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`)} />
      <Panel buka={!!dibuka && !kerja.buka} onBuka={() => aturDatang(null)} judul={dibuka?.pelanggan ?? ''} ket={dibuka?.judul}>{dibuka && <Datang k={dibuka} kerja={kerja} sesudah={() => aturDatang(null)} />}</Panel>
    </>
  );
}

/** Satu hari satu kedatangan. Salah catat bisa dibatalin dari tanggal yang sama. */
export function Datang({ k, kerja, sesudah }: { k: Kerjaan; kerja: Kerja; sesudah?: () => void }) {
  const [tanggal, aturTanggal] = useState(hariIni());
  const ada = !!k.hadir?.includes(tanggal);
  const sisa = sisaPaket(k);
  const hangus = paketHangus(k);
  const selesai = k.tahap === 'Selesai';
  const mati = kerja.sibuk === k.id;
  if (k.dibatalkan || !kerja.bisaGerak) return null;
  if (tertahan('booking', k, 'Konfirmasi')) return <Kotak alas="krem" r={24} p={18} gap={12}><T>Paketnya baru bisa dipakai sesudah lunas.</T><Tombol u="besar" mati={mati} teks="Terima bayarannya" onTekan={() => void kerja.majukan(k, 'Konfirmasi', `Paket ${k.pelanggan} udah bisa dipakai`)} /></Kotak>;
  const catat = async () => { if (await kerja.jalankan(k, () => layanan.absen(kerja.cabang, k.id, tanggal, ada), ada ? 'Kedatangannya dibatalin' : sisa === 1 ? `Paket ${k.pelanggan} udah habis` : `Kecatat, sisa ${sisa - 1} kali`, 'Selesai')) sesudah?.(); };
  return (
    <Kotak alas="abu" r={24} p={18} gap={14}>
      <View><T x s={34} angka>{sisa} kali lagi</T><T>{hangus ? `Masa berlakunya lewat ${sampai(k)}` : `Berlaku sampai ${sampai(k)}`}</T></View>
      <IsianTanggal label="Datangnya kapan?" nilai={tanggal} onUbah={(t) => { if (t > hariIni()) { ingatkan('Datangnya dicatat pas harinya, ya.'); return; } aturTanggal(t || hariIni()); }} bantu={ada ? 'Tanggal ini udah kecatat.' : undefined} />
      {ada ? <Tombol u="besar" gaya="putih" mati={mati} teks="Batalin yang tanggal ini" onTekan={() => void catat()} /> : !selesai && <Tombol u="besar" mati={mati || !sisa} teks="Catat datang" onTekan={() => void catat()} />}
      {hangus && !selesai && <TombolYakin gaya="putih" teks="Tutup paketnya" yakin={sisa ? `Sisa ${sisa} kali hangus. Tekan lagi buat nutup` : 'Yakin? Tekan lagi buat nutup'} onYakin={async () => { if (await kerja.majukan(k, 'Selesai', `Paket ${k.pelanggan} ditutup`)) sesudah?.(); }} />}
    </Kotak>
  );
}
