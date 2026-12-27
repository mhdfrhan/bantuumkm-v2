import { tulisCsv } from '@bantu/data/csv';

export const unduhTabel = (baris: string[][], nama: string) => simpan(new Blob([tulisCsv(baris)], { type: 'text/csv;charset=utf-8' }), nama);
export const unduhExcel = (isi: Uint8Array, nama: string) => simpan(new Blob([isi as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama);
function simpan(isi: Blob, nama: string) {
  const url = URL.createObjectURL(isi);
  const a = Object.assign(document.createElement('a'), { href: url, download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
