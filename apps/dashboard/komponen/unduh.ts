/** Teks yang diawali tanda rumus diberi kutip supaya tidak dijalankan aplikasi tabel. */
const sel = (n: string) => `"${(/^[=+\-@\t\r]/.test(n) ? `'${n}` : n).replaceAll('"', '""')}"`;
export function unduhTabel(baris: string[][], nama: string) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${baris.map((b) => b.map(sel).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
