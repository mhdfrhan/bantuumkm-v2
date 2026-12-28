import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/**
 * Datanya dari mana. Hasil build selalu memakai server, kecuali mode coba (NEXT_PUBLIC_SUMBER=contoh) yang ditayangkan di alamat sendiri.
 * Di mode server, berkas data contoh diganti yang kosong, jadi alat uji cobanya tidak ada di hasil build.
 */
export default (phase: string): NextConfig => {
  const sumber = process.env.NEXT_PUBLIC_SUMBER || (phase === PHASE_DEVELOPMENT_SERVER ? 'contoh' : 'server');
  if (sumber !== 'server' && sumber !== 'contoh') throw new Error('NEXT_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
  /* Halaman cuma boleh memuat dan mengirim ke alamat sendiri dan server kita. Halaman bayar dibuka di tab lain, jadi penyedianya nggak perlu diizinkan di sini. Nonce menyusul di T11. */
  const aturanMuat = [
    "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
    /* Mode coba tidak boleh mengirim apa pun ke luar, termasuk ke server kita. */
    sumber === 'contoh' ? "connect-src 'self'" : `connect-src 'self' ${new URL(process.env.NEXT_PUBLIC_ALAMAT_API || 'http://localhost:8080').origin}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
  ].join('; ');
  return {
    env: { NEXT_PUBLIC_SUMBER: sumber },
    turbopack: { root: path.join(import.meta.dirname, '../..'), resolveAlias: sumber === 'server' ? { '@bantu/data/layanan-contoh': '@bantu/data/tanpa-contoh' } : {} },
    poweredByHeader: false,
    /* Di mode coba orang tidak mendaftar atau masuk, cuma memilih usaha contoh. */
    redirects: async () => (sumber === 'contoh' && phase !== PHASE_DEVELOPMENT_SERVER ? ['/daftar', '/lupa-sandi', '/undangan'].map((source) => ({ source, destination: '/masuk', permanent: false })) : []),
    /* Kemasan buat server, isinya cuma yang dipakai. Dinyalakan tampilan.Dockerfile. */
    ...(process.env.KEMASAN === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(import.meta.dirname, '../..') } : {}),
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
        ...(phase !== PHASE_DEVELOPMENT_SERVER ? [{ key: 'Content-Security-Policy', value: aturanMuat }] : []),
      ],
    }],
  };
};
