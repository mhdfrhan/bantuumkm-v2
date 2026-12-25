/** Mencetak satu bagian saja. Salinannya ditaruh sendirian di halaman, sisanya disembunyikan gaya cetak. */
export async function cetak(asal: HTMLElement | null, lebar?: '58' | '80' | null) {
  if (!asal) return;
  document.getElementById('cetak')?.remove();
  const wadah = Object.assign(document.createElement('div'), { id: 'cetak' });
  if (lebar) wadah.style.width = `${lebar === '58' ? 48 : 72}mm`;
  wadah.append(asal.cloneNode(true));
  document.body.append(wadah);
  addEventListener('afterprint', () => wadah.remove(), { once: true });
  /* Logonya harus siap dulu. Kalau rusak, notanya tetap kecetak. */
  await Promise.all([...wadah.querySelectorAll('img')].map((g) => g.decode().catch(() => {})));
  print();
}
