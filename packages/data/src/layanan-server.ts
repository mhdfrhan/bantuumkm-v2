/**
 * Layanan yang bicara ke server (apps/api). Bentuk datanya dari contracts/openapi.yaml lewat server.gen.ts,
 * lalu diterjemahkan ke bentuk yang dipakai layar. Tidak ada aturan usaha di sini: yang memutuskan selalu server.
 * Fungsi yang belum sampai fasenya menjawab "belum_siap", bukan hasil pura-pura. Urutannya di docs/project/PETA_SERVER.md.
 */
import { jawabCerita } from './cerita';
import { idBaru } from './hitung';
import { PENGATURAN } from './pengaturan';
import { PEMILIK } from './peran';
import { buatToko, dariTambahan, keAturan, type Metode, type Pilihan } from './layanan-server-toko';
import { buatKerja, keArea, keKelas, kePapan } from './layanan-server-kerja';
import { buatTokoOnline } from './layanan-server-toko-online';
import { buatLaporan } from './layanan-server-laporan';
import { buatBayar, dariHias, GAYA, KE_GAYA, keHias } from './layanan-server-bayar';
import { khas } from './khas';
import { bukaNotif, type BelumNotif } from './notifikasi';
import { cariModul, cariSub, peta } from './peta';
import { batasTunggu, type SesiHp } from './sesi-hp';
import type { components } from './server.gen';
import type { AturanNotif, Bisnis, Cabang, GiliranCerita, Hak, Hasil, IsianUsaha, IsiPeran, IzinKhusus, JawabanAi, JenisSampah, Karyawan, Langganan, Layanan, Penugasan, PeranUsaha, PesanWa, Sesi } from './tipe';
import { dengarAliran, type Siaga } from './pendengar';

type S = components['schemas'];
/** Yang dipasang layar supaya server bisa meminta sesuatu ke orangnya. */
export type Kait = {
  /** Cuma dipasang admin waktu bantu usaha. true berarti kodenya benar, lalu perintahnya diulang sekali. */ mintaKode?: () => Promise<boolean>;
  /** Sesinya sudah berakhir atau dicabut. */ belumMasuk?: () => void;
  /** Sesi HP ini dikunci waktu petugasnya berganti. Butuh PIN orangnya. */ terkunci?: () => void;
  /** Kapan aplikasinya lagi dilihat. Kosong berarti ikut tab browsernya. */ siaga?: Siaga;
  /** Datanya diubah orang lain, jadi yang di layar perlu diambil lagi. Isian yang terlanjur dibuka harus dikunci, jangan sampai menimpa. */ berubah?: () => void;
};

