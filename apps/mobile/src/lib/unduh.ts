/** Cuma jalan di browser. Di HP, simpan berkasnya butuh perangkat tambahan yang dipasang di Fase 8. */
export function unduhExcel(isi: Uint8Array, nama: string) {
  const url = URL.createObjectURL(new Blob([isi as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
