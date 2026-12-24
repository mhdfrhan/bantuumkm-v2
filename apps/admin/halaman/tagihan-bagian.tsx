import { Lencana } from '@bantu/ui/components/daftar';
import type { TagihanAdmin } from '@bantu/data/tipe-admin';
export const perluCek = (t: TagihanAdmin) => t.status === 'belum' && t.bayar?.status === 'ditinjau';
export const telat = (t: TagihanAdmin) => t.status === 'belum' && t.jatuh_tempo < new Date().toLocaleDateString('sv');
export function StatusTagihan({ t }: { t: TagihanAdmin }) { const [nada, teks] = t.lawan ? (['tunggu', 'Uang balik'] as const) : perluCek(t) ? (['penting', 'Ditahan Midtrans'] as const) : t.status === 'lunas' ? (['aman', 'Lunas'] as const) : t.status === 'batal' ? (['biasa', 'Batal'] as const) : telat(t) ? (['penting', 'Telat'] as const) : (['tunggu', 'Belum dibayar'] as const); return <Lencana nada={nada}>{teks}</Lencana>; }
