'use client';
import { Gagal } from '@bantu/ui/components/keadaan';
export default function Galat({ reset }: { reset: () => void }) { return <main className="grid min-h-dvh place-content-center p-4"><Gagal pesan="Ada yang macet di halaman ini." onUlang={reset} /></main>; }
