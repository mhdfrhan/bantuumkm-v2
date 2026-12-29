/**
 * Mengecilkan foto di perangkat orangnya sebelum dikirim. Hasilnya JPEG base64 tanpa awalan `data:`, dan lokasi foto di dalamnya ikut hilang.
 * Kosong kalau berkasnya bukan gambar yang bisa dibuka. `paling` dihitung dalam huruf base64.
 */
export async function kecilkan(berkas: File, ukuran: { sisi: number; paling: number }[]): Promise<string[] | null> {
  if (berkas.size > 30_000_000) return null;
  const alamat = URL.createObjectURL(berkas);
  try {
    const g = new Image();
    g.src = alamat;
    await g.decode();
    return ukuran.map(({ sisi, paling }) => {
      let skala = Math.min(sisi / Math.max(g.naturalWidth, g.naturalHeight), 1);
      const k = document.createElement('canvas');
      for (let mutu = 0.86; ; mutu -= 0.1) {
        if (mutu < 0.5) { mutu = 0.8; skala *= 0.75; }
        [k.width, k.height] = [Math.max(Math.round(g.naturalWidth * skala), 40), Math.max(Math.round(g.naturalHeight * skala), 40)];
        const c = k.getContext('2d')!;
        c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height);
        c.drawImage(g, 0, 0, k.width, k.height);
        const isi = k.toDataURL('image/jpeg', mutu).split(',')[1]!;
        if (isi.length <= paling) return isi;
      }
    });
  } catch { return null; } finally { URL.revokeObjectURL(alamat); }
}
