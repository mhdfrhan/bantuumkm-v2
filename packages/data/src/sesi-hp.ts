/**
 * Sesi aplikasi HP. Web memakai cookie, HP memakai token yang dibawa sendiri (rencana Fase 8 bagian B).
 * Token akses cuma di memori. Token penyegar di penyimpanan aman HP, dan ganti tiap dipakai.
 * Satu HP bisa dipakai beberapa orang. Tiap orang punya sesinya sendiri, dan yang ditinggal dikunci di server.
 */
import type { components } from './server.gen';

type S = components['schemas'];
/** Keystore di Android, Keychain di iPhone. */
export type Gudang = { ambil(kunci: string): Promise<string | null>; taruh(kunci: string, isi: string): Promise<void>; buang(kunci: string): Promise<void> };
export type AkunHp = { id: string; user: string; nama: string; usaha: string; ruang: string; cabang: string; pin: boolean; /** Ditinggal waktu ganti orang. Cuma kebuka dengan PIN-nya, juga waktu internetnya mati. */ terkunci: boolean };
export type SidikHp = { user: string; nama: string; kunci: string };
type Simpan = AkunHp & { segar: string };
type Buku = { hp: string | null; aktif: string | null; akun: string[]; sidik: SidikHp[] };
type Tolak = { kode: string; pesan: string; server?: string };
export type Kepala = { kepala: Record<string, string>; token: string | null } | { tolak: Tolak };

const BUKU = 'bantu.hp', LACI = (id: string) => `bantu.akun.${id}`;
/** Token akses berlaku 15 menit. Diganti sedikit lebih awal supaya nggak basi di tengah jalan. */
const UMUR = 14 * 60000;
const KUNCI: Tolak = { kode: 'terkunci', pesan: 'Masukin PIN-nya dulu, ya.' };
const PUTUS: Tolak = { kode: 'jaringan', pesan: 'Koneksinya lagi bermasalah. Coba lagi, ya.' };
const MATI: Tolak = { kode: 'belum_masuk', pesan: 'Masuk lagi dulu, ya.' };
const PENUH: Tolak = { kode: 'gagal_simpan', pesan: 'HP-nya nggak bisa nyimpen tanda masukmu. Coba lagi, ya.' };
/** Jalur yang dibuka sebelum masuk. Token orang yang lagi aktif nggak ikut dikirim. */
const TANPA_AKUN = /^\/v1\/(auth\/(login|register|recovery|refresh|key\/)|invitations|templates|config|onboarding)/;
/** Hermes belum tentu punya AbortSignal.timeout. */
export function batasTunggu(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal;
}

