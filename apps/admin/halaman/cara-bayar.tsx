import { useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { CaraBayar } from '@bantu/data/tipe-admin';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { cn } from '@bantu/ui/lib/utils';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const BIAYA: Record<string, string> = {
  sumopod: '0,7% ditambah Rp300, kita yang nanggung. "Charge fee to customer" di akun SumoPod harus mati. Kalau nyala, QRIS-nya nggak dibuka.',
  midtrans: '0,7%, kita yang nanggung. Midtrans nggak ngasih tahu potongannya, jadi yang dicatat perkiraan dari tarifnya.',
  fake: 'Nggak ada biaya.',
};

export function BagianCaraBayar() {
  const dari = useAmbil('cara-bayar', () => layanan.caraBayar());
  return <Ambil dari={dari}>{(semua) => <Pilih semua={semua} muat={dari.ulang} />}</Ambil>;
}

function Pilih({ semua, muat }: { semua: CaraBayar[]; muat: () => void }) {
  const { boleh, jalankan } = useAdmin();
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const bisa = boleh('sistem', 'ubah');
  async function pindah(x: CaraBayar) {
    aturSibuk(x.id);
    const h = await jalankan(() => layanan.simpan('sistem', 'bayar_lewat', { nilai: x.id }));
    aturSibuk(null);
    if (!h.ok) { ingatkan(h.galat.isian.nilai ?? h.galat.pesan); return; }
    kabari(`Pembayaran sekarang lewat ${x.nama}`); muat();
  }
  return (
    <section aria-label="Cara bayar" className="grid gap-5">
      <p className="max-w-[64ch]">Pelanggan bayar pakai QRIS di halaman BantuUMKM. Di sini kamu pilih QRIS-nya dibuat siapa. Yang kodenya udah terbuka tetap diselesaikan di penyedia asalnya, jadi aman dipindah kapan aja.</p>
      <ul className="grid gap-5 lg:grid-cols-2">{semua.map((x) => (
        <li key={x.id} className={cn('grid content-between gap-6 rounded-[2rem] p-6 transition-colors duration-300 sm:p-8', x.dipakai ? 'bg-mint' : 'bg-white')}>
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold tracking-[-0.03em]">{x.nama}</h2>
              <div className="flex flex-wrap gap-2">{x.uji && <Lencana nada="tunggu">Mode uji</Lencana>}{!x.terpasang && <Lencana nada="biasa">Kuncinya belum dipasang</Lencana>}</div>
            </div>
            <dl className="grid gap-4 leading-snug">
              <Fakta nama="Biaya">{BIAYA[x.id]}</Fakta>
              <Fakta nama="Kalau kabar bayarnya hilang">{x.cek_sendiri ? 'Server nanya sendiri ke Midtrans sampai ketahuan lunas.' : x.id === 'fake' ? 'Cuma simulasi.' : 'SumoPod ngirim ulang beberapa kali. Kalau tetap nggak sampai, kirim ulang dari halaman Webhooks mereka.'}</Fakta>
              <Fakta nama="Kabar terakhir masuk">{x.kabar_terakhir ? kapan(x.kabar_terakhir) : 'Belum pernah ada'}{x.menunggu > 0 && `. ${x.menunggu} kode lagi ditunggu`}</Fakta>
              {x.id !== 'fake' && <Alamat isi={ALAMAT.api + x.webhook} terang={x.dipakai} />}
            </dl>
          </div>
          {x.dipakai ? <p className="flex min-h-14 items-center gap-2 font-bold"><CheckIcon className="size-5" aria-hidden />Lagi dipakai</p>
            : <Button size="lg" disabled={!bisa || !x.terpasang || !!sibuk} onClick={() => void pindah(x)}>{sibuk === x.id ? 'Lagi dipindah' : `Pakai ${x.nama}`}</Button>}
        </li>
      ))}</ul>
      {!bisa && <p className="text-sekunder">Peranmu cuma bisa lihat. Yang bisa mindahin punya izin ubah Pengaturan sistem.</p>}
    </section>
  );
}
const Fakta = ({ nama, children }: { nama: string; children: React.ReactNode }) => <div><dt className="font-bold">{nama}</dt><dd className="pt-0.5">{children}</dd></div>;
function Alamat({ isi, terang }: { isi: string; terang: boolean }) {
  const [salin, aturSalin] = useState(false);
  return (
    <Fakta nama="Alamat webhook">
      <span className={cn('flex items-center justify-between gap-2 rounded-2xl py-1.5 pr-1.5 pl-4', terang ? 'bg-white' : 'bg-abu')}><span className="min-w-0 text-base wrap-anywhere">{isi}</span>
        <button type="button" aria-label="Salin alamat webhook" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-mint" onClick={async () => { try { await navigator.clipboard.writeText(isi); aturSalin(true); setTimeout(() => aturSalin(false), 1600); } catch { ingatkan('Belum kesalin. Salin manual, ya.'); } }}>{salin ? <CheckIcon className="size-5" aria-hidden /> : <CopyIcon className="size-5" aria-hidden />}</button></span>
    </Fakta>
  );
}
