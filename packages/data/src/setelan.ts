/**
 * Memasang yang diubah tim dari admin ke katalog, paket, dan tulisan bawaan. Yang dikirim server cuma bedanya (GET /v1/config).
 * Ini cuma buat tampilan. Harga, jatah, dan aturannya tetap dihitung ulang server.
 */
import { ALAT, SET_ALAT } from './alat';
import { ALAMAT, PENGATURAN } from './pengaturan';
import { pasangPeta, peta } from './peta';
import type { components } from './server.gen';
import { sembunyikanJenis } from './sembunyi';
import { pasangTanya, pasangTulisan } from './tulisan';

/** `posters` ditulis di sini sampai server.gen.ts dibuat ulang dari contracts/openapi.yaml. Server lama belum mengirimnya. */
export type Setelan = components['schemas']['PublicConfig'] & { posters?: { id: string; image: string; alt: string; place: 'site' | 'dashboard' | 'both'; link: string }[] };
type Baris = Record<string, unknown> & { id: string; hapus?: boolean };
type Kunci = { kunci: string };
type Bebas<T> = T extends object ? { -readonly [K in keyof T]: Bebas<T[K]> } : T extends number ? number : T extends string ? string : T extends boolean ? boolean : T;

const ASLI = structuredClone({ peta: { modul: peta.modul, pola: peta.pola, kategori: peta.kategori, tambahan: peta.tambahan, modul_pilihan: peta.modul_pilihan }, atur: PENGATURAN, alat: ALAT, set: SET_ALAT });
/** Yang sudah ada diganti isinya, yang baru ditaruh di belakang, yang dihapus dicabut. */
function gabung<T extends Kunci>(asal: T[], ubah: Baris[] | undefined): T[] {
  const jadi = new Map(structuredClone(asal).map((x) => [x.kunci, x]));
  for (const { id, hapus, ...isi } of ubah ?? []) {
    if (hapus) jadi.delete(id);
    else jadi.set(id, { ...jadi.get(id), ...isi, kunci: id } as unknown as T);
  }
  return [...jadi.values()];
}
let terakhir: Setelan | null = null;
export const setelanKini = () => terakhir;
export const isiSetelan = (id: string) => terakhir?.settings[id] ?? null;

