import * as Acak from 'expo-crypto';
import { deleteDatabaseSync, openDatabaseSync } from 'expo-sqlite';
import type { Kotak } from '@bantu/data/putus';
import { kotakSql } from '@bantu/data/kotak-sql';
import { gudang } from './gudang';
import { jagaDariCadangan } from './alat-hp';

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const terbuka = new Map<string, Promise<Kotak | null>>();
/**
 * Database terkunci SQLCipher, satu per cabang. Kuncinya acak dan disimpan di penyimpanan aman OS.
 * null berarti belum aman dipakai: SQLCipher-nya nggak ikut terpasang, atau kuncinya nggak kebaca. Mode tanpa internet lalu nggak dibuka.
 */
export function bukaKotak(cabang: string): Promise<Kotak | null> {
  const ada = terbuka.get(cabang);
  if (ada) return ada;
  const p = buka(cabang).catch(() => null).then((k) => { if (!k) terbuka.delete(cabang); return k; });
  terbuka.set(cabang, p);
  return p;
}
async function buka(cabang: string): Promise<Kotak | null> {
  if (!/^[0-9a-f-]{36}$/i.test(cabang)) return null;
  const nama = `bantu-${cabang}.db`, laci = `bantu.kotak.${cabang}`;
  let kunci = await gudang.ambil(laci);
  const baru = !kunci;
  if (!kunci) { kunci = hex(Acak.getRandomBytes(32)); await gudang.taruh(laci, kunci); }
  const coba = (): Kotak | null => {
    const db = openDatabaseSync(nama, { useNewConnection: true });
    try {
      db.execSync(`PRAGMA key = "x'${kunci}'"`);
      /* PRAGMA key diam saja kalau SQLCipher nggak ada, jadi harus dipastikan. */
      if (!db.getFirstSync<{ cipher_version?: string }>('PRAGMA cipher_version')?.cipher_version) { db.closeSync(); return null; }
      const k = kotakSql({ jalan: (sql, isi = []) => { db.runSync(sql, isi); }, semua: (sql, isi = []) => db.getAllSync<Record<string, unknown>>(sql, isi) });
      jagaDariCadangan(db.databasePath);
      return k;
    } catch (e) { try { db.closeSync(); } catch { /* Udah tertutup. */ } throw e; }
  };
  try { return coba(); } catch (e) {
    /* Kuncinya baru dibuat tapi berkas lamanya masih ada, misalnya habis ganti HP. Isinya memang nggak bisa dibuka lagi. */
    if (!baru) throw e;
    deleteDatabaseSync(nama);
    return coba();
  }
}
