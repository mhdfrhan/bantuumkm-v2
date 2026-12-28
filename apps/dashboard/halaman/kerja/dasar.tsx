'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { alurModul } from '@bantu/data/peta';
import type { Hasil, Kerjaan } from '@bantu/data/tipe';
import { layanan } from '@/komponen/layanan';
import { useAmbil, useKabar, useRuang } from '@/komponen/ruang';
import { FormKerjaan, Rincian, type Buka } from '../papan';

export const JAM = 3600000;
export const sisaBayar = (k: Kerjaan) => Math.max(Number(k.total) - Number(k.dibayar), 0);
/** Isi satu kerjaan. Catatan lama yang belum punya daftar barang memakai judulnya. */
export const isiKerjaan = (k: Kerjaan) => (k.barang.length ? k.barang.map((b) => ({ nama: b.nama, jumlah: b.jumlah, satuan: b.satuan, catatan: b.catatan })) : k.judul.split(', ').map((x) => { const m = /^(\d+)x? (.+)$/.exec(x); return { nama: m?.[2] ?? x, jumlah: m?.[1] ?? '', satuan: '', catatan: undefined }; }));
/** Jam sekarang yang ikut berjalan, untuk lama menunggu. */
export function useKini() {
  const [kini, atur] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => atur(Date.now()), 20000); return () => clearInterval(t); }, []);
  return kini;
}
export function lama(ms: number) {
  const m = Math.max(Math.round(ms / 60000), 0);
  return m < 60 ? `${m} menit` : m < 1440 ? `${Math.floor(m / 60)} jam` : `${Math.floor(m / 1440)} hari`;
}

/** Data, perubahan, dan panel rincian yang sama-sama dipakai semua layar kerja. Susunan layarnya beda sendiri-sendiri. */
export function useKerja(modul: string) {
  const { cabang, bisnis, hak, boleh } = useRuang();
  const dari = useAmbil(`${modul}|${cabang}`, () => layanan.kerjaan(cabang, modul));
  const terputus = useKabar(modul, dari.ulang);
  const [buka, aturBuka] = useState<Buka | null>(null);
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const alur = alurModul(bisnis.pola, modul)!;
  const bisaAtur = boleh(modul) && hak(modul) !== 'sendiri';
  const taruh = (k: Kerjaan) => dari.ubah((d) => ({ ...d, isi: d.isi.some((x) => x.id === k.id) ? d.isi.map((x) => (x.id === k.id ? k : x)) : [k, ...d.isi] }));
  /** Menjalankan satu perubahan. Kalau ditolak karena belum bayar atau belum ada harganya, langsung dibukakan tempatnya. */
  async function jalankan(k: Kerjaan, janji: Promise<Hasil<Kerjaan>>, pesan?: string, tujuan?: string): Promise<boolean> {
    aturSibuk(k.id);
    const h = await janji;
    aturSibuk(null);
    if (h.ok) { taruh(h.data); if (pesan) kabari(pesan); return true; }
    if (['belum_lunas', 'belum_muka'].includes(h.galat.kode) && boleh('kas')) aturBuka({ id: k.id, mode: 'bayar', lalu: tujuan, muka: h.galat.kode === 'belum_muka' });
    else if (h.galat.kode === 'belum_harga' && bisaAtur) { aturBuka({ id: k.id, mode: 'ubah', lalu: tujuan }); ingatkan(h.galat.pesan); }
    else { if (h.galat.kode === 'bahan_belum') aturBuka({ id: k.id, mode: 'lihat' }); ingatkan(h.galat.kode === 'bahan_belum' ? h.galat.pesan : Object.values(h.galat.isian)[0] ?? h.galat.pesan); }
    return false;
  }
  return {
    dari, terputus, cabang, modul, alur, buka, aturBuka, sibuk, taruh, jalankan, bisaAtur, bisaGerak: boleh(modul), bisaTerimaUang: boleh('kas'),
    majukan: (k: Kerjaan, ke: string, pesan?: string) => jalankan(k, layanan.majukan(cabang, k.id, ke), pesan, ke),
    catat: (k: Kerjaan, isi: Parameters<typeof layanan.catatKerjaan>[2], pesan?: string) => jalankan(k, layanan.catatKerjaan(cabang, k.id, isi), pesan),
    aktif: (isi: Kerjaan[]) => isi.filter((k) => !k.dibatalkan && k.tahap !== alur.at(-1)),
  };
}
export type Kerja = ReturnType<typeof useKerja>;

/** Panel rincian, bayar, ubah, dan batal. */
export function PanelKerja({ kerja, atas }: { kerja: Kerja; atas?: (k: Kerjaan) => ReactNode }) {
  const { dari, buka, aturBuka, alur } = kerja;
  const k = dari.data?.isi.find((x) => x.id === buka?.id);
  return (
    <Panel buka={!!k} onBuka={() => aturBuka(null)} judul={buka?.mode === 'bayar' ? (buka.muka ? 'Terima uang muka' : 'Terima bayaran') : k?.judul ?? ''} ket={k ? `${k.nomor}${k.pelanggan ? `, ${k.pelanggan}` : ''}, ${k.dibatalkan ? 'dibatalkan' : k.tahap}` : undefined}>
      {k && buka && <>
        {buka.mode === 'lihat' && atas?.(k)}
        <Rincian key={buka.mode} k={k} mode={buka.mode} muka={buka.muka} bisaAtur={kerja.bisaAtur} selesai={k.tahap === alur.at(-1)} onMode={(mode) => aturBuka({ id: k.id, mode })} onBeres={(pesan, baru) => {
          const lalu = buka.lalu;
          aturBuka(null); kabari(pesan);
          if (baru) kerja.taruh(baru);
          if (lalu && baru && (buka.mode === 'ubah' ? Number(baru.total) > 0 : baru.status_bayar === 'lunas' || buka.muka)) void kerja.majukan(baru, lalu).then((ok) => { if (!ok) dari.ulang(); }); else dari.ulang();
        }} />
      </>}
    </Panel>
  );
}
export function PanelTambah({ kerja, buka, onBuka, judul, ket, mula, sesudah }: { kerja: Kerja; buka: boolean; onBuka: (b: boolean) => void; judul: string; ket?: string; mula?: Parameters<typeof FormKerjaan>[0]['mula']; sesudah?: (k: Kerjaan) => void }) {
  return (
    <Panel buka={buka} onBuka={onBuka} judul={judul} ket={ket}>
      <FormKerjaan modul={kerja.modul} mula={mula} tombol="Simpan" kirim={(k) => layanan.tambahKerjaan(kerja.cabang, kerja.modul, k)} onBeres={(k) => { onBuka(false); kerja.taruh(k); if (sesudah) sesudah(k); else kabari(`${k.nomor} udah kecatat`); }} />
    </Panel>
  );
}
export const JudulBagian = ({ children, jumlah, className }: { children: ReactNode; jumlah?: number; className?: string }) => (
  <h2 className={cn('flex items-center gap-3 px-1 pb-3 text-xl font-extrabold tracking-[-0.03em]', className)}>{children}{jumlah !== undefined && <span key={jumlah} className="grid h-8 min-w-8 animate-lompat place-items-center rounded-full bg-white px-2 text-base tracking-normal tabular-nums">{jumlah}</span>}</h2>
);
export const Sepi = ({ children }: { children: ReactNode }) => <p className="rounded-[2rem] border-2 border-dashed border-garis px-6 py-9 text-center text-sekunder">{children}</p>;
