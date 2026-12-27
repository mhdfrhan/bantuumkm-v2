import { Platform } from 'react-native';
import * as Aman from 'expo-secure-store';
import type { Gudang } from '@bantu/data/sesi-hp';

/** Penyimpanan aman OS. Nggak ikut pindah ke HP lain, dan cuma bisa dibaca waktu HP-nya nggak terkunci. */
const PILIHAN: Aman.SecureStoreOptions = { keychainAccessible: Aman.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export const gudang: Gudang = {
  ambil: (k) => Aman.getItemAsync(k, PILIHAN),
  taruh: (k, isi) => Aman.setItemAsync(k, isi, PILIHAN),
  buang: (k) => Aman.deleteItemAsync(k, PILIHAN),
};
const TANDA = 'bantuumkm-hp-terpasang';
/** Keychain iPhone nggak ikut kehapus waktu aplikasinya dicopot. Pemasangan baru harus mulai dari kosong. */
export async function bersihkanPemasanganLama() {
  if (Platform.OS !== 'ios' || localStorage.getItem(TANDA)) return;
  const buku = await gudang.ambil('bantu.hp').catch(() => null);
  if (buku) for (const id of (JSON.parse(buku) as { akun?: string[] }).akun ?? []) await gudang.buang(`bantu.akun.${id}`).catch(() => undefined);
  await gudang.buang('bantu.hp').catch(() => undefined);
  localStorage.setItem(TANDA, '1');
}
