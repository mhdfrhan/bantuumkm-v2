import { useState } from 'react';
import { DownloadIcon, UploadIcon } from 'lucide-react-native';
import { angkaBiasa } from '@bantu/data/hitung';
import { bacaImpor, CONTOH_IMPOR, JUDUL_IMPOR, type SatuImpor } from '@bantu/data/impor-barang';
import { layanan } from '@/lib/layanan';
import { pilihCsv, unduhCsv } from '@/lib/unduh';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Rinci } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { GalatUmum } from '@/ui/isian';
import { ingatkan } from '@/ui/kabar';
import { useRuang } from './ruang';

/** Isi berkas yang panjang dibuka sebagian, biar panelnya tetap ringan di HP murah. */
const TAMPIL = 30;
export function ImporBarang({ onBeres }: { onBeres: (masuk: number) => void }) {
  const { cabang, khusus } = useRuang();
  const [isi, aturIsi] = useState<SatuImpor[] | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [hasil, aturHasil] = useState<{ masuk: number; ditolak: { nama: string; sebab: string }[] } | null>(null);
  const bagus = isi?.filter((x) => !x.salah) ?? [], jelek = isi?.filter((x) => x.salah) ?? [];
  async function pilih() {
    const f = await pilihCsv();
    if (!f) return;
    aturGalat(null); aturIsi(null);
    if ('galat' in f) { aturGalat(f.galat); return; }
    const h = bacaImpor(f.isi, khusus('modal'));
    if (typeof h === 'string') aturGalat(h); else aturIsi(h);
  }
  async function masukin() {
    aturSibuk(true); aturGalat(null);
    const h = await layanan.imporBarang(cabang, bagus.map((x) => x.isi));
    aturSibuk(false);
    if (h.ok) aturHasil(h.data); else aturGalat(h.galat.pesan);
  }
  if (hasil) return <><Kotak alas="mint" r={24} px={20} py={16}><T s={19}><B>{hasil.masuk} barang</B> udah masuk.</T></Kotak>{hasil.ditolak.length > 0 && <Ditolak isi={hasil.ditolak} />}<Tombol u="besar" teks="Selesai" onTekan={() => onBeres(hasil.masuk)} /></>;
  return <>
    <T>Bikin daftarnya di Excel atau Google Sheets, terus simpan sebagai CSV. Kolomnya: {JUDUL_IMPOR.join(', ')}.</T>
    <Tombol gaya="kedua" Ikon={DownloadIcon} teks="Contoh berkas" onTekan={async () => { if (!(await unduhCsv(CONTOH_IMPOR, 'contoh-barang.csv'))) ingatkan('Contohnya belum bisa dibagikan dari HP ini.'); }} />
    <Tombol gaya={isi ? 'kedua' : 'utama'} u="besar" Ikon={UploadIcon} mati={sibuk} teks={isi ? 'Ganti berkas' : 'Pilih berkas CSV'} onTekan={() => void pilih()} />
    <GalatUmum pesan={galat} />
    {isi && <>
      {bagus.length > 0 && <Kotak alas="abu" r={24} px={18} py={14} gap={6}><B>{bagus.length} siap masuk</B><Rinci isi={bagus.slice(0, TAMPIL).map(({ isi: x }) => [x.nama, rupiah(Number(x.harga)), x.stok === null ? 'Tanpa stok' : `Stok ${angkaBiasa(x.stok)} ${x.satuan_dasar}`] as const)} />{bagus.length > TAMPIL && <T s={16} w="sekunder">dan {bagus.length - TAMPIL} lagi</T>}</Kotak>}
      {jelek.length > 0 && <Ditolak isi={jelek.map((x) => ({ nama: x.isi.nama || 'Tanpa nama', sebab: x.salah! }))} />}
      <Tombol u="besar" mati={sibuk || !bagus.length} teks={sibuk ? 'Lagi dimasukin' : `Masukin ${bagus.length} barang`} onTekan={() => void masukin()} />
    </>}
  </>;
}
const Ditolak = ({ isi }: { isi: { nama: string; sebab: string }[] }) => <Kotak alas="peach" r={24} px={18} py={14} gap={4}><B>{isi.length} dilewatin</B>{isi.slice(0, TAMPIL).map((x, n) => <T key={n} s={16}>{x.nama}: {x.sebab}</T>)}{isi.length > TAMPIL && <T s={16}>dan {isi.length - TAMPIL} lagi</T>}</Kotak>;
