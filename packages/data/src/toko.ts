/** Toko online: pilihan modul dan tema, warna yang selalu terbaca, dan pesan yang dibawa ke WA. Pilihannya dari contracts/toko.json, sama dengan yang diperiksa server. */
import isi from '../../../contracts/toko.json' with { type: 'json' };
import { tautanWa } from './nota';
import type { BarangTampil, BlokToko, HalamanToko, IsiToko, PerluCekToko, PesananToko, TautanToko, TemaToko, TokoKu } from './tipe';
import { formatPanjang } from './waktu';

type Pilih = { kunci: string; nama: string };
export type ModulToko = Pilih & { ket: string; ikon: string; gaya: Pilih[]; judul: boolean; teks: number; foto: number; isi: number; barang: number; tombol: boolean; maks: number };
export type TemplateToko = Pilih & { ket: string; tema: TemaToko; susunan: BlokToko[] };
/** Menu kerja tempat pesanan toko diproses sesudah diterima. Sama dengan OnlineBoard di server. */
export const PROSES_TOKO = 'pesanan';
/** Dari notifikasi yang ditekan ke halamannya. Chat dan pesanan langsung ke tempatnya, yang lain dibuka dulu isinya supaya jelas soal apa. */
export const keNotif = (id: string, jenis: string | null, perihal?: string | null) => (jenis === 'toko_chat' ? `toko_online?bagian=chat${perihal ? `&chat=${perihal}` : ''}&saat=${Date.now()}` : jenis === 'toko_pesan' ? `toko_online?bagian=pesanan&saat=${Date.now()}` : `notifikasi?buka=${id}`);
export type TujuanToko = Pilih & { domain: string[]; contoh: string };
export const ATURAN_TOKO = isi as unknown as { template: TemplateToko[]; modul: ModulToko[]; tautan: TujuanToko[]; tema: Record<'shape' | 'font' | 'density' | 'header' | 'product_card' | 'tone', Pilih[]>; batas: { modul: number; foto: number; tampil_gratis: number; tampil: number } };
export const modulToko = (kunci: string) => ATURAN_TOKO.modul.find((m) => m.kunci === kunci);
export const tujuanToko = (kunci: string) => ATURAN_TOKO.tautan.find((t) => t.kunci === kunci);
/** Nama sebuah tombol tujuan, juga buat hitungan ketukannya. */
export const namaTujuan = (kunci: string) => tujuanToko(kunci)?.nama ?? ({ order: 'Pesan di sini', chat: 'Chat', products: 'Daftar barang' }[kunci] ?? kunci);

export function blokBaru(kind: string): BlokToko {
  const m = modulToko(kind)!;
  return { id: Math.random().toString(36).slice(2, 12), kind, style: m.gaya[0]!.kunci, tone: 'plain', title: m.judul && !['banner', 'notice'].includes(kind) ? m.nama : '', text: '', images: [], items: [], products: [], button: '', button_to: '' };
}
/** Ganti template mengganti warna, bentuk, dan susunannya. Foto, tulisan, dan isi yang udah dibuat dibawa ke modul yang sama jenisnya. */
export function gantiTemplate(t: IsiToko, kunci: string): IsiToko {
  const baru = ATURAN_TOKO.template.find((x) => x.kunci === kunci)!;
  const punya = [...t.blocks];
  const bawaan = (x: BlokToko) => !x.images.length && !x.products.length && ATURAN_TOKO.template.some((y) => y.susunan.some((z) => z.kind === x.kind && z.title === x.title && z.text === x.text && JSON.stringify(z.items) === JSON.stringify(x.items)));
  const blocks = baru.susunan.map((b) => {
    const n = punya.findIndex((x) => x.kind === b.kind);
    if (n < 0) return structuredClone(b);
    const [lama] = punya.splice(n, 1);
    /* Kalimat bawaan template lama yang belum disentuh diganti kalimat template barunya. */
    return bawaan(lama!) ? structuredClone(b) : { ...lama!, style: b.style, tone: b.tone };
  });
  /* Yang nggak ada di template baru tetap dibawa kalau udah diisi orangnya. */
  const sisa = punya.filter((b) => !bawaan(b) && (b.images.length || b.items.length || b.products.length || b.text));
  return { ...t, theme: { ...baru.tema }, blocks: [...blocks, ...sisa].slice(0, ATURAN_TOKO.batas.modul) };
}

