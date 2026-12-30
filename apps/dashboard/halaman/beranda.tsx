'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ChevronRightIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { UangBesar } from '@bantu/ui/components/uang';
import { Tren } from '@bantu/ui/components/tren';
import { Angka, rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { PEMILIK } from '@bantu/data/peran';
import { dicekToko } from '@bantu/data/notifikasi';
import { cariModul } from '@bantu/data/peta';
import type { Periode, Ringkasan } from '@bantu/data/tipe';
import { jamKe } from '@bantu/data/waktu';
import { formatHari, formatHariPanjang, formatJam, formatPanjang, formatTanggal } from '@/komponen/alat';
import { AjakEmail } from '@/komponen/akunku';
import { layanan } from '@/komponen/layanan';
import { useBelum } from '@/komponen/notifikasi';
import { DaftarPermintaan } from '@/komponen/permintaan';
import { KartuAbsen } from '@/komponen/kartu-absen';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import Utama, { punyaBlok } from './kerja/utama';

const PERIODE = [{ nilai: 'hari', teks: 'Hari ini' }, { nilai: 'minggu', teks: '7 hari' }, { nilai: 'bulan', teks: '30 hari' }] as const;
const LALU: Record<Periode, string> = { hari: 'Kemarin seharian', minggu: '7 hari sebelumnya', bulan: '30 hari sebelumnya' };
const JUDUL: Record<Periode, string> = { hari: 'Paling rame jam berapa?', minggu: 'Hari mana yang paling laku?', bulan: 'Sebulan ini naik atau turun?' };
const AKSI: Record<string, [string, NamaGambar]> = {
  kasir: ['Mulai jualan', 'koin'], katalog: ['Tambah jualan', 'label'], stok: ['Cek stok', 'dus'], pembelian: ['Cek belanjaan', 'truk'], dapur: ['Lihat antrean', 'kopi'], pekerjaan: ['Terima pesanan', 'baju'], servis: ['Terima servis', 'servis'],
  jadwal: ['Catat jadwal', 'gunting'], sewa: ['Catat sewa', 'kamera'], pesanan: ['Terima pesanan', 'truk'], produksi: ['Mulai produksi', 'roti'], proyek: ['Lihat proyek', 'laptop'],
  pelanggan: ['Cari pelanggan', 'label'], pengeluaran: ['Uang keluar', 'koin'], kas: ['Hitung laci', 'toko'],
};
const sapa = () => { const j = jamKe(); return j < 11 ? 'Pagi' : j < 15 ? 'Siang' : j < 18 ? 'Sore' : 'Malam'; };
const labelTren = (w: string, p: Periode) => p === 'hari' ? { label: formatJam(w).slice(0, 2), panjang: `Mulai jam ${formatJam(w)}` }
  : p === 'minggu' ? { label: formatHari(w), panjang: formatHariPanjang(w) }
    : { label: formatTanggal(w), panjang: `Mulai ${formatTanggal(w)}` };

export default function Beranda() {
  const { bisnis, cabangId, peran } = useRuang();
  const [periode, aturPeriode] = useState<Periode>('hari');
  const dari = useAmbil(`${bisnis.id}|${cabangId}|${peran}|${periode}`, () => layanan.ringkasan(bisnis.id, cabangId, periode));
  const [akhir, simpanAkhir] = useState<Ringkasan | null>(null);
  if (dari.data && dari.data !== akhir) simpanAkhir(dari.data);
  /* Saat ganti periode, angka lama tetap tampil lalu berjalan ke angka baru. */
  const tampil = dari.data ?? (dari.galat ? null : akhir);
  return <Ambil dari={{ ...dari, data: tampil }}>{(r) => <IsiBeranda r={r} periode={periode} onPeriode={aturPeriode} />}</Ambil>;
}

function IsiBeranda({ r, periode, onPeriode }: { r: Ringkasan; periode: Periode; onPeriode: (p: Periode) => void }) {
  const { sesi, bisnis, menu, boleh, hak, aktif, peran } = useRuang();
  const dicek = [...dicekToko(useBelum()), ...r.perlu_dicek];
  const tema = temaPola(bisnis.pola);
  const masuk = r.angka.find((a) => a.kunci === 'masuk');
  const lain = r.angka.filter((a) => a.kunci !== 'masuk');
  const kosong = !!masuk && Number(masuk.nilai) === 0 && Number(masuk.pembanding ?? 0) === 0;
  const aksi = [...new Set([...menu.map((m) => m.modul), 'pengeluaran', 'kas', 'katalog', 'pelanggan'])].filter((k) => AKSI[k] && boleh(k)).slice(0, 4);
  const blok = punyaBlok(bisnis.pola);
  const cepat = [...new Set([...menu.map((m) => m.modul), 'pelanggan', 'katalog', 'pengeluaran', 'kas'])].filter((k) => k !== blok && AKSI[k] && boleh(k)).slice(0, 3);
  const gambar = <Gambar nama={tema.gambar} segera className="-mr-3 -mb-12 w-[38%] max-w-[210px] shrink-0 animate-lompat" style={urut(3)} />;
  const adaTren = !kosong && r.tren.length > 0;
  return (
    <div className="grid gap-4 xl:grid-cols-3">
      {blok && hak(blok) ? <>
        <Utama />
        <section className="animate-naik rounded-[2rem] bg-white p-6 sm:p-7" style={urut(1)}>
          <p className="font-bold">{sapa()}, {sesi.pengguna.nama}</p>
          {masuk && <><p className="pt-5">Uang masuk</p><UangBesar nilai={Number(masuk.nilai)} paling={2.5} /><p className="pt-1 text-base text-sekunder">{masuk.pembanding ? `${LALU[periode]} ${rupiah(Number(masuk.pembanding))}` : 'Belum ada data sebelumnya.'}</p>
            <Pilihan nama="periode" label="Periode" labelTersembunyi opsi={PERIODE} nilai={periode} onUbah={onPeriode} className="mt-5 grid-cols-3" kelasOpsi="min-h-11 px-2 text-base" /></>}
        </section>
        <nav aria-label="Aksi cepat" className="grid content-start gap-1 rounded-[2rem] bg-white p-3">{cepat.map((k) => <Link key={k} href={`/${k}`} className="flex min-h-[68px] items-center gap-4 rounded-3xl px-3 transition-colors hover:bg-abu"><Gambar nama={AKSI[k]![1]} kecil className="size-12 object-contain" /><b className="flex-1 text-lg">{AKSI[k]![0]}</b><ChevronRightIcon className="size-5 text-sekunder" aria-hidden /></Link>)}</nav>
      </> : <>
      <section className={cn('min-h-[300px] animate-naik overflow-hidden rounded-[2rem] p-7 sm:p-9', aksi.length ? 'xl:col-span-2' : 'xl:col-span-3', tema.alas)}>
        {/* Angkanya punya baris sendiri selebar kartu, gambarnya di bawah. Uang sebesar apa pun nggak ketabrak. */}
        <div className="flex h-full flex-col">
          <p className="text-lg font-bold">{sapa()}, {sesi.pengguna.nama}</p>
          {masuk ? (
            <>
              <p className="pt-7">Uang masuk</p>
              <UangBesar nilai={Number(masuk.nilai)} />
              <div className="mt-auto grid grid-cols-[1fr_min(38%,200px)] items-end pt-4 gap-x-6 [&>img]:w-full max-sm:[&>img]:mb-0 sm:[&>img]:col-start-2 sm:[&>img]:row-span-2 sm:[&>img]:row-start-1">
              <p className="min-w-0 pt-2">{masuk.pembanding ? <>{LALU[periode]} <b className="whitespace-nowrap">{rupiah(Number(masuk.pembanding))}</b></> : 'Belum ada data sebelumnya.'}</p>
              <Pilihan nama="periode" label="Periode" labelTersembunyi alas="putih" opsi={PERIODE} nilai={periode} onUbah={onPeriode} className="mt-6 grid-cols-[repeat(3,auto)] justify-start max-sm:col-span-2 max-sm:row-start-2 max-sm:mt-4 max-sm:grid-cols-3 max-sm:justify-stretch" kelasOpsi="min-h-11 px-5 max-sm:px-2" />
              {gambar}
              </div>
            </>
          ) : <div className="mt-auto flex items-end justify-between gap-6"><p className="max-w-[12ch] pt-6 text-[clamp(2.25rem,6vw,3.75rem)] leading-[1.06] font-extrabold tracking-[-0.05em]">Semangat kerjanya!</p>{gambar}</div>}
        </div>
      </section>
      {aksi.length > 0 && (
        <nav aria-label="Aksi cepat" className="grid grid-cols-2 gap-3">
          {aksi.map((k, n) => (
            <Link key={k} href={`/${k}`} style={urut(n + 2)} className={cn('group flex animate-naik gap-2 rounded-[2rem] p-5 transition-[scale] duration-200 ease-pegas active:scale-96', n === 0 ? 'bg-hijau text-white' : 'bg-white', n === 0 && aksi.length % 2 ? 'col-span-2 items-center gap-4' : 'min-h-36 flex-col justify-between')}>
              <Gambar nama={AKSI[k]![1]} kecil className="size-16 object-contain transition-transform duration-300 ease-pegas group-hover:-rotate-8 group-hover:scale-112" /><b className="text-lg leading-tight">{AKSI[k]![0]}</b>
            </Link>
          ))}
        </nav>
      )}
      </>}
      <DaftarPermintaan />
      <AjakEmail className="xl:col-span-3" />
      {aktif('absensi') && hak('absensi') && peran !== PEMILIK && <KartuAbsen className="xl:col-span-3" />}
      {kosong && <LangkahAwal />}
      {adaTren && <section className="flex animate-naik flex-col rounded-[2rem] bg-white p-6 sm:p-8 xl:col-span-3" style={urut(3)}><Tren key={periode} judul={JUDUL[periode]} titik={r.tren.map((t) => ({ ...labelTren(t.tanggal, periode), nilai: Number(t.nilai) }))} /></section>}
      <div className={cn('grid gap-4 xl:col-span-3', lain.length > 0 && 'lg:grid-cols-2')}>
        {lain.length > 0 && (
          <ul className="flex animate-naik flex-col rounded-[2rem] bg-white p-3" style={urut(4)}>
            {lain.map((a) => <li key={a.kunci} className="flex flex-1"><Link href={`/${a.tautan}`} className="flex min-h-[68px] flex-1 items-center gap-3 rounded-3xl px-4 py-2 transition-colors hover:bg-abu"><span className="flex flex-1 flex-wrap items-center justify-between gap-x-4"><span className="leading-snug">{a.label}</span><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums"><Angka nilai={Number(a.nilai)} format={a.satuan === 'rupiah' ? rupiah : String} /></b></span><ChevronRightIcon className="size-5 shrink-0 text-sekunder" aria-hidden /></Link></li>)}
          </ul>
        )}
        <section className="animate-naik rounded-[2rem] bg-white p-3" style={urut(5)}>
          <h2 className="px-4 pt-3 pb-1 text-xl font-extrabold tracking-[-0.03em]">Perlu dicek</h2>
          {dicek.length ? <ul>{dicek.map((p) => <li key={p.id}><Link href={`/${p.tautan}`} className="flex min-h-16 items-center gap-3.5 rounded-3xl px-3 py-2.5 leading-snug transition-colors hover:bg-abu"><span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl', p.tingkat === 'penting' ? 'bg-peach' : 'bg-biru')}>{p.tingkat === 'penting' ? <TriangleAlertIcon className="size-5" aria-label="Penting" /> : <InfoIcon className="size-5" aria-label="Info" />}</span><span className="flex-1">{p.teks}</span></Link></li>)}</ul>
            : <p className="px-4 pt-1 pb-4 text-sekunder">Aman, nggak ada yang nunggu kamu.</p>}
        </section>
      </div>
      <KabarTim />
      <p className="px-2 text-base text-sekunder xl:col-span-3">Diperbarui {formatPanjang(r.diperbarui)}, {formatJam(r.diperbarui)}.</p>
    </div>
  );
}

/** Kabar dari tim BantuUMKM. Cuma muncul buat pemilik. */
function KabarTim() {
  const { bisnis } = useRuang();
  const { data } = useAmbil('kabar-tim', () => layanan.kabarTim(bisnis.id));
  return data?.length ? <ul className="grid gap-3 xl:col-span-3">{data.map((k) => <li key={k.id} className={cn('rounded-[2rem] px-7 py-5', k.nada === 'penting' ? 'bg-peach' : 'bg-biru')}><b className="block text-lg">{k.judul}</b>{k.isi}</li>)}</ul> : null;
}
function LangkahAwal() {
  const { menu, boleh } = useRuang();
  const kerja = menu.find((m) => !m.bagian && m.modul !== 'ringkasan' && m.modul !== 'katalog' && boleh(m.modul));
  const langkah = [
    boleh('katalog') && { k: 'katalog', judul: 'Isi yang kamu jual', ket: 'Mulai dari tiga yang paling laku aja.' },
    kerja && { k: kerja.kunci, judul: `Coba menu ${kerja.label}`, ket: cariModul(kerja.modul)!.guna },
    boleh('karyawan') && { k: 'karyawan', judul: 'Ajak karyawanmu', ket: 'Kamu yang nentuin mereka boleh lihat apa.' },
  ].filter((x) => !!x);
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-6 sm:p-8 xl:col-span-3" style={urut(3)}>
      <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Mulai dari sini, yuk</h2>
      <ol className="mt-5 grid gap-3 md:grid-cols-3">{langkah.map((l, n) => <li key={l.k} className="animate-naik" style={urut(n + 4)}><Link href={`/${l.k}`} className="flex h-full items-start gap-4 rounded-3xl bg-abu p-5 transition-[scale,background-color] duration-200 ease-pegas hover:bg-mint active:scale-97"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-hijau font-extrabold text-white">{n + 1}</span><span><b className="block text-lg leading-snug">{l.judul}</b><span className="text-base text-sekunder">{l.ket}</span></span></Link></li>)}</ol>
    </section>
  );
}
