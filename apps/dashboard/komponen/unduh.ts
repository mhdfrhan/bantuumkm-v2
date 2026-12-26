/** Teks yang diawali tanda rumus diberi kutip supaya tidak dijalankan aplikasi tabel. */
const sel = (n: string) => `"${(/^[=+\-@\t\r]/.test(n) ? `'${n}` : n).replaceAll('"', '""')}"`;
export const unduhTabel = (baris: string[][], nama: string) => simpan(new Blob([`\uFEFF${baris.map((b) => b.map(sel).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), nama);
export const unduhExcel = (isi: Uint8Array, nama: string) => simpan(new Blob([isi as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama);
function simpan(isi: Blob, nama: string) {
  const url = URL.createObjectURL(isi);
  const a = Object.assign(document.createElement('a'), { href: url, download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
