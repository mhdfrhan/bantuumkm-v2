'use client';
import { useState } from 'react';
import { ChevronDownIcon, DownloadIcon, FileSpreadsheetIcon, FileTextIcon, LockIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { MenuTurun } from '@bantu/ui/components/menu-turun';
import type { FiturPaket } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { useRuang } from '@/komponen/ruang';

/** Satu tombol unduh buat semua halaman. CSV biasa kebuka di semua paket, Excel yang rapi ikut Laporan detail. */
export function TombolUnduh({ teks = 'Unduh', ketCsv, onCsv, onExcel }: { teks?: string; ketCsv?: string; onCsv: () => unknown; onExcel: () => unknown }) {
  const { peran, kunciPaket } = useRuang();
  const kunci = kunciPaket('laporan_detail');
  const [sibuk, aturSibuk] = useState(false);
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const jalankan = async (f: () => unknown) => { if (sibuk) return; aturSibuk(true); try { await f(); } finally { aturSibuk(false); } };
  const tulisan = <><DownloadIcon aria-hidden /><span role="status">{sibuk ? 'Lagi disiapin' : teks}</span></>;
  /* Karyawan nggak bisa naik paket, jadi langsung dapat yang kebuka aja. */
  if (kunci && peran !== PEMILIK) return <Button variant="putih" disabled={sibuk} onClick={() => void jalankan(onCsv)}>{tulisan}</Button>;
  return <>
    <MenuTurun isi={[
      { judul: 'Excel', ket: 'Rapi, ada warna dan grafiknya, bisa difilter.', Ikon: FileSpreadsheetIcon, kanan: kunci && <Lencana nada="tunggu"><LockIcon aria-hidden />{kunci.paket}</Lencana>, onPilih: () => { if (kunci) aturNaik(kunci); else void jalankan(onExcel); } },
      { judul: 'CSV', ket: ketCsv ?? 'Angkanya aja, buat dipindah ke aplikasi lain.', Ikon: FileTextIcon, onPilih: () => void jalankan(onCsv) },
    ]}><Button variant="putih" disabled={sibuk}>{tulisan}<ChevronDownIcon aria-hidden /></Button></MenuTurun>
    <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} />
  </>;
}
