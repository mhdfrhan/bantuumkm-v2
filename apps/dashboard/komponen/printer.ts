/* Cetak langsung ke printer struk dari browser, tanpa jendela cetak. Cara sambungnya mengikuti yang sudah jalan di Escaluc OS. */
import { useSyncExternalStore } from 'react';
import { keEscPos, LOGO_CETAK, logoCetak, susunStruk, type IsiStruk, type LebarKertas } from '@bantu/data/cetak';

/* Chrome dan Edge punya keduanya, tapi belum ada di tipe bawaan TypeScript. */
type InfoPort = { usbVendorId?: number; usbProductId?: number; bluetoothServiceClassId?: number | string };
type Port = { getInfo(): InfoPort; open(o: { baudRate: number }): Promise<void>; close(): Promise<void>; writable: WritableStream<Uint8Array> | null };
type Ciri = { properties: { write: boolean; writeWithoutResponse: boolean }; writeValueWithResponse(isi: BufferSource): Promise<void>; writeValueWithoutResponse(isi: BufferSource): Promise<void> };
type Alat = { id: string; name?: string; gatt?: { connect(): Promise<{ getPrimaryServices(): Promise<{ getCharacteristics(): Promise<Ciri[]> }[]> }>; disconnect(): void } };
type Jalur = { serial?: { getPorts(): Promise<Port[]>; requestPort(): Promise<Port> }; bluetooth?: { getDevices?(): Promise<Alat[]>; requestDevice(o: { acceptAllDevices: true; optionalServices: string[] }): Promise<Alat> } };
const jalur = () => navigator as unknown as Jalur;

export type PrinterKomputer = { jalur: 'kabel' | 'bluetooth'; nama: string; kertas: LebarKertas; otomatis: boolean; /** Tanda pengenal portnya, atau nomor alat Bluetoothnya. */ tanda: string };
const KUNCI = 'bantu.printer';
/* Layanan yang dipakai printer struk Bluetooth hemat daya. Browser cuma membuka yang disebut di sini. */
const LAYANAN = ['000018f0-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb', '0000ff00-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '6e400001-b5a3-f393-e0a9-e50e24dcca9e', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'];
const KATA = {
  pilih: 'Printernya perlu dipilih lagi. Buka setelan printer, terus sambungin.',
  diam: 'Printernya nggak nyahut. Cek nyala, kertas, dan sambungannya, terus coba lagi. Notanya udah aman.',
  cocok: 'Alat ini nggak bisa dipakai nyetak dari browser. Pilih yang lain, atau pakai cetak biasa.',
};

let kini: PrinterKomputer | null | undefined;
const dengar = new Set<() => void>();
const baca = () => { if (kini === undefined) try { kini = JSON.parse(localStorage.getItem(KUNCI) ?? 'null') as PrinterKomputer | null; } catch { kini = null; } return kini; };
export function ingatPrinter(p: PrinterKomputer | null) {
  kini = p;
  try { if (p) localStorage.setItem(KUNCI, JSON.stringify(p)); else localStorage.removeItem(KUNCI); } catch { /* Penyimpanannya dimatikan, jadi cuma diingat sampai halamannya ditutup. */ }
  dengar.forEach((f) => f());
}
export const usePrinter = () => useSyncExternalStore((f) => { dengar.add(f); return () => { dengar.delete(f); }; }, baca, () => null);
const TETAP = () => () => {};
export const useJalurPrinter = () => ({ kabel: useSyncExternalStore(TETAP, () => !!jalur().serial, () => false), bluetooth: useSyncExternalStore(TETAP, () => !!jalur().bluetooth, () => false) });

/* Selama halamannya belum dimuat ulang, alat yang dipilih dipakai langsung tanpa bertanya lagi. */
let port: Port | undefined;
let alat: Alat | undefined;
const tandaPort = (p: Port) => { const i = p.getInfo(); return [i.usbVendorId, i.usbProductId, i.bluetoothServiceClassId].join('|'); };
/** Membuka daftar alat milik browser. Wajib dari tekanan tombol. null berarti nggak jadi milih. */
export async function pilihPrinter(cara: PrinterKomputer['jalur']): Promise<Pick<PrinterKomputer, 'jalur' | 'nama' | 'tanda'> | null> {
  try {
    if (cara === 'kabel') { port = await jalur().serial!.requestPort(); return { jalur: cara, nama: port.getInfo().usbVendorId ? 'Printer USB' : 'Printer di komputer ini', tanda: tandaPort(port) }; }
    alat = await jalur().bluetooth!.requestDevice({ acceptAllDevices: true, optionalServices: LAYANAN });
    return { jalur: cara, nama: alat.name || 'Printer Bluetooth', tanda: alat.id };
  } catch (g) { if ((g as Error).name === 'NotFoundError') return null; throw g; }
}

