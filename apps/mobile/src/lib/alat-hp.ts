import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { File } from 'expo-file-system';
import { keEscPos, LOGO_CETAK, logoCetak, susunStruk, type IsiStruk, type LebarKertas } from '@bantu/data/cetak';

/** Modul buatan sendiri di modules/alat-kasir: printer Bluetooth, mengecilkan foto, dan menjaga berkas dari cadangan iPhone. Kosong di web dan Expo Go. */
export type PrinterHp = { id: string; nama: string };
type Modul = {
  siap(): Promise<'siap' | 'mati' | 'tidak_ada' | 'izin'>;
  daftar(): Promise<PrinterHp[]>;
  cetak(id: string, isi: Uint8Array): Promise<void>;
  /** Dipotong 3 banding 4, jadi 360x480, lalu dibaca sebagai base64. Berkas aslinya dihapus. */
  kecilkan(berkas: string, maks: number): Promise<string>;
  /** Gambar dari galeri jadi JPEG paling besar 400x400, dibaca sebagai base64. */
  logo(isi: Uint8Array, maks: number): Promise<string>;
  /** Sisi panjangnya paling besar `sisi`, tanpa keterangan foto aslinya. Belum ada di aplikasi yang dipasang sebelum toko online. */
  foto?(isi: Uint8Array, sisi: number, maks: number): Promise<string>;
  /** Satu bita tiap titik, 0 hitam sampai 255 putih. */
  abu(jpeg: string, lebar: number, tinggi: number): Promise<Uint8Array | ArrayBuffer>;
  jagaDariCadangan(berkas: string): boolean;
  /** Cuma ada di Android. */
  kunciKabar?(): Promise<string>;
  /** Cuma ada di Android, di aplikasi yang dibuat sejak 2 Jan 2027. */
  pindai?(nyala: boolean): void;
  addListener(nama: 'onKode', f: (x: { kode: string }) => void): { remove(): void };
};
const alatHp = requireOptionalNativeModule<Modul>('AlatKasir');
export const ADA_ALAT = alatHp !== null;
export const jagaDariCadangan = (berkas: string) => { try { alatHp?.jagaDariCadangan(berkas); } catch { /* Isinya tetap terkunci, dan kuncinya nggak ikut dicadangkan. */ } };
/** Tanpa kunci ini notifikasinya tetap datang, cuma kalimatnya umum. */
export async function kunciKabar(): Promise<string | undefined> { try { return await alatHp?.kunciKabar?.(); } catch { return undefined; } }
/** Pemindai yang dicolok atau lewat Bluetooth langsung jalan selama layarnya kebuka, tanpa menekan kolom apa pun. */
export function usePindaiAlat(nyala: boolean, onKode: (kode: string) => void) {
  const terbaru = useRef(onKode);
  useEffect(() => { terbaru.current = onKode; });
  useFocusEffect(useCallback(() => {
    if (!nyala || !alatHp?.pindai) return;
    const dengar = alatHp.addListener('onKode', ({ kode }) => terbaru.current(kode));
    alatHp.pindai(true);
    return () => { dengar.remove(); alatHp.pindai?.(false); };
  }, [nyala]));
}
/** Batas badan kiriman ke server 64 KB. */
export async function kecilkanFoto(berkas: string): Promise<string | null> { try { return await alatHp?.kecilkan(berkas, 58000) ?? null; } catch { return null; } }

/** undefined berarti nggak jadi milih, null berarti gambarnya nggak kebaca. */
export async function pilihLogo(): Promise<string | null | undefined> {
  if (!alatHp) return undefined;
  try {
    const h = await File.pickFileAsync({ mimeTypes: ['image/png', 'image/jpeg', 'image/webp'] });
    if (h.canceled) return undefined;
    return (h.result.size ?? 0) > 20_000_000 ? null : await alatHp.logo(await h.result.bytes(), 58000);
  } catch { return null; }
}

export const ADA_FOTO = typeof alatHp?.foto === 'function';
/** Foto toko, dua ukuran sekaligus. Batasnya sama dengan apps/api/internal/storefront. undefined berarti nggak jadi milih. */
export async function pilihFotoToko(): Promise<{ large: string; small: string } | null | undefined> {
  if (!alatHp?.foto) return undefined;
  try {
    const h = await File.pickFileAsync({ mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] });
    if (h.canceled) return undefined;
    if ((h.result.size ?? 0) > 25_000_000) return null;
    const isi = await h.result.bytes();
    return { large: await alatHp.foto(isi, 1600, 1_190_000), small: await alatHp.foto(isi, 640, 260_000) };
  } catch { return null; }
}

/* Printer */
const KATA = {
  mati: 'Bluetooth-nya belum nyala.', tidak_ada: 'HP ini nggak punya Bluetooth.', izin: 'Izin Bluetooth-nya belum dikasih. Nyalain dari pengaturan HP, ya.',
  kosong: Platform.OS === 'ios' ? 'Belum ketemu. Pastiin printernya nyala dan bisa Bluetooth hemat daya (BLE), karena iPhone cuma bisa yang itu.' : 'Belum ada. Sambungin dulu printernya di pengaturan Bluetooth HP, terus cek lagi.',
} as const;
async function izinBluetooth(): Promise<boolean> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 31) return true;
  return await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT!) === PermissionsAndroid.RESULTS.GRANTED;
}
export async function cariPrinter(): Promise<{ isi: PrinterHp[]; galat?: string }> {
  if (!alatHp) return { isi: [], galat: 'Printernya cuma bisa disambungin dari aplikasi HP.' };
  try {
    if (!(await izinBluetooth())) return { isi: [], galat: KATA.izin };
    const s = await alatHp.siap();
    if (s !== 'siap') return { isi: [], galat: KATA[s] };
    const isi = await alatHp.daftar();
    return isi.length ? { isi } : { isi, galat: KATA.kosong };
  } catch { return { isi: [], galat: 'Printernya belum bisa dicari. Coba lagi, ya.' }; }
}
let jalan: Promise<string | null> | null = null;
/** null berarti datanya udah diterima printer. Satu per satu, supaya dua struk nggak kecampur di kertas. */
export function cetakStruk(id: string, isi: IsiStruk, kertas: LebarKertas, logo?: string): Promise<string | null> {
  if (jalan) return Promise.resolve('Masih nyetak yang tadi. Tunggu sebentar.');
  return (jalan = (async () => {
    if (!alatHp) return 'Printernya cuma bisa dipakai dari aplikasi HP.';
    try {
      if (!(await izinBluetooth())) return KATA.izin;
      const s = await alatHp.siap();
      if (s !== 'siap') return KATA[s];
      /* Logo yang gagal dibaca nggak boleh menggagalkan notanya. */
      const titik = logo ? await alatHp.abu(logo.replace(/^data:[^,]*,/, ''), LOGO_CETAK.lebar, LOGO_CETAK.tinggi).then((a) => logoCetak(new Uint8Array(a), LOGO_CETAK.lebar)).catch(() => null) : null;
      await alatHp.cetak(id, keEscPos(susunStruk(isi, kertas), kertas, titik));
      return null;
    } catch { return 'Printernya nggak nyahut. Cek nyala dan kertasnya, terus coba lagi. Notanya udah aman.'; }
  })().finally(() => { jalan = null; }));
}
