import type { Pengguna } from './tipe';
/** Ajakan isi email ditutup sekali buat seterusnya di perangkat ini. Sesudah itu emailnya diisi dari Akunku. */
const KUNCI = 'bantuumkm-ajakan-email:';
export function tutupAjakanEmail(id: string) { try { localStorage.setItem(KUNCI + id, 'tutup'); } catch { /* Muncul lagi lain kali. */ } }
export function perluAjakEmail(p: Pick<Pengguna, 'id' | 'email' | 'email_dicek'>) {
  if (p.email && p.email_dicek !== false) return false;
  try { return localStorage.getItem(KUNCI + p.id) === null; } catch { return true; }
}