/* Warna */
const WARNA = /^#[0-9a-f]{6}$/i;
const rgb = (w: string) => (WARNA.test(w) ? [1, 3, 5].map((n) => parseInt(w.slice(n, n + 2), 16)) : [255, 255, 255]) as [number, number, number];
const terang = (w: string) => { const [r, g, b] = rgb(w).map((n) => { const x = n / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const kontras = (a: string, b: string) => { const [x, y] = [terang(a), terang(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Berapa bagian `b` dicampur ke `a`. */
export const campur = (a: string, b: string, bagian: number) => { const [x, y] = [rgb(a), rgb(b)]; return `#${x.map((n, i) => Math.round(n + (y[i]! - n) * bagian).toString(16).padStart(2, '0')).join('')}`; };
/** Warna tulisan di atas satu alas. Hitam atau putih, mana yang lebih terbaca, jadi nggak pernah kurang dari 4,5. */
export const tulisanDi = (alas: string) => (kontras('#14261f', alas) >= 4.5 ? '#14261f' : kontras('#ffffff', alas) >= kontras('#000000', alas) ? '#ffffff' : '#000000');
/** Menggeser satu warna ke arah tulisan sampai terbaca di alasnya. */
export function terbaca(warna: string, alas: string, paling = 4.5): string {
  const ke = tulisanDi(alas);
  for (let n = 0; n <= 10; n++) { const w = campur(warna, ke, n / 10); if (kontras(w, alas) >= paling) return w; }
  return ke;
}
/** Tombol di panel tulisannya selalu putih, jadi warna muda digelapkan dulu. */
export function tuaKan(warna: string): string { for (let n = 0; n <= 10; n++) { const w = campur(warna, '#000000', n / 10); if (kontras(w, '#ffffff') >= 4.5) return w; } return '#000000'; }

const SUDUT = { round: ['clamp(28px, 4cqw, 52px)', '999px', '22px', '30px'], soft: ['clamp(20px, 2.6cqw, 32px)', '18px', '14px', '20px'], sharp: ['6px', '6px', '4px', '4px'] } as Record<string, [string, string, string, string]>;
/**
 * Huruf judul dan cara menulisnya. Hurufnya dibawa sendiri dari packages/ui/huruf, jadi sama di HP dan laptop mana pun. Browser cuma mengunduh yang dipakai.
 * Isinya tetap huruf yang gampang dibaca, yang berkarakter cuma judulnya.
 */
const JAKARTA = 'var(--huruf-jakarta), "Plus Jakarta Sans", system-ui, sans-serif';
const RAPI = 'var(--huruf-rapi), Onest, system-ui, sans-serif';
const HURUF = {
  friendly: { judul: JAKARTA, isi: JAKARTA, tebal: '800', rapat: '-0.045em', besar: 'none', skala: '1', baris: '1.02' },
  neat: { judul: RAPI, isi: RAPI, tebal: '700', rapat: '-0.04em', besar: 'none', skala: '1', baris: '1.04' },
  classic: { judul: 'var(--huruf-klasik), Fraunces, Georgia, serif', isi: JAKARTA, tebal: '600', rapat: '-0.035em', besar: 'none', skala: '1.02', baris: '1.02' },
  tall: { judul: 'var(--huruf-berani), "Bricolage Grotesque", system-ui, sans-serif', isi: JAKARTA, tebal: '800', rapat: '-0.04em', besar: 'none', skala: '1.04', baris: '0.98' },
  mono: { judul: 'var(--huruf-karya), "Funnel Display", system-ui, sans-serif', isi: JAKARTA, tebal: '700', rapat: '-0.035em', besar: 'none', skala: '1.04', baris: '1.02' },
} as Record<string, { judul: string; isi: string; tebal: string; rapat: string; besar: string; skala: string; baris: string }>;

const muda = (w: string) => tulisanDi(w) === '#14261f';
/** Alas dan kartu sebuah bagian. Semuanya diturunkan dari empat warna pilihan pemiliknya, jadi warna apa pun tetap serasi. */
function alas(t: TemaToko, nada: string): [latar: string, kartu: string] {
  /* Toko berlatar gelap: bagiannya abu gelap yang netral, bukan warna utama yang ditumpuk hitam. */
  if (!muda(t.background)) {
    if (nada === 'soft') return [t.card, campur(t.card, '#ffffff', 0.08)];
    if (nada === 'dark') return [campur(t.card, '#ffffff', 0.04), campur(t.card, '#ffffff', 0.12)];
  }
  switch (nada) {
    case 'soft': { const x = campur(t.primary, t.background, 0.89); return [x, kontras(x, t.card) > 1.06 ? t.card : campur(t.background, '#ffffff', 0.6)]; }
    case 'primary': return [t.primary, muda(t.primary) ? campur(t.primary, '#ffffff', 0.72) : campur(t.primary, tulisanDi(t.primary), 0.13)];
    /* Warna yang terang memakai kartu nyaris putih, supaya nggak keruh. */
    case 'accent': return [t.accent, muda(t.accent) ? campur(t.accent, '#ffffff', 0.72) : campur(t.accent, '#ffffff', 0.1)];
    case 'dark': { const x = campur(t.primary, '#0d0f0e', kontras(t.primary, '#ffffff') > 9 ? 0.55 : 0.8); return [x, campur(x, '#ffffff', 0.09)]; }
    default: return [t.background, t.card];
  }
}
/** Tombol utama harus menonjol di alasnya: warna utama dulu, lalu aksen, dan kalau dua-duanya tenggelam pakai warna tulisannya. */
const tombolDi = (t: TemaToko, latar: string) => [t.primary, t.accent].find((x) => kontras(x, latar) >= 3) ?? tulisanDi(latar);

/** Warna satu bagian. Isinya memakai nama yang sama di nada mana pun, jadi modulnya nggak perlu tahu lagi ada di alas apa. */
export function gayaNada(t: TemaToko, nada = 'plain'): Record<string, string> {
  const [latar, kartu] = alas(t, nada), utama = tombolDi(t, latar), [diLatar, diKartu] = [tulisanDi(latar), tulisanDi(kartu)];
  const [dasar, lawan] = nada === 'accent' ? [t.accent, t.primary] : [t.primary, t.accent], terangnya = ['accent', 'primary'].includes(nada) && muda(dasar);
  /* Di latar gelap alas fotonya malah terang, jadi barangnya menonjol dan tulisannya tetap terbaca. */
  const malam = !muda(latar) && !muda(t.background);
  const [lembut, kejut] = malam ? [campur('#ffffff', t.primary, 0.08), muda(t.accent) ? t.accent : campur(t.accent, '#ffffff', 0.6)] : terangnya ? [campur(lawan, '#ffffff', muda(lawan) ? 0.6 : 0.84), campur(dasar, kartu, 0.45)] : [campur(utama, latar, 0.86), campur(t.accent, latar, nada === 'plain' ? 0.35 : 0.7)];
  return {
    '--tk-latar': latar, '--tk-di-latar': diLatar, '--tk-redup': terbaca(campur(diLatar, latar, 0.3), latar), '--tk-kartu': kartu, '--tk-di-kartu': diKartu, '--tk-redup-kartu': terbaca(campur(diKartu, kartu, 0.3), kartu),
    '--tk-utama': utama, '--tk-di-utama': tulisanDi(utama), '--tk-aksen': terbaca(utama, latar), '--tk-aksen-kartu': terbaca(utama, kartu),
    '--tk-lembut': lembut, '--tk-di-lembut': tulisanDi(lembut), '--tk-kejut': kejut, '--tk-di-kejut': tulisanDi(kejut), '--tk-tepi': campur(latar, diLatar, 0.16),
  };
}
/** Semua warna dan ukuran toko, dipasang sekali di pembungkusnya. Pilihan yang belum dikenal memakai bawaannya. */
export function gayaToko(t: TemaToko): Record<string, string> {
  const [sudut, tombol, kecil, isi] = SUDUT[t.shape] ?? SUDUT.soft!, f = HURUF[t.font] ?? HURUF.friendly!, rapat = t.density === 'compact';
  return {
    /* Kepala yang mengambang harus kelihatan bedanya dari halaman gelap di belakangnya. */
    ...gayaNada(t), '--tk-kepala': muda(t.background) ? t.background : campur(t.card, '#ffffff', 0.1), '--tk-sudut': sudut, '--tk-sudut-tombol': tombol, '--tk-sudut-kecil': kecil, '--tk-sudut-isi': isi,
    '--tk-huruf': f.isi, '--tk-huruf-judul': f.judul, '--tk-tebal': f.tebal, '--tk-rapat': f.rapat, '--tk-besar': f.besar, '--tk-skala': f.skala, '--tk-baris': f.baris,
    '--tk-jarak': rapat ? 'clamp(2.5rem, 4.6cqw, 4.25rem)' : 'clamp(3.5rem, 6.6cqw, 6.5rem)', '--tk-sela': rapat ? 'clamp(8px, 1cqw, 14px)' : 'clamp(10px, 1.5cqw, 22px)', /* Isinya paling lebar 78rem, sisanya jadi pinggir. */ '--tk-tepi-layar': 'max(clamp(16px, 4.5cqw, 72px), calc((min(100cqw, 100rem) - 78rem) / 2))', '--tk-dalam': rapat ? 'clamp(2rem, 4.4cqw, 4rem)' : 'clamp(2.75rem, 5.6cqw, 5.25rem)',
  };
}

/* Isi halaman */
export const kelompokToko = (barang: BarangTampil[]) => [...new Set(barang.map((b) => b.category).filter(Boolean))];
export const adaBarang = (b: BarangTampil) => b.units.some((u) => u.available);
/** Harga yang ditulis di kartu. Kalau satuannya lebih dari satu, yang paling murah. */
export const hargaTampil = (b: BarangTampil) => ({ harga: Math.min(...b.units.map((u) => Number(u.price))), mulai: new Set(b.units.map((u) => u.price)).size > 1 });
/** Barang pilihan: yang dipilih di modulnya, atau semua yang ditandai kalau belum dipilih. */
export const pilihanToko = (h: HalamanToko, b: BlokToko) => (b.products.length ? b.products.flatMap((id) => h.items.find((x) => x.id === id) ?? []) : h.items.filter((x) => x.featured));
/** Foto pembuka. Yang belum diisi meminjam foto barangnya, jadi toko baru langsung kelihatan jadi. */
export const fotoPembuka = (h: HalamanToko, b: BlokToko, banyak: number): string[] => (b.images.length ? b.images : [...new Set([...h.items.filter((x) => x.featured), ...h.items].flatMap((x) => x.images.slice(0, 1)))]).slice(0, banyak);
/** Tautan barang didahulukan, sisanya ikut toko. */
export const tautanBarang = (h: HalamanToko, b?: BarangTampil): TautanToko[] => [...(b?.links ?? []), ...h.content.links.filter((l) => !b?.links.some((x) => x.kind === l.kind))];
/** Petunjuk di susunan awal. Selama belum diganti, bagiannya nggak ditampilkan ke pembeli. */
export const CERITA_CONTOH = 'Tulis cerita singkat usahamu di sini.';
/** Kabar di halaman penjual waktu fitur tambahannya udah habis. Halamannya sendiri tetap tampil. */
export const habisToko = (t: Pick<TokoKu, 'addon' | 'addon_ended'>) => (!t.addon && t.addon_ended ? `Fitur Toko online-mu habis ${formatPanjang(t.addon_ended)}. Halamannya tetap tampil, tapi pembeli nggak bisa pesan atau chat dari sana.` : null);
export const ketBuka = (t: Pick<TokoKu, 'addon' | 'open'>) => (!t.open ? 'Lagi tutup. Halamannya tetap bisa dilihat.' : t.addon ? 'Tokomu lagi buka.' : 'Halamannya tampil, tapi pembeli belum bisa pesan di sana.');
/** Modul yang belum ada isinya nggak ditampilkan ke pembeli, jadi nggak ada kotak kosong. */
export function blokBerisi(h: HalamanToko, b: BlokToko): boolean {
  switch (b.kind) {
    case 'banner': return !!(b.title || b.text || b.images.length);
    case 'categories': return kelompokToko(h.items).length > 1;
    case 'products': return h.items.length > 0;
    case 'featured': return pilihanToko(h, b).length > 0;
    case 'gallery': return b.images.length > 0;
    case 'story': return !!((b.text && b.text !== CERITA_CONTOH) || b.images.length);
    case 'notice': return !!(b.text || b.images.length);
    case 'reasons': case 'faq': case 'steps': return b.items.length > 0;
    case 'info': return !!(h.content.hours || h.content.address);
    case 'links': return h.content.links.length > 0;
    case 'cta': return !!(b.title || b.text) && !!b.button && (['products'].includes(b.button_to) ? h.items.length > 0 : b.button_to === 'chat' ? h.chat : h.content.links.some((l) => l.kind === b.button_to));
    default: return false;
  }
}
export type BarisKeranjang = { product_id: string; unit_id: string; quantity: number; note: string };
const uang = (n: number) => `Rp${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`;
export type SebutBaris = { nama: string; jumlah: number; harga: number; catatan: string };
/** Pesan WA buat toko yang pesanannya nggak dicatat di sini. Totalnya perkiraan, karena yang menentukan tokonya. */
export function pesanWaToko(h: HalamanToko, baris: SebutBaris[]): string {
  const total = baris.reduce((n, b) => n + b.harga * b.jumlah, 0);
  return [`Halo ${h.content.title}, aku mau pesan:`, ...baris.map((b) => `- ${b.nama}, ${b.jumlah} x ${uang(b.harga)}${b.catatan ? ` (${b.catatan})` : ''}`), '', `Kira-kira ${uang(total)}, belum sama ongkir.`].join('\n');
}
/** Alamat yang dibuka satu tombol. WA dibuka dengan pesan yang tinggal dikirim. */
export const bukaTautan = (l: TautanToko, pesan: string) => (l.kind === 'whatsapp' ? tautanWa(l.value, pesan) : l.value);
export const CARA_TERIMA: Record<string, string> = { pickup: 'Ambil sendiri', courier: 'Diantar kurir toko', parcel: 'Dikirim lewat ekspedisi' };
/* Kata-kata layar pengaturannya, dipakai dashboard dan aplikasi HP. */
/** Usul alamat dari nama toko. */
export const usulAlamat = (nama: string) => nama.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
export const STATUS_TOKO = { unmade: ['biasa', 'Belum dibuat'], draft: ['biasa', 'Belum terbit'], waiting: ['tunggu', 'Lagi dicek tim'], live: ['aman', 'Udah tayang'], blocked: ['penting', 'Ditutup tim'] } as const;
export const STATUS_PESANAN_TOKO = { pending: ['tunggu', 'Nunggu dijawab'], accepted: ['aman', 'Diterima'], rejected: ['penting', 'Ditolak'], cancelled: ['biasa', 'Dibatalin'], expired: ['biasa', 'Kelewat waktunya'] } as const;
export const KURIR_TOKO = { asking: 'Lagi panggil kurir', booked: 'Kurirnya udah dipesan', picked: 'Udah diambil kurir', moving: 'Lagi di jalan', done: 'Udah sampai', trouble: 'Ada kendala di kurir', failed: 'Kurirnya batal' } as const;
/** Isian mana yang ada di tab Info toko. Sisanya di tab Tampilan. */
export const DI_INFO_TOKO = /^(title|tagline|hours|address|ready_hours|links|areas|receive|deposit|slug|logo)/;
/** Kenapa satu bagian belum tampil. */
export const KURANG_BLOK: Record<string, string> = { categories: 'Bagian ini tampil kalau barangmu ada di lebih dari satu kelompok.', story: 'Bagian ini tampil sesudah kamu tulis ceritamu sendiri.', products: 'Bagian ini tampil sesudah ada barang yang ditampilkan.', info: 'Isi dulu jam buka atau alamatnya di tab Info toko.', links: 'Isi dulu tempat jualanmu di tab Info toko.', featured: 'Pilih barangnya di bawah, atau tandai sebagai pilihan di tab Barang.' };
export const WARNA_TOKO = [['primary', 'Utama', 'Tombol dan tanda'], ['accent', 'Aksen', 'Panel dan kejutan'], ['background', 'Latar', 'Seluruh halaman'], ['card', 'Kartu', 'Alas isian']] as const;
export const BENTUK_TOKO = [['shape', 'Sudut'], ['font', 'Huruf judul'], ['density', 'Jarak'], ['header', 'Kepala toko'], ['product_card', 'Kartu barang']] as const;
/** Yang bisa dibuka sebuah tombol di toko ini. */
export const tujuanTombol = (isi: IsiToko, addon: boolean) => ['products', ...(addon && isi.chat ? ['chat'] : []), ...isi.links.filter((l) => l.value.trim() && tujuanToko(l.kind)).map((l) => l.kind)];
export const barisPesananToko = (p: Pick<PesananToko, 'lines'>) => p.lines.map((l) => `${l.quantity} ${l.name}`).join(', ');
export const terimaPesananToko = (p: Pick<PesananToko, 'receive' | 'area'>) => `${CARA_TERIMA[p.receive] ?? p.receive}${p.area ? `, ${p.area}` : ''}`;
/** Pesanan yang udah diterima tapi nunggu keputusan orang: tandanya, lalu penjelasannya. */
export const CEK_TOKO: Record<PerluCekToko, [tanda: string, isi: string]> = {
  cancel: ['Minta batal', 'Pembelinya minta batal. Barangnya baru bisa disiapin sesudah kamu jawab.'],
  trouble: ['Ada masalah', 'Pembelinya bilang ada masalah. Pesanannya nggak bakal selesai sendiri sebelum ini beres.'],
  arrived: ['Belum dibayar', 'Barangnya udah sampai, tapi uangnya belum dicatat.'],
  unpaid: ['Belum dibayar', 'Udah lewat sehari sejak kamu terima, dan belum ada uang masuk.'],
  waiting: ['Belum diambil', 'Udah lebih dari 3 hari siap diambil.'],
};
/** Pesan WA yang tinggal dikirim, menurut apa yang lagi ditunggu. */
export const pesanWaCek = (p: Pick<PesananToko, 'name' | 'number' | 'total' | 'received' | 'need'>, toko: string) => {
  const sisa = uang(Math.max(Number(p.total) - Number(p.received), 0)), halo = `Halo ${p.name ?? ''}, soal pesanan ${p.number} di ${toko}.`;
  return ({ unpaid: `${halo} Pembayarannya masih ${sisa}. Jadi diambil, kan? Kabari aku ya.`, arrived: `${halo} Barangnya udah sampai ya? Pembayarannya masih ${sisa}.`, waiting: `${halo} Barangnya udah siap dan nunggu kamu ambil.` } as Record<string, string>)[p.need ?? ''] ?? halo;
};
/** Catatan nomor ini, cuma dari toko ini sendiri. */
export const tandaPembeli = (p: Pick<PesananToko, 'earlier' | 'dropped' | 'blocked'>) => [...(p.blocked ? ['Nomornya kamu blokir'] : []), ...(p.earlier === 0 ? ['Baru pertama pesan'] : []), ...(p.dropped ? [`Pernah batal ${p.dropped} kali`] : [])];
/** Yang cukup diingatkan lewat WA. */
export const tinggalIngatkan = (n?: PerluCekToko) => n === 'unpaid' || n === 'arrived' || n === 'waiting';
export const BALIKIN_LEWAT = [{ nilai: 'transfer', teks: 'Transfer' }, { nilai: 'cash', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }] as const;
export const KET_BLOKIR = 'Nomor ini nggak bisa pesan lagi di tokomu. Orangnya tetap bisa pakai nomor lain, dan toko lain nggak ikut memblokir.';
export const KET_UANG_MUKA = 'Pembeli lihat jumlahnya sebelum pesan. Barangnya baru bisa disiapin sesudah uang mukanya kamu catat.';
export const JAWAB_TOKO = 'Pembelinya baca ini di HP-nya.';
