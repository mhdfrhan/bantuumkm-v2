'use client';
import { usePathname } from 'next/navigation';
import { Poster, type IsiPoster } from '@bantu/ui/components/poster';

/** Sebelum masuk, waktu daftar, dan di Beranda. Halaman kerja nggak pernah ketutup poster. */
const TEMPAT = new Set(['/masuk', '/daftar', '/ringkasan']);
export const PosterDashboard = ({ semua }: { semua: IsiPoster[] }) => (TEMPAT.has(usePathname()) && semua.length ? <Poster semua={semua} /> : null);
