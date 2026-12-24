import { kabari } from '@bantu/ui/components/kabar';

/** Mencetak satu bagian saja. Salinannya ditaruh sendirian di halaman, sisanya disembunyikan gaya cetak. */
export function cetak(asal: HTMLElement | null, lebar?: '58' | '80' | null) {
  if (!asal) return;
  document.getElementById('cetak')?.remove();
  const wadah = Object.assign(document.createElement('div'), { id: 'cetak' });
  if (lebar) wadah.style.width = `${lebar === '58' ? 48 : 72}mm`;
  wadah.append(asal.cloneNode(true));
  document.body.append(wadah);
  addEventListener('afterprint', () => wadah.remove(), { once: true });
  print();
}
/** Lewat menu bagikan di HP. Di laptop yang belum punya, teksnya disalin. */
export async function bagikan(judul: string, teks: string) {
  try {
    if (navigator.share) await navigator.share({ title: judul, text: teks });
    else { await navigator.clipboard.writeText(teks); kabari('Notanya udah disalin. Tinggal tempel di chat'); }
  } catch (g) { if ((g as Error).name !== 'AbortError') kabari('Belum bisa dibagikan dari browser ini.'); }
}
