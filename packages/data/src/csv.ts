/** Membaca CSV berpemisah koma, titik koma, atau tab, termasuk isi berkutip. */
export function bacaCsv(teks: string): string[][] {
  const awal = teks.replace(/^\uFEFF/, '');
  const kepala = awal.slice(0, awal.search(/[\r\n]|$/));
  const pisah = [';', '\t', ','].reduce((a, b) => (kepala.split(b).length > kepala.split(a).length ? b : a), ',');
  const semua: string[][] = [[]];
  let [sel, kutip] = ['', false];
  for (let i = 0; i < awal.length; i += 1) {
    const h = awal[i]!;
    if (kutip) { if (h === '"' && awal[i + 1] === '"') { sel += '"'; i += 1; } else if (h === '"') kutip = false; else sel += h; }
    else if (h === '"' && !sel) kutip = true;
    else if (h === pisah) { semua.at(-1)!.push(sel.trim()); sel = ''; }
    else if (h === '\n') { semua.at(-1)!.push(sel.trim()); sel = ''; semua.push([]); }
    else if (h !== '\r') sel += h;
  }
  semua.at(-1)!.push(sel.trim());
  return semua.filter((b) => b.some(Boolean));
}
/** "Rp12.000", "12,000", dan "12000.00" sama-sama dua belas ribu. Yang meragukan dikembalikan apa adanya supaya ditolak. */
export function bacaUang(t: string): string {
  const n = t.replace(/^rp\.?/i, '').replace(/\s/g, '').replace(/[.,]00?$/, '');
  return /^\d+$/.test(n) ? n : /^\d{1,3}([.,]\d{3})+$/.test(n) ? n.replace(/[.,]/g, '') : t;
}
/** Teks yang diawali tanda rumus diberi kutip supaya tidak dijalankan aplikasi tabel. */
const sel = (n: string) => `"${(/^[=+\-@\t\r]/.test(n) ? `'${n}` : n).replaceAll('"', '""')}"`;
export const tulisCsv = (baris: string[][]) => `\uFEFF${baris.map((b) => b.map(sel).join(',')).join('\r\n')}`;
