'use client';
import Link from 'next/link';
import { Button } from '@bantu/ui/components/button';
import { kataLangganan } from '@bantu/data/langganan';
import { formatPanjang } from '@bantu/data/waktu';
import { useRuang } from './ruang';
import { useBatalTutup } from './tutup-akun';

/** Muncul cuma kalau ada yang perlu dilakukan. Karyawan nggak pernah lihat harga atau tawaran paket. */
export function KabarLangganan() {
  const { sesi: { langganan, hapus_pada }, urusan } = useRuang();
  const { sibuk, batal } = useBatalTutup();
  if (hapus_pada) return (
    <section role="status" className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[2rem] bg-peach px-7 py-5">
      <p className="min-w-0 flex-1 basis-64"><b className="block text-lg">Usahamu lagi ditutup</b>Datanya dihapus {formatPanjang(hapus_pada)}. Sebelum itu catatannya masih bisa dilihat dan diunduh.</p>
      <Button variant="putih" disabled={sibuk} onClick={() => void batal()}>Batal tutup</Button>
    </section>
  );
  const k = kataLangganan(langganan);
  if (k.nada === 'biasa') return null;
  if (!urusan.length) return langganan.status === 'baca_saja' ? <p role="status" className="mb-4 rounded-[2rem] bg-peach px-7 py-5"><b className="block">Belum bisa nyatet dulu</b>Kabarin pemilik usahamu, ya. Catatan lama masih bisa dilihat.</p> : null;
  return (
    <section role="status" className={`mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[2rem] px-7 py-5 ${k.nada === 'penting' ? 'bg-peach' : 'bg-krem'}`}>
      <p className="min-w-0 flex-1 basis-64"><b className="block text-lg">{k.judul}</b>{k.ket}</p>
      <Button asChild variant="putih"><Link href="/paket">{langganan.status === 'coba' ? 'Pilih paket' : 'Perpanjang'}</Link></Button>
    </section>
  );
}
