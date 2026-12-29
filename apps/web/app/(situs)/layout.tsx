import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Bingkai } from '@/komponen/bingkai';

/** Halaman yang sudah jadi dibuat ulang tiap 30 detik, supaya yang diubah tim dari admin ikut tampil. */
export const revalidate = 30;
/** Alamat resmi tiap halaman, supaya www dan tautan yang ada embel-embelnya dihitung satu oleh Google. */
export const metadata: Metadata = { alternates: { canonical: './' }, openGraph: { siteName: 'BantuUMKM', locale: 'id_ID', type: 'website' } };
export default function KerangkaSitus({ children }: { children: ReactNode }) { return <Bingkai>{children}</Bingkai>; }
