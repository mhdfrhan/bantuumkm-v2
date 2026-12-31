/** Toko online versi percobaan. Semuanya di browser ini, dan aturannya meniru server supaya pesannya sama. */
import { alurCabang, diPapan } from './alur';
import { PESANAN_APP } from './khas';
import { idBaru, rapikanWa } from './hitung';
import { cariPola } from './peta';
import type { IsiCabang, Ruang, Simpanan } from './simpanan';
import { ATURAN_TOKO, modulToko, tujuanToko } from './toko';
import type { AturBarangToko, BarangTampil, BarangToko, Bisnis, HalamanToko, Hasil, IsiToko, KirimKerjaan, Kerjaan, Layanan, PesanChatToko, PesananToko, TautanToko, TokoKu } from './tipe';

export type SimpananToko = {
  cabang: string; slug: string; ganti?: string; buka: boolean; draft: IsiToko; live?: IsiToko; versi: number;
  foto: Record<string, { isi: string; w: number; h: number; pada: string }>; barang: Record<string, AturBarangToko>; pesanan: PesananToko[];
  chat: { id: string; nama: string; isi: PesanChatToko[]; belum: number; blokir: boolean }[];
};
type Izin = { s: Simpanan; r: Ruang; bisnis: Bisnis; hak: string; d: IsiCabang };
type Gagal = Extract<Hasil<never>, { ok: false }>;
export type AlatToko<I extends Izin> = {
  izin(modul: string, menulis: boolean, di: { cabangId: string }): I | null; tunggu(ms?: number): Promise<unknown>; simpan<T>(s: Simpanan, data: T): Hasil<T>; ok<T>(data: T): Hasil<T>; gagal(kode: string, pesan: string, isian?: Record<string, string>): Gagal;
  tanpaIzin(): Gagal; punya(i: I): boolean; catat(i: I, teks: string): void; pelaku(i: I): string; tambahKerjaan(cabang: string, isi: KirimKerjaan): Promise<Hasil<Kerjaan>>;
};
/** Foto percobaan disimpan di browser yang tempatnya sempit. */
const FOTO = 12;
const kini = () => new Date().toISOString();
const rapi = (t: string, maks: number) => t.trim().slice(0, maks);
const MIRIP = (ATURAN_TOKO as unknown as { mirip: string[]; terlarang: string[] });
const polos = (t: string) => t.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z0-9]/g, '');
const pinjaman = (t: string) => MIRIP.mirip.some((x) => polos(t).includes(polos(x)));

