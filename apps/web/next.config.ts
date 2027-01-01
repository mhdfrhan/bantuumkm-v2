import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** Harga, tulisan, dan artikelnya dari mana, sama aturannya dengan dashboard. */
export default (phase: string): NextConfig => {
  const sumber = process.env.NEXT_PUBLIC_SUMBER || (phase === PHASE_DEVELOPMENT_SERVER ? 'contoh' : 'server');
  if (sumber !== 'server' && sumber !== 'contoh') throw new Error('NEXT_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
  /* Halamannya disimpan jadi supaya cepat dan ringan, jadi nggak bisa memakai kunci acak seperti dashboard. Di alamat ini nggak ada yang masuk akun, dan sesinya ada di alamat server. */
  const server = sumber === 'contoh' ? '' : ` ${new URL(process.env.NEXT_PUBLIC_ALAMAT_API || 'http://localhost:8080').origin}`;
  const aturanMuat = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob:${server}`, "font-src 'self'", `connect-src 'self'${server}`,
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'self'"].join('; ');
  return {
    env: { NEXT_PUBLIC_SUMBER: sumber },
    turbopack: { root: path.join(import.meta.dirname, '../..'), resolveAlias: sumber === 'server' ? { '@bantu/data/artikel-contoh': '@bantu/data/tanpa-contoh' } : {} },
    poweredByHeader: false,
    /* Kemasan buat server, isinya cuma yang dipakai. Dinyalakan tampilan.Dockerfile. Gambar panduan di public disebut sendiri, karena kemasan begini nggak membawanya. */
    ...(process.env.KEMASAN === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(import.meta.dirname, '../..'), outputFileTracingIncludes: { '/panduan': ['./public/**/*'] } } : {}),
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(phase !== PHASE_DEVELOPMENT_SERVER ? [{ key: 'Content-Security-Policy', value: aturanMuat }] : []),
      ],
    }],
  };
};
