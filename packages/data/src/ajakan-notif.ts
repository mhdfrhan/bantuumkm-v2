/** Jawaban atas ajakan nyalain notifikasi. Milik perangkat ini, bukan akunnya, jadi nggak pernah dikirim ke server. */
const KUNCI = 'bantuumkm-ajakan-notif', SEMINGGU = 7 * 86400000;
const baca = () => { try { return localStorage.getItem(KUNCI); } catch { return null; } };
/** `nanti` ditanya lagi seminggu kemudian. */
export function jawabAjakan(a: 'nyala' | 'tolak' | 'nanti') { try { localStorage.setItem(KUNCI, a === 'nanti' ? String(Date.now() + SEMINGGU) : a); } catch { /* Ditanya lagi lain kali. */ } }
export const perluAjak = () => { const a = baca(); return a === null || (/^\d+$/.test(a) && Number(a) < Date.now()); };
export const pilihanNotif = baca;
