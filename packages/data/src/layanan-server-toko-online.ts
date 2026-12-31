/** Toko online dari sisi usahanya. Nama isiannya sama dengan server, jadi di sini nggak ada penerjemahnya. */
import type { Alat, Metode } from './layanan-server-toko';
import type { Hasil, Layanan } from './tipe';

/** Isian toko memakai nama aslinya, jadi salahnya nempel di kolom yang benar. */
const ASLI = Object.fromEntries(['title', 'tagline', 'hours', 'address', 'ready_hours', 'theme', 'links', 'areas', 'receive', 'blocks', 'slug', 'large', 'small', 'images', 'story', 'weight', 'shipping', 'reason', 'shipped_with', 'tracking', 'weight_grams', 'text', 'key', 'contact', 'phone', 'postal_code', 'deposit', 'answer', 'refund_method'].map((k) => [k, k]));
const halaman = (lanjut?: string) => (lanjut ? `?cursor=${encodeURIComponent(lanjut)}` : '');

export function buatTokoOnline({ minta, di, bisnisDari, gagal, gambar }: Pick<Alat, 'minta' | 'di' | 'bisnisDari' | 'gagal'> & { /** Gambar yang butuh izin orangnya, jadi nggak bisa dipasang lewat alamatnya langsung. */ gambar(jalur: string): ReturnType<Layanan['gambarToko']> }) {
  const jalur = (cabang: string, sisa = '') => di(bisnisDari(cabang)?.id ?? '', `/outlets/${encodeURIComponent(cabang)}/store${sisa}`);
  const minta_ = <T,>(metode: Metode, cabang: string, sisa = '', isi?: unknown): Promise<Hasil<T>> =>
    bisnisDari(cabang) ? minta<T>(metode, jalur(cabang, sisa), { isian: ASLI, ...(isi !== undefined && { isi }) }) : Promise.resolve(gagal('tidak_ada', 'Cabangnya nggak ketemu. Muat ulang dulu, ya.'));
  const kosong = async (cabang: string, metode: 'POST' | 'DELETE', sisa: string, isi?: unknown) => { const h = await minta_(metode, cabang, sisa, isi); return h.ok ? { ok: true as const, data: null } : h; };
  return {
    toko: (c) => minta_('GET', c),
    simpanToko: (c, version, draft) => minta_('PUT', c, '', { version, draft }),
    alamatToko: (c, slug) => minta_('POST', c, '/address', { slug }),
    terbitkanToko: (c, version) => minta_('POST', c, '/publish', { version }),
    bukaToko: (c, open) => minta_('POST', c, '/open', { open }),
    contohToko: (c) => minta_('GET', c, '/preview'),
    daftarFotoToko: (c) => minta_('GET', c, '/images'),
    tambahFotoToko: (c, isi) => minta_('POST', c, '/images', isi),
    gambarToko: async (c, id, besar) => (bisnisDari(c) ? gambar(jalur(c, `/images/${id}?size=${besar ? 'large' : 'small'}`)) : gagal('tidak_ada', 'Fotonya nggak ketemu.')),
    hapusFotoToko: (c, id) => kosong(c, 'DELETE', `/images/${id}`),
    barangToko: (c, { cari, lanjut }) => minta_('GET', c, `/products?${new URLSearchParams({ ...(cari && { search: cari }), ...(lanjut && { cursor: lanjut }) })}`),
    aturBarangToko: (c, id, isi) => minta_('PUT', c, `/products/${id}`, isi),
    pesananToko: (c, lanjut) => minta_('GET', c, `/orders${halaman(lanjut)}`),
    terimaPesananToko: (c, id, isi) => minta_('POST', c, `/orders/${id}/accept`, isi),
    tolakPesananToko: (c, id, reason) => minta_('POST', c, `/orders/${id}/reject`, { reason }),
    jawabPembeliToko: (c, id, isi) => minta_('POST', c, `/orders/${id}/answer`, isi),
    blokirPembeliToko: (c, id, blocked) => minta_('POST', c, `/orders/${id}/block`, { blocked }),
    resiToko: (c, id, isi) => minta_('PUT', c, `/orders/${id}/tracking`, isi),
    kurirToko: (c, id, weight_grams) => minta_('POST', c, `/orders/${id}/shipment`, { weight_grams }),
    chatToko: (c, lanjut) => minta_('GET', c, `/chats${halaman(lanjut)}`),
    isiChatToko: (c, id, lanjut) => minta_('GET', c, `/chats/${id}/messages${halaman(lanjut)}`),
    balasChatToko: (c, id, isi) => minta_('POST', c, `/chats/${id}/messages`, isi),
    bacaChatToko: (c, id) => kosong(c, 'POST', `/chats/${id}/read`),
    blokirChatToko: (c, id, blocked) => kosong(c, 'POST', `/chats/${id}/block`, { blocked }),
    sambungKurir: (c, isi) => minta_('PUT', c, '/courier', isi),
    lepasKurir: (c) => kosong(c, 'DELETE', '/courier'),
  } satisfies Partial<Layanan>;
}
