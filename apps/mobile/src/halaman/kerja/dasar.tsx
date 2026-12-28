import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform } from 'react-native';
import { alurModul } from '@bantu/data/peta';
import type { Hasil, Kerjaan } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Judul, Kotak, T } from '@/ui/dasar';
import { Lompat } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { FormKerjaan, Rincian, type Buka, type Mula } from '@/komponen/kerjaan';
import { useAmbil, useKabar, useRuang } from '@/komponen/ruang';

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
/** Tombol kembali di HP Android menutup layar kerjanya dulu, bukan keluar dari aplikasi. */
export function useKembali(nyala: boolean, tutup: () => void) {
  const kini = useRef(tutup);
  useEffect(() => { kini.current = tutup; });
  useEffect(() => {
    if (!nyala || Platform.OS !== 'android') return;
    const d = BackHandler.addEventListener('hardwareBackPress', () => { kini.current(); return true; });
    return () => d.remove();
  }, [nyala]);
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
  const kunci = useRef(new Set<string>());
  const antre = useRef(new Map<string, { n: number; janji: Promise<unknown> }>());
  const alur = alurModul(bisnis.pola, modul)!;
  const taruh = (k: Kerjaan) => dari.ubah((d) => ({ ...d, isi: d.isi.some((x) => x.id === k.id) ? d.isi.map((x) => (x.id === k.id ? k : x)) : [k, ...d.isi] }));
  /** Menjalankan satu perubahan. Kalau ditolak karena belum bayar atau belum ada harganya, langsung dibukakan tempatnya. */
  async function jalankan(k: Kerjaan, buat: () => Promise<Hasil<Kerjaan>>, pesan?: string, tujuan?: string): Promise<boolean> {
    /* Tombol yang ketekan dua kali cuma jalan sekali. */
    if (kunci.current.has(k.id)) return false;
    kunci.current.add(k.id); aturSibuk(k.id);
    await antre.current.get(k.id)?.janji;
    const h = await buat();
    kunci.current.delete(k.id); aturSibuk(null);
    if (h.ok) { taruh(h.data); if (pesan) kabari(pesan); return true; }
    if (['belum_lunas', 'belum_muka'].includes(h.galat.kode) && boleh('kas')) aturBuka({ id: k.id, mode: 'bayar', lalu: tujuan, muka: h.galat.kode === 'belum_muka' });
    else if (h.galat.kode === 'belum_harga' && boleh(modul) && hak(modul) !== 'sendiri') { aturBuka({ id: k.id, mode: 'ubah', lalu: tujuan }); ingatkan(h.galat.pesan); }
    else { if (h.galat.kode === 'bahan_belum') aturBuka({ id: k.id, mode: 'lihat' }); ingatkan(h.galat.kode === 'bahan_belum' ? h.galat.pesan : Object.values(h.galat.isian)[0] ?? h.galat.pesan); }
    return false;
  }
  /** Centang langsung kelihatan, lalu disimpan berurutan. Jadi ditekan secepat apa pun nggak ada yang kelewat. */
  async function centang(k: Kerjaan, isi: string[]) {
    const lalu = antre.current.get(k.id);
    const n = (lalu?.n ?? 0) + 1;
    taruh({ ...k, centang: isi });
    const janji = Promise.resolve(lalu?.janji).then(() => layanan.catatKerjaan(cabang, k.id, { centang: isi }));
    antre.current.set(k.id, { n, janji });
    const h = await janji;
    if (antre.current.get(k.id)?.n !== n) return;
    if (h.ok) taruh(h.data); else { ingatkan(h.galat.pesan); dari.ulang(); }
  }
  return {
    centang, dari, terputus, cabang, modul, alur, buka, aturBuka, sibuk, taruh, jalankan, bisaAtur: boleh(modul) && hak(modul) !== 'sendiri', bisaGerak: boleh(modul), bisaTerimaUang: boleh('kas'),
    majukan: (k: Kerjaan, ke: string, pesan?: string) => jalankan(k, () => layanan.majukan(cabang, k.id, ke), pesan, ke),
    catat: (k: Kerjaan, isi: Parameters<typeof layanan.catatKerjaan>[2], pesan?: string) => jalankan(k, () => layanan.catatKerjaan(cabang, k.id, isi), pesan),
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
export function PanelTambah({ kerja, buka, onBuka, judul, ket, mula, sesudah }: { kerja: Kerja; buka: boolean; onBuka: (b: boolean) => void; judul: string; ket?: string; mula?: Mula; sesudah?: (k: Kerjaan) => void }) {
  return (
    <Panel buka={buka} onBuka={onBuka} judul={judul} ket={ket}>
      <FormKerjaan modul={kerja.modul} mula={mula} tombol="Simpan" kirim={(k) => layanan.tambahKerjaan(kerja.cabang, kerja.modul, k)} onBeres={(k) => { onBuka(false); kerja.taruh(k); if (sesudah) sesudah(k); else kabari(`${k.nomor} udah kecatat`); }} />
    </Panel>
  );
}
export const JudulBagian = ({ children, jumlah }: { children: string; jumlah?: number }) => (
  <Kotak baris gap={10} style={{ paddingHorizontal: 4, paddingTop: 4, flexShrink: 1 }}><Judul s={21} style={{ flexShrink: 1 }}>{children}</Judul>{jumlah !== undefined && <Lompat key={jumlah}><Kotak tengah alas="putih" r={15} style={{ minWidth: 30, height: 30, paddingHorizontal: 8 }}><T x s={16}>{jumlah}</T></Kotak></Lompat>}</Kotak>
);
export const Sepi = ({ children }: { children: ReactNode }) => <Kotak r={26} px={22} py={26} style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: W.garis }}><T rata="center" w="sekunder">{children}</T></Kotak>;
