import { createContext, Fragment, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { terkunci, type FiturPaket } from '@bantu/data/langganan';
import { alurCabang, menuAlur } from '@bantu/data/alur';
import { cariModul, cariPola, peta } from '@bantu/data/peta';
import { PEMILIK } from '@bantu/data/peran';
import type { Bisnis, Galat, Hak, Hasil, IzinKhusus, ModulEfektif, Pola, Sesi } from '@bantu/data/tipe';
import { pakaiZona } from '@bantu/data/waktu';
import { antrean, layanan } from '@/lib/layanan';
import { Tombol } from '@/ui/dasar';
import { Gagal, Keadaan, Memuat } from '@/ui/daftar';
import { Denyut } from '@/ui/gerak';
import { Logo } from '@/ui/gambar';

/** Satu modul bisa punya beberapa layar, misalnya cucian yang diproses dan yang siap diambil. */
export type MenuItem = { kunci: string; modul: string; label: string; bagian: string | null; tahap?: string[] };
const item = (modul: string, label: string, tahap?: string[]): MenuItem => { const bagian = tahap ? label.toLowerCase().replaceAll(' ', '-') : null; return { kunci: bagian ? `${modul}?bagian=${bagian}` : modul, modul, label, bagian, ...(tahap && { tahap }) }; };
type Ruang = {
  /** Zona waktu cabang yang lagi dibuka. */ zona: string;
  sesi: Sesi; bisnis: Bisnis; pola: Pola; peran: string; modul: ModulEfektif[];
  /** null berarti semua cabang. Halaman yang menulis data memakai `cabang`, yang selalu satu cabang. */
  cabangId: string | null; cabang: string; /** Karyawan terkunci di cabang tugasnya. */ satuCabang: boolean; aturCabang: (id: string | null) => void;
  hak: (kunci: string) => Hak | null; boleh: (kunci: string) => boolean; aktif: (kunci: string) => boolean; khusus: (izin: IzinKhusus) => boolean; batasDiskon: number; menu: MenuItem[]; sisanya: MenuItem[]; /** Paket, fitur tambahan, alat, dan bantuan. Kosong kalau bukan pemilik. */ urusan: MenuItem[];
  /** Terisi kalau fiturnya belum kebuka di paket sekarang. */ kunciPaket: (kunci: string) => FiturPaket | null; muatUlang: () => Promise<void>;
};
const Konteks = createContext<Ruang | null>(null);
export const useRuang = () => use(Konteks)!;
export const useModulKini = () => usePathname().split('/')[1] ?? '';
/** Layar yang sedang dibuka. Bagian yang tidak dikenal dianggap layar utamanya. */
/* Dibuka dari lonceng, jadi nggak ada di daftar menu. */
const NOTIFIKASI: MenuItem = { kunci: 'notifikasi', modul: 'notifikasi', label: 'Notifikasi', bagian: null };
export function useMenuKini(): MenuItem | undefined {
  const modul = useModulKini();
  const { bagian } = useGlobalSearchParams<{ bagian?: string }>();
  const { menu, sisanya, urusan } = useRuang();
  const semua = [...menu, ...sisanya, ...urusan].filter((m) => m.modul === modul);
  if (modul === 'notifikasi') return NOTIFIKASI;
  return semua.find((m) => m.bagian === (bagian ?? null)) ?? semua.find((m) => !m.bagian) ?? semua[0];
}

/* Yang ditaruh di layar perangkat, bukan menu usaha. */
const PERANGKAT = item('perangkat', 'HP ini');
/* Urusan pemilik sama BantuUMKM. Karyawan nggak perlu lihat tawaran atau harganya. */
const URUSAN = [item('paket', 'Paket dan tagihan'), item('tambahan', 'Fitur tambahan'), item('alat', 'Alat kasir'), item('bantuan', 'Bantuan')];
export function PenyediaRuang({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isi, aturIsi] = useState<{ sesi: Sesi; modul: ModulEfektif[] } | null>(null);
  const [pilihan, aturCabang] = useState<string | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const muatUlang = useCallback(async () => {
    aturGalat(null);
    lupakan();
    const s = await layanan.sesi();
    if (!s.ok) { router.replace('/masuk'); return; }
    const m = await layanan.modul(s.data.bisnis[0]!.id, null);
    if (m.ok) aturIsi({ sesi: s.data, modul: m.data }); else aturGalat(m.galat.pesan);
  }, [router]);
  useEffect(() => { void muatUlang(); return lupakan; }, [muatUlang]);

  const ruang = useMemo<Ruang | null>(() => {
    if (!isi) return null;
    const { sesi, modul } = isi;
    const bisnis = sesi.bisnis[0]!;
    const pola = cariPola(bisnis.pola);
    const tugas = sesi.penugasan.find((p) => p.bisnis_id === bisnis.id)!;
    const cabangId = tugas.cabang_id ?? pilihan;
    const zona = (bisnis.cabang.find((c) => c.id === cabangId) ?? bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).zona_waktu;
    pakaiZona(zona);
    const hak = (k: string) => modul.find((m) => m.kunci === k)?.hak ?? null;
    const menu = [item('ringkasan', 'Beranda'), ...menuAlur(pola, alurCabang(bisnis, cabangId ?? (bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).id)).filter((m) => hak(m.modul)).map((m) => item(m.modul, m.label, m.tahap))];
    const sisanya = [...modul.filter((m) => cariModul(m.kunci)!.halaman && !menu.some((x) => x.modul === m.kunci)).map((m) => item(m.kunci, cariModul(m.kunci)!.nama))
      .sort((a, b) => Number(peta.modul_inti.includes(a.modul)) - Number(peta.modul_inti.includes(b.modul))), PERANGKAT];
    const urusan = tugas.peran === PEMILIK ? URUSAN : [];
    return { zona, sesi, bisnis, pola, peran: tugas.peran, modul, cabangId, cabang: cabangId ?? (bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).id, satuCabang: tugas.cabang_id !== null || bisnis.cabang.length < 2, aturCabang, hak, boleh: (k) => { const h = hak(k); return h !== null && h !== 'lihat'; }, aktif: (k) => modul.some((m) => m.kunci === k), khusus: (k) => tugas.khusus.includes(k), batasDiskon: tugas.batas_diskon ?? 0, menu, sisanya, urusan, kunciPaket: (k) => terkunci(sesi.langganan.paket, k, bisnis.subkategori), muatUlang };
  }, [isi, pilihan, muatUlang]);
  if (galat) return <View style={{ flex: 1, justifyContent: 'center', padding: 16 }}><Gagal pesan={galat} onUlang={muatUlang} /></View>;
  if (!ruang) return <View accessibilityLabel="Lagi buka usahamu" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Denyut><Logo t={40} /></Denyut></View>;
  return <Konteks value={ruang}><Fragment key={ruang.zona}>{children}</Fragment></Konteks>;
}

/**
 * Jawaban terakhir tiap halaman, cuma di memori. Balik ke halaman yang sama langsung tampil, lalu dicek lagi di belakang layar.
 * Kuncinya memuat usaha, peran, dan nama petugas, jadi data pemilik nggak pernah kebaca karyawan yang gantian di HP yang sama.
 */
const ingatan = new Map<string, Hasil<unknown>>();
const PALING_BANYAK = 60;
function ingat(kunci: string, hasil: Hasil<unknown>) {
  ingatan.delete(kunci);
  if (!hasil.ok) return;
  ingatan.set(kunci, hasil);
  if (ingatan.size > PALING_BANYAK) ingatan.delete(ingatan.keys().next().value!);
}
function lupakan() { ingatan.clear(); }
const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Ambilan<T> = { data: T | null; galat: Galat | null; ulang: () => void; ubah: (f: (lama: T) => T) => void };
/** Mengambil data. Data lama tetap tampil saat diambil ulang, dan jawaban yang terlambat diabaikan. */
export function useAmbil<T>(nama: string, ambil: () => Promise<Hasil<T>>): Ambilan<T> {
  const ruang = use(Konteks);
  const [isi, atur] = useState<{ kunci: string; hasil: Hasil<T> } | null>(null);
  const [putaran, putar] = useState(0);
  /* Begitu internetnya putus atau nyambung lagi, isinya diambil ulang. */
  const { putus } = antrean.usePakai();
  const kunci = `${ruang?.bisnis.id}|${ruang?.peran}|${ruang?.sesi.pengguna.nama}|${putus}|${nama}`;
  const h = isi?.kunci === kunci ? isi.hasil : (ingatan.get(kunci) as Hasil<T> | undefined) ?? null;
  const terakhir = useRef(h);
  const fungsi = useRef(ambil);
  useEffect(() => { fungsi.current = ambil; terakhir.current = h; });
  useEffect(() => {
    let hidup = true;
    fungsi.current()
      .catch((): Hasil<T> => ({ ok: false, galat: { kode: 'jaringan', pesan: 'Koneksinya lagi bermasalah. Coba lagi, ya.', request_id: '', isian: {} } }))
      .then((hasil) => {
        if (!hidup) return;
        const lama = terakhir.current;
        /* Isinya masih sama, jadi layarnya nggak perlu digambar ulang. */
        if (lama?.ok && hasil.ok && sama(lama.data, hasil.data)) return ingat(kunci, lama);
        ingat(kunci, hasil); terakhir.current = hasil; atur({ kunci, hasil });
      });
    return () => { hidup = false; };
  }, [kunci, putaran]);
  const ulang = useCallback(() => putar((n) => n + 1), []);
  return {
    data: h?.ok ? h.data : null, galat: h && !h.ok ? h.galat : null, ulang,
    ubah: (f) => {
      const lama = terakhir.current;
      if (!lama?.ok) return;
      const hasil: Hasil<T> = { ok: true, data: f(lama.data) };
      ingat(kunci, hasil); terakhir.current = hasil; atur({ kunci, hasil });
    },
  };
}
/** Memilih tampilan memuat, gagal, tanpa izin, atau isinya. */
export function Ambil<T>({ dari, children }: { dari: Ambilan<T>; children: (data: T) => ReactNode }) {
  const { muatUlang, boleh } = useRuang();
  const router = useRouter();
  if (dari.data !== null) return children(dari.data);
  if (!dari.galat) return <Memuat />;
  if (dari.galat.kode === 'tidak_diizinkan') return <TanpaIzin />;
  if (dari.galat.kode === 'tanpa_internet') return <Keadaan gambar="laptop" judul="Lagi nggak ada internet" tindakan={boleh('kasir') ? <Tombol teks="Lanjut jualan" onTekan={() => router.replace('/kasir' as never)} /> : undefined}>{dari.galat.pesan}</Keadaan>;
  return <Gagal pesan={dari.galat.pesan} onUlang={dari.ulang} />;
}
export const TanpaIzin = () => <Keadaan gambar="label" judul="Bagian ini bukan buat peranmu">Kalau memang perlu, minta izin ke pemilik usaha, ya.</Keadaan>;
