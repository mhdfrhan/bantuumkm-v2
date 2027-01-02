'use client';
import { useState } from 'react';
import { BluetoothIcon, UsbIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Switch } from '@bantu/ui/components/switch';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import type { IsiStruk } from '@bantu/data/cetak';
import { cetak as lewatBrowser } from './cetak';
import { cetakLangsung, ingatPrinter, pilihPrinter, useJalurPrinter, usePrinter, type PrinterKomputer } from './printer';
import { useRuang } from './ruang';

const contoh = (nama: string): IsiStruk => ({ nama, ket: ['Contoh cetak'], baris: [{ judul: 'Beras', ket: '2,5 kg x Rp16.000', nilai: 'Rp40.000' }, { judul: 'Mi goreng', ket: '3 bungkus x Rp3.500', nilai: 'Rp10.500' }], total: [['Total', 'Rp50.500'], ['Dibayar pakai', 'Tunai']], bawah: [], penutup: 'Kalau tulisannya rapi, printernya cocok' });
const useKertas = () => { const { bisnis, cabang } = useRuang(); return bisnis.cabang.find((c) => c.id === cabang)?.perangkat?.find((p) => p.printer)?.printer; };

/** Langsung ke printer yang sudah disambungkan. Kalau belum ada, lewat jendela cetak browser. */
export function useCetak() {
  const pakai = usePrinter();
  const kertas = useKertas();
  const [sibuk, aturSibuk] = useState(false);
  async function cetak(isi: IsiStruk, lembar: HTMLElement | null, logo?: string) {
    if (!pakai) { await lewatBrowser(lembar, kertas ?? '58'); return; }
    aturSibuk(true);
    const h = await cetakLangsung(pakai, isi, logo);
    aturSibuk(false);
    if (h) ingatkan(h); else kabari('Udah dikirim ke printer');
  }
  return { pakai, sibuk, cetak };
}

/** Setelan printer milik komputer ini, bukan milik usahanya. */
export function AturPrinter({ buka, onBuka }: { buka: boolean; onBuka: (b: boolean) => void }) {
  const { bisnis } = useRuang();
  const ada = useJalurPrinter();
  const { pakai, sibuk, cetak } = useCetak();
  const awal = useKertas() ?? '58';
  async function sambung(jalur: PrinterKomputer['jalur']) {
    try {
      const h = await pilihPrinter(jalur);
      if (h) { ingatPrinter({ kertas: pakai?.kertas ?? awal, otomatis: pakai?.otomatis ?? false, ...h }); kabari('Udah dipilih. Coba tes cetak dulu'); }
    } catch { ingatkan(jalur === 'bluetooth' ? 'Bluetooth-nya belum bisa dipakai. Nyalain dulu, terus coba lagi.' : 'Printernya belum bisa dibuka. Coba cabut colok, terus ulangi.'); }
  }
  const tombol = (ada.kabel || ada.bluetooth) && <div className="grid gap-2">
    {ada.kabel && <Button type="button" size="lg" variant="secondary" onClick={() => void sambung('kabel')}><UsbIcon />Udah nyambung ke komputer</Button>}
    {ada.bluetooth && <Button type="button" size="lg" variant="secondary" onClick={() => void sambung('bluetooth')}><BluetoothIcon />Cari lewat Bluetooth</Button>}
  </div>;
  return (
    <Panel buka={buka} onBuka={onBuka} tengah judul="Printer struk" ket="Cuma buat komputer ini.">
      {pakai ? <>
        <p className="rounded-3xl bg-mint px-5 py-4"><b className="block">{pakai.nama}</b><span className="text-base">{pakai.jalur === 'kabel' ? 'Lewat kabel atau yang udah dipasangin' : 'Lewat Bluetooth'}</span></p>
        <Pilihan nama="kertas-printer" label="Lebar kertas" opsi={[{ nilai: '58', teks: '58 mm' }, { nilai: '80', teks: '80 mm' }]} nilai={pakai.kertas} onUbah={(kertas) => ingatPrinter({ ...pakai, kertas })} className="grid-cols-2" />
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><b>Langsung cetak habis bayar</b><Switch checked={pakai.otomatis} onCheckedChange={(otomatis) => ingatPrinter({ ...pakai, otomatis })} /></label>
        <Button type="button" size="lg" disabled={sibuk} onClick={() => void cetak(contoh(bisnis.nama), null)}>{sibuk ? 'Lagi nyetak' : 'Tes cetak'}</Button>
        <Button type="button" variant="ghost" onClick={() => ingatPrinter(null)}>Ganti printer</Button>
      </> : tombol ? <>{tombol}<p className="text-base text-sekunder">Printernya nggak ketemu? Notanya tetap bisa dicetak lewat jendela cetak browser.</p></>
        : <p>Browser ini belum bisa cetak langsung. Buka lewat Chrome atau Edge, ya. Cetak biasa tetap jalan.</p>}
    </Panel>
  );
}
