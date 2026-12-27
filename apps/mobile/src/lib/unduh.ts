import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { tulisCsv } from '@bantu/data/csv';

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
