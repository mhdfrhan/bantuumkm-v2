const SISI = 320;
/** Batas kiriman server, dalam huruf base64. */
const PALING_BESAR = 56_000;

/** Mengecilkan logo di perangkat ini, dengan alas putih supaya yang transparan tetap kebaca di kertas. Hasilnya JPEG base64, atau null kalau berkasnya bukan gambar. */
export async function siapkanLogo(berkas: File): Promise<string | null> {
  if (berkas.size > 15_000_000) return null;
  const alamat = URL.createObjectURL(berkas);
  try {
    const g = new Image();
    g.src = alamat;
    await g.decode();
    const [w, h] = [g.naturalWidth || SISI, g.naturalHeight || SISI];
    const skala = Math.min(SISI / Math.max(w, h), 1);
    const k = document.createElement('canvas');
    /* Logo yang tipis sekali dikasih ruang, karena server menolak yang sisinya di bawah 32 titik. */
    [k.width, k.height] = [Math.max(Math.round(w * skala), 40), Math.max(Math.round(h * skala), 40)];
    const c = k.getContext('2d')!;
    c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height);
    c.drawImage(g, (k.width - w * skala) / 2, (k.height - h * skala) / 2, w * skala, h * skala);
    for (let mutu = 0.9; ; mutu -= 0.1) {
      const isi = k.toDataURL('image/jpeg', mutu).split(',')[1]!;
      if (isi.length <= PALING_BESAR || mutu < 0.35) return isi;
    }
  } catch { return null; } finally { URL.revokeObjectURL(alamat); }
}
