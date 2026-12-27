import type { Kotak } from './putus';

/** Pintu SQLite yang paling kecil. Di HP dipasang expo-sqlite dengan SQLCipher, di uji node:sqlite. */
export type Sql = { jalan(sql: string, isi?: (string | null)[]): void; semua(sql: string, isi?: string[]): Record<string, unknown>[] };
/** Satu tabel saja. Semua tulisan di satu `tulis` masuk bareng, dan langsung ditulis sampai ke penyimpanan. */
export function kotakSql(db: Sql): Kotak {
  db.semua('PRAGMA journal_mode = WAL');
  db.semua('PRAGMA synchronous = FULL');
  db.jalan('CREATE TABLE IF NOT EXISTS isi (kunci TEXT PRIMARY KEY NOT NULL, isi TEXT NOT NULL)');
  return {
    baca: (kunci) => (db.semua('SELECT isi FROM isi WHERE kunci = ?', [kunci])[0]?.isi as string | undefined) ?? null,
    daftar: (awalan) => db.semua('SELECT kunci, isi FROM isi WHERE kunci >= ? AND kunci < ?', [awalan, `${awalan}\uffff`]).map((x) => [x.kunci as string, x.isi as string]),
    tulis(isi) {
      const semua = Object.entries(isi);
      if (!semua.length) return;
      db.jalan('BEGIN IMMEDIATE');
      try {
        for (const [k, n] of semua) if (n === null) db.jalan('DELETE FROM isi WHERE kunci = ?', [k]); else db.jalan('INSERT INTO isi (kunci, isi) VALUES (?, ?) ON CONFLICT (kunci) DO UPDATE SET isi = excluded.isi', [k, n]);
        db.jalan('COMMIT');
      } catch (e) { try { db.jalan('ROLLBACK'); } catch { /* Udah dibatalkan SQLite sendiri, misalnya memorinya penuh. */ } throw e; }
    },
  };
}