const TINGKAT = { view: 'lihat', own: 'sendiri', edit: 'buat', manage: 'kelola' } as const;
const KHUSUS = { revenue: 'uang', cost: 'modal', price: 'harga', export: 'unduh' } as const;
const PERAN = { owner: PEMILIK, manager: 'manajer', cashier: 'kasir', order_taker: 'pemesan', inventory: 'stok', finance: 'keuangan', operator: 'pelaksana' } as const;
const STATUS = { trial: 'coba', active: 'aktif', grace: 'tenggang', read_only: 'baca_saja' } as const;
const SAMPAH = { staff: 'karyawan', role: 'peran', outlet: 'cabang', product: 'barang', customer: 'pelanggan', supplier: 'pemasok', recurring: 'rutin', held: 'tahanan', order: 'kerjaan', class: 'kelas' } as const;
const PUTUS = { posted: 'masuk', review: 'dicek', voided: 'dibatalkan', conflict: 'bentrok' } as const;
const TIM: JenisSampah[] = ['karyawan', 'peran', 'cabang'];
const ISIAN: Record<string, string> = {
  name: 'nama', phone: 'nomor_wa', password: 'kata_sandi', code: 'kode', title: 'jabatan', role_id: 'peran', outlet_id: 'cabang', schedule: 'jam', hours: 'jam',
  timezone: 'zona_waktu', devices: 'perangkat', max_discount_pct: 'batas_diskon', business: 'usaha', accept_terms: 'setuju', plan: 'paket',
  /* Toko */ kind: 'jenis', stock: 'stok', price: 'harga', base_unit: 'satuan_dasar', category: 'kelompok', cost: 'modal', barcode: 'kode', low_stock: 'batas_menipis', min_quantity: 'minimum', other_units: 'satuan_lain', wholesale: 'grosir', group_prices: 'harga_kelompok', expires_on: 'kedaluwarsa',
  ingredients: 'resep', contents: 'isi_paket', recipe: 'hpp', yield: 'hasil', waste: 'susut', variants: 'varian', groups: 'kelompok', pct: 'persen', quantity: 'jumlah', quantities: 'jumlah', amount: 'jumlah', reason: 'alasan', note: 'catatan', batches: 'batch', lines: 'baris', received: 'diterima', to_outlet_id: 'ke',
  supplier: 'dari', due_on: 'jatuh_tempo', refund_method: 'uang_kembali', method: 'cara', payments: 'bayar', discount: 'diskon', customer_id: 'pelanggan_id', channel_id: 'asal_harga', salesperson_id: 'sales', details: 'rincian', opening_cash: 'modal_awal', counted: 'dihitung', description: 'untuk', every: 'tiap', next_on: 'berikutnya',
  address: 'alamat', receipt_design: 'gaya', receipt_address: 'alamat', receipt_phone: 'telepon', receipt_footer: 'penutup', receipt_identity: 'hias', website: 'web', shape: 'bentuk', jpeg: 'logo', credit_limit: 'batas', price_group_id: 'kelompok', deposit: 'jaminan', containers: 'wadah',
  /* Absensi */ day: 'tanggal', in: 'masuk', out: 'pulang', current: 'lama', tolerance: 'toleransi', photo: 'foto', agree_photo: 'setuju_foto', no_photo_reason: 'tanpa_foto',
};
const KODE: Record<string, string> = {
  LOGIN_REQUIRED: 'belum_masuk', BAD_CREDENTIALS: 'gagal_masuk', FORBIDDEN: 'tidak_diizinkan', NOT_FOUND: 'tidak_ada', MFA_REQUIRED: 'perlu_mfa', PLAN_REQUIRED: 'perlu_paket',
  SUBSCRIPTION_ENDED: 'masa_habis', BUSINESS_CLOSING: 'lagi_ditutup', STAFF_PAUSED: 'karyawan_ditahan', OUTLET_PAUSED: 'cabang_ditahan', PAYMENT_CLOSED: 'bayar_ditutup', NOT_FOR_SALE: 'belum_dijual', IDEMPOTENCY_CONFLICT: 'berubah', INVALID_INPUT: 'isian_salah', WHATSAPP_OFF: 'wa_mati', EMAIL_OFF: 'email_mati', ALREADY_PROVEN: 'sudah_lewat', QUOTA_REACHED: 'jatah_habis', STILL_USED: 'masih_dipakai', BAD_CODE: 'kode_salah', VERSION_CONFLICT: 'berubah',
  OUTLET_RESTING: 'cabang_istirahat', ALREADY_THERE: 'nama_dipakai', RESTORE_FIRST: 'pulihkan_dulu', NOT_ALLOWED: 'dilarang',
  /* Toko */ PRICE_CHANGED: 'harga_berubah', APPROVAL_NEEDED: 'perlu_persetujuan', REASON_NEEDED: 'perlu_alasan', SHIFT_CLOSED: 'shift_tutup', SHIFT_OPEN: 'shift_buka', OUT_OF_STOCK: 'stok_kurang', EXPIRED: 'kedaluwarsa', CASH_SHORT: 'laci_kurang', DISCOUNT_TOO_BIG: 'diskon_lewat', NOT_ENOUGH: 'uang_kurang',
  SERIAL_SOLD: 'seri_terjual', ALREADY_DONE: 'sudah_lewat', TOO_MANY: 'penuh', HAS_HISTORY: 'ada_riwayat', RECEIPT_NOT_FOUND: 'nota_tidak_ada', SCREEN_NOT_FOUND: 'layar_tidak_ada', TABLE_NOT_FOUND: 'meja_tidak_ada', BOOKING_NOT_FOUND: 'booking_tidak_ada', BOOKING_CLOSED: 'booking_tutup', SLOT_TAKEN: 'jam_penuh', NOT_READY: 'belum_siap', TABLE_CLOSED: 'meja_tutup', TOTAL_CHANGED: 'harga_berubah', TOO_LATE: 'kelamaan', DOCUMENT_NOT_FOUND: 'dokumen_tidak_ada', DOCUMENT_CHANGED: 'dokumen_berubah', DOCUMENT_EXPIRED: 'dokumen_lewat', PRICE_PENDING: 'nunggu_persetujuan', NO_PRICE: 'belum_harga', STOCK_MOVED: 'stok_berubah', FEATURE_OFF: 'fitur_mati', EMPTY_FILE: 'isian_salah', TOO_LARGE: 'isian_salah',
  /* Absensi */ STAFF_ONLY: 'dilarang', PIN_NEEDED: 'perlu_pin', BAD_PIN: 'pin_salah', PHOTO_NEEDED: 'perlu_foto', BAD_PHOTO: 'foto_rusak', AGREE_NEEDED: 'perlu_setuju', ALREADY_CLOCKED: 'sudah_absen', NOT_CLOCKED_IN: 'dilarang', DECIDE_FIRST: 'dilarang', ALREADY_DECIDED: 'sudah_lewat',
  /* Papan kerja */ NOT_PAID: 'belum_lunas', NO_DEPOSIT: 'belum_muka', NOT_PRICED: 'belum_harga', MATERIALS_LEFT: 'bahan_belum', ADDON_REQUIRED: 'perlu_tambahan', STILL_OUT: 'masih_di_luar', IN_PROGRESS: 'masih_jalan', NOT_APPROVED: 'belum_disetujui', CREDIT_LIMIT: 'batas_kredit', NOT_SHIPPED: 'belum_dikirim', WAITING_APPROVAL: 'nunggu_persetujuan', ALREADY_ATTENDED: 'sudah_absen', QUOTA_USED: 'jatah_habis', FULL: 'penuh',
};
const balik = <K extends string, V extends string>(m: Record<K, V>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<V, K>;
const [KE_TINGKAT, KE_KHUSUS, KE_SAMPAH] = [balik(TINGKAT), balik(KHUSUS), balik(SAMPAH)];
const petakan = <V,>(m: Record<string, V>, k: string): V | undefined => (Object.hasOwn(m, k) ? m[k] : undefined);

const gagal = (kode: string, pesan: string, isian: Record<string, string> = {}, request_id = ''): Hasil<never> => ({ ok: false, galat: { kode, pesan, isian, request_id } });
const ok = <T,>(data: T): Hasil<T> => ({ ok: true, data });
const BELUM = 'Bagian ini lagi kami siapin, jadi belum bisa dipakai.';
const BATAS_TUNGGU = 25000;
/** Pembeli lagi nunggu di depan kasir. Kalau lewat, notanya pindah ke mode tanpa internet dengan nomor yang sama. */
const BATAS_JUAL = 10000;
/** Yang jalan sebelum usahanya kebuka, atau yang membukanya sendiri. */
const TANPA_RUANG = new Set<keyof Layanan>(['dengar', 'sesi', 'masuk', 'daftar', 'keluar', 'pilihUsaha', 'terimaUndangan', 'lihatUndangan', 'mintaKodeSandi', 'cekKode', 'gantiSandi', 'caraPulih', 'mintaKodeWa', 'gantiSandiWa', 'gantiSandiTim', 'bantuanMasuk', 'tolakBantuanMasuk', 'hpMasuk', 'keluarkanHp', 'bacaTutup', 'tutupAkun', 'batalTutup', 'cabutPerangkat', 'daftarkanPerangkat', 'cariNotif']);
const PILIHAN_USAHA = 'bantuumkm-usaha';
const ingatanWeb = { baca: () => { try { return localStorage.getItem(PILIHAN_USAHA); } catch { return null; } }, tulis: (id: string) => { try { localStorage.setItem(PILIHAN_USAHA, id); } catch { /* Penyimpanannya dimatikan, jadi dibuka yang pertama. */ } } };

const keHak = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).flatMap(([k, t]) => { const h = petakan<Hak>(TINGKAT, t); return h ? [[k, h]] : []; })) as Record<string, Hak>;
const keKhusus = (s: string[]) => s.flatMap((k) => petakan<IzinKhusus>(KHUSUS, k) ?? []);
type MintaWa = { request_id: string; to: string; message: string; minutes: number };
const kePesanWa = (h: Hasil<MintaWa>): Hasil<PesanWa> => (h.ok ? ok({ nomor: h.data.to, pesan: h.data.message, menit: h.data.minutes }) : h);
/** Nomor ditulis seperti yang biasa diketik orang. Server menerima dua-duanya. */
const keWa = (n: string) => n.replace(/^\+62/, '0');
const URUT_PERAN = [PEMILIK, 'manajer', 'kasir', 'pemesan', 'stok', 'keuangan', 'pelaksana'];
const urutan = (r: S['Role']) => { const i = URUT_PERAN.indexOf(idPeran(r)); return i < 0 ? URUT_PERAN.length : i; };
const idPeran = (r: { id: string; code: string | null }) => (r.code && petakan<string>(PERAN, r.code)) || r.id;
const kePeran = (r: S['Role']): PeranUsaha & { dipakai: number } => ({ id: idPeran(r), nama: r.name, keterangan: r.description, bawaan: r.code !== null, hak: keHak(r.modules), khusus: keKhusus(r.specials), batas_diskon: r.max_discount_pct, dipakai: r.used_by });
const dariPeran = (p: IsiPeran): S['RoleInput'] => ({ name: p.nama, description: p.keterangan, modules: Object.fromEntries(Object.entries(p.hak).map(([k, h]) => [k, KE_TINGKAT[h]])), specials: p.khusus.map((k) => KE_KHUSUS[k]), max_discount_pct: p.batas_diskon ?? 0 });
const keCabang = (bisnis: string, o: S['Outlet']): Cabang => ({
  id: o.id, bisnis_id: bisnis, nama: o.name, jenis: o.kind === 'warehouse' ? 'gudang' : 'cabang', zona_waktu: o.timezone, istirahat: o.resting,
  jam: o.opens_at && o.closes_at ? { buka: o.opens_at, tutup: o.closes_at } : null,
  perangkat: o.devices.map((d) => ({ id: d.id, nama: d.name, printer: d.printer_mm === 58 ? '58' : d.printer_mm === 80 ? '80' : null, dicatat: d.created_at })),
});
const keAlur = (b: S['Business']): Pick<Bisnis, 'alur' | 'alur_cabang'> => {
  const beda = b.outlets.flatMap((o) => (o.flows?.length ? [[o.id, o.flows] as const] : []));
  return { ...(b.flows?.length && { alur: b.flows }), ...(beda.length && { alur_cabang: Object.fromEntries(beda) }) };
};
const keBisnis = (ruang: string, b: S['Business']): Bisnis => ({
  id: b.id, ruang_id: ruang, nama: b.name, subkategori: b.template_id, pola: cariSub(b.template_id)!.pola,
  nota: { alamat: b.receipt_address, telepon: b.receipt_phone, penutup: b.receipt_footer, gaya: GAYA[b.receipt_design], hias: keHias(b.receipt_identity), logo: b.receipt_logo }, ...keAturan(b), ...keAlur(b), cabang: b.outlets.map((o) => keCabang(b.id, o)),
});
const keTugas = (d: S['Duty']): Penugasan => ({ bisnis_id: d.business_id, cabang_id: d.outlet_id, peran: idPeran(d.role), jabatan: d.role.name, khusus: keKhusus(d.specials), batas_diskon: d.max_discount_pct });
const keLangganan = (p: S['Plan']): Langganan => ({ paket: p.name, status: STATUS[p.status], berakhir: p.end_at, ...(p.next_name && p.next_end_at && { berikut: { paket: p.next_name, mulai: p.end_at, berakhir: p.next_end_at } }) });