export function awalToko(nama: string): IsiToko {
  const t = ATURAN_TOKO.template[0]!;
  return { title: nama.slice(0, 40), tagline: '', theme: { ...t.tema }, blocks: structuredClone(t.susunan), links: [], record: true, chat: true, receive: { pickup: true, courier: false, parcel: false, areas: [] }, hours: '', address: '', ready_hours: 24 };
}
function periksaTautan(l: TautanToko): string | null {
  const t = tujuanToko(l.kind);
  if (!t) return null;
  if (l.kind === 'whatsapp') return rapikanWa(l.value);
  try {
    const u = new URL(/^https?:/i.test(l.value.trim()) ? l.value.trim() : `https://${l.value.trim()}`);
    return u.protocol === 'https:' && !u.port && !u.username && t.domain.includes(u.host.toLowerCase()) && u.pathname.replace(/\//g, '') ? `https://${u.host.toLowerCase()}${u.pathname}${u.search}` : null;
  } catch { return null; }
}
const SALAH_TAUTAN = (k: string) => (k === 'whatsapp' ? 'Nomor WA-nya belum benar.' : `Tautan ${tujuanToko(k)?.nama ?? ''} belum benar. Salin langsung dari aplikasinya, ya.`);

function periksa(isi: IsiToko): { isi: IsiToko } | { salah: Record<string, string> } {
  const salah: Record<string, string> = {};
  const x = structuredClone(isi);
  x.title = rapi(x.title, 40); x.tagline = rapi(x.tagline, 100); x.hours = rapi(x.hours, 200); x.address = rapi(x.address, 200);
  if (x.title.length < 3) salah.title = 'Nama tokonya minimal 3 huruf.'; else if (pinjaman(x.title)) salah.title = 'Namanya mirip layanan lain. Pakai nama usahamu sendiri, ya.';
  if (!(x.ready_hours >= 1 && x.ready_hours <= 720)) salah.ready_hours = 'Isi 1 jam sampai 30 hari.';
  x.links = x.links.filter((l) => l.value.trim()).flatMap((l) => { const v = periksaTautan(l); if (!v) { salah[`links.${l.kind}`] = SALAH_TAUTAN(l.kind); return []; } return [{ kind: l.kind, value: v }]; });
  if (x.receive.courier && !x.receive.areas.length) salah.areas = 'Tambah minimal satu wilayah antar.';
  if (x.receive.areas.some((a) => !a.name.trim() || !/^\d{1,8}$/.test(a.fee))) salah.areas = 'Isi nama wilayah dan ongkirnya. Kalau gratis, isi 0.';
  if (x.deposit && (!/^\d{1,12}$/.test(x.deposit.from) || !(x.deposit.percent >= 10 && x.deposit.percent <= 100))) salah.deposit = /^\d{1,12}$/.test(x.deposit.from) ? 'Uang mukanya 10 sampai 100 persen.' : 'Isi mulai dari harga berapa.';
  if (x.record && !x.receive.pickup && !x.receive.courier && !x.receive.parcel) salah.receive = 'Pilih minimal satu cara barangnya sampai ke pembeli.';
  for (const b of x.blocks) {
    const m = modulToko(b.kind);
    if (!m) { salah.blocks = 'Ada modul yang nggak dikenal. Muat ulang dulu, ya.'; continue; }
    if (x.blocks.filter((y) => y.kind === b.kind).length > m.maks) salah[`blocks.${b.id}`] = 'Modul ini udah dipakai sebanyak batasnya.';
    if (b.button.trim() && !b.button_to) salah[`blocks.${b.id}`] = 'Pilih tujuan tombolnya.';
    b.items = b.items.filter((y) => y.title.trim() || y.text.trim()).slice(0, m.isi);
  }
  return Object.keys(salah).length ? { salah } : { isi: x };
}

export function buatTokoContoh<I extends Izin>(a: AlatToko<I>) {
  const { ok, gagal, simpan, tunggu } = a;
  const bisaCatat = (i: I) => ['retail', 'fnb', 'production'].includes(i.bisnis.pola);
  const batas = (i: I) => (a.punya(i) ? ATURAN_TOKO.batas.tampil : ATURAN_TOKO.batas.tampil_gratis);
  const buka = (cabangId: string, hak: 'lihat' | 'jawab' | 'atur'): I | Gagal => {
    const i = a.izin('toko_online', hak !== 'lihat', { cabangId });
    return !i || !i.r.tambahan.includes('toko_online') || (hak === 'atur' && i.hak !== 'kelola') || (hak === 'jawab' && !['buat', 'kelola'].includes(i.hak)) ? a.tanpaIzin() : i;
  };
  /** Tokonya udah ada, dan dibuka dari cabang yang mengurusnya. */
  const punya = (cabangId: string, hak: 'lihat' | 'jawab' | 'atur', tambahan = false): { i: I; t: SimpananToko } | Gagal => {
    const i = buka(cabangId, hak);
    if ('ok' in i) return i;
    if (!i.r.toko) return gagal('no_store', 'Tokonya belum dibuat. Atur tampilannya dulu, ya.');
    if (i.r.toko.cabang !== cabangId) return gagal('other_outlet', 'Toko online diurus dari cabang lain. Pindah cabang dulu, ya.');
    if (tambahan && !a.punya(i)) return gagal('perlu_tambahan', 'Pesanan tercatat dan chat butuh fitur tambahan Toko online.', { addon: 'storefront' });
    return { i, t: i.r.toko };
  };
  const dijual = (i: I) => i.d.barang.filter((b) => !b.arsip && b.jenis !== 'bahan' && b.satuan.length);
  const aturan = (t: SimpananToko, id: string): AturBarangToko => t.barang[id] ?? { shown: false, featured: false, story: '', images: [], links: [] };
  const tampil = (i: I, t: SimpananToko): BarangTampil[] => dijual(i).filter((b) => aturan(t, b.id).shown).slice(0, batas(i)).map((b) => {
    const x = aturan(t, b.id);
    return { id: b.id, name: b.nama, category: b.kelompok ?? '', story: x.story, images: x.images, featured: x.featured, links: x.links, units: b.satuan.map((u) => ({ id: u.id, name: u.nama, price: u.harga, available: b.stok === null || Number(b.stok) >= Number(u.faktor) })) };
  });
  const lihat = (i: I, cabangId: string): TokoKu => {
    const t = i.r.toko;
    return {
      here: !t || t.cabang === cabangId, outlet: i.bisnis.cabang.find((c) => c.id === (t?.cabang ?? cabangId))?.nama ?? '', slug: t?.slug ?? '', url: '', status: !t ? 'unmade' : t.live ? 'live' : 'draft', open: t?.buka ?? true, note: '', draft: t?.draft ?? awalToko(i.bisnis.nama), ...(t?.live && { live: t.live }),
      changed: !t?.live || JSON.stringify(t.live) !== JSON.stringify(t.draft), version: t?.versi ?? 0, addon: a.punya(i), recordable: bisaCatat(i), pay_online: false, courier_ready: false, courier_connected: false,
      shown: t ? tampil(i, t).length : 0, shown_limit: batas(i), images: Object.keys(t?.foto ?? {}).length, images_limit: FOTO, waiting_orders: t?.pesanan.filter((p) => p.status === 'pending').length ?? 0, checking_orders: t?.pesanan.filter((p) => kini_(i, p).need).length ?? 0, unread_chats: t?.chat.filter((c) => c.belum && !c.blokir).length ?? 0,
      ...(t?.live && t.ganti && { slug_free_at: new Date(+new Date(t.ganti) + 30 * 86400000).toISOString() }), clicks: t?.live ? [{ way: 'whatsapp', clicks: 14 }, { way: 'shopee', clicks: 6 }] : [],
    };
  };
  const kini_ = (i: I, p: PesananToko): PesananToko => {
    const k = p.order_id ? i.d.kerjaan.find((x) => x.id === p.order_id) : undefined;
    const { phone, address, name, blocked, ...sisa } = p;
    const lain = (i.r.toko?.pesanan ?? []).filter((x) => x.phone === p.phone && x.id !== p.id);
    const batal = (x: PesananToko) => x.status === 'cancelled' || !!i.d.kerjaan.find((y) => y.id === x.order_id)?.dibatalkan;
    return structuredClone({ ...(i.hak === 'lihat' ? sisa : { ...p, earlier: lain.filter((x) => x.at < p.at).length, dropped: lain.filter(batal).length, blocked: !!blocked }), ...(k && { stage: k.dibatalkan ? 'Dibatalkan' : k.tahap, paid: k.status_bayar === 'lunas', received: k.dibayar, order_number: k.nomor, ...(!k.dibatalkan && k.tahap === 'Diterima' && k.status_bayar !== 'lunas' && { need: 'arrived' as const }) }) });
  };
  const satu = (cabangId: string, id: string) => {
    const x = punya(cabangId, 'jawab');
    if ('ok' in x) return x;
    const p = x.t.pesanan.find((y) => y.id === id);
    return p ? { ...x, p } : gagal('tidak_ada', 'Pesanannya nggak ketemu.');
  };
  const ngobrol = (cabangId: string, id: string, tulis: boolean) => {
    const x = punya(cabangId, tulis ? 'jawab' : 'lihat', tulis);
    if ('ok' in x) return x;
    const c = x.t.chat.find((y) => y.id === id);
    return c ? { ...x, c } : gagal('tidak_ada', 'Chatnya nggak ketemu.');
  };
  /** Pertama kali terbit dikasih satu pesanan dan satu chat karangan, supaya menunya bisa dicoba. */
  const isiAwal = (i: I, t: SimpananToko) => {
    if (t.pesanan.length || t.chat.length) return;
    const b = tampil(i, t).find((x) => x.units[0]?.available), u = b?.units[0];
    if (b && u && bisaCatat(i)) t.pesanan.push({ id: idBaru(), number: 'T0001', status: 'pending', name: 'Rani (contoh)', phone: '+6281200000000', note: 'Tolong dibungkus rapi, ya.', receive: 'pickup', area: '', pay: 'whatsapp', at: kini(), paid: false, received: '0', lines: [{ product_id: b.id, unit_id: u.id, name: b.name, unit: u.name, quantity: 1, price: u.price, total: u.price, note: '' }], goods: u.price, extra: '0', extra_name: '', shipping: '0', total: u.price, current_total: u.price });
    t.chat.push({ id: idBaru(), nama: 'Dimas (contoh)', belum: 1, blokir: false, isi: [{ id: idBaru(), from: 'buyer', sender: 'Dimas', text: 'Halo kak, ini masih ada?', at: kini() }] });
  };

  return {
    async toko(c) { await tunggu(150); const i = buka(c, 'lihat'); return 'ok' in i ? i : ok(lihat(i, c)); },
    async simpanToko(c, versi, isi) {
      await tunggu(250);
      const i = buka(c, 'atur');
      if ('ok' in i) return i;
      if (i.r.toko && i.r.toko.cabang !== c) return gagal('other_outlet', 'Toko online diurus dari cabang lain. Pindah cabang dulu, ya.');
      if ((i.r.toko?.versi ?? 0) !== versi) return gagal('berubah', 'Barusan diubah orang lain. Muat ulang dulu, ya.');
      const h = periksa(isi);
      if ('salah' in h) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', h.salah);
      i.r.toko = i.r.toko ? { ...i.r.toko, draft: h.isi, versi: versi + 1 } : { cabang: c, slug: '', buka: true, draft: h.isi, versi: 1, foto: {}, barang: {}, pesanan: [], chat: [] };
      return simpan(i.s, lihat(i, c));
    },
    async alamatToko(c, slug) {
      await tunggu(250);
      const x = punya(c, 'atur');
      if ('ok' in x) return x;
      const s = slug.trim().toLowerCase();
      const salah = s.length < 3 || s.length > 30 ? 'Alamatnya 3 sampai 30 huruf.' : !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(s) || s.includes('--') ? 'Pakai huruf kecil, angka, atau tanda hubung. Contoh: farhanstore.' : MIRIP.terlarang.includes(s) ? 'Alamat ini dipakai sistem. Pilih yang lain, ya.' : pinjaman(s) ? 'Alamatnya mirip nama layanan lain. Pilih yang lain, ya.' : null;
      if (salah) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', { slug: salah });
      if (s !== x.t.slug && x.t.live && x.t.ganti && Date.now() - +new Date(x.t.ganti) < 30 * 86400000) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', { slug: 'Alamatnya cuma bisa diganti 30 hari sekali.' });
      if (s !== x.t.slug) Object.assign(x.t, { slug: s, ganti: kini() });
      a.catat(x.i, `Ganti alamat toko online jadi ${s}`);
      return simpan(x.i.s, lihat(x.i, c));
    },
    async terbitkanToko(c, versi) {
      await tunggu(400);
      const x = punya(c, 'atur');
      if ('ok' in x) return x;
      if (x.t.versi !== versi) return gagal('berubah', 'Barusan diubah orang lain. Muat ulang dulu, ya.');
      if (!x.t.slug) return gagal('isian_salah', 'Pilih alamat tokonya dulu, ya.', { slug: 'Pilih alamat tokonya dulu, ya.' });
      if (!tampil(x.i, x.t).length) return gagal('no_products', 'Pilih minimal satu barang yang mau ditampilkan.');
      x.t.live = structuredClone(x.t.draft);
      isiAwal(x.i, x.t);
      a.catat(x.i, 'Terbitkan toko online');
      return simpan(x.i.s, lihat(x.i, c));
    },
    async bukaToko(c, ya) { await tunggu(150); const x = punya(c, 'atur'); if ('ok' in x) return x; x.t.buka = ya; a.catat(x.i, ya ? 'Buka lagi pesanan toko online' : 'Tutup sementara pesanan toko online'); return simpan(x.i.s, lihat(x.i, c)); },
    async contohToko(c) {
      await tunggu(120);
      const x = punya(c, 'lihat');
      if ('ok' in x) return x;
      const t = x.t, ada = a.punya(x.i);
      return ok<HalamanToko>({ slug: t.slug, business: x.i.bisnis.nama, content: t.draft, open: t.buka, orders: ada && t.draft.record && bisaCatat(x.i), chat: ada && t.draft.chat, pay_online: false, courier_rates: false, items: tampil(x.i, t) });
    },
    async daftarFotoToko(c) {
      await tunggu(120);
      const x = punya(c, 'lihat');
      if ('ok' in x) return x;
      const dipakai = JSON.stringify([x.t.draft, x.t.live, x.t.barang]);
      return ok({ items: Object.entries(x.t.foto).map(([id, f]) => ({ id, width: f.w, height: f.h, used: dipakai.includes(id), at: f.pada })).sort((p, q) => q.at.localeCompare(p.at)), limit: FOTO });
    },
    async tambahFotoToko(c, { small }) {
      await tunggu(250);
      const x = punya(c, 'atur');
      if ('ok' in x) return x;
      if (Object.keys(x.t.foto).length >= FOTO) return gagal('penuh', `Di percobaan ini fotonya paling banyak ${FOTO}. Hapus yang nggak dipakai dulu, ya.`);
      const id = idBaru(), pada = kini();
      x.t.foto[id] = { isi: small, w: 4, h: 3, pada };
      return simpan(x.i.s, { id, width: 4, height: 3, used: false, at: pada });
    },
    async gambarToko(c, id) { const x = punya(c, 'lihat'); if ('ok' in x) return x; const f = x.t.foto[id]; return f ? ok(`data:image/jpeg;base64,${f.isi}`) : gagal('tidak_ada', 'Fotonya nggak ketemu.'); },
    async hapusFotoToko(c, id) {
      await tunggu(120);
      const x = punya(c, 'atur');
      if ('ok' in x) return x;
      if (JSON.stringify([x.t.draft, x.t.live, x.t.barang]).includes(id)) return gagal('masih_dipakai', 'Fotonya masih dipakai. Lepas dulu dari toko atau barangnya.');
      delete x.t.foto[id];
      return simpan(x.i.s, null);
    },
    async barangToko(c, { cari }) {
      await tunggu(120);
      const x = punya(c, 'lihat');
      if ('ok' in x) return x;
      const k = cari.trim().toLowerCase();
      return ok({ items: dijual(x.i).filter((b) => b.nama.toLowerCase().includes(k)).sort((p, q) => Number(aturan(x.t, q.id).shown) - Number(aturan(x.t, p.id).shown) || p.nama.localeCompare(q.nama)).map((b): BarangToko => ({ product_id: b.id, name: b.nama, category: b.kelompok ?? '', price: b.satuan[0]!.harga, ...aturan(x.t, b.id) })), shown: tampil(x.i, x.t).length, limit: batas(x.i) });
    },
    async aturBarangToko(c, id, isi) {
      await tunggu(150);
      const x = punya(c, 'atur');
      if ('ok' in x) return x;
      const b = dijual(x.i).find((y) => y.id === id);
      if (!b) return gagal('tidak_ada', 'Barangnya udah nggak dijual.');
      const n = tampil(x.i, x.t).length;
      if (isi.shown && !aturan(x.t, id).shown && n >= batas(x.i)) return gagal('penuh', a.punya(x.i) ? `Paling banyak ${batas(x.i)} barang.` : `Tanpa fitur tambahan, yang tampil paling banyak ${batas(x.i)} barang.`);
      const salah: Record<string, string> = {};
      const links = isi.links.filter((l) => l.value.trim()).flatMap((l) => { const v = periksaTautan(l); if (!v) { salah[`links.${l.kind}`] = SALAH_TAUTAN(l.kind); return []; } return [{ kind: l.kind, value: v }]; });
      if (Object.keys(salah).length) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', salah);
      x.t.barang[id] = { shown: isi.shown, featured: isi.featured, story: rapi(isi.story, 1000), images: isi.images.filter((f) => x.t.foto[f]).slice(0, 6), links, ...(isi.weight && { weight: isi.weight }) };
      return simpan(x.i.s, { product_id: b.id, name: b.nama, category: b.kelompok ?? '', price: b.satuan[0]!.harga, ...x.t.barang[id]! });
    },
    async pesananToko(c) { await tunggu(120); const x = punya(c, 'lihat'); return 'ok' in x ? x : ok({ items: x.t.pesanan.map((p) => kini_(x.i, p)).sort((p, q) => Number(q.status === 'pending') - Number(p.status === 'pending') || q.at.localeCompare(p.at)) }); },
    async terimaPesananToko(c, id, { total, shipping }) {
      const x = satu(c, id);
      if ('ok' in x) return x;
      if (x.p.status !== 'pending') return gagal('sudah_lewat', 'Pesanan ini udah dijawab.');
      const ongkir = x.p.shipping ?? shipping;
      if (!ongkir || !/^\d{1,8}$/.test(ongkir)) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', { shipping: 'Isi ongkirnya. Kalau gratis, isi 0.' });
      const jadi = String(Number(x.p.goods) + Number(x.p.extra) + Number(ongkir));
      if (jadi !== total) return gagal('harga_berubah', 'Harganya barusan berubah. Cek lagi totalnya, ya.');
      /* Selalu ada caranya, jadi pesanan toko selalu harus lunas sebelum beres. Sama seperti di server. */
      const papan = alurCabang(x.i.bisnis, c).filter((y) => y.papan === 'pesanan' && diPapan(y)), cocok = papan.filter((y) => !y.langsung && !y.titipan && Object.keys(y.wajib ?? {}).every((k) => k === 'kirim' || k === PESANAN_APP));
      const alur = cocok.find((y) => y.ambil)?.kunci ?? 'T3';
      if (papan.length && !cocok.length) return gagal('not_offered', 'Cara usaha di cabang ini belum bisa nerima pesanan toko. Tambah cara pesan dulu di Pengaturan.');
      const h = await a.tambahKerjaan(c, { judul: `Toko online ${x.p.number}`, pelanggan: x.p.name ?? 'Pembeli', petugas: null, mulai: null, tenggat: new Date(Date.now() + 24 * 3600000).toISOString(), barang: x.p.lines.map((l) => ({ barang_id: l.product_id, satuan_id: l.unit_id, jumlah: String(l.quantity) })), total: x.p.goods, dibayar: '0', ...(Number(ongkir) && { ongkir }), rincian: x.p.address ? { kirim: x.p.address } : {}, alur, dari_toko: true } as KirimKerjaan);
      if (!h.ok) return h;
      const y = satu(c, id);
      if ('ok' in y) return y;
      Object.assign(y.p, { status: 'accepted', shipping: ongkir, total: jadi, order_id: h.data.id, order_number: h.data.nomor, stage: h.data.tahap, decider: a.pelaku(y.i) });
      a.catat(y.i, `Terima pesanan toko online ${y.p.number}`);
      return simpan(y.i.s, kini_(y.i, y.p));
    },
    async tolakPesananToko(c, id, alasan) {
      await tunggu(150);
      const x = satu(c, id);
      if ('ok' in x) return x;
      if (x.p.status !== 'pending') return gagal('sudah_lewat', 'Pesanan ini udah dijawab.');
      if (!alasan.trim()) return gagal('isian_salah', 'Ada isian yang perlu dibetulin.', { reason: 'Kasih tahu alasannya, pembelinya bakal baca.' });
      Object.assign(x.p, { status: 'rejected', reason: rapi(alasan, 160), decider: a.pelaku(x.i) });
      a.catat(x.i, `Tolak pesanan toko online ${x.p.number}`);
      return simpan(x.i.s, kini_(x.i, x.p));
    },
    async jawabPembeliToko() { await tunggu(100); return gagal('sudah_lewat', 'Pesanan ini udah dijawab.'); },
    async blokirPembeliToko(c, id, blokir) {
      await tunggu(150);
      const x = satu(c, id);
      if ('ok' in x) return x;
      for (const p of x.t.pesanan) if (p.phone === x.p.phone) p.blocked = blokir;
      a.catat(x.i, `${blokir ? 'Blokir' : 'Buka blokir'} nomor pembeli dari pesanan ${x.p.number}`);
      return simpan(x.i.s, kini_(x.i, x.p));
    },
    async resiToko(c, id, isi) {
      await tunggu(150);
      const x = satu(c, id);
      if ('ok' in x) return x;
      if (x.p.status !== 'accepted') return gagal('not_accepted', 'Terima dulu pesanannya.');
      Object.assign(x.p, { shipped_with: rapi(isi.shipped_with, 40), tracking: rapi(isi.tracking, 60) });
      return simpan(x.i.s, kini_(x.i, x.p));
    },
    async kurirToko() { await tunggu(100); return gagal('courier_closed', 'Panggil kurir dari sini belum dibuka.'); },
    async chatToko(c) {
      await tunggu(120);
      const x = punya(c, 'lihat');
      if ('ok' in x) return x;
      return ok({ items: x.t.chat.map((k) => { const m = k.isi.at(-1)!; return { id: k.id, name: k.nama, last: m.text, mine: m.from === 'shop', at: m.at, unread: k.belum, blocked: k.blokir }; }).sort((p, q) => q.at.localeCompare(p.at)) });
    },
    async isiChatToko(c, id) { await tunggu(80); const x = ngobrol(c, id, false); return 'ok' in x ? x : ok({ name: x.c.nama, blocked: x.c.blokir, seen: false, items: x.c.isi }); },
    async balasChatToko(c, id, isi) {
      await tunggu(120);
      const x = ngobrol(c, id, true);
      if ('ok' in x) return x;
      if (x.c.blokir) return gagal('chat_blocked', 'Pembeli ini lagi diblokir. Buka dulu blokirnya, ya.');
      const m: PesanChatToko = { id: isi.id, from: 'shop', sender: a.pelaku(x.i), text: rapi(isi.text, 1000), at: kini() };
      if (!x.c.isi.some((y) => y.id === m.id)) x.c.isi.push(m);
      x.c.belum = 0;
      return simpan(x.i.s, m);
    },
    async bacaChatToko(c, id) { const x = ngobrol(c, id, false); if ('ok' in x) return x; x.c.belum = 0; return simpan(x.i.s, null); },
    async blokirChatToko(c, id, blokir) { await tunggu(100); const x = ngobrol(c, id, true); if ('ok' in x) return x; x.c.blokir = blokir; return simpan(x.i.s, null); },
    async sambungKurir() { await tunggu(100); return gagal('courier_closed', 'Sambungan kurir belum dibuka.'); },
    async lepasKurir() { await tunggu(100); return gagal('courier_closed', 'Sambungan kurir belum dibuka.'); },
  } satisfies Partial<Layanan>;
}
