// Menjalankan kode asli apps/mobile/src/lib di Node. Yang ditiru cuma bagian HP: penyimpanan aman, SQLite, dan jaringannya.
// Tiap "aplikasi dibuka" memuat ulang semua modulnya, jadi yang tersisa cuma yang benar-benar tersimpan, seperti di HP sungguhan.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

const HP = (globalThis.__hp = {}), VERSI = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo.version;
globalThis.__DEV__ = true;
const LIB = new URL('../src/lib/', import.meta.url).href;
const DATA = new URL('../../../packages/data/src/', import.meta.url).href;
const BUKAN = {
  'react-native': (n) => `const H = globalThis.__hp[${n}]; export const Platform = { OS: 'android', Version: 35 }; export const AppState = { currentState: 'active', addEventListener: (_, f) => { H.bangun.push(f); return { remove() {} }; } }; export const PermissionsAndroid = {}; export const Linking = {};`,
  react: () => 'export const useSyncExternalStore = (_, baca) => baca();',
  'expo-constants': (n) => `export default { deviceName: globalThis.__hp[${n}].nama, expoConfig: { version: '${VERSI}' } };`,
  'expo-crypto': () => `const c = globalThis.__crypto; export const CryptoDigestAlgorithm = { SHA256: 'sha256', SHA512: 'sha512' };
    export const getRandomBytes = (n) => new Uint8Array(c.randomBytes(n)); export const randomUUID = () => c.randomUUID();
    export const digestStringAsync = async (a, t) => c.createHash(a).update(t).digest('hex'); export const digest = async (a, b) => new Uint8Array(c.createHash(a).update(b).digest()).buffer;`,
  'expo-secure-store': (n) => `const D = globalThis.__hp[${n}].simpanan; export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 1, WHEN_PASSCODE_SET_THIS_DEVICE_ONLY = 2;
    const cek = (o) => { if (D.amanRusak || (o?.requireAuthentication && D.jariSalah)) throw new Error('ditolak'); };
    export const getItemAsync = async (k, o) => { cek(o); return D.aman.get(k) ?? null; }; export const setItemAsync = async (k, v, o) => { cek(o); D.aman.set(k, v); }; export const deleteItemAsync = async (k) => { D.aman.delete(k); };
    export const canUseBiometricAuthentication = () => true;`,
  'expo-sqlite': (n) => `const H = globalThis.__hp[${n}]; export const deleteDatabaseSync = (nama) => H.simpanan.hapusDb(nama); export const openDatabaseSync = (nama) => H.simpanan.bukaDb(nama, H);`,
};
const cari = (alamat) => (existsSync(fileURLToPath(alamat)) ? alamat : null);
registerHooks({
  resolve(s, c, lanjut) {
    const n = c.parentURL && new URL(c.parentURL).searchParams.get('hp');
    if (!n) return lanjut(s, c);
    const jadi = (url) => ({ url: `${url}?hp=${n}`, shortCircuit: true });
    if (BUKAN[s]) return jadi(`tiruan:${s}`);
    if (s === '@bantu/data/layanan-contoh') return jadi(`${DATA}tanpa-contoh.ts`);
    if (s.startsWith('@bantu/data/')) return jadi(`${DATA}${s.slice(12)}.ts`);
    if (s === './alat-hp') return jadi('tiruan:alat-hp');
    if (s.startsWith('.')) { const u = cari(new URL(/\.\w+$/.test(s) ? s : `${s}.ts`, c.parentURL.split('?')[0]).href); if (u) return u.endsWith('.json') ? lanjut(s, c) : jadi(u); }
    return lanjut(s, c);
  },
  load(url, c, lanjut) {
    const u = new URL(url), n = u.searchParams.get('hp');
    if (!n) return lanjut(url, c);
    const alamat = url.split('?')[0];
    if (alamat === 'tiruan:alat-hp') return { format: 'module', source: 'export const jagaDariCadangan = () => true;', shortCircuit: true };
    if (alamat.startsWith('tiruan:')) return { format: 'module', source: BUKAN[alamat.slice(7)](n), shortCircuit: true };
    const kepala = `const { localStorage, fetch, setTimeout, setInterval } = globalThis.__hp[${n}];`;
    return { format: 'module-typescript', source: `${kepala}${readFileSync(fileURLToPath(alamat), 'utf8')}`, shortCircuit: true };
  },
});
globalThis.__crypto = crypto;

