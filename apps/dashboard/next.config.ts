import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/**
 * Datanya dari mana. Hasil build selalu memakai server, kecuali versi usaha contoh (NEXT_PUBLIC_SUMBER=contoh) yang dipilih Caddy.
 * Di mode server, berkas data contoh diganti yang kosong, jadi alat uji cobanya tidak ada di hasil build.
 */
export default (phase: string): NextConfig => {
  const sumber = process.env.NEXT_PUBLIC_SUMBER || (phase === PHASE_DEVELOPMENT_SERVER ? 'contoh' : 'server');
  if (sumber !== 'server' && sumber !== 'contoh') throw new Error('NEXT_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
  return {
    env: { NEXT_PUBLIC_SUMBER: sumber },
    turbopack: { root: path.join(import.meta.dirname, '../..'), resolveAlias: sumber === 'server' ? { '@bantu/data/layanan-contoh': '@bantu/data/tanpa-contoh' } : {} },
    /* Halamannya dibuat ulang tiap dibuka karena kuncinya beda terus. Yang barusan dibuka diingat 5 menit, jadi pindah menu tetap cepat. Isinya sendiri selalu diambil dari server. */
    experimental: { staleTimes: { dynamic: 300, static: 300 } },
    poweredByHeader: false,
    /* Kemasan buat server, isinya cuma yang dipakai. Dinyalakan tampilan.Dockerfile. */
    ...(process.env.KEMASAN === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(import.meta.dirname, '../..') } : {}),
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
      ],
    }],
  };
};
