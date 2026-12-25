/**
 * AI tiruan untuk pendaftaran: mencocokkan kata, lalu bertanya balik seperlunya.
 * Bentuk jawabannya sama dengan server nanti, jadi halamannya tidak perlu diubah.
 */
import { idBaru } from './hitung';
import { cariPola, cariSub, modulAktif, semuaSub } from './peta';
import type { GiliranCerita, IsianUsaha, JawabanAi } from './tipe';

const MAKS_TANYA = 3;
const KOSONG: IsianUsaha = { nama_usaha: null, subkategori: null, modul_tambahan: [], kota: null, jumlah_cabang: null, jumlah_karyawan: null };
const KOTA = ['Jakarta', 'Bandung', 'Surabaya', 'Medan', 'Pekanbaru', 'Padang', 'Palembang', 'Semarang', 'Yogyakarta', 'Jogja', 'Solo', 'Malang', 'Denpasar', 'Makassar', 'Manado', 'Balikpapan', 'Samarinda', 'Banjarmasin', 'Pontianak', 'Batam', 'Bogor', 'Depok', 'Bekasi', 'Tangerang', 'Cirebon', 'Jambi', 'Bengkulu', 'Mataram', 'Kupang', 'Ambon', 'Jayapura', 'Banda Aceh'];
const BILANGAN: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10 };
/* Kata sehari-hari yang belum tentu tertulis di peta. */
const SEHARI: Record<string, string[]> = {
  kelontong: ['jual sembako', 'kopi'], kafe: ['kopi'], laundry: ['laundry kiloan', 'cuci baju'], moto: ['bengkel', 'oli'], car: ['bengkel'], event: ['nyewain tenda'], garment: ['seragam sekolah'], restoran: ['ayam geprek'],
};
const TERLARANG = /pinjam(an)? (uang|online)|pinjol|\bjudi\b|togel|narkoba|\bsenjata\b/;
const JENIS_AWAL = [
  { teks: 'Jual barang', cari: 'kelontong' }, { teks: 'Jual makanan atau minuman', cari: 'restoran' }, { teks: 'Terima jasa', cari: 'jasa' },
];

type Catatan = { teks: string; tanya: number; isian: IsianUsaha; kandidat: string[]; ditanya: string[]; tunggu: { jenis: 'awal' | 'usaha' | 'modul'; kunci: string[] } | null };
const catatan = new Map<string, Catatan>();

const rapikan = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
/** Pembelinya bukan usahanya: "dititip ke warung" belum tentu punya warung. */
const tanpaPembeli = (teks: string) => teks.replace(/ (?:ke|buat|untuk) (?:warung|toko|pabrik|resto|restoran|kafe|hotel)(?= )/g, '');
const ada = (teks: string, kata: string) => teks.includes(` ${rapikan(kata).trim()} `);

function nilaiCocok(teks: string) {
  return semuaSub.map((s) => {
    const kata = new Set([...s.kata_kunci, ...(SEHARI[s.kunci] ?? []), s.nama].map((k) => rapikan(k).trim()));
    let nilai = 0;
    for (const k of kata) if (ada(teks, k)) nilai += 2 + 2 * k.split(' ').length;
    /* Yang disebut duluan biasanya usaha utamanya. */
    const awal = Math.min(...[...kata].map((k) => teks.indexOf(` ${k} `)).filter((i) => i >= 0));
    if (Number.isFinite(awal)) nilai += 3 * (1 - awal / teks.length);
    for (const k of rapikan(s.nama).trim().split(' ')) if (k.length > 3 && !['dan', 'jasa', 'toko', 'jual'].includes(k) && ada(teks, k)) nilai += 1;
    return { kunci: s.kunci, nilai };
  }).filter((x) => x.nilai > 0).sort((a, b) => b.nilai - a.nilai);
}
/** "Cabang satu, karyawan dua" berarti angkanya milik kata sebelumnya, bukan sesudahnya. */
function hitungan(teks: string, benda: string) {
  const m = new RegExp(`(?<!cabang|cabangnya|outlet|gerai|karyawan|karyawannya|pegawai) (\\d{1,3}|${Object.keys(BILANGAN).join('|')}) (orang )?(${benda}) `).exec(teks) ?? new RegExp(` (${benda})(?:nya)? (?:ada |cuma |udah )?(\\d{1,3}|${Object.keys(BILANGAN).join('|')})(?: orang)? `).exec(teks);
  if (!m) return null;
  const n = m.slice(1).map((x) => BILANGAN[x ?? ''] ?? Number(x)).find((x) => Number.isInteger(x) && x > 0);
  return n ?? null;
}
function bacaFakta(asli: string, isian: IsianUsaha): IsianUsaha {
  const teks = rapikan(asli);
  const nama = /(?:nama(?:nya| usahaku| tokoku| usahanya| tokonya)?|namain|brand(?:nya)?)\s+["“]?([^,.;"”\n]{2,40})/i.exec(asli)?.[1]?.replace(/^(usaha|tokonya|toko saya|itu|adalah)\s+/i, '').split(/\s+(?:di|ada|dan|punya|cabang(?:nya)?|karyawan(?:nya)?|jual(?:an)?|yang)\s/i)[0]?.trim();
  const kota = KOTA.find((k) => ada(teks, k));
  return {
    ...isian,
    nama_usaha: isian.nama_usaha ?? nama ?? null,
    kota: isian.kota ?? kota ?? null,
    jumlah_cabang: isian.jumlah_cabang ?? hitungan(teks, 'cabang|outlet|gerai|toko'),
    jumlah_karyawan: isian.jumlah_karyawan ?? hitungan(teks, 'karyawan|pegawai|kasir|barista|tukang|mekanik|orang'),
  };
}
/* Fitur yang sudah disebut dalam cerita tidak perlu ditanyakan lagi. */
const SEBUT: Record<string, RegExp> = {
  timbang: / timbang| kiloan | per kilo /, satuan: / dus | karton | renceng | eceran /, harga_bertingkat: / grosir /, varian: / ukuran | varian /, kedaluwarsa: / kedaluwarsa | expired /, bayar_nanti: / utang | ngutang | hutang | bon | kasbon | tempo /,
  kirim: / antar | kirim | jemput | delivery /, meja: / meja /, resep: / resep | takaran /, uang_muka: / dp | uang muka /, petugas: / pilih (pegawai|terapis|tukang) /, ruangan: / ruangan | ruang | kamar /, antrean: / antre | antri | antrean /, jadwal: / grooming | booking /,
  kasir: / jual oli | sparepart | suku cadang /, garansi: / garansi /, jaminan: / jaminan | deposit | ktp /, tarif_jam: / per jam /, kirim_sebagian: / kirim sebagian /, penawaran: / penawaran /, termin: / termin | bertahap /, revisi: / revisi /, tujuan: / nomor tujuan /,
};

