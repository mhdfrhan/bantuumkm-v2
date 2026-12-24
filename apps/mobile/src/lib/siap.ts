/** Yang dibutuhkan mesin data bersama tapi belum tentu ada di HP: penyimpanan, nomor acak, dan salinan data. */
import 'expo-sqlite/localStorage/install';
import * as Acak from 'expo-crypto';

const g = globalThis as { crypto?: Partial<Crypto>; structuredClone?: <T>(isi: T) => T };
if (!g.crypto?.randomUUID) {
  const lama = g.crypto;
  Object.defineProperty(g, 'crypto', { configurable: true, value: { subtle: lama?.subtle, getRandomValues: lama?.getRandomValues?.bind(lama) ?? Acak.getRandomValues, randomUUID: Acak.randomUUID } });
}
/* Semua data contoh cuma teks, angka, dan daftar, jadi salinan lewat JSON sudah cukup. */
g.structuredClone ??= (isi) => (isi === undefined ? isi : JSON.parse(JSON.stringify(isi)));
