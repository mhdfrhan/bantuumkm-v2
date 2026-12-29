import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** Harga, tulisan, dan artikelnya dari mana, sama aturannya dengan dashboard. */
export default (phase: string): NextConfig => {
  const sumber = process.env.NEXT_PUBLIC_SUMBER || (phase === PHASE_DEVELOPMENT_SERVER ? 'contoh' : 'server');
  if (sumber !== 'server' && sumber !== 'contoh') throw new Error('NEXT_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
  const tokoDi = process.env.NEXT_PUBLIC_TOKO_DOMAIN ?? '';
  if (tokoDi && !/^[a-z0-9.-]+$/.test(tokoDi)) throw new Error('NEXT_PUBLIC_TOKO_DOMAIN cuma nama domainnya, misalnya "bantuumkm.id".');
  return {
    env: { NEXT_PUBLIC_SUMBER: sumber },
    turbopack: { root: path.join(import.meta.dirname, '../..'), resolveAlias: sumber === 'server' ? { '@bantu/data/artikel-contoh': '@bantu/data/tanpa-contoh' } : {} },
    poweredByHeader: false,
    /* Alamat sendiri tiap toko, misalnya farhanstore.bantuumkm.id. Mati selama NEXT_PUBLIC_TOKO_DOMAIN kosong. Yang boleh lewat cuma halaman tokonya, sisanya diurus Caddy. */
    rewrites: async () => ({ beforeFiles: tokoDi ? [{ source: '/', has: [{ type: 'host' as const, value: `(?<nama>[a-z0-9-]+)\\.${tokoDi.replace(/\./g, '\\.')}(?::\\d+)?` }], destination: '/toko/:nama' }] : [], afterFiles: [], fallback: [] }),
    /* Kemasan buat server, isinya cuma yang dipakai. Dinyalakan tampilan.Dockerfile. */
    ...(process.env.KEMASAN === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(import.meta.dirname, '../..') } : {}),
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }],
  };
};
