'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import type { BarisUsaha } from '@bantu/data/tipe-admin';
import { Formulir, Saklar } from '@/komponen/alat';
import { Huruf } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, usePilihan } from '@/komponen/ruang';
import { angka, AturHak, IsiDompet, PilihFitur, sampai, StatusHak, type NilaiFitur } from './bagian';

export function TambahanUsaha({ u, onUbah }: { u: BarisUsaha; onUbah: () => void }) {
  const { boleh } = useAdmin();
  const router = useRouter();
  const dari = useAmbil('tambahan-pantau', () => layanan.pantauTambahan());
  const semua = usePilihan('tambahan');
  const [buka, aturBuka] = useState<string | null>(null);
  const [kasih, aturKasih] = useState(false);
  const [lama, aturLama] = useState(false);
  const beres = (teks: string) => { aturBuka(null); aturKasih(false); kabari(teks); dari.ulang(); onUbah(); };
  const cari = (id: string) => semua.find((t) => t.id === id);
  return (
    <Ambil dari={dari}>{(isi) => {
      const punya = isi.punya.filter((p) => p.usaha_id === u.id);
      const kini = punya.filter((p) => p.status !== 'lepas');
      const dompet = isi.dompet.filter((d) => d.usaha_id === u.id);
      const p = punya.find((x) => x.id === buka);
      const d = dompet.find((x) => x.tambahan === buka);
      const tampil = lama ? punya : kini;
      return (
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-3">
            {boleh('tagihan', 'ubah') && <Button onClick={() => router.push(`/tagihan?usaha=${u.id}&jenis=tambahan`)}><PlusIcon />Jual fitur</Button>}
            {boleh('usaha', 'ubah') && <Button variant="secondary" onClick={() => aturKasih(true)}>Kasih gratis</Button>}
            {punya.length > kini.length && <button type="button" aria-pressed={lama} onClick={() => aturLama(!lama)} className="min-h-11 rounded-full px-4 font-bold underline underline-offset-4">{lama ? 'Sembunyiin yang udah dilepas' : 'Lihat yang udah dilepas'}</button>}
          </div>
          {tampil.length > 0 && <section aria-labelledby="punyanya"><h2 id="punyanya" className="px-3 pb-2 text-lg font-extrabold">Fitur yang dipunya</h2><Daftar>{tampil.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} depan={<Huruf teks={cari(x.tambahan)?.nama ?? '?'} mati={x.status !== 'aktif'} />} judul={cari(x.tambahan)?.nama ?? 'Fitur'} ket={[x.nama_cabang, sampai(x)].filter(Boolean).join('. ')} kanan={<><StatusHak status={x.status} /><span className="text-base text-sekunder">{x.gratis ? 'Gratis' : rupiah(Number(x.harga))}</span></>} />)}</Daftar></section>}
          {dompet.length > 0 && <section aria-labelledby="kuotanya"><h2 id="kuotanya" className="px-3 pb-2 text-lg font-extrabold">Kuota</h2><Daftar>{dompet.map((x, n) => <Baris key={x.tambahan} n={n} onTekan={() => aturBuka(x.tambahan)} depan={<Huruf teks={cari(x.tambahan)?.nama ?? '?'} mati={x.beku} />} judul={cari(x.tambahan)?.nama ?? 'Kuota'} ket={`${x.buku.length} catatan`} kanan={<><b>{angka(x.saldo)} kredit</b>{x.beku && <Lencana nada="penting">Berhenti dulu</Lencana>}</>} />)}</Daftar></section>}
          {!tampil.length && !dompet.length && <Keadaan gambar="label" judul="Belum punya fitur tambahan">Jual lewat tagihan, atau kasih gratis buat dicoba dulu.</Keadaan>}
          <Panel buka={!!p || !!d} onBuka={() => aturBuka(null)} judul={cari(p?.tambahan ?? d?.tambahan ?? '')?.nama ?? 'Fitur'}>
            {p && <AturHak key={p.id} p={p} t={cari(p.tambahan)} onBeres={beres} onTagih={() => router.push(`/tagihan?usaha=${u.id}&jenis=tambahan&fitur=${p.tambahan}&punya=${p.id}`)} />}
            {d && <IsiDompet key={d.tambahan} d={d} t={cari(d.tambahan)} onBeres={beres} />}
          </Panel>
          <Panel buka={kasih} onBuka={aturKasih} tengah judul="Kasih gratis" ket="Langsung bisa dipakai, tanpa tagihan.">{kasih && <Kasih u={u} onBeres={() => beres('Udah dikasih')} />}</Panel>
        </div>
      );
    }}</Ambil>
  );
}
function Kasih({ u, onBeres }: { u: BarisUsaha; onBeres: () => void }) {
  const semua = usePilihan('tambahan');
  const [x, aturX] = useState<NilaiFitur>({ tambahan: '', cabang: [], jumlah: '1' });
  const [selamanya, aturSelamanya] = useState(false);
  const bulanan = semua.find((t) => t.id === x.tambahan)?.tagihan === 'bulan';
  return (
    <Formulir tombol="Kasih sekarang" onBeres={onBeres} kirim={(d) => layanan.pasangTambahan(u.id, { ...x, jumlah: Number(x.jumlah), hari: bulanan && !selamanya ? Number(d('hari')) : null, alasan: d('alasan') })}>{(s) => <>
      <PilihFitur semua={semua} usaha={u} nilai={x} onUbah={aturX} salah={s} />
      {bulanan && <Saklar nama="Nggak ada batas waktu" nyala={selamanya} onUbah={aturSelamanya} />}
      {bulanan && !selamanya && <Isian label="Berapa hari?" name="hari" inputMode="numeric" defaultValue="14" salah={s.hari} />}
      <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
      {s.usaha_id && <p role="alert" className="font-bold text-bahaya">{s.usaha_id}</p>}
    </>}</Formulir>
  );
}
