import { NextResponse, type NextRequest } from 'next/server';

/* Halaman cuma boleh memuat dan mengirim ke alamat sendiri dan server kita. Halaman bayar dibuka di tab lain, jadi penyedianya nggak perlu diizinkan. Usaha contoh nggak boleh mengirim apa pun ke luar, termasuk ke server kita. */
const SERVER = process.env.NEXT_PUBLIC_SUMBER === 'contoh' ? '' : ` ${new URL(process.env.NEXT_PUBLIC_ALAMAT_API || 'http://localhost:8080').origin}`;
const TETAP = [
  "default-src 'self'", "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob:${SERVER}`, "font-src 'self'", `connect-src 'self'${SERVER}`,
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'",
].join('; ');

/** Tiap buka halaman dapat kunci acak baru. Skrip yang disisipkan orang nggak punya kuncinya, jadi browser menolak menjalankannya. */
export function proxy(minta: NextRequest) {
  if (process.env.NODE_ENV === 'development') return NextResponse.next();
  const aturan = `script-src 'self' 'nonce-${Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64')}'; ${TETAP}`;
  const kepala = new Headers(minta.headers);
  /* Next membaca kuncinya dari sini, lalu memasangnya di skripnya sendiri. */
  kepala.set('Content-Security-Policy', aturan);
  const jawab = NextResponse.next({ request: { headers: kepala } });
  jawab.headers.set('Content-Security-Policy', aturan);
  return jawab;
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' };
