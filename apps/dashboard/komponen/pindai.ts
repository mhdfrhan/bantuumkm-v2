'use client';
import { useEffect, useRef } from 'react';
import { pembacaKode, TUNGGU_SELESAI } from '@bantu/data/pindai';

type Kolom = HTMLInputElement | HTMLTextAreaElement;
const kolomnya = (e: EventTarget | null): Kolom | null => (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement ? e : null);
/** React cuma tahu isinya berubah kalau ditulis lewat jalur aslinya. */
export function isiKolom(k: Kolom, nilai: string) {
  Object.getOwnPropertyDescriptor(k instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(k, nilai);
  k.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Pemindai langsung jalan di seluruh layar tanpa menekan kolom apa pun. Kalau kebetulan ada kolom yang aktif, isinya dibalikin,
 * jadi kode barang tidak pernah kecampur ke harga atau jumlah uang. Kolom dengan `data-kode` malah diisi kodenya.
 */
export function usePindai(nyala: boolean, onKode: (kode: string) => void) {
  const terbaru = useRef(onKode);
  useEffect(() => { terbaru.current = onKode; });
  useEffect(() => {
    if (!nyala) return;
    const baca = pembacaKode();
    let dulu: { kolom: Kolom; isi: string } | null = null;
    let nanti = 0;
    const dapat = (kode: string) => {
      const k = dulu?.kolom;
      if (k?.isConnected) {
        isiKolom(k, k.dataset.kode === undefined ? dulu!.isi : kode);
        if (k.dataset.kode !== undefined) return;
      }
      terbaru.current(kode);
    };
    const tekan = (e: KeyboardEvent) => {
      window.clearTimeout(nanti);
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const { mulai, kode } = baca.tekan(e.key, e.timeStamp, e.repeat);
      if (mulai) { const k = kolomnya(e.target); dulu = k && { kolom: k, isi: k.value }; }
      /* Enter dari pemindai tidak boleh ikut menekan tombol atau menyimpan formulir. */
      if (kode) { e.preventDefault(); e.stopPropagation(); dapat(kode); return; }
      nanti = window.setTimeout(() => { const x = baca.selesai(); if (x) dapat(x); }, TUNGGU_SELESAI);
    };
    document.addEventListener('keydown', tekan, true);
    return () => { window.clearTimeout(nanti); document.removeEventListener('keydown', tekan, true); };
  }, [nyala]);
}