/** Yang tetap ada walau aplikasinya ditutup paksa: penyimpanan aman, catatan kecil, dan SQLite. */
export function buatSimpananHp(map) {
  const ls = new Map(), D = { aman: new Map(), ls, penuh: false, terbuka: new Set() };
  D.bukaDb = (nama, H) => {
    const db = new DatabaseSync(join(map, nama)); D.terbuka.add(db); H.db.push(db);
    const jaga = (sql) => { if (H.mati) throw new Error('aplikasinya udah ditutup'); if (D.penuh && /^\s*INSERT/i.test(sql)) throw new Error('database or disk is full'); };
    return {
      databasePath: join(map, nama), execSync: (sql) => { if (!/^PRAGMA key/.test(sql)) db.exec(sql); },
      getFirstSync: (sql) => (/cipher_version/.test(sql) ? { cipher_version: '4.6.1 community' } : db.prepare(sql).get()),
      runSync: (sql, isi = []) => { jaga(sql); return db.prepare(sql).run(...isi); }, getAllSync: (sql, isi = []) => { jaga(sql); return db.prepare(sql).all(...isi); }, closeSync: () => db.close(),
    };
  };
  D.hapusDb = () => undefined;
  return D;
}
let nomor = 0;
/** Membuka aplikasinya. `jaring` bisa diubah kapan saja: sambung, putus, hilang (sampai tapi jawabannya nggak balik), diam (sampai, jawabannya nggak pernah datang), sibuk, atau lambat. */
export async function bukaAplikasi(simpanan, nama = 'HP Uji') {
  const n = ++nomor;
  const H = HP[n] = { nama, simpanan, jaring: 'sambung', mati: false, bangun: [], db: [], jumlah: 0 };
  H.localStorage = { getItem: (k) => simpanan.ls.get(k) ?? null, setItem: (k, v) => { if (H.mati) return; if (simpanan.penuh) throw new Error('QuotaExceededError'); simpanan.ls.set(k, String(v)); } };
  const gantung = () => new Promise(() => undefined);
  H.setTimeout = (f, ms, ...a) => { const t = setTimeout(() => { if (!H.mati) f(...a); }, ms); return t; };
  H.setInterval = (f, ms) => { const t = setInterval(() => { if (!H.mati) f(); }, ms); t.unref(); return t; };
  H.fetch = async (url, p = {}) => {
    if (H.mati) return gantung();
    H.jumlah += 1;
    const cara = typeof H.jaring === 'function' ? H.jaring(url, p) : H.jaring;
    if (cara === 'putus') throw new TypeError('Network request failed');
    if (cara === 'sibuk') return new Response('<html>502</html>', { status: 502 });
    if (cara === 'lambat') await new Promise((r) => { setTimeout(r, 300); });
    const r = await fetch(url, p);
    if (H.mati) return gantung();
    if (cara === 'diam') return gantung();
    if (cara === 'hilang') { await r.arrayBuffer(); throw new TypeError('Network request failed'); }
    return r;
  };
  const muat = (berkas) => import(`${LIB}${berkas}.ts?hp=${n}`);
  const [lib, orang, sidik, sumber] = [await muat('layanan'), await muat('orang'), await muat('sidik'), await muat('sumber')];
  return { H, ...lib, ...orang, ...sidik, ...sumber, lib,
    /** Ditutup paksa. Yang lagi jalan nggak pernah selesai, dan nggak ada yang sempat dirapikan. */
    tutupPaksa() { H.mati = true; for (const db of H.db) { try { db.close(); } catch { /* Udah tertutup. */ } } } };
}
export const alamatModul = pathToFileURL;