const tunggu = (ms: number) => new Promise<void>((s) => { setTimeout(s, ms); });
class Gagal extends Error {}
/** Sambungan yang macet nggak boleh bikin tombol cetaknya mati selamanya. */
const berbatas = <T>(kerja: Promise<T>, ms: number): Promise<T> => Promise.race([kerja, tunggu(ms).then((): never => { throw new Gagal(KATA.diam); })]);

async function lewatKabel(isi: Uint8Array, tanda: string) {
  const ada = port ? [] : await jalur().serial?.getPorts() ?? [];
  const p = port ?? ada.find((x) => tandaPort(x) === tanda);
  if (!p) throw new Gagal(KATA.pilih);
  port = p;
  try {
    await berbatas(p.open({ baudRate: 9600 }), 15000);
    const tulis = p.writable!.getWriter();
    try { await berbatas(tulis.write(isi), 20000); } catch (g) { void tulis.abort().catch(() => {}); throw g; } finally { tulis.releaseLock(); }
    /* Kalau langsung diputus, baris terakhirnya sering nggak ikut kecetak. */
    await tunggu(300);
  } finally { await berbatas(p.close(), 3000).catch(() => {}); }
}
async function lewatBluetooth(isi: Uint8Array, tanda: string) {
  const a = alat ?? (await jalur().bluetooth?.getDevices?.())?.find((x) => x.id === tanda);
  if (!a?.gatt) throw new Gagal(KATA.pilih);
  alat = a;
  try {
    const sambungan = await berbatas(a.gatt.connect(), 15000);
    let ciri: Ciri | undefined;
    for (const l of await berbatas(sambungan.getPrimaryServices(), 10000)) { ciri = (await l.getCharacteristics()).find((c) => c.properties.write || c.properties.writeWithoutResponse); if (ciri) break; }
    if (!ciri) throw new Gagal(KATA.cocok);
    const tulis = ciri;
    /* Memori printer murah kecil, jadi dikirim sedikit-sedikit. */
    await berbatas((async () => {
      for (let n = 0; n < isi.length; n += 100) {
        const potong = isi.slice(n, n + 100);
        await (tulis.properties.writeWithoutResponse ? tulis.writeValueWithoutResponse(potong) : tulis.writeValueWithResponse(potong));
        await tunggu(20);
      }
    })(), 40000);
    await tunggu(300);
  } finally { a.gatt.disconnect(); }
}

async function titikLogo(alamat: string): Promise<Uint8Array | null> {
  try {
    const g = new Image(); g.src = alamat; await g.decode();
    const { lebar, tinggi } = LOGO_CETAK, k = Math.min(lebar / g.naturalWidth, tinggi / g.naturalHeight);
    const kanvas = Object.assign(document.createElement('canvas'), { width: lebar, height: tinggi });
    const c = kanvas.getContext('2d')!;
    c.fillStyle = '#fff'; c.fillRect(0, 0, lebar, tinggi);
    c.drawImage(g, (lebar - g.naturalWidth * k) / 2, 0, g.naturalWidth * k, g.naturalHeight * k);
    const t = c.getImageData(0, 0, lebar, tinggi).data;
    return logoCetak(Uint8Array.from({ length: lebar * tinggi }, (_, i) => (t[i * 4]! * 299 + t[i * 4 + 1]! * 587 + t[i * 4 + 2]! * 114) / 1000), lebar);
  } catch { return null; /* Logo yang gagal dibaca nggak boleh menggagalkan notanya. */ }
}
let jalan = false;
/** null berarti datanya udah diterima printer. Satu per satu, supaya dua struk nggak kecampur di kertas. */
export async function cetakLangsung(p: PrinterKomputer, isi: IsiStruk, logo?: string): Promise<string | null> {
  if (jalan) return 'Masih nyetak yang tadi. Tunggu sebentar.';
  jalan = true;
  try {
    const kirim = keEscPos(susunStruk(isi, p.kertas), p.kertas, logo ? await titikLogo(logo) : null);
    await (p.jalur === 'kabel' ? lewatKabel(kirim, p.tanda) : lewatBluetooth(kirim, p.tanda));
    return null;
  } catch (g) {
    /* Mungkin barusan dicabut, jadi yang berikutnya dicari ulang dari daftar browser. */
    port = undefined;
    return g instanceof Gagal ? g.message : KATA.diam;
  } finally { jalan = false; }
}
