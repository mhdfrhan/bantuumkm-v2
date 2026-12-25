'use client';
import { useState } from 'react';
import { ArrowLeftIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { PEMILIK } from '@bantu/data/peran';
import type { Hasil, JenisSampah, Sampah } from '@bantu/data/tipe';
import { Bilah, kapan, TombolYakin } from './alat';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

const NAMA: Record<JenisSampah, string> = { karyawan: 'Karyawan', peran: 'Peran', cabang: 'Cabang', barang: 'Barang', pelanggan: 'Pelanggan', pemasok: 'Pemasok', rutin: 'Biaya rutin', tahanan: 'Keranjang', kerjaan: 'Pesanan', kelas: 'Kelas' };
const LANJUT: Record<JenisSampah, string> = {
  karyawan: 'Dia balik ke daftar, tapi belum bisa masuk sampai kamu aktifin lagi.', peran: 'Perannya bisa langsung dipakai lagi.', cabang: 'Cabangnya balik dalam keadaan istirahat. Buka lagi kalau mau dipakai.',
  barang: 'Balik ke daftar jualan lengkap sama harga dan stoknya.', pelanggan: 'Balik ke daftar pelanggan lengkap sama catatannya.', pemasok: 'Bisa dipilih lagi waktu catat belanja.', rutin: 'Nanti kami ingatkan lagi waktunya bayar.', tahanan: 'Balik ke keranjang yang disimpan di kasir.',
  kerjaan: 'Balik ke papan di tahap terakhirnya. Kalau jam atau barangnya udah dipakai orang lain, kami kasih tahu.', kelas: 'Kelasnya bisa diisi peserta lagi.',
};
export const TombolSampah = ({ onBuka }: { onBuka: () => void }) => <Button className="min-h-[52px]" variant="putih" onClick={onBuka}><Trash2Icon />Sampah</Button>;
/** Sampah yang menggantikan isi halamannya, dengan tombol buat balik. */
export function LayarSampah({ balik, onTutup, ...isi }: { balik: string; onTutup: () => void } & Parameters<typeof DaftarSampah>[0]) {
  return <><Bilah><Button className="min-h-[52px]" variant="putih" onClick={onTutup}><ArrowLeftIcon />{balik}</Button></Bilah><DaftarSampah {...isi} /></>;
}
const asal = (x: Sampah, banyak: boolean) => `${NAMA[x.jenis]}${banyak && x.cabang ? ` di ${x.cabang}` : ''}${x.oleh && `, dihapus ${x.oleh}`}. ${kapan(x.dihapus)}`;
/** Tab Sampah. Yang dihapus nunggu di sini sampai dipulihin atau dihapus permanen. */
export function DaftarSampah({ jenis, kosong, onBalik }: { jenis: JenisSampah[]; kosong: string; /** Dipanggil habis dipulihin. */ onBalik?: () => void }) {
  const { bisnis, peran } = useRuang();
  const banyak = bisnis.cabang.length > 1;
  const dari = useAmbil(`sampah|${bisnis.id}|${jenis}`, () => layanan.sampah(bisnis.id, jenis));
  const [dibuka, buka] = useState<Sampah | null>(null);
  const [tampil, aturTampil] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function jalankan(x: Sampah, kerja: () => Promise<Hasil<null>>, pesan: string, habis?: () => void) {
    aturSibuk(true); aturGalat(null);
    const h = await kerja();
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    aturTampil(false); dari.ulang(); kabari(`${x.nama} ${pesan}`); habis?.();
  }
  return (
    <Ambil dari={dari}>{(semua) => {
      const isi = semua.filter((x) => jenis.includes(x.jenis));
      return (
        <>
          {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={`${x.jenis}${x.id}`} n={Math.min(n, 12)} onTekan={() => { aturGalat(null); buka(x); aturTampil(true); }} judul={x.nama} ket={asal(x, banyak)} />)}</Daftar>
            : <Keadaan gambar="dus" judul="Sampahnya kosong">{kosong}</Keadaan>}
          <Panel buka={tampil} onBuka={aturTampil} tengah judul={dibuka?.nama ?? ''} ket={dibuka ? asal(dibuka, banyak) : undefined}>
            {dibuka && <>
              <p>{LANJUT[dibuka.jenis]}</p>
              <Button size="lg" disabled={sibuk} onClick={() => void jalankan(dibuka, () => layanan.pulihkan(bisnis.id, dibuka.jenis, dibuka.id), 'udah balik lagi', onBalik)}>{sibuk ? 'Sebentar' : 'Pulihkan'}</Button>
              {peran === PEMILIK && <TombolYakin teks="Hapus permanen" yakin="Yakin? Ini nggak bisa dibalikin" onYakin={() => jalankan(dibuka, () => layanan.hapusPermanen(bisnis.id, dibuka.jenis, dibuka.id), 'dihapus permanen')} />}
              <GalatUmum pesan={galat} />
            </>}
          </Panel>
        </>
      );
    }}</Ambil>
  );
}