export function jawabCerita({ sesi, pesan, isian }: GiliranCerita): JawabanAi {
  const id = sesi ?? idBaru();
  const c = catatan.get(id) ?? { teks: ' ', tanya: 0, isian: { ...KOSONG, ...isian }, kandidat: [], ditanya: [], tunggu: null };
  catatan.set(id, c);
  const teks = rapikan(pesan);
  const tunggu = c.tunggu;
  c.tunggu = null;

  if (tunggu?.jenis === 'modul') {
    if (/ ya | iya | ada | bisa | sering | perlu /.test(teks) && !/ nggak | tidak | belum | lewati /.test(teks)) c.isian.modul_tambahan = [...new Set([...c.isian.modul_tambahan, tunggu.kunci[0]!])];
  } else if (tunggu?.jenis === 'usaha' && tunggu.kunci.some((k) => ada(teks, cariSub(k)!.nama))) {
    c.isian.subkategori = tunggu.kunci.find((k) => ada(teks, cariSub(k)!.nama))!;
  } else {
    c.teks += teks;
    c.isian = bacaFakta(pesan, c.isian);
  }
  if (TERLARANG.test(c.teks)) return { status: 'tidak_cocok', sesi: id, isian: c.isian, kandidat: [] };

  const tanya = (soal: string, pilihan: string[], jenis: 'awal' | 'usaha' | 'modul', kunci: string[]): JawabanAi => {
    c.tanya += 1;
    c.tunggu = { jenis, kunci };
    return { status: 'tanya', sesi: id, pertanyaan: { teks: soal, pilihan }, isian: { ...c.isian }, kandidat: c.kandidat };
  };

  if (!c.isian.subkategori) {
    const cocok = nilaiCocok(tanpaPembeli(c.teks));
    c.kandidat = cocok.slice(0, 4).map((x) => x.kunci);
    const [satu, dua] = cocok;
    if (!satu) {
      if (c.tanya === 0) return tanya('Usahamu lebih banyak ngapain?', JENIS_AWAL.map((j) => j.teks), 'awal', []);
      if (c.tanya < MAKS_TANYA) {
        const jenis = JENIS_AWAL.find((j) => ada(c.teks, j.teks));
        if (jenis && c.tanya === 1) return tanya(jenis.cari === 'jasa' ? 'Jasa apa yang paling sering kamu kerjain?' : 'Apa yang paling sering dibeli orang?', [], 'awal', []);
      }
      return { status: 'tidak_cocok', sesi: id, isian: c.isian, kandidat: [] };
    }
    if (dua && satu.nilai - dua.nilai < 2 && c.tanya < MAKS_TANYA && tunggu?.jenis !== 'usaha') {
      const mirip = cocok.filter((x) => satu.nilai - x.nilai < 2).slice(0, 3).map((x) => x.kunci);
      return tanya('Yang paling mirip usahamu yang mana?', mirip.map((k) => cariSub(k)!.nama), 'usaha', mirip);
    }
    c.isian.subkategori = satu.kunci;
  }

  const sub = cariSub(c.isian.subkategori)!;
  const aktif = modulAktif(sub, c.isian.modul_tambahan);
  for (const k of sub.modul_opsional) {
    if (!c.ditanya.includes(k) && !aktif.includes(k) && SEBUT[k]?.test(c.teks)) { c.isian.modul_tambahan = [...c.isian.modul_tambahan, k]; c.ditanya.push(k); }
  }
  const sisa = cariPola(sub.pola).tanya.find((t) => sub.modul_opsional.includes(t.modul) && !c.ditanya.includes(t.modul) && !modulAktif(sub, c.isian.modul_tambahan).includes(t.modul));
  if (sisa && c.tanya < MAKS_TANYA) {
    c.ditanya.push(sisa.modul);
    return tanya(sisa.teks, ['Ya', 'Nggak'], 'modul', [sisa.modul]);
  }
  catatan.delete(id);
  return { status: 'cukup', sesi: id, isian: { ...c.isian, jumlah_cabang: c.isian.jumlah_cabang ?? 1 }, kandidat: c.kandidat };
}
