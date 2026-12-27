import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ArrowLeftIcon, Trash2Icon } from 'lucide-react-native';
import { PEMILIK } from '@bantu/data/peran';
import type { Hasil, JenisSampah, Sampah } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan } from '@/ui/daftar';
import { GalatUmum } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { TombolYakin } from './alat';
import { Halaman } from './kerangka';
import { Ambil, useAmbil, useRuang } from './ruang';

const NAMA: Record<JenisSampah, string> = { karyawan: 'Karyawan', peran: 'Peran', cabang: 'Cabang', barang: 'Barang', pelanggan: 'Pelanggan', pemasok: 'Pemasok', rutin: 'Biaya rutin', tahanan: 'Keranjang', kerjaan: 'Pesanan', kelas: 'Kelas' };
const LANJUT: Record<JenisSampah, string> = {
  karyawan: 'Dia balik ke daftar, tapi belum bisa masuk sampai kamu aktifin lagi.', peran: 'Perannya bisa langsung dipakai lagi.', cabang: 'Cabangnya balik dalam keadaan istirahat. Buka lagi kalau mau dipakai.',
  barang: 'Balik ke daftar jualan lengkap sama harga dan stoknya.', pelanggan: 'Balik ke daftar pelanggan lengkap sama catatannya.', pemasok: 'Bisa dipilih lagi waktu catat belanja.', rutin: 'Nanti kami ingatkan lagi waktunya bayar.', tahanan: 'Balik ke keranjang yang disimpan di kasir.',
  kerjaan: 'Balik ke papan di tahap terakhirnya. Kalau jam atau barangnya udah dipakai orang lain, kami kasih tahu.', kelas: 'Kelasnya bisa diisi peserta lagi.',
};
export const TombolSampah = ({ onBuka }: { onBuka: () => void }) => <View style={{ alignItems: 'center', paddingTop: 6 }}><Tombol gaya="polos" Ikon={Trash2Icon} teks="Sampah" onTekan={onBuka} /></View>;
type Isi = { jenis: JenisSampah[]; kosong: string; /** Dipanggil habis dipulihin. */ onBalik?: () => void };
/** Halaman yang punya Sampah. Selama Sampahnya dibuka, isi halamannya diganti dan ada tombol buat balik. */
export function useSampah(balik: string, isi: Isi, boleh: boolean): { layar: ReactNode; tombol: ReactNode } {
  const [buka, aturBuka] = useState(false);
  return {
    layar: buka && boleh ? <Halaman><Tombol gaya="putih" Ikon={ArrowLeftIcon} teks={balik} luar={{ alignSelf: 'flex-start' }} onTekan={() => aturBuka(false)} /><DaftarSampah {...isi} /></Halaman> : null,
    tombol: boleh ? <TombolSampah onBuka={() => aturBuka(true)} /> : null,
  };
}
const asal = (x: Sampah, banyak: boolean) => `${NAMA[x.jenis]}${banyak && x.cabang ? ` di ${x.cabang}` : ''}${x.oleh && `, dihapus ${x.oleh}`}. ${kapan(x.dihapus)}`;
/** Yang dihapus nunggu di sini sampai dipulihin atau dihapus permanen. */
export function DaftarSampah({ jenis, kosong, onBalik }: Isi) {
  const { bisnis, peran } = useRuang();
  const banyak = bisnis.cabang.length > 1;
  const dari = useAmbil(`sampah|${bisnis.id}|${jenis}`, () => layanan.sampah(bisnis.id, jenis));
  const [dibuka, buka] = useState<Sampah | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function jalankan(x: Sampah, kerja: () => Promise<Hasil<null>>, pesan: string, habis?: () => void) {
    aturSibuk(true); aturGalat(null);
    const h = await kerja();
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    buka(null); dari.ulang(); kabari(`${x.nama} ${pesan}`); habis?.();
  }
  return (
    <Ambil dari={dari}>{(semua) => {
      const isi = semua.filter((x) => jenis.includes(x.jenis));
      return <>
        {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={`${x.jenis}${x.id}`} n={Math.min(n, 12)} onTekan={() => { aturGalat(null); buka(x); }} judul={x.nama} ket={asal(x, banyak)} />)}</Daftar>
          : <Keadaan gambar="dus" judul="Sampahnya kosong">{kosong}</Keadaan>}
        <Panel buka={!!dibuka} onBuka={() => buka(null)} judul={dibuka?.nama ?? ''} ket={dibuka ? asal(dibuka, banyak) : undefined}>
          {dibuka && <>
            <T>{LANJUT[dibuka.jenis]}</T>
            <Tombol u="besar" mati={sibuk} teks={sibuk ? 'Sebentar' : 'Pulihkan'} onTekan={() => void jalankan(dibuka, () => layanan.pulihkan(bisnis.id, dibuka.jenis, dibuka.id), 'udah balik lagi', onBalik)} />
            {peran === PEMILIK && <TombolYakin teks="Hapus permanen" yakin="Yakin? Ini nggak bisa dibalikin" onYakin={() => jalankan(dibuka, () => layanan.hapusPermanen(bisnis.id, dibuka.jenis, dibuka.id), 'dihapus permanen')} />}
            <GalatUmum pesan={galat} />
          </>}
        </Panel>
      </>;
    }}</Ambil>
  );
}
