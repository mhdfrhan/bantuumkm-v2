import localFont from 'next/font/local';

const jakarta = localFont({
  src: [
    { path: '../huruf/jakarta-medium.woff2', weight: '500' },
    { path: '../huruf/jakarta-bold.woff2', weight: '700' },
    { path: '../huruf/jakarta-extrabold.woff2', weight: '800' },
  ],
  variable: '--huruf-jakarta',
  display: 'swap',
});

/* Huruf judul toko online. Nggak dimuat di awal, jadi browser cuma mengunduh yang dipakai tokonya. */
const onest = localFont({ src: '../huruf/onest.woff2', weight: '500 800', variable: '--huruf-rapi', display: 'swap', preload: false });
const bricolage = localFont({ src: '../huruf/bricolage.woff2', weight: '700 800', variable: '--huruf-berani', display: 'swap', preload: false });
const fraunces = localFont({ src: '../huruf/fraunces.woff2', weight: '600', variable: '--huruf-klasik', display: 'swap', preload: false, adjustFontFallback: 'Times New Roman' });
const funnel = localFont({ src: '../huruf/funnel.woff2', weight: '500 800', variable: '--huruf-karya', display: 'swap', preload: false });
/** Dipasang di <html> semua aplikasi yang bisa menampilkan toko. */
export const huruf = [jakarta, onest, bricolage, fraunces, funnel].map((f) => f.variable).join(' ');
