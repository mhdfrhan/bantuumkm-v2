import { createContext, Fragment, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { WifiOffIcon } from 'lucide-react-native';
import { terkunci, type FiturPaket } from '@bantu/data/langganan';
import { alurCabang, menuAlur } from '@bantu/data/alur';
import { bisaBuka } from '@bantu/data/meja';
import { cariModul, cariPola, peta } from '@bantu/data/peta';
import { PEMILIK } from '@bantu/data/peran';
import type { Bisnis, Galat, Hak, Hasil, IzinKhusus, ModulEfektif, Pola, Sesi } from '@bantu/data/tipe';
import { pakaiZona } from '@bantu/data/waktu';
import { antrean, DARI_SERVER, layanan, lepasTempat, pakaiTempat, pusat, tungguSambungan } from '@/lib/layanan';
import { kait } from '@/lib/sumber';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { W } from '@/ui/warna';
import { Gagal, Keadaan, Memuat } from '@/ui/daftar';
import { Denyut } from '@/ui/gerak';
import { Logo } from '@/ui/gambar';
import { ingatkan } from '@/ui/kabar';
import { LayarPetugas } from './kunci-layar';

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
  /** Pemilik catatan di HP ini: antrean dan draf keranjang dipisah per orang. */ user: string; /** Naik kalau server bilang datanya udah diubah orang lain, jadi semua daftar diambil lagi. */ generasi: number;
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
  const [galat, aturGalat] = useState<Galat | null>(null);
  const [generasi, aturGenerasi] = useState(0);
  const pernah = useRef(false);
  const muatUlang = useCallback(async () => {
    aturGalat(null);
    lupakan();
    const s = await layanan.sesi();
    const m = s.ok ? await layanan.modul(s.data.bisnis[0]!.id, null) : s;
    if (s.ok && m.ok) { pernah.current = true; aturIsi({ sesi: s.data, modul: m.data }); return; }
    if (m.ok) return;
    const { kode } = m.galat;
    if (kode === 'belum_masuk') { aturIsi(null); pernah.current = false; router.replace('/masuk'); }
    else if (kode === 'terkunci') { aturIsi(null); pernah.current = false; aturGalat(m.galat); }
    /* Koneksinya putus sebentar. Yang lagi dikerjain di layar jangan ikut hilang. */
    else if (pernah.current && kode !== 'tanpa_usaha') ingatkan(m.galat.pesan);
    else aturGalat(m.galat);
  }, [router]);
  useEffect(() => { void muatUlang(); return lupakan; }, [muatUlang]);
  /* Nyambung lagi. Yang tadi kebuka dari simpanan diganti yang terbaru: izin, harga, dan fiturnya bisa udah berubah. */
  const { putus } = antrean.usePakai();
  const tadiPutus = useRef(putus);
  useEffect(() => { if (tadiPutus.current && !putus) void muatUlang(); tadiPutus.current = putus; }, [putus, muatUlang]);
  /* Usahanya gagal kebuka karena internet yang putus sebentar. Dicoba lagi sendiri, jangan nunggu tombolnya ditekan. */
  const gagalSambung = !isi && (galat?.kode === 'jaringan' || galat?.kode === 'tanpa_internet');
  useEffect(() => {
    if (!gagalSambung) return;
    let hidup = true;
    void tungguSambungan(() => hidup).then((ya) => { if (ya) void muatUlang(); });
    return () => { hidup = false; };
  }, [gagalSambung, muatUlang]);
  useEffect(() => {
    kait.belumMasuk = () => { ingatkan('Masuk lagi dulu, ya'); router.replace('/masuk'); };
    kait.terkunci = () => void muatUlang();
    kait.berubah = () => { aturGenerasi((n) => n + 1); void muatUlang(); };
    return () => { delete kait.belumMasuk; delete kait.terkunci; delete kait.berubah; };
  }, [router, muatUlang]);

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
    const menu = [item('ringkasan', 'Beranda'), ...menuAlur(pola, alurCabang(bisnis, cabangId ?? (bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).id)).filter((m) => bisaBuka(bisnis.pola, m.modul, hak)).map((m) => item(m.modul, m.label, m.tahap))];
    const sisanya = [...modul.filter((m) => cariModul(m.kunci)!.halaman && !menu.some((x) => x.modul === m.kunci)).map((m) => item(m.kunci, cariModul(m.kunci)!.nama))
      .sort((a, b) => Number(peta.modul_inti.includes(a.modul)) - Number(peta.modul_inti.includes(b.modul))), PERANGKAT];
    const urusan = tugas.peran === PEMILIK ? URUSAN : [];
    return { zona, sesi, bisnis, pola, peran: tugas.peran, modul, cabangId, cabang: cabangId ?? (bisnis.cabang.find((c) => !c.istirahat) ?? bisnis.cabang[0]!).id, satuCabang: tugas.cabang_id !== null || bisnis.cabang.length < 2, aturCabang, hak, boleh: (k) => { const h = hak(k); return h !== null && h !== 'lihat'; }, aktif: (k) => modul.some((m) => m.kunci === k), khusus: (k) => tugas.khusus.includes(k), batasDiskon: tugas.batas_diskon ?? 0, menu, sisanya, urusan, kunciPaket: (k) => terkunci(sesi.langganan.paket, k, bisnis.subkategori), muatUlang, generasi, user: DARI_SERVER ? sesi.pengguna.id : `${sesi.pengguna.id}-${tugas.peran}` };
  }, [isi, pilihan, muatUlang, generasi]);
  const { cabang, user } = ruang ?? {};
  /* Database cabang ini dibuka, antreannya dikirim, dan izin jualan tanpa internetnya diperbarui. */
  useEffect(() => { if (ruang && isi && cabang && user) void pakaiTempat(isi, ruang.bisnis, cabang, { user, nama: isi.sesi.pengguna.nama }, ruang.boleh('kasir')); /* Cukup waktu tempat atau orangnya ganti. */ }, [isi, cabang, user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => lepasTempat, []);
  if (galat?.kode === 'terkunci') return <LayarPetugas onBeres={muatUlang} />;
  if (galat?.kode === 'tanpa_usaha') return <View style={{ flex: 1, justifyContent: 'center', padding: 16 }}><Keadaan gambar="toko" judul="Belum ada usaha yang bisa dibuka" tindakan={<View style={{ gap: 8 }}><Tombol teks="Cek lagi" onTekan={() => void muatUlang()} /><Tombol gaya="kedua" teks="Keluar" onTekan={() => void keluarAkun(router)} /></View>}>{galat.pesan}</Keadaan></View>;
  if (galat) return <View style={{ flex: 1, justifyContent: 'center', padding: 16 }}><Gagal pesan={galat.pesan} onUlang={muatUlang} /></View>;
  if (!ruang) return <View accessibilityLabel="Lagi buka usahamu" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Denyut><Logo t={40} /></Denyut></View>;
  return <Konteks value={ruang}><Fragment key={ruang.zona}>{children}</Fragment></Konteks>;
}

