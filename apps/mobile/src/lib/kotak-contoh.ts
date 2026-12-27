import type { Kotak } from '@bantu/data/putus';

/** Cuma buat data contoh waktu pengembangan. Isinya nggak dikunci, jadi nggak pernah dipakai data asli. */
export function kotakContoh(cabang: string): Kotak {
  const nama = `bantuumkm-hp-kotak-${cabang}`;
  const semua = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(nama) ?? '{}') as Record<string, string>; } catch { return {}; } };
  return {
    baca: (k) => semua()[k] ?? null,
    daftar: (awalan) => Object.entries(semua()).filter(([k]) => k.startsWith(awalan)),
    tulis(isi) { const s = semua(); for (const [k, n] of Object.entries(isi)) if (n === null) delete s[k]; else s[k] = n; localStorage.setItem(nama, JSON.stringify(s)); },
  };
}
