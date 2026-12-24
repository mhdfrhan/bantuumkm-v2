'use client';
import { useState } from 'react';
import { formatPanjang, kapan } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { bisaBanyak } from '@bantu/data/admin-tambahan';
import type { BarisPunya, BarisUsaha, BukuKuota, Dompet, RilisTambahan, StatusPunya, TambahanAdmin } from '@bantu/data/tipe-admin';
import { Formulir } from '@/komponen/alat';
import { PilihBanyak } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { useAdmin } from '@/komponen/ruang';

export const angka = (n: number) => n.toLocaleString('id-ID');
export const NADA_RILIS: Record<RilisTambahan, 'aman' | 'tunggu' | 'biasa'> = { draf: 'biasa', uji: 'tunggu', umum: 'aman', henti: 'biasa' };
export const BAYAR = [{ nilai: 'bulan', teks: 'Tiap bulan' }, { nilai: 'kredit', teks: 'Isi kredit' }, { nilai: 'sekali', teks: 'Sekali beli' }, { nilai: 'jasa', teks: 'Jasa' }];
const STATUS: Record<StatusPunya, ['aman' | 'tunggu' | 'penting' | 'biasa', string]> = { aktif: ['aman', 'Jalan'], habis: ['biasa', 'Udah habis'], tahan: ['tunggu', 'Ditahan'], beku: ['penting', 'Berhenti dulu'], lepas: ['biasa', 'Dilepas'] };
export const StatusHak = ({ status }: { status: StatusPunya }) => <Lencana nada={STATUS[status][0]}>{STATUS[status][1]}</Lencana>;
export const sampai = (p: Pick<BarisPunya, 'sampai' | 'status'>) => (!p.sampai ? 'Nggak ada habisnya' : `${p.status === 'habis' ? 'Habis' : 'Sampai'} ${formatPanjang(p.sampai)}`);

