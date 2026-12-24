import type { CSSProperties } from 'react';
/** Urutan masuk. Dibatasi supaya daftar panjang tidak lama ditunggu. */
export const urut = (n: number) => ({ '--u': Math.min(n, 9) }) as CSSProperties;
