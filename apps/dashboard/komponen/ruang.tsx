'use client';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@bantu/ui/components/gambar';
import { Gagal, Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { ingatan, sama } from '@bantu/ui/lib/ingatan';
import { terkunci, type FiturPaket } from '@bantu/data/langganan';
import { cariModul, cariPola, peta } from '@bantu/data/peta';
import { PEMILIK } from '@bantu/data/peran';
import type { Bisnis, Galat, Hak, Hasil, IzinKhusus, ModulEfektif, Pola, Sesi } from '@bantu/data/tipe';
import { layanan } from './layanan';
import { PasangMfa } from './pasang-mfa';
import { HALAMAN_PEMILIK } from './pemilik';

/** `bagian` membuka papan yang sama tapi cuma tahap tertentu, misalnya menu Siap diambil. */
export type MenuItem = { kunci: string; modul: string; label: string; bagian: string | null; tahap?: string[] };
const item = (modul: string, label: string, tahap?: string[]): MenuItem => { const bagian = tahap ? label.toLowerCase().replaceAll(' ', '-') : null; return { kunci: bagian ? `${modul}?bagian=${bagian}` : modul, modul, label, bagian, tahap }; };
type Ruang = {
  sesi: Sesi; bisnis: Bisnis; pola: Pola; peran: string; modul: ModulEfektif[];
  /** null berarti semua cabang. Halaman yang menulis data memakai `cabang`, yang selalu satu cabang. */
  cabangId: string | null; cabang: string; /** Karyawan terkunci di cabang tugasnya. */ satuCabang: boolean; aturCabang: (id: string | null) => void;
  hak: (kunci: string) => Hak | null; boleh: (kunci: string) => boolean; aktif: (kunci: string) => boolean; khusus: (izin: IzinKhusus) => boolean; batasDiskon: number; menu: MenuItem[]; sisanya: MenuItem[]; /** Paket, fitur tambahan, alat, dan bantuan. Kosong kalau bukan pemilik. */ urusan: MenuItem[];
  /** Terisi kalau fiturnya belum kebuka di paket sekarang. */ kunciPaket: (kunci: string) => FiturPaket | null; muatUlang: () => Promise<void>;
};
const Konteks = createContext<Ruang | null>(null);
export const useRuang = () => use(Konteks)!;

/** Menu yang sedang dibuka, dibaca dari alamatnya. */
export function useMenuKini(): MenuItem | null {
  const { menu, sisanya, urusan } = useRuang();
  const modul = usePathname().split('/')[1] ?? '';
  const bagian = useSearchParams().get('bagian');
  const semua = [...menu, ...sisanya, ...urusan].filter((m) => m.modul === modul);
  return semua.find((m) => m.bagian === bagian) ?? semua[0] ?? null;
}

export function PenyediaRuang({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isi, aturIsi] = useState<{ sesi: Sesi; modul: ModulEfektif[] } | null>(null);
  const [pilihan, aturCabang] = useState<string | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const muatUlang = useCallback(async () => {
    aturGalat(null);
    ingatan.kosongkan();
    const s = await layanan.sesi();
    if (!s.ok) { router.replace('/masuk'); return; }
    const m = await layanan.modul(s.data.bisnis[0]!.id, null);
    if (m.ok) aturIsi({ sesi: s.data, modul: m.data }); else aturGalat(m.galat.pesan);
  }, [router]);
  useEffect(() => { void muatUlang(); return ingatan.kosongkan; }, [muatUlang]);

  const ruang = useMemo<Ruang | null>(() => {
    if (!isi) return null;
    const { sesi, modul } = isi;
    const bisnis = sesi.bisnis[0]!;
    const pola = cariPola(bisnis.pola);
    const tugas = sesi.penugasan.find((p) => p.bisnis_id === bisnis.id)!;
    const cabangId = tugas.cabang_id ?? pilihan;
    const hak = (k: string) => modul.find((m) => m.kunci === k)?.hak ?? null;
    const menu = [item('ringkasan', 'Beranda'), ...pola.menu_utama.filter((m) => hak(m.modul)).map((m) => item(m.modul, m.label, m.tahap))];
    const sisanya = modul.filter((m) => cariModul(m.kunci)!.halaman && !menu.some((x) => x.modul === m.kunci)).map((m) => item(m.kunci, cariModul(m.kunci)!.nama))
      .sort((a, b) => Number(peta.modul_inti.includes(b.modul)) - Number(peta.modul_inti.includes(a.modul)));
    const urusan = tugas.peran === PEMILIK ? Object.entries(HALAMAN_PEMILIK).map(([k, nama]) => item(k, nama)) : [];
    return { sesi, bisnis, pola, peran: tugas.peran, modul, cabangId, cabang: cabangId ?? (bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).id, satuCabang: tugas.cabang_id !== null || bisnis.cabang.length < 2, aturCabang, hak, boleh: (k) => { const h = hak(k); return h !== null && h !== 'lihat'; }, aktif: (k) => modul.some((m) => m.kunci === k), khusus: (k) => tugas.khusus.includes(k), batasDiskon: tugas.batas_diskon ?? 0, menu, sisanya, urusan, kunciPaket: (k) => terkunci(sesi.langganan.paket, k, bisnis.subkategori), muatUlang };
  }, [isi, pilihan, muatUlang]);
  if (galat) return <main className="grid min-h-dvh place-items-center p-4"><Gagal pesan={galat} onUlang={muatUlang} /></main>;
  if (!ruang) return <main role="status" className="grid min-h-dvh place-items-center"><Logo className="h-10 w-auto animate-denyut" alt="Lagi buka usahamu" /></main>;
  return <Konteks value={ruang}>{children}</Konteks>;
}

type Ambilan<T> = { data: T | null; galat: Galat | null; ulang: () => void; ubah: (f: (lama: T) => T) => void };
/** Mengambil data. Data lama tetap tampil saat diambil ulang, dan jawaban yang terlambat diabaikan. */
export function useAmbil<T>(nama: string, ambil: () => Promise<Hasil<T>>): Ambilan<T> {
  const { bisnis, peran, sesi } = useRuang();
  const kunci = `${bisnis.id}|${peran}|${sesi.pengguna.nama}|${nama}`;
  const [isi, atur] = useState<{ kunci: string; hasil: Hasil<T> } | null>(null);
  const [putaran, putar] = useState(0);
  const h = isi?.kunci === kunci ? isi.hasil : ingatan.ambil<Hasil<T>>(kunci) ?? null;
  const fungsi = useRef(ambil);
  const terakhir = useRef(h);
  useEffect(() => { fungsi.current = ambil; terakhir.current = h; });
  useEffect(() => {
    let hidup = true;
    fungsi.current()
      .catch((): Hasil<T> => ({ ok: false, galat: { kode: 'jaringan', pesan: 'Koneksinya lagi bermasalah. Coba lagi, ya.', request_id: '', isian: {} } }))
      .then((hasil) => {
        if (!hidup) return;
        if (!hasil.ok) ingatan.buang(kunci);
        /* Isinya masih sama, jadi layarnya nggak perlu digambar ulang. */
        else if (terakhir.current?.ok && sama(terakhir.current.data, hasil.data)) return;
        else ingatan.simpan(kunci, hasil);
        terakhir.current = hasil; atur({ kunci, hasil });
      });
    return () => { hidup = false; };
  }, [kunci, putaran]);
  return {
    data: h?.ok ? h.data : null, galat: h && !h.ok ? h.galat : null, ulang: () => putar((n) => n + 1),
    ubah: (f) => {
      if (!terakhir.current?.ok) return;
      const hasil: Hasil<T> = { ok: true, data: f(terakhir.current.data) };
      ingatan.simpan(kunci, hasil); terakhir.current = hasil; atur({ kunci, hasil });
    },
  };
}

/** Memilih tampilan memuat, gagal, tanpa izin, atau isinya. */
export function Ambil<T>({ dari, children }: { dari: Ambilan<T>; children: (data: T) => ReactNode }) {
  const { muatUlang } = useRuang();
  if (dari.data !== null) return children(dari.data);
  if (!dari.galat) return <Memuat />;
  if (dari.galat.kode === 'perlu_mfa') return <PasangMfa onBeres={async () => { await muatUlang(); dari.ulang(); }} />;
  if (dari.galat.kode === 'tidak_diizinkan') return <TanpaIzin />;
  return <Gagal pesan={dari.galat.pesan} onUlang={dari.ulang} />;
}
export const TanpaIzin = () => <Keadaan gambar="label" judul="Bagian ini bukan buat peranmu">Kalau memang perlu, minta izin ke pemilik usaha, ya.</Keadaan>;
