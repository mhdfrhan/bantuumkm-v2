import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/**
 * Datanya dari mana, sama aturannya dengan dashboard. Hasil build selalu memakai server admin, kecuali sengaja dibuat untuk percobaan
 * dengan NEXT_PUBLIC_SUMBER=contoh. Di mode server, data contoh dan tombol coba perannya tidak ada di hasil build.
 */
export default (phase: string): NextConfig => {
  const sumber = process.env.NEXT_PUBLIC_SUMBER || (phase === PHASE_DEVELOPMENT_SERVER ? 'contoh' : 'server');
  if (sumber !== 'server' && sumber !== 'contoh') throw new Error('NEXT_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
  const server = new URL(process.env.NEXT_PUBLIC_ALAMAT_API_ADMIN || 'http://localhost:8081').origin;
  const aturanMuat = [
    "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${server}`, "font-src 'self'",
    `connect-src 'self' ${server}`, "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  return {
    env: { NEXT_PUBLIC_SUMBER: sumber },
    turbopack: { root: path.join(import.meta.dirname, '../..'), resolveAlias: sumber === 'server' ? { '@bantu/data/admin-contoh': '@bantu/data/tanpa-contoh', '@bantu/data/layanan-contoh': '@bantu/data/tanpa-contoh' } : {} },
    poweredByHeader: false,
    /* Kemasan buat server, isinya cuma yang dipakai. Dinyalakan tampilan.Dockerfile. */
    ...(process.env.KEMASAN === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(import.meta.dirname, '../..') } : {}),
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        /* Tautan undangan nggak boleh ikut kebawa ke halaman lain. */
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ...(sumber === 'server' && phase !== PHASE_DEVELOPMENT_SERVER ? [{ key: 'Content-Security-Policy', value: aturanMuat }] : []),
      ],
    }],
  };
};
