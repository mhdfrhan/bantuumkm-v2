import { flushSync } from 'react-dom';

/** Mengubah isi sambil yang lama dan yang baru bergerak halus. Browser lama langsung berubah. */
export function halus(ubah: () => void, sesudah?: () => void) {
  if (typeof document.startViewTransition !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { flushSync(ubah); sesudah?.(); return; }
  document.startViewTransition(() => flushSync(ubah)).finished.then(sesudah, sesudah);
}
/** Pindah langkah: maju datang dari kanan, mundur dari kiri. Isinya diberi `viewTransitionName: 'langkah'`. */
export function pindahLangkah(ubah: () => void, mundur = false) {
  document.documentElement.style.setProperty('--arah', mundur ? '-1' : '1');
  halus(ubah);
}
