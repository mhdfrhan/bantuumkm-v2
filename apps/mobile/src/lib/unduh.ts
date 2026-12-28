import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { tulisCsv } from '@bantu/data/csv';
import { MAKS_BERKAS } from '@bantu/data/impor-barang';

/** Di HP, berkasnya ditaruh di tempat sementara, terus orangnya milih mau disimpan atau dikirim ke mana. Di browser langsung diunduh. */
export async function bagikanBerkas(isi: Uint8Array, nama: string, jenis: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([isi as Uint8Array<ArrayBuffer>], { type: jenis }));
      Object.assign(document.createElement('a'), { href: url, download: nama }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }
    if (!(await Sharing.isAvailableAsync())) return false;
    const berkas = new File(Paths.cache, nama.replace(/[^\w.-]/g, '-'));
    if (berkas.exists) berkas.delete();
    berkas.create();
    berkas.write(isi);
    try { await Sharing.shareAsync(berkas.uri, { mimeType: jenis, dialogTitle: nama }); } finally { try { berkas.delete(); } catch { /* Dibersihkan OS sendiri. */ } }
    return true;
  } catch { return false; }
}
export const unduhExcel = (isi: Uint8Array, nama: string) => bagikanBerkas(isi, nama, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
export const unduhCsv = (baris: string[][], nama: string) => bagikanBerkas(new TextEncoder().encode(tulisCsv(baris)), nama, 'text/csv');

/** Pemilih berkas bawaan HP. Kosong kalau orangnya batal. Isinya cuma dibaca, salinannya nggak disimpan. */
export async function pilihCsv(): Promise<{ isi: string } | { galat: string } | null> {
  const besar = { galat: 'Berkasnya kegedean. Paling besar 1 MB.' };
  try {
    if (Platform.OS === 'web') {
      const f = await new Promise<Blob | null>((jadi) => {
        const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.csv,text/csv' });
        i.onchange = () => jadi(i.files?.[0] ?? null);
        i.oncancel = () => jadi(null);
        i.click();
      });
      return f && (f.size > MAKS_BERKAS ? besar : { isi: await f.text() });
    }
    /* Banyak HP menandai CSV sebagai berkas Excel atau teks biasa, jadi jenisnya nggak bisa dipatok satu. */
    const h = await File.pickFileAsync({ mimeTypes: ['text/*', 'application/csv', 'application/vnd.ms-excel', 'application/octet-stream'] });
    if (h.canceled) return null;
    return h.result.size > MAKS_BERKAS ? besar : { isi: await h.result.text() };
  } catch { return { galat: 'Berkasnya belum bisa dibaca. Coba pindahin ke folder Unduhan dulu, ya.' }; }
}
