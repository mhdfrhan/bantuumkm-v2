'use client';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LockKeyholeIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@bantu/ui/components/dialog';
import { Logo } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatan, sama } from '@bantu/ui/lib/ingatan';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Gagal, Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { cukup } from '@bantu/data/admin-izin';
import type { Galat, Hasil } from '@bantu/data/tipe';
import type { HakAdmin, IzinAdmin, Koleksi, MenuAdmin, SesiAdmin } from '@bantu/data/tipe-admin';
import { cobaAdmin, kait, layanan } from './layanan';

type Jalankan = <T>(f: () => Promise<Hasil<T>>) => Promise<Hasil<T>>;
type Admin = {
  sesi: SesiAdmin; boleh: (menu: MenuAdmin, perlu?: HakAdmin) => boolean; khusus: (i: IzinAdmin) => boolean; muatUlang: () => Promise<void>;
  /** Semua tindakan lewat sini. Kalau perlu kode, ditanya sekali lalu tindakannya diteruskan sendiri. */
  jalankan: Jalankan;
  /** Kabar berhasil dengan tombol Urungkan kalau perubahannya bisa dibalikin. */
  beres: (teks: string, catatan: string | null | undefined, ulang?: () => void) => void;
};
const Konteks = createContext<Admin | null>(null);
export const useAdmin = () => use(Konteks)!;
const batal = <T,>(): Hasil<T> => ({ ok: false, galat: { kode: 'batal', pesan: 'Belum jadi, kodenya belum diisi.', request_id: '', isian: {} } });

export function PenyediaAdmin({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [sesi, aturSesi] = useState<SesiAdmin | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [tanya, aturTanya] = useState<((jadi: boolean) => void) | null>(null);
  const bertanya = useRef<Promise<boolean> | null>(null);
  const muatUlang = useCallback(async () => {
    const h = await layanan.sesi();
    if (h.ok) { aturSesi(h.data); aturGalat(null); } else if (h.galat.kode === 'belum_masuk') router.replace('/masuk'); else aturGalat(h.galat.pesan);
  }, [router]);
  useEffect(() => { void muatUlang(); }, [muatUlang]);

  /* Layar terkunci, ganti orang, atau keluar: data pelanggan ikut dilepas dari memori. */
  const orang = sesi && !sesi.terkunci ? sesi.anggota.id : null;
  useEffect(() => ingatan.kosongkan, [orang]);
  /* Yang masih dipakai tidak terkunci, yang ditinggal terkunci sendiri. */
  const terkunci = sesi?.terkunci;
  useEffect(() => {
    if (terkunci !== false) return;
    let terakhir = Date.now();
    const gerak = () => { if (Date.now() - terakhir > 20000) { terakhir = Date.now(); void layanan.sentuh(); } };
    const cek = async () => { const h = await layanan.sesi(); if (!h.ok || h.data.terkunci) void muatUlang(); };
    const jam = setInterval(cek, 15000);
    addEventListener('pointerdown', gerak); addEventListener('keydown', gerak); addEventListener('focus', cek);
    return () => { clearInterval(jam); removeEventListener('pointerdown', gerak); removeEventListener('keydown', gerak); removeEventListener('focus', cek); };
  }, [terkunci, muatUlang]);

  /* Beberapa permintaan yang sama-sama butuh kode cukup ditanya sekali. */
  const mintaKode = useCallback(() => (bertanya.current ??= new Promise<boolean>((jawab) => { aturTanya(() => (jadi: boolean) => { bertanya.current = null; aturTanya(null); jawab(jadi); }); })), []);
  useEffect(() => { kait.mintaKode = mintaKode; kait.periksaSesi = () => void muatUlang(); }, [mintaKode, muatUlang]);
  const jalankan = useCallback<Jalankan>(async (f) => {
    const h = await f().catch((): Hasil<never> => ({ ok: false, galat: { kode: 'jaringan', pesan: 'Koneksinya lagi bermasalah. Coba lagi, ya.', request_id: '', isian: {} } }));
    if (h.ok) return h;
    if (h.galat.kode === 'perlu_kode') return (await mintaKode()) ? f() : batal();
    if (h.galat.kode === 'terkunci' || h.galat.kode === 'belum_masuk') void muatUlang();
    return h;
  }, [mintaKode, muatUlang]);

  const isi = useMemo<Admin | null>(() => sesi && {
    sesi, muatUlang, jalankan,
    boleh: (m, perlu = 'lihat') => cukup(sesi.peran.hak[m], perlu), khusus: (i) => sesi.peran.khusus.includes(i),
    beres: (teks, catatan, ulang) => kabari(teks, catatan ? { teks: 'Urungkan', jalankan: async () => { const h = await jalankan(() => layanan.kembalikan(catatan)); (h.ok ? kabari : ingatkan)(h.ok ? 'Udah dibalikin' : h.galat.pesan); if (h.ok) ulang?.(); } } : undefined),
  }, [sesi, muatUlang, jalankan]);

  if (galat) return <main className="grid min-h-dvh place-items-center p-4"><Gagal pesan={galat} onUlang={muatUlang} /></main>;
  if (!isi) return <main role="status" className="grid min-h-dvh place-items-center"><Logo className="h-10 w-auto animate-denyut" alt="Lagi buka admin" /></main>;
  if (sesi!.terkunci) return <LayarKunci sesi={sesi!} onBuka={aturSesi} />;
  return (
    <Konteks value={isi}>
      {children}
      <Dialog open={!!tanya} onOpenChange={(b) => { if (!b) tanya?.(false); }}>
        <DialogContent className="gap-5 rounded-[2rem] p-7 text-[1.0625rem] ring-0 sm:max-w-md">
          <div><DialogTitle className="pr-10 text-2xl leading-tight font-extrabold tracking-[-0.035em]">Ini beneran kamu?</DialogTitle><DialogDescription className="pt-2 text-base">Isi kode dari aplikasi autentikatormu. Setelah ini nggak ditanya lagi dulu.</DialogDescription></div>
          <IsiKode tombol="Lanjut" onBeres={() => tanya?.(true)} />
        </DialogContent>
      </Dialog>
    </Konteks>
  );
}

export function IsiKode({ tombol, onBeres, cadangan, kirim = (k) => layanan.kodeBaru(k) }: { tombol: string; onBeres: (s: SesiAdmin) => void; /** Kode cadangan cuma laku waktu masuk. */ cadangan?: boolean; kirim?: (kode: string) => Promise<Hasil<SesiAdmin>> }) {
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  async function ajukan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); e.stopPropagation();
    const form = e.currentTarget;
    aturSibuk(true);
    const h = await kirim(String(new FormData(form).get('kode')).trim());
    aturSibuk(false);
    if (h.ok) onBeres(h.data); else { aturSalah(h.galat.pesan); form.querySelector('input')?.select(); }
  }
  return (
    <form onSubmit={ajukan} noValidate className="grid gap-4">
      <Isian label={cadangan ? 'Kode' : 'Kode 6 angka'} name="kode" inputMode={cadangan ? undefined : 'numeric'} autoComplete="one-time-code" autoCapitalize="characters" maxLength={cadangan ? 14 : 7} autoFocus salah={salah} bantu={cobaAdmin ? 'Versi percobaan: pakai 123456.' : undefined} />
      <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi dicek' : tombol}</Button>
    </form>
  );
}

