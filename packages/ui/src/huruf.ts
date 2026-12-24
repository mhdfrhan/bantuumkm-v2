import localFont from 'next/font/local';

export const jakarta = localFont({
  src: [
    { path: '../huruf/jakarta-medium.woff', weight: '500' },
    { path: '../huruf/jakarta-bold.woff', weight: '700' },
    { path: '../huruf/jakarta-extrabold.woff', weight: '800' },
  ],
  variable: '--huruf-jakarta',
  display: 'swap',
});
