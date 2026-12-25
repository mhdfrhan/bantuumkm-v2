'use client';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import type { Shift } from '@bantu/data/tipe';
import { angkaSaja, Formulir, kapan } from '@/komponen/alat';
import { BukaKasir } from '@/komponen/buka-kasir';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const bandingkan = (beda: number) => beda === 0 ? 'Pas!' : `${beda > 0 ? 'Lebih' : 'Kurang'} ${rupiah(Math.abs(beda))}`;
export default function Kas() {
  const { cabang } = useRuang();
  const { boleh } = useRuang();
  const dari = useAmbil(`kas|${cabang}`, async () => {
    const [kini, lama] = await Promise.all([layanan.shift(cabang), layanan.riwayatShift(cabang)]);
    if (!kini.ok) return kini;
    return lama.ok ? { ok: true as const, data: { kini: kini.data, lama: lama.data.isi } } : lama;
  });
  return <Ambil dari={dari}>{({ kini, lama }) => {
    const dulu = lama.filter((s) => s.ditutup && s.id !== kini?.id);
    return (
      <div className="grid gap-4">
        {(!kini || kini.ditutup) && boleh('kas') && <section className="grid animate-naik items-center gap-6 rounded-[2rem] bg-white p-7 sm:p-9 lg:grid-cols-2"><div><h2 className="text-3xl font-extrabold tracking-[-0.04em]">{kini ? 'Mau jualan lagi?' : 'Kasirnya belum dibuka'}</h2><p className="pt-2 text-sekunder">Hitung uang yang ada di laci sekarang, terus buka kasirnya.</p></div><BukaKasir onBeres={dari.ulang} /></section>}
        {!kini && !boleh('kas') && <p className="rounded-[2rem] bg-white p-7 text-lg">Kasirnya belum dibuka.</p>}
        {kini && <Laci key={kini.id} s={kini} onTutup={dari.ulang} />}
        {dulu.length > 0 && <section><h2 className="px-4 pt-3 pb-2.5 text-lg font-extrabold">Sebelumnya</h2><Daftar>{dulu.map((s, n) => { const beda = Number(s.ditutup!.dihitung) - Number(s.seharusnya); return <Baris key={s.id} n={n} judul={kapan(s.ditutup!.waktu)} ket={`${s.oleh}${s.ditutup!.alasan ? `, ${s.ditutup!.alasan}` : ''}`} kanan={<><b>{rupiah(Number(s.ditutup!.dihitung))}</b><Lencana nada={beda ? 'penting' : 'aman'}>{bandingkan(beda)}</Lencana></>} />; })}</Daftar></section>}
      </div>
    );
  }}</Ambil>;
}
function Laci({ s, onTutup }: { s: Shift; onTutup: () => void }) {
  const { cabang, boleh } = useRuang();
  const [uang, aturUang] = useState('');
  const [gerak, aturGerak] = useState<'setor' | 'ambil' | null>(null);
  const seharusnya = Number(s.seharusnya);
  const beda = Number(uang || 0) - seharusnya;
  const pindah = (s.laci ?? []).reduce((a, g) => a + (g.jenis === 'setor' ? 1 : -1) * Number(g.jumlah), 0);
  const baris: [string, string, string][] = [['Uang awal di laci', '', s.modal_awal], ['Tunai yang masuk', '+', s.tunai_masuk], ['Keluar atau dikembaliin', '-', s.tunai_keluar], ...(s.laci?.length ? [[pindah < 0 ? 'Diambil dari laci' : 'Ditambah ke laci', pindah < 0 ? '-' : '+', String(Math.abs(pindah))] as [string, string, string]] : [])];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="relative animate-naik overflow-hidden rounded-[2rem] bg-terang p-7 sm:p-9">
        <Gambar nama="koin" segera className="absolute -right-6 -bottom-8 w-[38%] max-w-56 animate-lompat" style={urut(3)} />
        <h2>Uang tunai yang harusnya ada</h2>
        <UangBesar nilai={seharusnya} />
        <dl className="mt-6 max-w-[72%] sm:max-w-[62%]">{baris.map(([l, tanda, n], i) => <div key={l} className="grid animate-samping py-2" style={urut(i + 2)}><dt>{l}</dt><dd className="text-xl font-extrabold tabular-nums">{Number(n) ? tanda : ''}{rupiah(Number(n))}</dd></div>)}</dl>
        {!s.ditutup && boleh('kas') && <div className="relative mt-5 flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:*:px-2 max-[22rem]:grid-cols-1"><Button variant="putih" onClick={() => aturGerak('ambil')}>Ambil uang</Button><Button variant="putih" onClick={() => aturGerak('setor')}>Tambah uang</Button></div>}
        <p className="mt-4 max-w-[62%] text-base">Dibuka {s.oleh}, {kapan(s.dibuka)}.</p>
      </section>
      <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(2)}>
        {s.ditutup ? (
          <div className="grid justify-items-start gap-2">
            <span className="grid size-16 animate-lompat place-items-center rounded-full bg-terang"><CheckIcon className="size-9" strokeWidth={3} aria-hidden /></span>
            <h2 className="pt-3 text-3xl font-extrabold tracking-[-0.04em]">Udah ditutup</h2><p>Dihitung {rupiah(Number(s.ditutup.dihitung))}, {kapan(s.ditutup.waktu)}.</p>
            <p className="text-xl font-extrabold">{bandingkan(Number(s.ditutup.dihitung) - seharusnya)}</p>{s.ditutup.alasan && <p>Alasannya: {s.ditutup.alasan}</p>}
          </div>
        ) : boleh('kas') ? (
          <>
            <h2 className="text-3xl font-extrabold tracking-[-0.04em]">Tutup hari ini</h2><p className="pt-2 pb-6 text-sekunder">Hitung uang di laci, terus tulis jumlahnya di sini.</p>
            <Formulir tombol="Tutup hari ini" kirim={(d) => layanan.tutupShift(cabang, uang, d('alasan') || null)} onBeres={() => { onTutup(); kabari('Sip, udah ditutup. Istirahat dulu!'); }}>
              {(salah) => <>
                <Isian label="Uang yang kamu hitung" name="dihitung" inputMode="numeric" placeholder="Rp0" value={uang ? rupiah(Number(uang)) : ''} onChange={(e) => aturUang(angkaSaja(e.target.value).slice(0, 11))} salah={salah.dihitung} />
                {uang && <p key={String(beda === 0)} className={cn('animate-lompat rounded-3xl px-6 py-4 text-2xl font-extrabold tracking-[-0.035em] tabular-nums', beda === 0 ? 'bg-mint' : 'bg-peach')} aria-live="polite">{bandingkan(beda)}</p>}
                {uang && beda !== 0 && <Isian label="Kenapa beda?" name="alasan" maxLength={200} placeholder="Misalnya: salah kasih kembalian" salah={salah.alasan} />}
              </>}
            </Formulir>
          </>
        ) : <p className="text-lg">Shift ini masih jalan.</p>}
      </section>
      {!!s.laci?.length && <section className="lg:col-span-2"><h2 className="px-4 pt-3 pb-2.5 text-lg font-extrabold">Uang yang diambil atau ditambah</h2><Daftar>{s.laci.map((g, n) => <Baris key={g.id} n={n} judul={g.alasan} ket={`${kapan(g.waktu)}, ${g.oleh}`} kanan={<><b>{g.jenis === 'ambil' ? '-' : '+'}{rupiah(Number(g.jumlah))}</b><Lencana nada={g.jenis === 'ambil' ? 'tunggu' : 'aman'}>{g.jenis === 'ambil' ? 'Diambil' : 'Ditambah'}</Lencana></>} />)}</Daftar></section>}
      <Panel buka={!!gerak} onBuka={() => aturGerak(null)} tengah judul={gerak === 'ambil' ? 'Ambil uang dari laci' : 'Tambah uang ke laci'} ket={gerak === 'ambil' ? 'Buat disetor ke bank atau dipegang pemilik. Belanja dan biaya dicatat di Pengeluaran.' : 'Misalnya nambah uang kecil buat kembalian. Ini bukan jualan.'}>
        {gerak && <Formulir tombol="Simpan" kirim={(d) => layanan.catatLaci(cabang, { jenis: gerak, jumlah: angkaSaja(d('jumlah')), alasan: d('alasan') })} onBeres={() => { aturGerak(null); onTutup(); kabari('Udah dicatat'); }}>
          {(salah) => <><Isian label="Berapa?" name="jumlah" inputMode="numeric" autoComplete="off" placeholder="Rp0" salah={salah.jumlah} /><Isian label="Buat apa?" name="alasan" maxLength={160} autoComplete="off" placeholder={gerak === 'ambil' ? 'Misalnya: setor ke bank' : 'Misalnya: uang kembalian'} salah={salah.alasan} /></>}
        </Formulir>}
      </Panel>
    </div>
  );
}