const keBelum = (x: S['UnreadCount']): BelumNotif => ({ jumlah: x.unread, menu: Object.fromEntries(x.menus.map((m) => [m.menu, m.count])), toko: { pesanan: x.store_orders, chat: x.store_chats, proses: x.store_ready, cek: x.store_checks } });
const keAturanNotif = (h: Hasil<S['NotificationSettings']>): Hasil<AturanNotif> => (h.ok ? ok({ isi: h.data.items.map((x) => ({ kunci: x.kind, nama: x.name, nyala: x.on })), perangkat_ini: h.data.this_device, kiriman: h.data.delivery, biaya_besar: h.data.big_expense ?? null }) : h);

export const buatLayananServer = (alamat: string, kait: Kait = {}): Layanan => buatServer(alamat, kait).layanan;
/** `hp` diisi aplikasi HP. Sesinya dibawa token, bukan cookie, dan usaha yang dibuka diingat per orang. */
export function buatServer(alamat: string, kait: Kait = {}, hp?: SesiHp) {
  const ingatan = hp ? { baca: () => hp.keadaan().aktif?.ruang || null, tulis: (id: string) => { void hp.kenali({ ruang: id }); } } : ingatanWeb;
  let csrf = '';
  let ruang = '';
  let isiRuang: S['Workspace'] | null = null;
  let kodeSandi = '';
  let kodeEmail = '', kodeWa = '', kodeNomor = '';
  /** Versi terakhir yang dilihat layar. Server menolak kalau datanya sudah diubah orang lain. */
  const versi = new Map<string, number>();
  const kelas = new Map<string, S['Class']>();
  const peranServer = new Map<string, string>();
  const nomorKirim = new Map<string, string>();

  /** Satu kali kirim, tanpa mengulang apa pun. */
  async function kirim<T>(metode: Metode, jalur: string, { isi, sekali, kunci, isian: khususnya = {} }: Pilihan, lagi = false): Promise<Hasil<T> & { kode?: string }> {
    const sidik = `${metode} ${jalur} ${JSON.stringify(isi)}`;
    const kepala: Record<string, string> = {};
    if (isi !== undefined) kepala['Content-Type'] = 'application/json';
    if (metode !== 'GET' && csrf) kepala['X-CSRF-Token'] = csrf;
    if (kunci) kepala['Idempotency-Key'] = kunci;
    else if (sekali) { if (!nomorKirim.has(sidik)) nomorKirim.set(sidik, idBaru()); kepala['Idempotency-Key'] = nomorKirim.get(sidik)!; }
    let token: string | null = null;
    if (hp) {
      const h = await hp.kepala(jalur);
      if ('tolak' in h) return ditolakHp(h.tolak);
      Object.assign(kepala, h.kepala); token = h.token;
      delete kepala['X-CSRF-Token'];
    }
    let r: Response;
    let j: unknown = null;
    try {
      r = await fetch(alamat + jalur, { method: metode, headers: kepala, body: isi === undefined ? undefined : JSON.stringify(isi), credentials: hp ? 'omit' : 'include', cache: 'no-store', redirect: 'error', signal: batasTunggu(hp && metode === 'POST' && /\/(offline-)?sales$/.test(jalur) ? BATAS_JUAL : BATAS_TUNGGU) });
      if (r.status !== 204) j = await r.json();
    } catch { return gagal('jaringan', sekali || metode === 'GET' ? 'Koneksinya lagi bermasalah. Coba lagi, ya.' : 'Koneksinya putus, jadi belum pasti kesimpan. Muat ulang dulu buat ngecek.'); }
    /* Sudah ada jawaban pasti, jadi kiriman berikutnya memang permintaan baru. Server sibuk belum tentu gagal. */
    if (r.status < 500) nomorKirim.delete(sidik);
    if (r.ok) return ok(j as T);
    const e = j as S['Error'];
    /* Tokennya baru diganti atau udah basi. Yang ditolak begini belum dikerjakan server, jadi aman diulang sekali. */
    if (hp && token && r.status === 401 && e?.code === 'LOGIN_REQUIRED' && !lagi) {
      const t = await hp.ditolak(token);
      return t ? ditolakHp(t) : kirim<T>(metode, jalur, { isi, sekali, kunci, isian: khususnya }, true);
    }
    /* Di HP, server yang sibuk sama saja dengan putus: kasirnya tetap harus bisa jualan. Yang punya nomor kirim juga belum tentu gagal. */
    if ((hp || kunci) && r.status >= 500 && typeof e?.code === 'string') return gagal('jaringan', e.message, {}, e.request_id);
    /* Bukan jawaban server kita, misalnya dari jaringan di tengahnya. */
    if (typeof e?.code !== 'string') return gagal('jaringan', 'Servernya lagi susah dihubungi. Coba lagi sebentar.');
    if (r.status === 429) return { ...gagal('kebanyakan', e.message, {}, e.request_id), kode: e.code };
    const isian = Object.fromEntries(Object.entries(e.field_errors ?? {}).map(([k, v]) => [petakan(khususnya, k) ?? petakan(ISIAN, k) ?? k.replace(/^details\./, 'rincian.'), v]));
    if (e.code === 'PLAN_REQUIRED' && isian.paket) isian.paket = PENGATURAN.paket.find((p) => p.kunci === isian.paket)?.nama ?? isian.paket;
    return { ...gagal(petakan(KODE, e.code) ?? e.code.toLowerCase(), e.message, isian, e.request_id), kode: e.code };
  }
  const ditolakHp = (t: { kode: string; pesan: string }) => ({ ...gagal(t.kode, t.pesan), kode: t.kode === 'belum_masuk' ? 'LOGIN_REQUIRED' : undefined });
  async function minta<T>(metode: Metode, jalur: string, pilihan: Pilihan = {}): Promise<Hasil<T>> {
    let h = await kirim<T>(metode, jalur, pilihan);
    /* Sesinya diganti di tab lain, misalnya habis masuk lagi. */
    if (h.kode === 'BAD_CSRF' && (await aku()).ok) h = await kirim<T>(metode, jalur, pilihan);
    if (h.kode === 'MFA_REQUIRED' && (await kait.mintaKode?.())) h = await kirim<T>(metode, jalur, pilihan);
    if (h.kode === 'LOGIN_REQUIRED') { csrf = ''; kait.belumMasuk?.(); }
    if (!h.ok && h.galat.kode === 'terkunci') kait.terkunci?.();
    if (h.kode === 'VERSION_CONFLICT' || h.kode === 'STOCK_MOVED') kait.berubah?.();
    if (h.ok) return ok(h.data);
    return { ok: false, galat: h.galat };
  }
  async function aku() {
    const h = await kirim<S['Me']>('GET', '/v1/me', {});
    if (h.ok) csrf = h.data.csrf_token;
    return h;
  }
  const masukkan = (g: { csrf_token: string }) => { csrf = g.csrf_token; versi.clear(); peranServer.clear(); isiRuang = null; };
  const di = (bisnis: string, sisa = '') => `/v1/tenants/${ruang}/businesses/${encodeURIComponent(bisnis)}${sisa}`;
  const v = (id: string) => versi.get(id) ?? 1;
  const bisnisDari = (cabang: string) => isiRuang?.businesses.find((b) => b.outlets.some((o) => o.id === cabang));
  const usahanya = (bisnis: string) => isiRuang?.businesses.find((b) => b.id === bisnis);

  /* Obrolan daftar cuma diingat di sini. AI mati, lama, atau jatahnya habis: jenis usahanya dicari dari kata kunci, jadi orang tetap bisa daftar. */
  const cerita = new Map<string, { giliran: S['StoryTurn'][]; tanya?: string; kataKunci?: boolean }>();
  async function bacaCerita({ sesi, pesan, isian }: GiliranCerita): Promise<JawabanAi> {
    const id = sesi ?? idBaru();
    const c = cerita.get(id) ?? { giliran: [] };
    cerita.set(id, c);
    if (c.kataKunci) return jawabCerita({ sesi: id, pesan, isian });
    c.giliran.push({ answer: pesan, ...(c.tanya && { question: c.tanya }) });
    const h = await kirim<S['StoryResult']>('POST', '/v1/onboarding/assist', { isi: { turns: c.giliran } satisfies S['StoryRequest'] });
    const sub = h.ok ? cariSub(h.data.template_id ?? null) : undefined;
    if (!h.ok || (h.data.status === 'enough' && !sub)) { c.kataKunci = true; return jawabCerita({ sesi: id, pesan: c.giliran.map((x) => x.answer).join('. '), isian }); }
    const j = h.data;
    const baru: IsianUsaha = {
      nama_usaha: j.name ?? isian.nama_usaha, kota: j.city ?? isian.kota, jumlah_cabang: j.outlets ?? isian.jumlah_cabang, jumlah_karyawan: j.staff ?? isian.jumlah_karyawan,
      subkategori: sub?.kunci ?? isian.subkategori, modul_tambahan: sub ? j.modules.filter((m) => sub.modul_opsional.includes(m)) : isian.modul_tambahan,
    };
    if (j.status === 'ask' && j.question) { c.tanya = j.question; return { status: 'tanya', sesi: id, pertanyaan: { teks: j.question, pilihan: j.options }, isian: baru, kandidat: [] }; }
    cerita.delete(id);
    return j.status === 'enough' ? { status: 'cukup', sesi: id, isian: { ...baru, jumlah_cabang: baru.jumlah_cabang ?? 1 }, kandidat: [] } : { status: 'tidak_cocok', sesi: id, isian: baru, kandidat: [] };
  }

  async function bukaRuang(): Promise<Hasil<S['Workspace']>> {
    ruang ||= ingatan.baca() ?? '';
    const h = await minta<S['Workspace']>('GET', `/v1/tenants/${ruang}/businesses`);
    if (!h.ok) return h;
    isiRuang = h.data;
    h.data.businesses.forEach((b) => { versi.set(b.id, b.version); b.outlets.forEach((o) => versi.set(o.id, o.version)); });
    return h;
  }
  function cabangTugas(bisnis: string): S['Outlet'][] {
    const tugas = isiRuang?.duties.filter((d) => d.business_id === bisnis) ?? [];
    return usahanya(bisnis)?.outlets.filter((o) => tugas.some((d) => !d.outlet_id || d.outlet_id === o.id)) ?? [];
  }
  /** Meja, jeda, jam ramai, dan kelas disimpan bareng papannya. Yang nggak boleh melihatnya memakai bawaan layar. */
  const lengkapi = (semua: Bisnis[]): Promise<Bisnis[]> => Promise.all(semua.map(async (b) => {
    if (b.pola !== 'fnb' && b.pola !== 'booking') return b;
    const cabang = cabangTugas(b.id).filter((o) => o.kind !== 'warehouse');
    const papan = await Promise.all((khas(b.subkategori).kelas || b.pola === 'fnb' ? cabang : cabang.slice(0, 1)).map(async (o) => ({ id: o.id, h: await minta<S['Board']>('GET', di(b.id, `/outlets/${o.id}/board`)) })));
    const ada = papan.flatMap(({ id, h }) => (h.ok ? [{ id, isi: h.data }] : []));
    if (!ada.length) return b;
    ada.forEach(({ isi }) => isi.classes.forEach((k) => kelas.set(k.id, k)));
    return { ...b, ...kePapan(ada[0]!.isi), area_meja: Object.fromEntries(ada.map(({ id, isi }) => [id, keArea(isi)])), kelas: ada.flatMap(({ id, isi }) => isi.classes.map((k) => keKelas(id, k))) };
  }));
  async function sesi(): Promise<Hasil<Sesi>> {
    const m = await aku();
    if (!m.ok) return { ok: false, galat: m.galat };
    const semua = m.data.memberships;
    if (!semua.length) return gagal('tanpa_usaha', 'Akunmu lagi nggak terhubung ke usaha mana pun. Minta pemilik usahamu ngaktifin lagi, ya.');
    ruang = (semua.find((x) => x.tenant_id === ingatan.baca()) ?? semua[0]!).tenant_id;
    const h = await bukaRuang();
    if (!h.ok) return h;
    const { user: u } = m.data;
    await hp?.kenali({ user: u.id, nama: h.data.name || u.name, usaha: h.data.businesses.find((b) => h.data.duties.some((d) => d.business_id === b.id))?.name ?? '', ruang });
    if (!h.data.businesses.length || !h.data.duties.length) return gagal('tanpa_usaha', 'Kamu belum punya tugas di usaha ini. Hubungi pemiliknya, ya.');
    return ok({
      pengguna: { id: u.id, nama: h.data.name || u.name, nomor_wa: keWa(u.phone), nomor_dicek: !!(u as { phone_verified?: boolean }).phone_verified, email: u.email, email_dicek: u.email_verified },
      /* Yang nggak ada tugasnya nggak dibuka. */ bisnis: await lengkapi(h.data.businesses.filter((b) => h.data.duties.some((d) => d.business_id === b.id)).map((b) => keBisnis(ruang, b))), penugasan: h.data.duties.map(keTugas), langganan: keLangganan(h.data.plan),
      hapus_pada: semua.find((x) => x.tenant_id === ruang)?.closes_at ?? null,
      usaha_lain: semua.filter((x) => x.tenant_id !== ruang).map((x) => ({ id: x.tenant_id, nama: x.tenant_name })),
    });
  }
  async function masukKe(h: Hasil<S['LoginResult']>): Promise<Hasil<Sesi>> {
    if (!h.ok) return h;
    if (hp) {
      const t = h.data.app ? await hp.terima(h.data.app, h.data.device_token) : { kode: 'server_lama', pesan: 'Servernya belum siap buat aplikasi ini. Coba lagi nanti, ya.' };
      if (t) return gagal(t.kode, t.pesan);
    }
    masukkan(h.data);
    if (h.data.tenant_id) ingatan.tulis(h.data.tenant_id);
    return sesi();
  }

  async function ambilPeran(bisnis: string): Promise<Hasil<S['Role'][]>> {
    const h = await minta<S['RoleList']>('GET', di(bisnis, '/roles'));
    if (!h.ok) return h;
    h.data.roles.forEach((r) => { peranServer.set(idPeran(r), r.id); versi.set(r.id, r.version); });
    return ok(h.data.roles.toSorted((a, b) => urutan(a) - urutan(b)));
  }
  /** Layar mengenal peran bawaan dari namanya, server dari nomornya. */
  async function nomorPeran(bisnis: string, id: string): Promise<Hasil<string>> {
    if (!peranServer.has(id)) { const h = await ambilPeran(bisnis); if (!h.ok) return h; }
    const nomor = peranServer.get(id);
    return nomor ? ok(nomor) : gagal('tidak_ada', 'Perannya udah nggak ada. Muat ulang dulu, ya.');
  }
  async function daftarKaryawan(bisnis: string): Promise<Hasil<Karyawan[]>> {
    const [h, p] = await Promise.all([minta<S['StaffList']>('GET', di(bisnis, '/staff')), ambilPeran(bisnis)]);
    if (!h.ok) return h;
    if (!p.ok) return p;
    const kunci = new Map(p.data.map((r) => [r.id, idPeran(r)]));
    const cabang = new Map(usahanya(bisnis)?.outlets.map((o) => [o.id, o.name]));
    return ok(h.data.staff.map((k) => {
      versi.set(k.id, k.version);
      return {
        id: k.id, nama: k.name, nomor_wa: k.phone && keWa(k.phone), jabatan: k.title || (p.data.find((r) => r.id === k.role_id)?.name ?? ''), peran: kunci.get(k.role_id) ?? k.role_id, cabang: cabang.get(k.outlet_id) ?? '', aktif: k.active,
        gabung: k.joined_at, undangan: k.invited_until ? { kode: '', sampai: k.invited_until } : null, jam: k.schedule ? { hari: k.schedule.days, mulai: k.schedule.start, selesai: k.schedule.end } : null,
      };
    }));
  }
  /** Setelah mengubah satu hal, yang dikembalikan ke layar adalah isi terbarunya dari server. */
  async function lalu<T>(h: Hasil<unknown>, ambil: () => Promise<Hasil<T[]>>, cocok: (x: T) => boolean): Promise<Hasil<T>> {
    if (!h.ok) return h;
    const isi = await ambil();
    if (!isi.ok) return isi;
    const x = isi.data.find(cocok);
    return x ? ok(x) : gagal('tidak_ada', 'Udah kesimpan, tapi belum kebaca lagi. Muat ulang dulu, ya.');
  }
  const kosong = (h: Hasil<unknown>): Hasil<null> => (h.ok ? ok(null) : h);
  const semuaCabang = (bisnis: string) => async (): Promise<Hasil<Cabang[]>> => { const h = await bukaRuang(); return h.ok ? ok(h.data.businesses.find((b) => b.id === bisnis)?.outlets.map((o) => keCabang(bisnis, o)) ?? []) : h; };
  const semuaBisnis = async (): Promise<Hasil<Bisnis[]>> => { const h = await bukaRuang(); return h.ok ? ok(await lengkapi(h.data.businesses.map((b) => keBisnis(ruang, b)))) : h; };
  const semuaPeran = (bisnis: string) => async () => { const h = await ambilPeran(bisnis); return h.ok ? ok(h.data.map(kePeran)) : h; };

  /** Yang namanya sama dikasih nomor, supaya hak jualannya nggak nyasar ke orang lain. */
  async function petugas(cabang: string): Promise<Hasil<{ id: string; nama: string }[]>> {
    const b = bisnisDari(cabang);
    if (!b) return gagal('tidak_ada', 'Cabangnya nggak ketemu. Muat ulang dulu, ya.');
    const h = await minta<S['AssigneeList']>('GET', di(b.id, `/outlets/${cabang}/assignees`));
    if (!h.ok) return h;
    const kali = new Map<string, number>();
    return ok(h.data.assignees.map((x) => { const n = (kali.get(x.name) ?? 0) + 1; kali.set(x.name, n); return { id: x.id, nama: n > 1 ? `${x.name} (${n})` : x.name }; }));
  }

  /** Gambar yang cuma boleh dilihat orangnya sendiri. Hasilnya langsung bisa dipasang, di web maupun aplikasi HP. */
  async function gambar(jalur: string, lagi = false): Promise<Hasil<string>> {
    const h = hp ? await hp.kepala(jalur) : null;
    if (h && 'tolak' in h) return ditolakHp(h.tolak);
    try {
      const r = await fetch(alamat + jalur, { headers: { ...h?.kepala }, credentials: hp ? 'omit' : 'include', cache: 'default', redirect: 'error', signal: batasTunggu(BATAS_TUNGGU) });
      if (r.status === 401 && h?.token && !lagi) { const t = await hp!.ditolak(h.token); return t ? ditolakHp(t) : gambar(jalur, true); }
      if (!r.ok) return gagal('tidak_ada', 'Fotonya nggak ketemu.');
      const b = await r.blob();
      return await new Promise((beres, batal) => { const f = new FileReader(); f.onload = () => beres(ok(String(f.result))); f.onerror = batal; f.readAsDataURL(b); });
    } catch { return gagal('jaringan', 'Fotonya belum kebuka. Coba lagi, ya.'); }
  }
  const alat = { minta, di, versi, bisnisDari, petugas, semuaBisnis, gagal };
  const jadi: Partial<Layanan> = {
    ...buatToko(alat),
    ...buatTokoOnline({ ...alat, gambar }),
    ...buatKerja({ ...alat, cabangTugas, kelas }),
    ...buatLaporan({ minta, di, usahanya }),
    ...buatBayar({ minta, di }),
    async petaUsaha() {
      const h = await minta<S['TemplateList']>('GET', '/v1/templates');
      if (!h.ok) return h;
      const boleh = new Set(h.data.templates.map((t) => t.id));
      return ok({ ...peta, kategori: peta.kategori.map((k) => ({ ...k, subkategori: k.subkategori.filter((s) => boleh.has(s.kunci)) })).filter((k) => k.subkategori.length) });
    },
    /* Pencocokan kata di perangkat ini, tanpa AI dan tanpa kirim ke mana pun. AI aslinya di Fase 9. */
    async ceritakan(g) {
      const pesan = g.pesan.trim();
      return !pesan || pesan.length > 500 ? gagal('isian_salah', 'Ceritanya 1 sampai 500 huruf, ya.') : ok(await bacaCerita({ ...g, pesan }));
    },
    async daftar(k) {
      const { usaha: u, pengajuan: p } = k;
      const zona = k.zona_waktu && ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'].includes(k.zona_waktu) ? k.zona_waktu as S['Timezone'] : 'Asia/Jakarta';
      const isi: S['RegisterRequest'] = {
        name: k.nama, phone: k.nomor_wa, email: k.email, password: k.kata_sandi, remember: true, accept_terms: k.setuju_syarat,
        business: { name: u.nama_usaha ?? '', template_id: u.subkategori, outlets: Math.min(Math.max(u.jumlah_cabang ?? 1, 1), 50), modules: u.modul_tambahan, flows: u.alur?.length ? u.alur : undefined, timezone: zona, request: p && { name: p.nama_usulan, story: p.cerita, pattern: p.pola_sementara } },
      };
      return masukKe(await minta('POST', '/v1/auth/register', { isi }));
    },
    masuk: async (nomorWa, kataSandi, ingat = true) => masukKe(await minta('POST', '/v1/auth/login', { isi: { phone: nomorWa, password: kataSandi, remember: ingat } satisfies S['LoginRequest'] })),
    async keluar() {
      const h = await minta('POST', '/v1/auth/logout');
      if (h.ok || h.galat.kode === 'belum_masuk') { csrf = ''; isiRuang = null; versi.clear(); peranServer.clear(); nomorKirim.clear(); const x = hp?.keadaan().aktif; if (x) await hp!.lupakan(x.id); return ok(null); }
      return h;
    },
    sesi,
    async pilihUsaha(id) { ingatan.tulis(id); versi.clear(); peranServer.clear(); isiRuang = null; return ok(null); },
    async mintaKodeSandi(email) {
      const h = await minta<S['CodeSent']>('POST', '/v1/auth/recovery', { isi: { email } satisfies S['RecoveryRequest'] });
      if (h.ok) kodeSandi = h.data.request_id;
      return kosong(h);
    },
    cekKode: async (dari, akun, kode) => kosong(await minta('POST', '/v1/auth/recovery/check', { isi: dari === 'tim' ? { via: 'help', account: akun, code: kode } : { via: dari === 'wa' ? 'whatsapp' : 'email', account: akun, request_id: dari === 'wa' ? kodeWa : kodeSandi, code: kode } })),
    gantiSandi: async (email, kode, kataSandi) => masukKe(await minta('POST', '/v1/auth/recovery/confirm', { isi: { email, request_id: kodeSandi, code: kode, password: kataSandi } satisfies S['RecoveryConfirm'] })),
    async caraPulih() { const h = await minta<{ whatsapp: boolean; whatsapp_paused: boolean; email: boolean }>('GET', '/v1/auth/recovery/options'); return h.ok ? ok({ wa: h.data.whatsapp, wa_berhenti: h.data.whatsapp_paused, email: h.data.email }) : h; },
    async mintaKodeWa(nomorWa) {
      const h = await minta<MintaWa>('POST', '/v1/auth/recovery/whatsapp', { isi: { phone: nomorWa } });
      if (h.ok) kodeWa = h.data.request_id;
      return kePesanWa(h);
    },
    gantiSandiWa: async (nomorWa, kode, kataSandi) => masukKe(await minta('POST', '/v1/auth/recovery/whatsapp/confirm', { isi: { phone: nomorWa, request_id: kodeWa, code: kode, password: kataSandi } })),
    gantiSandiTim: async (nomorWa, kode, kataSandi) => masukKe(await minta('POST', '/v1/auth/recovery/help', { isi: { phone: nomorWa, code: kode, password: kataSandi } })),
    async bantuanMasuk() { const h = await minta<{ open: boolean; asked_at: string | null; ready_at: string | null; coded: boolean }>('GET', '/v1/me/recovery-help'); return h.ok ? ok(h.data.open ? { diminta: h.data.asked_at!, siap: h.data.ready_at, kode: h.data.coded } : null) : h; },
    tolakBantuanMasuk: async () => kosong(await minta('DELETE', '/v1/me/recovery-help')),
    async buktikanNomor() {
      const h = await minta<MintaWa>('POST', '/v1/me/phone');
      if (h.ok) kodeNomor = h.data.request_id;
      return kePesanWa(h);
    },
    cekNomor: async (kode) => kosong(await minta('POST', '/v1/me/phone/confirm', { isi: { request_id: kodeNomor, code: kode } satisfies S['EmailConfirm'] })),
    async mintaKodeEmail(email, kataSandi) {
      const h = await minta<S['CodeSent']>('POST', '/v1/me/email', { isi: { email, password: kataSandi } satisfies S['EmailRequest'] });
      if (h.ok) kodeEmail = h.data.request_id;
      return kosong(h);
    },
    cekEmail: async (kode) => kosong(await minta('POST', '/v1/me/email/confirm', { isi: { request_id: kodeEmail, code: kode } satisfies S['EmailConfirm'] })),
    async lihatUndangan(kode) {
      const h = await minta<S['InvitationPreview']>('POST', '/v1/invitations/preview', { isi: { code: kode } satisfies S['InvitationCode'] });
      return h.ok ? ok({ usaha: h.data.business, cabang: h.data.outlet, nama: h.data.name, peran: h.data.title, keterangan: h.data.description }) : h;
    },
    terimaUndangan: async (kode, kataSandi) => masukKe(await minta('POST', '/v1/invitations/accept', { isi: { code: kode, password: kataSandi, remember: true } satisfies S['AcceptInvitation'] })),

    async modul(bisnis, cabang) {
      if (!isiRuang) { const h = await bukaRuang(); if (!h.ok) return h; }
      const tugas = isiRuang!.duties.filter((d) => d.business_id === bisnis);
      const d = tugas.find((x) => x.outlet_id === cabang) ?? tugas[0];
      if (!d) return gagal('tidak_diizinkan', 'Bagian ini bukan buat peranmu. Minta izin ke pemilik usaha, ya.');
      const hak = keHak(d.modules);
      return ok(d.active_modules.flatMap((kunci) => { const h = cariModul(kunci)?.halaman ? hak[kunci] : 'lihat'; return h ? [{ kunci, hak: h }] : []; }));
    },
    logoUsaha: async (bisnis) => { const h = await minta<S['Logo']>('GET', di(bisnis, '/logo')); return h.ok ? ok(`data:image/jpeg;base64,${h.data.jpeg}`) : h; },
    aturLogo: async (bisnis, jpeg) => lalu(await (jpeg ? minta('PUT', di(bisnis, '/logo'), { isi: { jpeg } satisfies S['Logo'] }) : minta('DELETE', di(bisnis, '/logo'))), semuaBisnis, (b) => b.id === bisnis),
    async ubahBisnis(bisnis, { nama, nota }) {
      const isi: S['UpdateBusinessRequest'] = { name: nama, receipt_address: nota.alamat, receipt_phone: nota.telepon, receipt_footer: nota.penutup, ...(nota.gaya && { receipt_design: KE_GAYA[nota.gaya] }), ...(nota.hias && { receipt_identity: dariHias(nota.hias) }), expected_version: v(bisnis) };
      return lalu(await minta('PATCH', di(bisnis), { isi }), semuaBisnis, (b) => b.id === bisnis);
    },
    aturFitur: async (bisnis, modul, nyala) => kosong(await minta('PUT', di(bisnis, `/modules/${encodeURIComponent(modul)}`), { isi: { enabled: nyala } satisfies S['SetModuleRequest'] })),
    async pratinjauJenis(bisnis, subkategori) {
      const h = await minta<S['TemplateChange']>('POST', di(bisnis, '/template/preview'), { isi: { template_id: subkategori } satisfies S['PreviewTemplateRequest'] });
      return h.ok ? ok({ masuk: h.data.added, hilang: h.data.removed, berhenti: h.data.stopped, halangan: h.data.blocked, bantuan: false }) : h;
    },
    aturAlur: async (bisnis, cabang, alur) => lalu(await minta('PUT', di(bisnis, '/flows'), { isi: { flows: alur, outlet_id: cabang, expected_version: v(cabang ?? bisnis) } satisfies S['SetFlowsRequest'], isian: { flows: 'alur' } }), semuaBisnis, (b) => b.id === bisnis),
    gantiJenis: async (bisnis, subkategori) => lalu(await minta('PUT', di(bisnis, '/template'), { isi: { template_id: subkategori, expected_version: v(bisnis) } satisfies S['ChangeTemplateRequest'] }), semuaBisnis, (b) => b.id === bisnis),
    async tambahCabang(bisnis, { nama, salin }) {
      const h = await minta<S['Created']>('POST', di(bisnis, '/outlets'), { isi: { name: nama, copy_from: salin ?? undefined } satisfies S['AddOutletRequest'], sekali: true });
      return lalu(h, semuaCabang(bisnis), (c) => h.ok && c.id === h.data.id);
    },
    ubahCabang: async (bisnis, id, nama) => lalu(await minta('PATCH', di(bisnis, `/outlets/${id}`), { isi: { name: nama, expected_version: v(id) } satisfies S['RenameOutletRequest'] }), semuaCabang(bisnis), (c) => c.id === id),
    istirahatkanCabang: async (bisnis, id, istirahat) => lalu(await minta('PUT', di(bisnis, `/outlets/${id}/rest`), { isi: { resting: istirahat, expected_version: v(id) } satisfies S['RestOutletRequest'] }), semuaCabang(bisnis), (c) => c.id === id),
    async aturCabang(bisnis, id, { zona_waktu, jam, perangkat }) {
      const lama = new Set(usahanya(bisnis)?.outlets.find((o) => o.id === id)?.devices.map((d) => d.id));
      const isi: S['OutletSettingsRequest'] = { timezone: zona_waktu, opens_at: jam?.buka ?? null, closes_at: jam?.tutup ?? null, devices: perangkat.map((p) => ({ id: lama.has(p.id) ? p.id : null, name: p.nama, printer_mm: p.printer ? Number(p.printer) : null })), expected_version: v(id) };
      return lalu(await minta('PUT', di(bisnis, `/outlets/${id}/settings`), { isi }), semuaCabang(bisnis), (c) => c.id === id);
    },
    hapusCabang: async (bisnis, id) => kosong(await minta('DELETE', di(bisnis, `/outlets/${id}?expected_version=${v(id)}`))),
    async petugas(cabang) { const h = await petugas(cabang); return h.ok ? ok(h.data.map((x) => x.nama)) : h; },

    async karyawan(bisnis) { const h = await daftarKaryawan(bisnis); return h.ok ? ok({ isi: h.data, berikutnya: null }) : h; },
    async tambahKaryawan(bisnis, k) {
      const p = await nomorPeran(bisnis, k.peran);
      if (!p.ok) return p;
      const h = await minta<S['Created']>('POST', di(bisnis, '/staff'), { isi: { name: k.nama, phone: k.nomor_wa, title: k.jabatan, role_id: p.data, outlet_id: k.cabang_id } satisfies S['AddStaffRequest'], sekali: true });
      return lalu(h, () => daftarKaryawan(bisnis), (x) => h.ok && x.id === h.data.id);
    },
    async ubahKaryawan(bisnis, id, k) {
      const isi: S['UpdateStaffRequest'] = { name: k.nama, phone: k.nomor_wa, outlet_id: k.cabang_id, active: k.aktif, schedule: k.jam ? { days: k.jam.hari, start: k.jam.mulai, end: k.jam.selesai } : null, expected_version: v(id) };
      return lalu(await minta('PATCH', di(bisnis, `/staff/${id}`), { isi }), () => daftarKaryawan(bisnis), (x) => x.id === id);
    },
    hapusKaryawan: async (bisnis, id) => kosong(await minta('DELETE', di(bisnis, `/staff/${id}`))),
    async gantiPeranKaryawan(bisnis, id, peran) {
      const p = await nomorPeran(bisnis, peran);
      if (!p.ok) return p;
      return lalu(await minta('PUT', di(bisnis, `/staff/${id}/role`), { isi: { role_id: p.data, expected_version: v(id) } satisfies S['SetStaffRoleRequest'] }), () => daftarKaryawan(bisnis), (x) => x.id === id);
    },
    async undang(bisnis, id) {
      const h = await minta<S['Invitation']>('PUT', di(bisnis, `/staff/${id}/invitation`));
      return h.ok ? ok({ kode: h.data.code, sampai: h.data.expires_at }) : h;
    },
    async daftarPeran(bisnis) { const h = await semuaPeran(bisnis)(); return h.ok ? ok({ isi: h.data, berikutnya: null }) : h; },
    async simpanPeran(bisnis, id, isi) {
      if (id === null) {
        const h = await minta<S['Created']>('POST', di(bisnis, '/roles'), { isi: dariPeran(isi), sekali: true });
        return lalu(h, semuaPeran(bisnis), (p) => h.ok && p.id === h.data.id);
      }
      const p = await nomorPeran(bisnis, id);
      if (!p.ok) return p;
      return lalu(await minta('PUT', di(bisnis, `/roles/${p.data}`), { isi: { role: dariPeran(isi), expected_version: v(p.data) } satisfies S['UpdateRoleRequest'] }), semuaPeran(bisnis), (x) => x.id === id);
    },
    async hapusPeran(bisnis, id) {
      const p = await nomorPeran(bisnis, id);
      if (!p.ok) return p;
      const h = await minta('DELETE', di(bisnis, `/roles/${p.data}`));
      if (h.ok) peranServer.delete(id);
      return kosong(h);
    },
    async sampah(bisnis, jenis) {
      /* Yang diminta secukupnya, supaya yang bukan pengurus karyawan tetap bisa buka sampah tokonya. */
      const bagian = jenis && (jenis.every((x) => TIM.includes(x)) ? '?section=team' : jenis.every((x) => !TIM.includes(x)) ? '?section=shop' : '');
      const h = await minta<S['TrashList']>('GET', di(bisnis, `/trash${bagian ?? ''}`));
      return h.ok ? ok(h.data.items.map((x) => ({ jenis: SAMPAH[x.kind], id: x.id, nama: x.name, dihapus: x.deleted_at, oleh: x.deleted_by, cabang: x.outlet })).filter((x) => !jenis || jenis.includes(x.jenis))) : h;
    },
    async pulihkan(bisnis, jenis, id) { const h = await minta('POST', di(bisnis, `/trash/${KE_SAMPAH[jenis as JenisSampah]}/${id}/restore`)); if (h.ok) peranServer.clear(); return kosong(h); },
    hapusPermanen: async (bisnis, jenis, id) => kosong(await minta('DELETE', di(bisnis, `/trash/${KE_SAMPAH[jenis as JenisSampah]}/${id}`))),
    async notifikasi(bisnis, { belum, lanjut } = {}) {
      const q = new URLSearchParams({ ...(belum && { unread: 'true' }), ...(lanjut && { cursor: lanjut }) }).toString();
      const h = await minta<S['NotificationPage']>('GET', di(bisnis, `/notifications${q && `?${q}`}`));
      return h.ok ? ok({ isi: h.data.items.map((x) => ({ id: x.id, jenis: x.kind, judul: x.title, ringkas: x.summary, waktu: x.created_at, cabang: x.outlet ?? null, penting: x.important, sebab: x.reason, dibaca: x.read, rincian: x.details.map((d) => ({ nama: d.label, isi: d.value })), buka: bukaNotif(x.kind, x.module) })), belum: h.data.unread, lanjut: h.data.next ?? null }) : h;
    },
    notifBelum: async (bisnis) => { const h = await minta<S['UnreadCount']>('GET', di(bisnis, '/notifications/unread')); return h.ok ? ok(keBelum(h.data)) : h; },
    bacaNotif: async (bisnis, { id, sampai, menu }) => { const h = await minta<S['UnreadCount']>('POST', di(bisnis, '/notifications/read'), { isi: { ids: id, until: sampai, menu } satisfies S['ReadNotificationsRequest'] }); return h.ok ? ok(keBelum(h.data)) : h; },
    hapusNotif: async (bisnis, { id, dibaca }) => { const h = await minta<S['UnreadCount']>('POST', di(bisnis, '/notifications/delete'), { isi: { ids: id, read: dibaca } satisfies S['DeleteNotificationsRequest'] }); return h.ok ? ok(keBelum(h.data)) : h; },
    aturanNotif: async (bisnis) => keAturanNotif(await minta('GET', di(bisnis, '/notification-settings'))),
    aturNotif: async (bisnis, { mati, biaya_besar }) => keAturanNotif(await minta('PUT', di(bisnis, '/notification-settings'), { isi: { muted: mati, big_expense: biaya_besar } satisfies S['NotificationSettingsRequest'], isian: { big_expense: 'biaya_besar' } })),
    daftarkanPerangkat: async (token, kunci) => kosong(await minta('PUT', '/v1/me/push-device', { isi: { token, ...(kunci && { key: kunci }) } satisfies S['PushDeviceRequest'] })),
    cabutPerangkat: async () => kosong(await minta('DELETE', '/v1/me/push-device')),
    cariNotif: async (id) => { const h = await minta<S['NotificationPlace']>('GET', `/v1/me/notifications/${encodeURIComponent(id)}`); return h.ok ? ok({ ruang_id: h.data.tenant_id, cabang_id: h.data.outlet_id ?? null, modul: h.data.module ?? null, jenis: h.data.kind ?? null, perihal: h.data.subject_id ?? null }) : h; },
    hpMasuk: async () => { const h = await minta<S['AppDeviceList']>('GET', '/v1/me/devices'); return h.ok ? ok(h.data.items.map((d) => ({ id: d.id, nama: d.name, jenis: d.platform, terakhir: d.last_seen_at, masuk: d.signed_in, sidik_jari: d.fingerprint, ini: d.current }))) : h; },
    async izinPutus(cabang, perangkat) {
      const b = bisnisDari(cabang);
      if (!b) return gagal('tidak_ada', 'Cabangnya nggak ketemu. Muat ulang dulu, ya.');
      const h = await minta<S['OfflinePermit']>('POST', di(b.id, `/outlets/${cabang}/offline-permits`), { isi: { device_id: perangkat } satisfies S['OfflinePermitRequest'], isian: { device_id: 'perangkat' } });
      return h.ok ? ok({ id: h.data.id, kunci: h.data.key, shift_id: h.data.shift_id, terbit: h.data.issued_at, habis: h.data.expires_at, maks_nota: h.data.max_sales, maks_total: h.data.max_total }) : h;
    },
    async kirimPutus(cabang, k) {
      const isi: S['OfflineSalesRequest'] = { permit_id: k.izin_id, key: k.kunci, items: k.isi.map((n) => ({ id: n.id, sequence: n.urut, sold_at: n.waktu, total: n.total, received: n.diterima, charges: dariTambahan(n.tambahan), lines: n.baris.map((x) => ({ product_id: x.barang_id, unit_id: x.satuan_id, quantity: x.jumlah, name: x.nama, unit: x.satuan, price: x.harga, billed: x.ditagih })) })) };
      /* Waktu baru dibuka, isi ruangnya mungkin belum diambil. */
      if (!isiRuang) { const h = await bukaRuang(); if (!h.ok) return h; }
      const b = bisnisDari(cabang);
      if (!b) return gagal('tidak_diizinkan', 'Kamu nggak pegang cabang ini lagi.');
      const h = await minta<S['OfflineResultList']>('POST', di(b.id, `/outlets/${cabang}/offline-sales`), { isi });
      return h.ok ? ok(h.data.items.map((x) => ({ id: x.id, status: PUTUS[x.status], nomor: x.number ?? null, kode: x.code ?? null, pesan: x.message ?? null }))) : h;
    },
    bacaTutup: async () => { const h = await minta<S['ClosingState']>('GET', '/v1/me/closing'); return h.ok ? ok(h.data.businesses.map((b) => ({ id: b.tenant_id, nama: b.name, hapus_pada: b.closes_at ?? null, kasir_buka: b.open_tills, ada_uang: b.money_owed, bayar_sampai: b.paid_until }))) : h; },
    tutupAkun: async ({ usaha_id, nama, kata_sandi }) => kosong(await minta('POST', '/v1/me/closing', { isi: (usaha_id ? { tenant_id: usaha_id, name: nama, password: kata_sandi } : { password: kata_sandi }) satisfies S['CloseRequest'], isian: { name: 'nama', password: 'kata_sandi' } })),
    batalTutup: async (id) => kosong(await minta('DELETE', `/v1/me/closing/${encodeURIComponent(id ?? ruang)}`)),
    keluarkanHp: async (id) => kosong(await minta('DELETE', `/v1/me/devices/${id}`)),
  };
  /**
   * Aplikasi HP bisa kebuka dari yang tersimpan waktu internetnya mati, jadi isi usahanya belum pernah diambil.
   * Begitu nyambung lagi, diambil dulu sekali sebelum permintaan pertama. Tanpa ini semua menu bilang nggak ketemu.
   */
  let buka: Promise<Hasil<unknown>> | null = null;
  const siapkan = (f: (...a: unknown[]) => Promise<Hasil<unknown>>) => async (...a: unknown[]) => {
    if (!isiRuang && ingatan.baca()) { const h = await (buka ??= bukaRuang().finally(() => { buka = null; })); if (!h.ok) return h; }
    return f(...a);
  };
  jadi.dengar = (cabang, kabar) => dengarAliran(async (signal) => {
    if (cabang && !isiRuang && ingatan.baca()) await (buka ??= bukaRuang().finally(() => { buka = null; }));
    const bisnis = cabang && bisnisDari(cabang);
    if (cabang && !bisnis) return { status: 0, isi: null };
    const jalur = bisnis ? di(bisnis.id, `/outlets/${cabang}/changes`) : '/v1/kitchen-screen/changes';
    const h = hp ? await hp.kepala(jalur) : null;
    if (h && 'tolak' in h) return { status: 0, isi: null };
    const r = await fetch(alamat + jalur, { headers: { ...h?.kepala, Accept: 'text/event-stream' }, credentials: hp ? 'omit' : 'include', cache: 'no-store', redirect: 'error', signal });
    /* Token yang basi disegarkan dulu, jadi percobaan berikutnya langsung jalan. */
    if (r.status === 401 && h?.token && !(await hp!.ditolak(h.token))) return { status: 0, isi: null };
    return { status: r.status, isi: r.body as ReadableStream<Uint8Array> | null };
  }, kabar, kait.siaga);
  const layanan = new Proxy(jadi, { get: (asal, nama) => {
    if (!Object.hasOwn(asal, nama)) return async () => gagal('belum_siap', BELUM);
    const f = asal[nama as keyof Layanan];
    return hp && !TANPA_RUANG.has(nama as keyof Layanan) ? siapkan(f as (...a: unknown[]) => Promise<Hasil<unknown>>) : f;
  } }) as Layanan;
  /** Isi usaha yang tersimpan di sini punya satu orang. Dikosongkan waktu orangnya berganti. */
  const kosongkan = () => { csrf = ''; isiRuang = null; ruang = ''; versi.clear(); peranServer.clear(); nomorKirim.clear(); kelas.clear(); };
  return { layanan, minta, kosongkan, masukKe };
}
