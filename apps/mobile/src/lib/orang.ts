import { useSyncExternalStore } from 'react';
import * as Acak from 'expo-crypto';
import type { Hasil } from '@bantu/data/tipe';
import { gudang } from './gudang';
import { lepasTempat } from './layanan';
import { contoh, hp, inti, KODE_CONTOH } from './sumber';

/** Orang yang pernah masuk di HP ini. `ini` yang lagi dipakai. */
export type Orang = { id: string; user: string; nama: string; ket: string; ini: boolean; pin: boolean };
const gagal = (pesan: string, kode = 'gagal'): Hasil<never> => ({ ok: false, galat: { kode, pesan, isian: {}, request_id: '' } });
const beres: Hasil<null> = { ok: true, data: null };

let potret: { dari: unknown; isi: Orang[] } = { dari: null, isi: [] };
/** Daftarnya cuma dibuat ulang kalau memang berubah, supaya layar nggak digambar terus. */
function daftar(): Orang[] {
  if (hp) {
    const k = hp.keadaan();
    if (potret.dari !== k) potret = { dari: k, isi: k.akun.filter((x) => x.user).map((x) => ({ id: x.id, user: x.user, nama: x.nama, ket: x.usaha, ini: x.id === k.aktif?.id, pin: x.pin })) };
    return potret.isi;
  }
  return potret.isi;
}
export const useOrang = () => useSyncExternalStore(hp ? hp.pantau : () => () => undefined, daftar, daftar);
/** Di data contoh, orangnya diganti lewat peran. */
export const orangContoh = (peran: string, nama: string): Orang[] => contoh?.daftarPeran().map((p) => ({ id: p.id, user: p.id, nama: p.id === peran ? nama : p.nama, ket: p.nama, ini: p.id === peran, pin: true })) ?? [];

/* PIN. Yang memutuskan ganti orang selalu server. Salinannya di sini cuma buat membuka kunci layar sendiri waktu internetnya mati. */
const LACI = (id: string) => `bantu.pin.${id}`;
const sidik = (garam: string, pin: string) => Acak.digestStringAsync(Acak.CryptoDigestAlgorithm.SHA256, `${garam}|${pin}`);
async function simpanPin(id: string, pin: string) { const garam = Acak.randomUUID(); await gudang.taruh(LACI(id), JSON.stringify({ garam, sidik: await sidik(garam, pin) })); }
export async function pinCocok(id: string, pin: string): Promise<boolean> {
  if (!hp) return pin === KODE_CONTOH;
  try { const s = JSON.parse(await gudang.ambil(LACI(id)) ?? 'null') as { garam: string; sidik: string } | null; return !!s && s.sidik === await sidik(s.garam, pin); } catch { return false; }
}
export async function buatPin(pin: string, sandi?: string): Promise<Hasil<null>> {
  const aktif = hp?.keadaan().aktif;
  if (!hp || !inti || !aktif) return beres;
  const h = await inti.minta<null>('PUT', '/v1/auth/pin', { isi: { pin, password: sandi || undefined }, isian: { password: 'kata_sandi' } });
  if (!h.ok) return h;
  await simpanPin(aktif.id, pin).catch(() => undefined);
  await hp.kenali({ pin: true });
  return beres;
}
/** Yang ditinggal dikunci dulu di server. Tanpa itu, siapa pun yang memegang HP-nya bisa balik jadi dia. */
async function tinggalkan(): Promise<Hasil<null>> {
  const aktif = hp?.keadaan().aktif;
  if (!hp || !inti || !aktif || aktif.terkunci) return beres;
  const h = await inti.minta<null>('POST', '/v1/auth/lock');
  if (!h.ok) return h.galat.kode === 'belum_masuk' ? beres : h.galat.kode === 'jaringan' ? gagal('Ganti orang butuh internet, biar catatannya nggak ketuker. Sambungin dulu, ya.', 'jaringan') : h;
  await hp.kunci(aktif.id).catch(() => undefined);
  return beres;
}
export async function gantiOrang(id: string, pin: string): Promise<Hasil<null>> {
  if (!hp || !inti) { if (pin !== KODE_CONTOH) return gagal('PIN-nya belum cocok.', 'pin_salah'); lepasTempat(); contoh?.gantiPeran(id); return beres; }
  const aktif = hp.keadaan().aktif;
  if (aktif?.id !== id) { const h = await tinggalkan(); if (!h.ok) return h; }
  const t = await hp.segarkan(id, pin);
  if (t) return gagal(t.kode === 'jaringan' ? 'Ganti orang butuh internet. Sambungin dulu, ya.' : t.pesan, t.kode);
  lepasTempat();
  await simpanPin(id, pin).catch(() => undefined);
  await hp.pilih(id);
  return beres;
}
/** Orang yang belum pernah masuk di HP ini. */
export async function tambahOrang(): Promise<Hasil<null>> {
  const h = await tinggalkan();
  if (!h.ok) return h;
  lepasTempat();
  await hp?.lepas();
  return beres;
}
