const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);
const lama = config.resolver.resolveRequest;

/**
 * Datanya dari mana. Aturannya sama dengan apps/dashboard/next.config.ts: hasil build selalu server.
 * Di mode server berkas data contoh diganti yang kosong, jadi alat uji cobanya nggak ada di aplikasi yang dibagikan.
 * Data contoh cuma boleh waktu pengembangan, atau versi web yang sengaja dibuat buat percobaan (EXPO_PUBLIC_SUMBER=contoh).
 */
const SUMBER = process.env.EXPO_PUBLIC_SUMBER;
if (SUMBER && SUMBER !== 'server' && SUMBER !== 'contoh') throw new Error('EXPO_PUBLIC_SUMBER cuma boleh "server" atau "contoh".');
const pakaiServer = (dev, platform) => SUMBER === 'server' || (!dev && !(platform === 'web' && SUMBER === 'contoh'));

config.resolver.resolveRequest = (context, nama, platform) => {
  const tujuan = nama === '@bantu/data/layanan-contoh' && pakaiServer(context.dev, platform) ? '@bantu/data/tanpa-contoh' : nama;
  return (lama ?? context.resolveRequest)(context, tujuan, platform);
};
module.exports = config;