export function buatSesiHp({ alamat, jenis, nama, versi, gudang, jam = Date.now }: { alamat: string; jenis: 'android' | 'ios'; nama: string; versi: string; gudang: Gudang; jam?: () => number }) {
  let buku: Buku = { hp: null, aktif: null, akun: [], sidik: [] };
  const akun = new Map<string, Simpan>();
  const akses = new Map<string, { token: string; sejak: number }>();
  const jalan = new Map<string, Promise<Tolak | null>>();
  const pendengar = new Set<() => void>();
  let potret: { aktif: AkunHp | null; akun: AkunHp[]; sidik: SidikHp[] } = { aktif: null, akun: [], sidik: [] };
  const umumkan = () => {
    const semua = buku.akun.flatMap((id) => { const x = akun.get(id); if (!x) return []; const { segar: _, ...sisa } = x; return [sisa]; });
    potret = { akun: semua, aktif: semua.find((x) => x.id === buku.aktif) ?? null, sidik: buku.sidik };
    pendengar.forEach((f) => f());
  };
  const tulisBuku = async (baru: Partial<Buku>) => { const jadi = { ...buku, ...baru }; await gudang.taruh(BUKU, JSON.stringify(jadi)); buku = jadi; };
  const tulisAkun = async (x: Simpan) => { await gudang.taruh(LACI(x.id), JSON.stringify(x)); akun.set(x.id, x); };
  /** Penyimpanan aman kadang gagal sesaat, misalnya HP-nya baru kebuka. Dicoba lagi dulu, supaya orangnya nggak disuruh masuk ulang. */
  const baca = async (kunci: string) => { for (let n = 0; ; n += 1) try { return await gudang.ambil(kunci); } catch (e) { if (n === 3) throw e; await new Promise((r) => setTimeout(r, 200 * 2 ** n)); } };
  let pembukaan: Promise<void> | null = null;
  const siap = () => (pembukaan ??= (async () => {
    try {
      const b = await baca(BUKU);
      if (b) buku = { ...buku, ...(JSON.parse(b) as Buku) };
      for (const id of buku.akun) { const x = await baca(LACI(id)); if (x) akun.set(id, JSON.parse(x) as Simpan); }
    } catch { /* Penyimpanan amannya diganti OS, misalnya habis pindah HP. Orangnya masuk lagi. */ }
    buku = { ...buku, akun: buku.akun.filter((id) => akun.has(id)) };
    if (buku.aktif && !akun.has(buku.aktif)) buku.aktif = null;
    umumkan();
  })().catch(() => { pembukaan = null; }));

  const dasar = (): Record<string, string> => ({ 'X-Bantu-App': jenis, 'X-Bantu-Device-Name': encodeURIComponent(nama.slice(0, 60)), 'X-App-Version': versi, ...(buku.hp && { 'X-Bantu-Device': buku.hp }) });
  async function lupakan(id: string) {
    akses.delete(id); akun.delete(id);
    await gudang.buang(LACI(id)).catch(() => undefined);
    await tulisBuku({ akun: buku.akun.filter((x) => x !== id), aktif: buku.aktif === id ? null : buku.aktif }).catch(() => undefined);
    umumkan();
  }
  async function putar(id: string, pin?: string): Promise<Tolak | null> {
    const x = akun.get(id);
    if (!x) return MATI;
    let r: Response, j: S['AppTokens'] & S['Error'];
    try {
      r = await fetch(`${alamat}/v1/auth/refresh`, { method: 'POST', headers: { ...dasar(), 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: x.segar, ...(pin && { pin }) }), credentials: 'omit', cache: 'no-store', signal: batasTunggu(12000) });
      j = await r.json() as S['AppTokens'] & S['Error'];
    } catch { return PUTUS; }
    if (r.ok && typeof j.refresh_token === 'string') {
      /* Yang baru wajib tersimpan dulu. Kalau dipakai duluan lalu HP-nya mati, yang lama bakal dikira curian. */
      try { await tulisAkun({ ...akun.get(id) ?? x, segar: j.refresh_token, terkunci: false }); } catch { return PENUH; }
      akses.set(id, { token: j.access_token, sejak: jam() });
      umumkan();
      return null;
    }
    if (r.status === 401 && j.code) { await lupakan(id); return MATI; }
    if (j.code === 'PIN_REQUIRED') { await tulisAkun({ ...x, terkunci: true }).catch(() => undefined); umumkan(); return KUNCI; }
    if (r.status >= 500 || !j.code) return PUTUS;
    return { kode: j.code === 'BAD_PIN' ? 'pin_salah' : r.status === 429 ? 'kebanyakan' : j.code.toLowerCase(), pesan: j.message, server: j.code };
  }
  /** Sepuluh permintaan yang barengan cukup menyegarkan sekali. */
  function segarkan(id: string, pin?: string): Promise<Tolak | null> {
    const ada = jalan.get(id);
    if (ada) return pin ? ada.then(() => segarkan(id, pin)) : ada;
    const p = putar(id, pin).finally(() => { jalan.delete(id); });
    jalan.set(id, p);
    return p;
  }
  const masihLaku = (id: string) => { const a = akses.get(id); const umur = a ? jam() - a.sejak : -1; return a && umur >= 0 && umur < UMUR ? a.token : null; };
  async function kepala(jalur: string): Promise<Kepala> {
    await siap();
    const id = buku.aktif;
    if (TANPA_AKUN.test(jalur)) return { kepala: dasar(), token: null };
    if (!id) return { tolak: MATI };
    if (akun.get(id)?.terkunci) return { tolak: KUNCI };
    if (!masihLaku(id)) { const t = await segarkan(id); if (t) return { tolak: t }; }
    const token = akses.get(id)?.token ?? null;
    return token && buku.aktif === id ? { kepala: { ...dasar(), Authorization: `Bearer ${token}` }, token } : { tolak: PUTUS };
  }
  return {
    siap, kepala, segarkan, lupakan, dasar,
    /** Server menolak tokennya. Mungkin baru diganti permintaan lain, mungkin memang harus disegarkan. */
    async ditolak(token: string): Promise<Tolak | null> {
      const id = buku.aktif;
      if (!id) return MATI;
      const kini = akses.get(id)?.token;
      if (kini && kini !== token) return null;
      akses.delete(id);
      return segarkan(id);
    },
    /** Dipanggil waktu masuk berhasil. Kalau nggak bisa disimpan, masuknya dianggap gagal. */
    async terima(t: S['AppTokens'], hp: string | undefined): Promise<Tolak | null> {
      try {
        await siap();
        await tulisAkun({ id: t.session_id, user: '', nama: '', usaha: '', ruang: '', cabang: '', pin: false, terkunci: false, segar: t.refresh_token });
        await tulisBuku({ hp: hp ?? buku.hp, aktif: t.session_id, akun: [...buku.akun.filter((x) => x !== t.session_id), t.session_id] });
      } catch { return PENUH; }
      akses.set(t.session_id, { token: t.access_token, sejak: jam() });
      umumkan();
      return null;
    },
    /** Setelah tahu siapa orangnya. Sesi lamanya di HP ini udah dimatikan server, jadi catatannya ikut dibuang. */
    async kenali(isi: Partial<Pick<AkunHp, 'user' | 'nama' | 'usaha' | 'ruang' | 'cabang' | 'pin'>>) {
      const x = buku.aktif ? akun.get(buku.aktif) : undefined;
      if (!x || Object.entries(isi).every(([k, v]) => x[k as keyof Simpan] === v)) return;
      await tulisAkun({ ...x, ...isi }).catch(() => undefined);
      if (isi.user) for (const y of [...akun.values()]) if (y.id !== x.id && y.user === isi.user) await lupakan(y.id);
      umumkan();
    },
    async pilih(id: string) { if (!akun.has(id)) return false; await tulisBuku({ aktif: id }); umumkan(); return true; },
    /** Waktu mau menambah orang lain. Yang ditinggal sudah dikunci di server. */
    async lepas() { if (buku.aktif) akses.delete(buku.aktif); await tulisBuku({ aktif: null }).catch(() => undefined); umumkan(); },
    /** Sesudah dikunci di server, tokennya nggak berlaku lagi. */
    async kunci(id: string) { akses.delete(id); const x = akun.get(id); if (x) { await tulisAkun({ ...x, terkunci: true }); umumkan(); } },
    async aturSidik(sidik: SidikHp[]) { await tulisBuku({ sidik }); umumkan(); },
    pantau: (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; },
    keadaan: () => potret,
  };
}
export type SesiHp = ReturnType<typeof buatSesiHp>;
