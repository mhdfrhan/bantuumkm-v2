'use client';
import { useEffect } from 'react';
import { ketBantuan } from '@bantu/data/pulih';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { layanan } from './layanan';
import { TombolYakin } from './alat';
import { useAmbil, useRuang } from './ruang';

/** Ada yang ngaku pemilik dan minta tim bukain akunnya. Tampil di semua halaman, karena cuma pemilik aslinya yang bisa tahu itu bohong. */
export function KabarBantuan() {
  const { urusan } = useRuang();
  return urusan.length ? <Isi /> : null;
}
function Isi() {
  const { data, ulang, ubah } = useAmbil('bantuan-masuk', () => layanan.bantuanMasuk());
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') ulang(); }, 60_000); return () => clearInterval(t); }, [ulang]);
  if (!data) return null;
  const tolak = async () => { const h = await layanan.tolakBantuanMasuk(); if (h.ok) { ubah(() => null); kabari('Udah ditolak. Akunmu aman'); } else { ingatkan(h.galat.pesan); ulang(); } };
  return (
    <section role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[2rem] bg-peach px-7 py-5">
      <p className="min-w-0 flex-1 basis-64"><b className="block text-lg">Ada yang minta masuk ke akunmu</b>{ketBantuan(data)}</p>
      <TombolYakin variant="putih" teks="Bukan aku, tolak" yakin="Yakin? Tekan lagi" onYakin={tolak} />
    </section>
  );
}
