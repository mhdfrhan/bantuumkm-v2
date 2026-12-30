'use client';
import { useState, type ReactNode } from 'react';
import { CopyIcon } from 'lucide-react';
import type { TanyaWa } from '@bantu/data/tipe-admin';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const SEBAB = { minta_tim: ['Nunggu dibalas', 'penting'], belum_tahu: ['Belum ada bahannya', 'tunggu'], ai_mati: ['AI lagi gangguan', 'biasa'] } as const;

/** Isinya ditulis orang luar, jadi tampil sebagai tulisan biasa dan nomornya nggak bisa ditekan. */
export function PertanyaanWa({ pilih, kosong, tambahan }: { pilih: (x: TanyaWa) => boolean; kosong: ReactNode; tambahan?: (x: TanyaWa, tutup: () => void) => ReactNode }) {
  const { boleh, jalankan } = useAdmin();
  const dari = useAmbil('tanya-wa', () => layanan.daftarTanyaWa());
  const [buka, aturBuka] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const tutup = () => aturBuka(null);
  const bereskan = async (x: TanyaWa) => {
    aturSibuk(true);
    const h = await jalankan(() => layanan.beresTanyaWa(x.id));
    aturSibuk(false);
    if (h.ok) kabari('Pertanyaannya udah beres'); else ingatkan(h.galat.pesan);
    tutup(); dari.ulang();
  };
  return <Ambil dari={dari}>{(semua) => {
    const isi = semua.filter(pilih);
    const x = semua.find((y) => y.id === buka);
    return (
      <>
        {isi.length ? <Daftar>{isi.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} judul={y.tanya} ket={kapan(y.waktu)} kanan={<Lencana nada={SEBAB[y.sebab][1]}>{SEBAB[y.sebab][0]}</Lencana>} />)}</Daftar> : kosong}
        <Panel buka={!!x} onBuka={tutup} judul="Pertanyaan dari WA" ket={x ? kapan(x.waktu) : undefined}>{x && <>
          {x.nomor && <div className="flex items-center gap-2 rounded-2xl bg-mint py-2 pr-2 pl-5"><p className="min-w-0 flex-1 text-xl font-bold tabular-nums wrap-anywhere">{x.nomor.replace(/^\+62/, '0')}</p><button type="button" aria-label="Salin nomornya" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white" onClick={() => void navigator.clipboard.writeText(x.nomor!).then(() => kabari('Nomornya udah disalin'), () => ingatkan('Belum kesalin. Salin manual, ya.'))}><CopyIcon className="size-5" aria-hidden /></button></div>}
          <p className="rounded-3xl bg-abu px-5 py-4 whitespace-pre-wrap wrap-anywhere">{x.tanya}</p>
          <p className="text-sekunder">{x.sebab === 'minta_tim' ? 'Balas dari HP nomor obrolan, di chat orangnya. Kalau isinya nyuruh buka tautan atau kirim data, jangan diikuti.' : 'Nomor HP dan email di sini udah disamarkan. Kalau dibiarin, hilang sendiri sesudah 30 hari.'}</p>
          {tambahan?.(x, tutup)}
          {boleh('tiket', 'ubah') || boleh('tulisan', 'ubah') ? <Button variant={tambahan ? 'secondary' : 'default'} disabled={sibuk} onClick={() => void bereskan(x)}>{x.sebab === 'minta_tim' ? 'Tandai udah dibalas' : 'Tandai beres'}</Button> : null}
        </>}</Panel>
      </>
    );
  }}</Ambil>;
}
