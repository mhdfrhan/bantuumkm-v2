import { DARI_SERVER } from './layanan';

/* Percobaan nyimpen di browser yang tempatnya sempit, jadi gambarnya dikecilin lagi. */
const SISI = DARI_SERVER ? 1800 : 900;
const PALING_BESAR = DARI_SERVER ? 1_350_000 : 160_000;

/** Mengecilkan foto di perangkat ini. Hasilnya JPEG base64, atau null kalau berkasnya bukan gambar yang bisa dibuka. */
export async function siapkanGambar(berkas: File): Promise<string | null> {
  if (berkas.size > 30_000_000) return null;
  const alamat = URL.createObjectURL(berkas);
  try {
    const g = new Image();
    g.src = alamat;
    await g.decode();
    let skala = Math.min(SISI / Math.max(g.naturalWidth, g.naturalHeight), 1);
    const k = document.createElement('canvas');
    for (let mutu = 0.86; ; mutu -= 0.1) {
      if (mutu < 0.5) { mutu = 0.8; skala *= 0.75; }
      [k.width, k.height] = [Math.max(Math.round(g.naturalWidth * skala), 40), Math.max(Math.round(g.naturalHeight * skala), 40)];
      const c = k.getContext('2d')!;
      c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height);
      c.drawImage(g, 0, 0, k.width, k.height);
      const isi = k.toDataURL('image/jpeg', mutu).split(',')[1]!;
      if (isi.length <= PALING_BESAR) return isi;
    }
  } catch { return null; } finally { URL.revokeObjectURL(alamat); }
}