export type NilaiFitur = { tambahan: string; cabang: string[]; jumlah: string };
/** Dipakai waktu kasih gratis dan waktu bikin tagihan, jadi pilihannya selalu sama. */
export function PilihFitur({ semua, usaha, nilai, onUbah, salah }: { semua: TambahanAdmin[]; usaha?: BarisUsaha; nilai: NilaiFitur; onUbah: (n: NilaiFitur) => void; salah: Record<string, string> }) {
  const t = semua.find((x) => x.id === nilai.tambahan);
  return (
    <>
      <IsianPilih label="Fitur tambahan" name="tambahan" value={nilai.tambahan} onChange={(e) => onUbah({ tambahan: e.target.value, cabang: usaha?.daftar_cabang.length === 1 ? [usaha.daftar_cabang[0]!.id] : [], jumlah: '1' })} salah={salah.tambahan} bantu={t ? `${t.guna} ${rupiah(Number(t.harga))} per ${t.per}.` : undefined}>
        <option value="" disabled>Pilih dulu</option>{semua.filter((x) => x.rilis !== 'draf').map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
      </IsianPilih>
      {!semua.some((x) => x.rilis !== 'draf') && <p className="rounded-2xl bg-krem px-5 py-4">Semua fitur masih draf. Buka dulu di Fitur dan paket.</p>}
      {t?.lingkup === 'cabang' && usaha && <PilihBanyak label="Buat cabang mana?" bantu="Cabang yang dibuka nanti nggak ikut otomatis." opsi={usaha.daftar_cabang.map((c) => ({ nilai: c.id, teks: c.nama }))} nilai={nilai.cabang} onUbah={(cabang) => onUbah({ ...nilai, cabang })} salah={salah.cabang} />}
      {t && bisaBanyak(t) && <Isian label="Berapa kali?" name="jumlah" inputMode="numeric" autoComplete="off" value={nilai.jumlah} onChange={(e) => onUbah({ ...nilai, jumlah: e.target.value.replace(/\D/g, '').slice(0, 2) })} salah={salah.jumlah} bantu={t.isi > 1 ? `Jadinya ${angka(Number(nilai.jumlah || 0) * t.isi)} ${t.jatah ?? (t.tagihan === 'kredit' ? 'kredit' : 'baris')}.` : undefined} />}
    </>
  );
}

type Apa = 'tahan' | 'lanjut' | 'lepas' | 'tambah_hari';
const KATA: Record<Apa, [tombol: string, ket: string]> = { tahan: ['Tahan dulu', 'Nggak bisa dipakai sampai dilanjutin. Masa aktifnya tetap jalan.'], lanjut: ['Lanjutin', 'Langsung bisa dipakai lagi.'], lepas: ['Lepas sekarang', 'Fiturnya langsung hilang. Data yang udah dibuat tetap ada, dan uangnya nggak otomatis balik.'], tambah_hari: ['Tambah hari', 'Gratis, tanpa tagihan.'] };
export function AturHak({ p, t, onBeres, onTagih }: { p: BarisPunya; t?: TambahanAdmin; onBeres: (teks: string) => void; onTagih?: () => void }) {
  const { boleh } = useAdmin();
  const [apa, aturApa] = useState<Apa | null>(null);
  const fakta: [string, string][] = [['Buat', p.nama_cabang ?? 'Satu usaha'], ['Masa aktif', sampai(p)], ['Dapatnya', p.gratis ? 'Gratis' : rupiah(Number(p.harga))], ['Sejak', formatPanjang(p.sejak)]];
  const tombol: Apa[] = p.status === 'lepas' || !boleh('usaha', 'ubah') ? [] : [...(p.sampai ? ['tambah_hari' as const] : []), p.tahan ? 'lanjut' : 'tahan', ...(boleh('usaha', 'atur') ? ['lepas' as const] : [])];
  return (
    <>
      <div className="flex items-center justify-between gap-3"><b className="text-lg">{p.nama_usaha}</b><StatusHak status={p.status} /></div>
      <dl className="grid grid-cols-2 gap-5 rounded-3xl bg-abu p-5">{fakta.map(([k, v]) => <div key={k}><dt className="text-base text-sekunder">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl>
      {p.status === 'beku' && <p className="rounded-2xl bg-peach px-5 py-4">Lagi nggak bisa dipakai karena paketnya nggak aktif atau syaratnya belum ada. Begitu beres, jalan lagi sendiri.</p>}
      {p.tahan && <p className="rounded-2xl bg-krem px-5 py-4">Ditahan {kapan(p.tahan.waktu)}. {p.tahan.alasan}</p>}
      {p.lepas && <p className="rounded-2xl bg-krem px-5 py-4">Dilepas {kapan(p.lepas.waktu)}. {p.lepas.alasan}</p>}
      {apa ? <Formulir key={apa} tombol={KATA[apa][0]} ragam={apa === 'lepas' ? 'destructive' : undefined} kirim={(d) => layanan.aturPunya(p.id, apa, { alasan: d('alasan'), hari: Number(d('hari')) })} onBeres={() => onBeres('Udah diatur')}>{(s) => <>
        <p>{KATA[apa][1]} {apa === 'lepas' && t?.berhenti}</p>
        {apa === 'tambah_hari' && <Isian label="Berapa hari?" name="hari" inputMode="numeric" defaultValue="7" salah={s.hari} />}
        <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
      </>}</Formulir>
        : <div className="grid gap-2.5">{onTagih && p.sampai && p.status !== 'lepas' && !p.tahan && boleh('tagihan', 'ubah') && <Button onClick={onTagih}>Bikin tagihan perpanjangan</Button>}{tombol.map((x) => <Button key={x} variant={x === 'lepas' ? 'ghost' : 'secondary'} className={cn(x === 'lepas' && 'text-bahaya')} onClick={() => aturApa(x)}>{KATA[x][0]}</Button>)}</div>}
    </>
  );
}

const JENIS_BUKU: Record<BukuKuota['jenis'], string> = { masuk: 'Isi kuota', pakai: 'Kepakai', koreksi: 'Dibetulin', balik: 'Ditarik' };
export function IsiDompet({ d, t, onBeres }: { d: Dompet; t?: TambahanAdmin; onBeres: (teks: string) => void }) {
  const { boleh } = useAdmin();
  const [betulin, aturBetulin] = useState(false);
  const [arah, aturArah] = useState<'1' | '-1'>('1');
  return (
    <>
      <div className="rounded-3xl bg-hijau p-6 text-white"><p>{d.nama_usaha}, sisa kredit</p><p className="text-4xl font-extrabold tracking-[-0.04em] tabular-nums">{angka(d.saldo)}</p>{d.beku && <p className="pt-2">Lagi berhenti dulu. Sisanya nggak hilang.</p>}</div>
      {boleh('usaha', 'ubah') && (betulin ? <Formulir tombol="Betulin kuota" kirim={(f) => layanan.koreksiKuota(d.usaha_id, d.tambahan, Number(arah) * Number(f('jumlah')), f('alasan'))} onBeres={() => onBeres('Kuotanya udah dibetulin')}>{(s) => <>
        <IsianPilih label="Mau diapain?" value={arah} onChange={(e) => aturArah(e.target.value as '1' | '-1')}><option value="1">Ditambah</option><option value="-1">Dikurangi</option></IsianPilih>
        <Isian label="Berapa kredit?" name="jumlah" inputMode="numeric" autoComplete="off" salah={s.jumlah} />
        <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
      </>}</Formulir> : <Button variant="secondary" onClick={() => aturBetulin(true)}>Betulin kuota</Button>)}
      <section aria-labelledby="buku"><h3 id="buku" className="pb-3 text-lg font-extrabold">Buku kuota</h3>
        <ul className="grid gap-2">{d.buku.map((b) => <li key={b.id} className="flex items-start justify-between gap-4 rounded-2xl bg-abu px-5 py-3.5"><span className="leading-snug"><b>{JENIS_BUKU[b.jenis]}</b><span className="block text-base text-sekunder">{b.ket}. {b.oleh}, {kapan(b.waktu)}</span></span><b className="tabular-nums">{b.jumlah > 0 ? '+' : ''}{angka(b.jumlah)}</b></li>)}</ul>
        <p className="pt-3 text-base text-sekunder">Baris lama nggak bisa diubah. {t?.berhenti}</p>
      </section>
    </>
  );
}
