/** Toko karangan yang bisa dicoba siapa aja, juga di situs yang udah jalan. Pesanannya cuma tersimpan di browser ini, dan balasan chatnya otomatis. */
import { idBaru } from './hitung';
import { halamanPeraga } from './toko-peraga';
import type { Hasil, HalamanToko, KeadaanPesananToko, LayananPembeli, ObrolanToko, UangTokoIsi } from './tipe';

/** Alamat ini nggak bisa dipakai toko beneran, ditolak cleanSlug di server. */
export const tokoContoh = (nama: string) => /^contoh(-|$)/.test(nama);
/** Alamatnya `contoh`, atau `contoh-` diikuti nama template, misalnya /toko/contoh-berani. */
export const halamanContoh = (nama = 'contoh'): HalamanToko => halamanPeraga(nama.replace(/^contoh-?/, ''));

const KUNCI = 'bantuumkm-toko-contoh';
type Simpan = { pesanan: Record<string, KeadaanPesananToko>; chat: Record<string, ObrolanToko['messages']> };
const baca = (): Simpan => { try { return { pesanan: {}, chat: {}, ...JSON.parse(localStorage.getItem(KUNCI) ?? '{}') as Partial<Simpan> }; } catch { return { pesanan: {}, chat: {} }; } };
const tulis = (s: Simpan) => { try { localStorage.setItem(KUNCI, JSON.stringify(s)); } catch { /* Penyimpanannya dimatikan, jadi cuma berlaku sekarang. */ } };
const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data: structuredClone(data) });
const gagal = (kode: string, pesan: string, isian: Record<string, string> = {}): Hasil<never> => ({ ok: false, galat: { kode, pesan, isian, request_id: '' } });
const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function buatPembeliContoh(nama: string, gambar: (id: string) => string): LayananPembeli {
  const CONTOH = halamanContoh(nama);
  const pendengar = new Set<() => void>();
  const hitung = (isi: Parameters<LayananPembeli['hitung']>[0]): Hasil<UangTokoIsi> => {
    const lines = isi.lines.map((l) => {
      const b = CONTOH.items.find((x) => x.id === l.product_id), u = b?.units.find((x) => x.id === l.unit_id);
      return b && u?.available ? { ...l, name: b.name, unit: u.name, price: u.price, total: String(Number(u.price) * l.quantity) } : null;
    });
    if (lines.some((l) => !l)) return gagal('out_of_stock', 'Ada barang yang barusan habis. Hapus dulu dari keranjang, ya.');
    const area = CONTOH.content.receive.areas.find((a) => a.name === isi.area);
    if (isi.receive === 'courier' && !area) return gagal('invalid_input', 'Pilih wilayahmu dulu.', { area: 'Pilih wilayahmu dulu.' });
    const goods = lines.reduce((n, l) => n + Number(l!.total), 0), shipping = isi.receive === 'courier' ? area!.fee : '0';
    return ok({ lines: lines as NonNullable<(typeof lines)[number]>[], goods: String(goods), extra: '0', extra_name: '', shipping, total: String(goods + Number(shipping)) });
  };
  return {
    halaman: async () => ok(CONTOH), gambar,
    hitung: async (isi) => { await tunggu(200); return hitung(isi); },
    async pesan(isi) {
      await tunggu(400);
      const salah = { ...(!isi.name.trim() && { name: 'Isi dulu namamu.' }), ...(!/^(\+62|62|0)8\d{7,12}$/.test(isi.phone.replace(/[\s-]/g, '')) && { phone: 'Nomor WA-nya belum benar.' }), ...(isi.receive !== 'pickup' && !isi.address.trim() && { address: 'Isi dulu alamatmu.' }) };
      if (Object.keys(salah).length) return gagal('invalid_input', 'Ada isian yang perlu dibetulin.', salah);
      const h = hitung(isi);
      if (!h.ok) return h;
      if (h.data.total !== isi.total) return gagal('total_changed', 'Harganya barusan berubah. Cek lagi totalnya, ya.');
      const s = baca();
      s.pesanan[isi.id] ??= { ...h.data, id: isi.id, number: `C${String(Object.keys(s.pesanan).length + 1).padStart(4, '0')}`, status: 'pending', receive: isi.receive, area: isi.area, pay: isi.pay, at: new Date().toISOString(), paid: false, received: '0', trouble: false, can: [] };
      tulis(s);
      return ok(s.pesanan[isi.id]!);
    },
    async lihat({ id }) {
      const s = baca(), p = s.pesanan[id];
      if (!p) return gagal('not_found', 'Pesanannya nggak ketemu.');
      /* Tokonya karangan, jadi pesanannya diterima sendiri sesudah sebentar. */
      const umur = Date.now() - +new Date(p.at), sampai = p.receive === 'pickup' ? 'Siap diambil' : 'Dikirim';
      if (p.status === 'pending' && umur > 8000) { Object.assign(p, { status: 'accepted', stage: 'Dikemas', stages: ['Pesanan masuk', 'Dikemas', ...(p.receive === 'pickup' ? ['Siap diambil'] : ['Dikirim', 'Diterima']), 'Selesai'] }); tulis(s); }
      if (p.status === 'accepted' && p.stage === 'Dikemas' && umur > 20000) { Object.assign(p, { stage: sampai, ...(sampai === 'Dikirim' && { can: ['received', 'trouble'], done_at: new Date(Date.now() + 2 * 86400000).toISOString() }) }); tulis(s); }
      return ok({ ...p, can: p.can ?? [], received: p.received ?? '0' });
    },
    async batal({ id }) {
      const s = baca(), p = s.pesanan[id];
      if (!p) return gagal('not_found', 'Pesanannya nggak ketemu.');
      if (p.status !== 'pending') return gagal('too_late', 'Pesananmu udah diproses. Hubungi tokonya, ya.');
      p.status = 'cancelled'; tulis(s);
      return ok(p);
    },
    async kabari({ id, kind, text }) {
      await tunggu(300);
      const s = baca(), p = s.pesanan[id];
      if (!p) return gagal('not_found', 'Pesanannya nggak ketemu.');
      if (!p.can?.includes(kind)) return gagal('too_late', 'Pesananmu udah berubah. Muat ulang halamannya, ya.');
      if (kind === 'trouble' && !text.trim()) return gagal('invalid_input', 'Ada isian yang perlu dibetulin.', { text: 'Ceritain dulu masalahnya.' });
      Object.assign(p, kind === 'trouble' ? { trouble: true, can: ['received'], done_at: undefined } : { stage: 'Selesai', trouble: false, can: [], done_at: undefined, paid: true, received: p.total });
      tulis(s);
      return ok(p);
    },
    tekan() {}, lapor: async () => ok(null),
    async kirimChat({ id, message_id, text }) {
      const s = baca(), isi = (s.chat[id] ??= []);
      if (!isi.some((m) => m.id === message_id)) isi.push({ id: message_id, from: 'buyer', text, at: new Date().toISOString() });
      tulis(s);
      setTimeout(() => { const k = baca(); (k.chat[id] ??= []).push({ id: idBaru(), from: 'shop', text: 'Halo, makasih udah chat. Ini balasan contoh, bukan orang beneran.', at: new Date().toISOString() }); tulis(k); pendengar.forEach((f) => f()); }, 1800);
      return ok({ messages: isi, blocked: false });
    },
    bacaChat: async ({ id }) => ok({ messages: baca().chat[id] ?? [], blocked: false }),
    /* Pesanan contoh cuma berubah dari layarnya sendiri. */
    dengarPesanan: () => () => {},
    dengarChat(_k, kabar) { const f = () => kabar.berubah('chat'); pendengar.add(f); kabar.sambung(true); return () => { pendengar.delete(f); }; },
  };
}