export function pasangSetelan(s: Setelan | null): void {
  if (!s || s === terakhir) return;
  terakhir = s;
  const c = s.changes as Record<string, Baris[] | undefined>;

  /* Fitur yang dimatikan tim hilang dari semua daftar, tapi namanya tetap dikenal buat catatan lama. */
  const mati = new Set((c.modul ?? []).filter((m) => m.nyala === false || m.hapus).map((m) => m.id));
  const hidup = (m: string[]) => m.filter((k) => !mati.has(k));
  const kategori = gabung(ASLI.peta.kategori, c.kategori);
  const jenis = gabung(ASLI.peta.kategori.flatMap((k) => k.subkategori.map((j) => ({ ...j, kategori: k.kunci }))), c.jenis);
  const pola = gabung(ASLI.peta.pola, c.pola);
  const tambahan = gabung(ASLI.peta.tambahan, (c.tambahan ?? []).map(({ butuh, ...x }) => ({ ...x, ...(butuh ? { syarat: butuh } : {}) }) as Baris)).map((t) => { const a = s.addons.find((x) => x.id === t.kunci); return a ? { ...t, nama: a.name, harga: a.price, dibuka: a.on_sale } : t; });
  pasangPeta({
    modul: gabung(ASLI.peta.modul, (c.modul ?? []).filter((m) => !m.hapus)), modul_pilihan: hidup(ASLI.peta.modul_pilihan as string[]) as typeof peta.modul_pilihan, tambahan,
    pola: pola.map((p) => ({ ...p, modul: hidup(p.modul), menu_utama: p.menu_utama.filter((m) => !mati.has(m.modul)), tanya: p.tanya.filter((t) => !mati.has(t.modul)) })),
    kategori: kategori.map((k) => ({ kunci: k.kunci, nama: k.nama, keterangan: k.keterangan, subkategori: jenis.filter((j) => j.kategori === k.kunci).map(({ kategori: _k, ...j }) => ({ ...j, modul_tambahan: hidup(j.modul_tambahan), modul_opsional: hidup(j.modul_opsional) })) })),
  });
  sembunyikanJenis((c.kategori ?? []).filter((x) => x.tampil === false).map((x) => x.id), (c.jenis ?? []).filter((x) => x.tampil === false).map((x) => x.id));

  const p = PENGATURAN as unknown as Bebas<typeof PENGATURAN>;
  const angka = (id: string, awal: number) => { const n = Number(s.settings[id]); return Number.isFinite(n) && s.settings[id] ? n : awal; };
  p.trialHari = angka('trial_hari', ASLI.atur.trialHari);
  p.tenggangHari = angka('tenggang_hari', ASLI.atur.tenggangHari);
  p.khusus.dari = angka('khusus_dari', ASLI.atur.khusus.dari);
  Object.assign(p.khusus, { tawarHari: angka('khusus_tawar_hari', ASLI.atur.khusus.tawarHari), cobaHari: angka('khusus_coba_hari', ASLI.atur.khusus.cobaHari), minBulan: angka('khusus_min_bulan', ASLI.atur.khusus.minBulan) });
  p.balik = { hari: angka('balik_hari', ASLI.atur.balik.hari), cekHari: angka('balik_cek_hari', ASLI.atur.balik.cekHari) };
  p.saldo = { nyala: s.settings.saldo_nyala === 'ya', cairMin: angka('saldo_cair_min', ASLI.atur.saldo.cairMin), rekeningJam: angka('saldo_rekening_jam', ASLI.atur.saldo.rekeningJam) };
  p.alat = { laporHari: angka('alat_lapor_hari', ASLI.atur.alat.laporHari), sampaiHari: angka('alat_sampai_hari', ASLI.atur.alat.sampaiHari), garansiHari: angka('alat_garansi_hari', ASLI.atur.alat.garansiHari) };
  p.syaratVersi = s.settings.syarat_versi || ASLI.atur.syaratVersi;
  /* Paket yang ditambah tim ikut muncul. Urut dari yang paling murah, karena tiap paket dapat semua isi paket di bawahnya. */
  if (s.plans.length) p.paket.splice(0, p.paket.length, ...s.plans.map((a) => ({ kunci: a.id, nama: a.name, cabang: a.outlets, karyawan: a.staff, isi: `${a.outlets} cabang, sampai ${a.staff} karyawan`, harga: { 1: Number(a.price_1), 6: Number(a.price_6), 12: Number(a.price_12) }, dijual: a.on_sale })).toSorted((a, b) => a.harga[1] - b.harga[1]));
  /* Di layar fitur menunjuk nama paketnya, di server kuncinya. Yang kosong berarti ada di semua paket. */
  const namaPaket = (kunci: string) => p.paket.find((x) => x.kunci === kunci)?.nama ?? '';
  p.fiturPaket = gabung(ASLI.atur.fiturPaket.map((f) => ({ ...f, paket: ASLI.atur.paket.find((x) => x.nama === f.paket)!.kunci as string })), c.fitur_paket)
    .filter((f) => f.paket && !mati.has(f.kunci)).map((f) => ({ ...f, paket: namaPaket(f.paket) })) as unknown as typeof p.fiturPaket;

  ALAT.splice(0, ALAT.length, ...gabung(ASLI.alat, c.perangkat));
  SET_ALAT.splice(0, SET_ALAT.length, ...gabung(ASLI.set, c.set));
  pasangTulisan(c.tulisan ?? []);
  pasangTanya(c.tanya ?? []);
}

/** Poster yang lagi tampil di satu tempat. Yang mati dan yang belum waktunya nggak pernah dikirim server. */
export const posterDi = (s: Setelan | null, tempat: 'site' | 'dashboard') => (s?.posters ?? []).filter((p) => p.place === 'both' || p.place === tempat)
  .map((p) => ({ id: p.id, gambar: `${ALAMAT.api}/v1/article-images/${encodeURIComponent(p.image)}`, teks: p.alt, tautan: p.link.startsWith('https://') ? p.link : '' }));

let ambilan: { waktu: number; isi: Setelan | null } | null = null;
/** Dipanggil di server Next. Kalau server datanya lagi mati, yang terakhir dipakai, dan kalau belum pernah ada, bawaannya. */
export async function siapkanSetelan(): Promise<Setelan | null> {
  if (ambilan && Date.now() - ambilan.waktu < 15000) return ambilan.isi;
  let isi = ambilan?.isi ?? null;
  /* Waktu servernya baru dinyalakan bareng, server datanya bisa telat beberapa detik. Ditunggu sebentar, supaya bawaannya nggak keburu tersimpan jadi halaman. */
  const batas = !ambilan && process.env.ALAMAT_API_DALAM ? Date.now() + 5000 : 0;
  for (;;) {
    try {
      const r = await fetch(`${process.env.ALAMAT_API_DALAM ?? ALAMAT.api}/v1/config`, { signal: AbortSignal.timeout(3000), next: { revalidate: 30 } } as RequestInit);
      if (r.ok) isi = (await r.json()) as Setelan;
    } catch { /* Dicoba lagi sebentar lagi. */ }
    if (isi || Date.now() >= batas) break;
    await new Promise((lanjut) => { setTimeout(lanjut, 500); });
  }
  ambilan = { waktu: Date.now(), isi };
  pasangSetelan(isi);
  return isi;
}
