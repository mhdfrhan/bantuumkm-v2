import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import * as Acak from 'expo-crypto';
import * as Aman from 'expo-secure-store';
import { getPublicKeyAsync, hashes, signAsync } from '@noble/ed25519';
import type { components } from '@bantu/data/server.gen';
import type { SidikHp } from '@bantu/data/sesi-hp';
import type { Hasil, Sesi } from '@bantu/data/tipe';
import { hp, inti } from './sumber';

type S = components['schemas'];
hashes.sha512Async = async (isi: Uint8Array) => new Uint8Array(await Acak.digest(Acak.CryptoDigestAlgorithm.SHA512, new Uint8Array(isi)));
const gagal = (pesan: string, kode = 'gagal', isian: Record<string, string> = {}): Hasil<never> => ({ ok: false, galat: { kode, pesan, isian, request_id: '' } });
const LACI = (user: string) => `bantu.sidik.${user}`;
/** Cuma kebuka dengan sidik jari atau wajah. Hangus sendiri kalau sidik jari di HP-nya berubah. */
const PILIHAN: Aman.SecureStoreOptions = { requireAuthentication: true, authenticationPrompt: 'Buka BantuUMKM', keychainAccessible: Aman.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY };
const keTeks = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const dariTeks = (t: string) => Uint8Array.from(atob(t.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

const bisaSidik = () => { try { return !!hp && Aman.canUseBiometricAuthentication(); } catch { return false; } };
/* Dua-duanya bisa berubah selagi layarnya terbuka, jadi wajib dipantau. Kalau dibaca biasa di komponen, pengoptimal React menahan nilai lamanya. */
const saatBalik = (f: () => void) => { const s = AppState.addEventListener('change', f); return () => s.remove(); };
/** HP-nya punya sidik jari atau wajah yang terdaftar. Dicek lagi tiap aplikasinya dibuka lagi. */
export const useBisaSidik = () => useSyncExternalStore(saatBalik, bisaSidik, () => false);
const KOSONG: SidikHp[] = [];
const terdaftar = () => hp?.keadaan().sidik ?? KOSONG;
export const useSidik = () => useSyncExternalStore(hp ? hp.pantau : () => () => undefined, terdaftar, terdaftar);
export async function nyalakanSidik(sandi: string): Promise<Hasil<null>> {
  const aku = hp?.keadaan().aktif;
  if (!hp || !inti || !aku) return gagal('Cuma bisa di aplikasi HP.');
  if (!sandi) return gagal('Isi kata sandimu dulu.', 'isian_salah', { kata_sandi: 'Isi kata sandimu dulu.' });
  const rahasia = Acak.getRandomBytes(32);
  try { await Aman.setItemAsync(LACI(aku.user), keTeks(rahasia), PILIHAN); } catch { return gagal('Sidik jarinya belum kebaca. Coba lagi, ya.'); }
  const h = await inti.minta<S['Created']>('PUT', '/v1/auth/key', { isi: { public_key: keTeks(await getPublicKeyAsync(rahasia)), password: sandi } satisfies S['AppKeyRequest'], isian: { password: 'kata_sandi' } });
  if (!h.ok) { await Aman.deleteItemAsync(LACI(aku.user), PILIHAN).catch(() => undefined); return h; }
  await hp.aturSidik([...hp.keadaan().sidik.filter((x) => x.user !== aku.user), { user: aku.user, nama: aku.nama, kunci: h.data.id }]);
  return { ok: true, data: null };
}
const lupakan = async (user: string) => { await Aman.deleteItemAsync(LACI(user), PILIHAN).catch(() => undefined); await hp?.aturSidik(hp.keadaan().sidik.filter((x) => x.user !== user)); };
export async function matikanSidik(): Promise<Hasil<null>> {
  const aku = hp?.keadaan().aktif;
  if (!inti || !aku) return gagal('Cuma bisa di aplikasi HP.');
  const h = await inti.minta<null>('DELETE', '/v1/auth/key');
  if (h.ok) await lupakan(aku.user);
  return h.ok ? { ok: true, data: null } : h;
}
export async function masukSidik(user: string): Promise<Hasil<Sesi>> {
  const s = hp?.keadaan().sidik.find((x) => x.user === user);
  if (!inti || !s) return gagal('Masuk pakai kata sandi dulu, ya.');
  let rahasia: string | null;
  try { rahasia = await Aman.getItemAsync(LACI(user), PILIHAN); } catch { return gagal('Belum kebaca. Coba lagi, atau masuk pakai kata sandi.', 'batal'); }
  const BASI = 'Sidik jari di HP ini udah berubah. Masuk pakai kata sandi, terus nyalain lagi, ya.';
  if (!rahasia) { await lupakan(user); return gagal(BASI); }
  const c = await inti.minta<S['AppChallenge']>('POST', '/v1/auth/key/challenge', { isi: { key_id: s.kunci } satisfies S['AppChallengeRequest'] });
  if (!c.ok) return c;
  const tanda = await signAsync(new TextEncoder().encode(`bantuumkm-masuk-v1|${c.data.challenge_id}|${c.data.nonce}`), dariTeks(rahasia));
  const h = await inti.minta<S['LoginResult']>('POST', '/v1/auth/key/login', { isi: { key_id: s.kunci, challenge_id: c.data.challenge_id, signature: keTeks(tanda) } satisfies S['AppKeyLogin'] });
  if (!h.ok && h.galat.kode === 'bad_key') await lupakan(user);
  return inti.masukKe(h);
}