/** Isi halaman dilepas dulu, jadi data pelanggan tidak tertinggal di layar. */
function LayarKunci({ sesi, onBuka }: { sesi: SesiAdmin; onBuka: (s: SesiAdmin) => void }) {
  const router = useRouter();
  return (
    <main className="grid min-h-dvh place-items-center bg-hijau-gelap p-4">
      <div className="w-full max-w-md animate-naik rounded-[2rem] bg-white p-7 sm:p-9">
        <span className="grid size-14 place-items-center rounded-2xl bg-mint"><LockKeyholeIcon className="size-7" aria-hidden /></span>
        <h1 className="pt-5 text-3xl font-extrabold tracking-[-0.04em]">Layarnya dikunci</h1>
        <p className="pt-2 pb-6 text-sekunder">Nggak dipakai {sesi.kunci_menit} menit, jadi kami kunci dulu. Isi kodemu buat lanjut, {sesi.anggota.nama}.</p>
        <IsiKode tombol="Buka lagi" onBeres={onBuka} />
        <Button variant="ghost" className="mt-2 w-full" onClick={async () => { await layanan.keluar(); router.replace('/masuk'); }}>Masuk pakai akun lain</Button>
      </div>
    </main>
  );
}

type Ambilan<T> = { data: T | null; galat: Galat | null; ulang: () => void };
/** Data lama tetap tampil saat diambil ulang, dan jawaban yang terlambat diabaikan. */
export function useAmbil<T>(nama: string, ambil: () => Promise<Hasil<T>>): Ambilan<T> {
  const { jalankan, sesi } = useAdmin();
  const kunci = `${sesi.anggota.id}|${JSON.stringify(sesi.peran)}|${nama}`;
  const [isi, atur] = useState<{ kunci: string; hasil: Hasil<T> } | null>(null);
  const [putaran, putar] = useState(0);
  const h = isi?.kunci === kunci ? isi.hasil : ingatan.ambil<Hasil<T>>(kunci) ?? null;
  const fungsi = useRef(ambil);
  const terakhir = useRef(h);
  useEffect(() => { fungsi.current = ambil; terakhir.current = h; });
  useEffect(() => {
    let hidup = true;
    void jalankan(() => fungsi.current()).then((hasil) => {
      if (!hidup) return;
      if (!hasil.ok) ingatan.buang(kunci);
      /* Isinya masih sama, jadi layarnya nggak perlu digambar ulang. */
      else if (terakhir.current?.ok && sama(terakhir.current.data, hasil.data)) return;
      else ingatan.simpan(kunci, hasil);
      terakhir.current = hasil; atur({ kunci, hasil });
    });
    return () => { hidup = false; };
  }, [kunci, putaran, jalankan]);
  const ulang = useCallback(() => putar((n) => n + 1), []);
  return { data: h?.ok ? h.data : null, galat: h && !h.ok ? h.galat : null, ulang };
}
export const useKoleksi = <K extends Koleksi>(k: K) => useAmbil(`koleksi|${k}`, () => layanan.semua(k));
/** Untuk nama paket, jenis, atau orang. Kosong kalau perannya tidak boleh melihat. */
export const usePilihan = <K extends Koleksi>(k: K) => useKoleksi(k).data ?? [];

export function Ambil<T>({ dari, children }: { dari: Ambilan<T>; children: (data: T) => ReactNode }) {
  if (dari.data !== null) return children(dari.data);
  if (!dari.galat) return <Memuat />;
  if (dari.galat.kode === 'tidak_diizinkan') return <TanpaIzin />;
  if (dari.galat.kode === 'batal') return <Keadaan gambar="label" judul="Butuh kodemu dulu" tindakan={<Button onClick={dari.ulang}>Isi kode</Button>}>Bagian ini isinya data penting, jadi kami pastiin dulu kalau ini kamu.</Keadaan>;
  return <Gagal pesan={dari.galat.pesan} onUlang={dari.ulang} />;
}
export const TanpaIzin = () => <Keadaan gambar="label" judul="Bagian ini bukan buat peranmu">Kalau memang perlu, minta izin ke Admin Utama, ya.</Keadaan>;