/** Kalau server belum ngejawab, jangan bilang udah keluar. Orang lain bisa makai HP yang sama. */
export async function keluarAkun(router: { replace: (alamat: never) => void }) {
  const h = await layanan.keluar();
  if (h.ok) { lepasTempat(); lupakan(); router.replace('/masuk' as never); } else ingatkan(h.galat.kode === 'masih_antre' ? h.galat.pesan : `Belum keluar. ${h.galat.pesan}`);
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
  const kunci = `${ruang?.bisnis.id}|${ruang?.peran}|${ruang?.user}|${nama}`;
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
        /* Internetnya putus. Yang udah kebuka jangan hilang, apalagi kalau lagi nerima uang. Tandanya ada di atas layar. */
        if (lama?.ok && !hasil.ok && (hasil.galat.kode === 'jaringan' || hasil.galat.kode === 'tanpa_internet')) return;
        /* Isinya masih sama, jadi layarnya nggak perlu digambar ulang. */
        if (lama?.ok && hasil.ok && sama(lama.data, hasil.data)) return ingat(kunci, lama);
        ingat(kunci, hasil); terakhir.current = hasil; atur({ kunci, hasil });
      });
    return () => { hidup = false; };
  }, [kunci, putaran, ruang?.generasi, putus]);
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
/** Isinya diambil ulang begitu server mengabari ada yang berubah di bagian itu. Hasilnya true kalau lagi terputus. */
export function useKabar(bagian: string, ulang: () => void, nyala = true): boolean {
  const { cabang } = useRuang();
  const kini = useRef(ulang);
  useEffect(() => { kini.current = ulang; });
  useEffect(() => (nyala ? pusat.ikut(cabang, bagian, () => kini.current()) : undefined), [cabang, bagian, nyala]);
  return useSyncExternalStore(pusat.pantau, () => nyala && pusat.putus(cabang), () => false);
}
/** Cuma tampil selama kabarnya nggak sampai. Isinya tetap diambil sekali semenit. */
export const Terputus = () => <Kotak baris gap={12} alas="krem" r={22} px={18} py={14}><WifiOffIcon size={24} color={W.teks} /><T style={{ flex: 1 }}><B>Terputus.</B> Lagi disambungin lagi. Selama itu isinya diperbarui tiap semenit.</T></Kotak>;

/** Memilih tampilan memuat, gagal, tanpa izin, atau isinya. */
export function Ambil<T>({ dari, children }: { dari: Ambilan<T>; children: (data: T) => ReactNode }) {
  const { muatUlang, boleh } = useRuang();
  const router = useRouter();
  if (dari.data !== null) return children(dari.data);
  if (!dari.galat) return <Memuat />;
  if (dari.galat.kode === 'tidak_diizinkan') return <TanpaIzin />;
  if (dari.galat.kode === 'belum_siap') return <Keadaan gambar="servis" judul="Bagian ini lagi disiapin">Belum bisa dipakai dulu, ya. Yang lain tetap jalan kayak biasa.</Keadaan>;
  if (dari.galat.kode === 'tanpa_internet' || dari.galat.kode === 'jaringan') return <Keadaan gambar="laptop" judul="Lagi nggak ada internet" tindakan={boleh('kasir') ? <Tombol teks="Lanjut jualan" onTekan={() => router.replace('/kasir' as never)} /> : undefined}>{dari.galat.pesan}</Keadaan>;
  return <Gagal pesan={dari.galat.pesan} onUlang={dari.ulang} />;
}
/** Pemilik selalu berhak, jadi buat pemilik artinya fiturnya belum dinyalakan. */
export function TanpaIzin() {
  const { peran } = useRuang();
  const router = useRouter();
  return peran === PEMILIK ? <Keadaan gambar="label" judul="Bagian ini belum dinyalain" tindakan={<Tombol teks="Buka menu Fitur" onTekan={() => router.replace('/fitur' as never)} />}>Nyalain dulu di menu Fitur, nanti langsung bisa dipakai.</Keadaan>
    : <Keadaan gambar="label" judul="Bagian ini bukan buat peranmu">Kalau memang perlu, minta izin ke pemilik usaha, ya.</Keadaan>;
}
