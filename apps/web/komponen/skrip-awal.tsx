'use client';

/* Dipasang sebelum halaman digambar supaya isi yang akan bergerak tidak berkedip. */
const AWAL = "document.documentElement.classList.add('js');matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.add('gerak')";
/** Cuma jalan dari HTML kiriman server. Kalau digambar ulang di browser, jenisnya teks biasa supaya React tidak protes. */
export const SkripAwal = () => <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: AWAL }} />;
