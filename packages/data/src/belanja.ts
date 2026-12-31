/** Yang dipakai halaman toko buat bicara ke server tanpa akun. Kunci pesanan dan chatnya cuma ada di HP pembelinya. */
import { dengarAliran } from './pendengar';
import { batasTunggu } from './sesi-hp';
import type { Hasil, KabarUbah, LayananPembeli } from './tipe';

type Galat = { code?: string; message?: string; request_id?: string; field_errors?: Record<string, string> };
const gagal = (kode: string, pesan: string, isian: Record<string, string> = {}, request_id = ''): Hasil<never> => ({ ok: false, galat: { kode, pesan, isian, request_id } });

/** Kode galatnya dipakai apa adanya dalam huruf kecil, misalnya `total_changed`. Alamat yang pindah membawa alamat barunya di `isian.slug`. */
export async function mintaToko<T>(alamat: string, jalur: string, isi?: unknown): Promise<Hasil<T>> {
  let r: Response;
  try {
    r = await fetch(alamat + jalur, { method: isi === undefined ? 'GET' : 'POST', headers: isi === undefined ? {} : { 'Content-Type': 'application/json' }, body: isi === undefined ? undefined : JSON.stringify(isi), credentials: 'omit', cache: 'no-store', redirect: 'error', signal: batasTunggu(25000) });
    if (r.status === 204) return { ok: true, data: null as T };
    const j: unknown = await r.json();
    if (r.ok) return { ok: true, data: j as T };
    const e = j as Galat;
    if (typeof e?.code === 'string') return gagal(r.status === 429 ? 'kebanyakan' : e.code.toLowerCase(), e.message ?? '', e.field_errors ?? {}, e.request_id);
  } catch { return gagal('jaringan', 'Koneksinya lagi bermasalah. Coba lagi, ya.'); }
  return gagal('jaringan', 'Servernya lagi susah dihubungi. Coba lagi sebentar.');
}

export function buatPembeli(alamat: string, slug: string): LayananPembeli {
  const dasar = `/v1/shops/${encodeURIComponent(slug)}`;
  const kirim = <T,>(jalur: string, isi: unknown) => mintaToko<T>(alamat, dasar + jalur, isi);
  const dengar = (jalur: string, kunci: { id: string; key: string }, kabar: KabarUbah) => dengarAliran(async (signal) => {
    const r = await fetch(`${alamat}${dasar}${jalur}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify(kunci), credentials: 'omit', cache: 'no-store', redirect: 'error', signal });
    return { status: r.status, isi: r.body };
  }, kabar);
  return {
    halaman: () => mintaToko(alamat, dasar),
    gambar: (id, besar) => `${alamat}${dasar}/images/${id}?size=${besar ? 'large' : 'small'}`,
    hitung: (isi) => kirim('/quote', isi),
    pesan: (isi) => kirim('/orders', isi),
    lihat: (k) => kirim('/orders/status', k),
    batal: (k) => kirim('/orders/cancel', k),
    kabari: (isi) => kirim('/orders/tell', isi),
    /* Cuma hitungan, jadi pembelinya nggak pernah nunggu ini. `keepalive` supaya tetap terkirim walau halamannya langsung pindah. */
    tekan: (way) => { void fetch(`${alamat}${dasar}/clicks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ way }), credentials: 'omit', keepalive: true }).catch(() => {}); },
    lapor: (isi) => kirim('/reports', isi),
    kirimChat: (isi) => kirim('/chats', isi),
    bacaChat: (k) => kirim('/chats/read', k),
    dengarChat: (k, kabar) => dengar('/chats/changes', k, kabar),
    dengarPesanan: (k, kabar) => dengar('/orders/changes', k, kabar),
  };
}
