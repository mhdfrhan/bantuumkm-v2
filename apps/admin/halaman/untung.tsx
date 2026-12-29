'use client';
import { useState } from 'react';
import Link from 'next/link';
import { angkaSaja } from '@bantu/ui/components/alat';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { UangBesar } from '@bantu/ui/components/uang';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { cn } from '@bantu/ui/lib/utils';
import type { BarangUntung, HitungUntung, SumberUang, Untung } from '@bantu/data/tipe-admin';
import { formatPanjang } from '@bantu/data/waktu';
import { Formulir, Saklar, Saring, TombolUnduh } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';
import { KELOMPOK } from './pengeluaran';

const SUMBER: Record<SumberUang, [nama: string, satuan: string]> = {
  paket: ['Sewa paket', 'bulan'], khusus: ['Alur khusus', 'bulan'], bulan: ['Fitur tambahan bulanan', 'bulan'], kredit: ['Fitur tambahan isi ulang', 'kali'],
  sekali: ['Fitur tambahan sekali beli', 'kali'], jasa: ['Jasa dari tim', 'kali'], perangkat: ['Alat kasir', 'barang'], lain: ['Tagihan lain', 'tagihan'],
};
/* Warnanya ikut artinya, bukan ikut urutan: untung selalu hijau, modal selalu kuning. */
const WARNA = { modal: 'bg-[#d98a00]', untung: 'bg-[#007a50]', kosong: 'bg-[#c3cdc7]' };
const uang = (x: string) => rupiah(Number(x));
const persen = (n: number | null) => (n === null ? '' : `${n.toLocaleString('id-ID')}%`);
const namaBulan = (b: string, pendek = false) => new Date(`${b}-01T00:00:00`).toLocaleDateString('id-ID', pendek ? { month: 'short' } : { month: 'long', year: 'numeric' });
const rugi = (b: BarangUntung) => b.harga.some((h) => Number(h.untung ?? 0) < 0);
const kosong = (b: BarangUntung) => b.modal === null && !b.dihitung;

export function BagianUntung() {
  const [lama, aturLama] = useState<'1' | '3' | '6' | '12'>('1');
  const dari = useAmbil(`untung|${lama}`, () => layanan.untung(Number(lama)));
  return (
    <>
      <Saring label="Rentang waktu" nilai={lama} onUbah={aturLama} opsi={[{ nilai: '1', teks: 'Bulan ini' }, { nilai: '3', teks: '3 bulan' }, { nilai: '6', teks: '6 bulan' }, { nilai: '12', teks: '12 bulan' }]} />
      <Ambil dari={dari}>{(u) => <Isi u={u} onUbah={dari.ulang} />}</Ambil>
    </>
  );
}

function Isi({ u, onUbah }: { u: Untung; onUbah: () => void }) {
  const bersih = Number(u.bersih);
  const [saring, aturSaring] = useState<'semua' | 'kosong' | 'rugi' | 'laku'>('semua');
  const [buka, aturBuka] = useState<BarangUntung | null>(null);
  const { total } = u;
  const belum = u.barang.filter(kosong).length;
  const barang = u.barang.filter((b) => (saring === 'kosong' ? kosong(b) : saring === 'rugi' ? rugi(b) : saring === 'laku' ? b.terjual > 0 : true));
  const puncak = Math.max(1, ...u.sumber.map((s) => Math.max(Number(s.omset), Number(s.modal))));
  /* Semua yang kejual belum ada modalnya, jadi angka minus di sini cuma biaya QRIS, bukan rugi. */
  const keluar = Number(u.pengeluaran.total);
  const buta = total.persen === null && Number(total.tanpa_modal) > 0;
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section aria-label="Untung bersih" className={cn('grid content-between gap-6 rounded-[2rem] p-6 sm:p-8', buta ? 'bg-krem' : bersih < 0 ? 'bg-peach' : 'bg-hijau text-white')}>
          <div><p>{!buta && bersih < 0 ? 'Rugi bersih' : 'Untung bersih'}</p>{buta ? <p className="pt-1 text-3xl font-extrabold tracking-[-0.04em]">Belum bisa dihitung</p> : <UangBesar nilai={bersih} className="pt-1" />}</div>
          <p className="max-w-[46ch]">{buta ? 'Isi dulu modal barang yang kejual.' : total.persen === null ? (keluar > 0 ? 'Belum ada yang kejual, tapi pengeluarannya udah jalan.' : 'Belum ada yang kejual.') : <>Sebelum biaya QRIS dan pengeluaran, untungnya <b className="tabular-nums">{uang(total.untung)}</b> atau {persen(total.persen)} dari omset yang modalnya udah diisi.</>}</p>
        </section>
        <dl className="grid content-start gap-3 sm:grid-cols-2 sm:[&>:last-child:nth-child(odd)]:col-span-2">
          <Fakta nama="Omset" nilai={total.omset} ket="Uang masuk, udah dikurangi yang dibalikin." />
          <Fakta nama="Modal" nilai={total.modal} ket={Number(u.modal_perkiraan) > 0 ? `${uang(u.modal_perkiraan)} di antaranya masih perkiraan. Isi modal aslinya biar pas.` : 'Yang kamu keluarin buat jualan ini.'} />
          <Fakta nama="Biaya QRIS yang kita tanggung" nilai={u.biaya.ditanggung} ket={Number(u.biaya.perkiraan) > 0 ? `${uang(u.biaya.perkiraan)} di antaranya perkiraan, karena Midtrans nggak ngasih tahu potongannya.` : 'Dipotong penyedia bayar dari uang yang masuk.'} />
          <Fakta nama="Pengeluaran" nilai={u.pengeluaran.total} ket={keluar > 0 ? `${u.pengeluaran.kelompok.filter((k) => Number(k.jumlah) > 0).map((k) => `${KELOMPOK[k.jenis]} ${uang(k.jumlah)}`).join(', ')}.` : 'Sewa server, gaji, iklan, dan lainnya.'} ke="/tagihan?bagian=pengeluaran" />
          <Fakta nama="Ongkir alat" nilai={u.ongkir} ket="Titipan buat kurir, nggak dihitung untung." />
        </dl>
      </div>
      {Number(total.tanpa_modal) > 0 && <section aria-label="Modal belum diisi" className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-krem p-6"><p className="max-w-[60ch]"><b className="block">{uang(total.tanpa_modal)} belum ikut dihitung untungnya</b>Modalnya belum kamu isi. Kalau memang nggak ada modalnya, isi 0.</p><button type="button" onClick={() => { aturSaring('kosong'); document.getElementById('barangnya')?.scrollIntoView({ behavior: 'smooth' }); }} className="min-h-11 rounded-2xl bg-white px-5 font-bold transition-[scale] duration-200 ease-pegas active:scale-94">Isi modalnya</button></section>}

      <section aria-labelledby="sumbernya" className="rounded-[2rem] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2"><h2 id="sumbernya" className="text-xl font-extrabold tracking-[-0.03em]">Dari mana uangnya</h2><Legenda /></div>
        <ul className="grid gap-x-12 gap-y-7 pt-6 xl:grid-cols-2">{u.sumber.map((s, n) => (
          <li key={s.jenis}>
            <div className="flex items-baseline justify-between gap-4 pb-2"><b>{SUMBER[s.jenis][0]}</b><b className="tabular-nums">{uang(s.omset)}</b></div>
            <Tumpuk h={s} puncak={puncak} n={n} nama={SUMBER[s.jenis][0]} />
            <p className="pt-2 text-base text-sekunder tabular-nums">{s.terjual || Number(s.omset) || Number(s.modal) ? <>{ringkas(s)}. Kejual {s.terjual.toLocaleString('id-ID')} {SUMBER[s.jenis][1]}.</> : 'Belum ada yang kejual'}</p>
          </li>
        ))}</ul>
      </section>

      {!!u.biaya.per?.length && <PerPenyedia per={u.biaya.per} />}

      {u.bulan.length > 1 && <PerBulan bulan={u.bulan} />}
      <section aria-label="Laporan keuangan" className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-white p-6 sm:px-8"><p className="max-w-[60ch]"><b className="block">Laporan tiap bulan</b>Omset, modal, biaya QRIS, pengeluaran, sampai untung bersihnya.</p><TombolUnduh apa="untung-bulanan" baris={() => tabelBulan(u.bulan)} /></section>

      <section id="barangnya" aria-labelledby="judul-barang" className="scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 px-1 pb-4"><div><h2 id="judul-barang" className="text-xl font-extrabold tracking-[-0.03em]">Untung tiap jualan</h2><p className="pt-1 text-sekunder">Tekan salah satu buat isi modalnya.</p></div>
          <TombolUnduh apa="untung" baris={() => [['Kelompok', 'Nama', 'Dijual', 'Harga jual', 'Modal', 'Modal perkiraan', 'Paling murah biar aman', 'Untung', 'Persen', 'Kejual', 'Omset', 'Modal keluar', 'Untung jadi'], ...u.barang.flatMap((b) => b.harga.map((h, n) => [SUMBER[b.sumber][0], b.harga.length > 1 ? `${b.nama}, ${h.nama}` : b.nama, b.dijual ? 'ya' : 'belum', h.jual, h.modal ?? '', b.perkiraan ? 'ya' : '', b.aman === null ? '' : Number(b.aman) * h.kali, h.untung ?? '', h.persen ?? '', ...(n ? ['', '', '', ''] : [b.terjual, b.hasil.omset, b.hasil.modal, b.hasil.untung])]))]} /></div>
        <Saring label="Saring jualan" nilai={saring} onUbah={aturSaring} opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'laku', teks: 'Yang kejual' }, { nilai: 'kosong', teks: `Modal belum diisi (${belum})` }, { nilai: 'rugi', teks: `Rugi (${u.barang.filter(rugi).length})` }]} />
        {barang.length ? <div className="grid gap-5">{(Object.keys(SUMBER) as SumberUang[]).map((k) => { const isi = barang.filter((b) => b.sumber === k); return isi.length > 0 && <section key={k} aria-label={SUMBER[k][0]}><h3 className="px-3 pb-2 font-bold">{SUMBER[k][0]}</h3><Daftar>{isi.map((b, n) => <Baris key={`${b.jenis}${b.id}`} n={Math.min(n, 12)} onTekan={() => aturBuka(b)} judul={b.nama} ket={ketBarang(b)} kanan={<TandaUntung b={b} />} />)}</Daftar></section>; })}</div>
          : <Keadaan gambar="koin" judul="Nggak ada yang cocok">Ganti saringannya buat lihat yang lain.</Keadaan>}
      </section>
      <p className="px-3 text-base text-sekunder">Saldo pelanggan dan uang jualan usaha mereka bukan uang BantuUMKM, jadi nggak pernah masuk ke sini. Waktu ada yang naik paket, modal bulan lama dan baru sama-sama dihitung, jadi untungnya nggak kebesaran.</p>
      <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul={buka?.nama ?? 'Modal'}>{buka && <IsiModal key={buka.id} b={buka} onBeres={() => { aturBuka(null); kabari('Modalnya udah kecatat'); onUbah(); }} />}</Panel>
    </div>
  );
}

/** Dicocokkan tim dengan laporan di halaman penyedianya, jadi angkanya ditulis apa adanya. */
const PerPenyedia = ({ per }: { per: NonNullable<Untung['biaya']['per']> }) => (
  <section aria-labelledby="lewat-mana" className="rounded-[2rem] bg-white p-6 sm:p-8">
    <h2 id="lewat-mana" className="text-xl font-extrabold tracking-[-0.03em]">Lewat penyedia bayar</h2>
    <p className="max-w-[64ch] pt-1 text-sekunder">Uang yang dibayar pelanggan, dikurangi biayanya, sama dengan yang masuk ke BantuUMKM. Yang kebayar dobel ikut dihitung.</p>
    <ul className="grid gap-4 pt-5">{per.map((x) => (
      <li key={x.nama} className="grid gap-x-6 gap-y-4 rounded-3xl bg-abu p-5 sm:grid-cols-2 xl:grid-cols-4 xl:items-center">
        <p><b className="block text-lg">{x.nama}</b><span className="text-base text-sekunder">{x.transaksi.toLocaleString('id-ID')} pembayaran</span></p>
        {[['Dibayar pelanggan', Number(x.masuk) + Number(x.total)], ['Biaya', Number(x.total)], ['Masuk ke BantuUMKM', Number(x.masuk)]].map(([nama, n]) => <p key={nama}><span className="block text-base text-sekunder">{nama}</span><b className="text-xl tracking-[-0.02em] whitespace-nowrap tabular-nums">{rupiah(Number(n))}</b></p>)}
      </li>
    ))}</ul>
  </section>
);
const Fakta = ({ nama, nilai, ket, ke }: { nama: string; nilai: string; ket: string; ke?: string }) => <div className="rounded-3xl bg-white p-5"><dt>{nama}</dt><dd className="pt-1 text-2xl font-extrabold tracking-[-0.03em] whitespace-nowrap">{uang(nilai)}</dd><dd className="pt-1.5 text-base leading-snug text-sekunder">{ket}{ke && <Link href={ke} className="flex min-h-11 items-end font-bold text-teks underline underline-offset-4">Lihat dan catat</Link>}</dd></div>;
const Tanda = ({ warna, children }: { warna: string; children: string }) => <li className="flex items-center gap-2"><span aria-hidden className={cn('size-3 rounded-[4px]', warna)} />{children}</li>;
const Legenda = () => <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base text-sekunder"><Tanda warna={WARNA.modal}>Modal</Tanda><Tanda warna={WARNA.untung}>Untung</Tanda><Tanda warna={WARNA.kosong}>Modal belum diisi</Tanda></ul>;
function ringkas(h: HitungUntung) {
  const kena = Number(h.omset) !== Number(h.tanpa_modal) || Number(h.modal) > 0;
  return [kena && `Modal ${uang(h.modal)}, ${Number(h.untung) < 0 ? `rugi ${rupiah(-Number(h.untung))}` : `untung ${uang(h.untung)}`}${h.persen === null ? '' : ` (${persen(h.persen)})`}`, Number(h.tanpa_modal) > 0 && `${uang(h.tanpa_modal)} belum ada modalnya`].filter(Boolean).join('. ');
}
/** Satu batang = omset. Isinya modal, untung, dan yang modalnya belum diisi. Kalau rugi, batang modalnya lebih panjang dari omsetnya. */
const potongan = (h: HitungUntung) => ([['modal', Number(h.modal)], ['untung', Math.max(0, Number(h.untung))], ['kosong', Math.max(0, Number(h.tanpa_modal))]] as const).filter(([, v]) => v > 0);
function Tumpuk({ h, puncak, n, nama }: { h: HitungUntung; puncak: number; n: number; nama: string }) {
  return (
    <span role="img" aria-label={`${nama}: ${ringkas(h) || 'belum ada uang masuk'}`} title={ringkas(h) || undefined} className="flex h-4 w-full overflow-hidden rounded-full bg-abu">
      <span className="flex h-full origin-left animate-panjang gap-0.5" style={{ ...urut(n), width: `${potongan(h).reduce((a, [, v]) => a + v, 0) / puncak * 100}%` }}>{potongan(h).map(([k, v]) => <span key={k} className={cn('h-full min-w-1 last:rounded-r-md', WARNA[k])} style={{ flex: `${v} 1 0` }} />)}</span>
    </span>
  );
}
const tabelBulan = (bulan: Untung['bulan']) => [['Bulan', 'Omset', 'Modal belum diisi', 'Modal', 'Untung sebelum biaya QRIS', 'Biaya QRIS yang kita tanggung', 'Pengeluaran', 'Untung bersih'], ...bulan.map((b) => [b.bulan, b.omset, b.tanpa_modal, b.modal, b.untung, b.biaya, b.pengeluaran, b.bersih])];
function PerBulan({ bulan }: { bulan: Untung['bulan'] }) {
  const [pilih, aturPilih] = useState(bulan.length - 1);
  const kini = bulan[pilih] ?? bulan.at(-1)!;
  const puncak = Math.max(1, ...bulan.map((b) => potongan(b).reduce((a, [, v]) => a + v, 0)));
  return (
    <figure className="rounded-[2rem] bg-white p-6 sm:p-8">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2"><span className="text-xl font-extrabold tracking-[-0.03em]">Tiap bulan</span><Legenda /></figcaption>
      <p aria-live="polite" className="pt-3 text-base text-sekunder tabular-nums"><b className="text-teks">{namaBulan(kini.bulan)}, omset {uang(kini.omset)}</b>. {ringkas(kini) || 'Belum ada uang masuk'}.{Number(kini.biaya) + Number(kini.pengeluaran) > 0 && <> {[Number(kini.biaya) > 0 && `Biaya QRIS ${uang(kini.biaya)}`, Number(kini.pengeluaran) > 0 && `${Number(kini.biaya) > 0 ? 'pengeluaran' : 'Pengeluaran'} ${uang(kini.pengeluaran)}`].filter(Boolean).join(', ')}{(kini.persen !== null || Number(kini.tanpa_modal) === 0) && <>, {Number(kini.bersih) < 0 ? 'rugi' : 'untung'} bersih <b className="text-teks">{rupiah(Math.abs(Number(kini.bersih)))}</b></>}.</>}</p>
      <ul className="mt-5 flex h-56 items-stretch gap-1 border-b-2 border-garis">{bulan.map((b, i) => (
        <li key={b.bulan} className="min-w-0 flex-1">
          <button type="button" aria-pressed={i === pilih} aria-label={`${namaBulan(b.bulan)}, omset ${uang(b.omset)}. ${ringkas(b)}`} onPointerEnter={() => aturPilih(i)} onFocus={() => aturPilih(i)} onClick={() => aturPilih(i)} className="flex h-full w-full items-end justify-center rounded-t-xl transition-colors duration-200 aria-pressed:bg-abu">
            <span className="flex w-full max-w-6 origin-bottom animate-tumbuh flex-col-reverse gap-0.5" style={{ ...urut(i), height: `${potongan(b).reduce((a, [, v]) => a + v, 0) / puncak * 100}%` }}>{potongan(b).map(([k, v]) => <span key={k} className={cn('w-full last:rounded-t-[4px]', WARNA[k])} style={{ flex: `${v} 1 0` }} />)}</span>
          </button>
        </li>
      ))}</ul>
      <div aria-hidden className="flex gap-1 pt-2">{bulan.map((b, i) => <span key={b.bulan} className={cn('min-w-0 flex-1 text-center text-[0.9375rem]', i === pilih ? 'font-bold' : 'text-sekunder')}>{namaBulan(b.bulan, true)}</span>)}</div>
    </figure>
  );
}

function ketBarang(b: BarangUntung) {
  const h = b.harga[0];
  return [h ? `Jual ${uang(h.jual)}` : 'Belum ada harganya', b.modal !== null ? `modal ${b.perkiraan ? 'kira-kira ' : ''}${uang(b.modal)}` : null, !b.dijual && 'belum dijual', b.terjual > 0 && `kejual ${b.terjual.toLocaleString('id-ID')}`].filter(Boolean).join(', ');
}
function TandaUntung({ b }: { b: BarangUntung }) {
  const h = b.harga[0];
  if (b.modal === null) return <Lencana nada="tunggu">{b.dihitung ? 'Isi dulu modal isinya' : 'Modal belum diisi'}</Lencana>;
  if (!h || h.untung === null) return <span className="text-base text-sekunder">Belum bisa dihitung</span>;
  const minus = Number(h.untung) < 0;
  return <><b>{minus ? `Rugi ${rupiah(-Number(h.untung))}` : `Untung ${uang(h.untung)}`}</b><Lencana nada={minus ? 'penting' : 'aman'}>{persen(h.persen) || '0%'}</Lencana></>;
}

function IsiModal({ b, onBeres }: { b: BarangUntung; onBeres: () => void }) {
  const { boleh } = useAdmin();
  const [modal, aturModal] = useState(b.modal ?? '');
  const [awal, aturAwal] = useState(false);
  const isi = modal === '' ? null : Number(modal);
  const bisa = boleh('tagihan', 'ubah') && !b.dihitung;
  return (
    <>
      {b.harga.length > 0 ? <ul className="grid gap-3">{b.harga.map((h) => {
        const untung = isi === null ? null : Number(h.jual) - isi * h.kali;
        const minus = untung !== null && untung < 0;
        return (
          <li key={h.nama} className={cn('rounded-3xl p-5 transition-colors duration-300', minus ? 'bg-peach' : 'bg-abu')}>
            <p className="font-bold first-letter:uppercase">{h.nama}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 pt-3 tabular-nums *:odd:text-sekunder *:even:text-right"><dt>Harga jual</dt><dd>{uang(h.jual)}</dd><dt>Modal</dt><dd>{isi === null ? 'Belum diisi' : rupiah(isi * h.kali)}</dd><dt className="font-bold text-teks!">{minus ? 'Rugi' : 'Untung'}</dt><dd className="font-extrabold">{untung === null ? 'Belum bisa dihitung' : `${rupiah(Math.abs(untung))}${Number(h.jual) > 0 ? `, ${persen(Math.round(Math.abs(untung) / Number(h.jual) * 1000) / 10)}` : ''}`}</dd></dl>
          </li>
        );
      })}</ul> : <p className="rounded-3xl bg-krem p-5">Harga jualnya belum diisi, jadi untungnya belum bisa dihitung. Modalnya tetap bisa kamu isi dulu.</p>}
      {b.aman !== null && b.harga.length > 0 && <p className="rounded-3xl bg-mint p-5">Paling murah dijual <b className="tabular-nums">{uang(b.aman)}</b> biar untungnya masih cukup. Modal, biaya QRIS, dan waktu bantuan udah dihitung.</p>}
      {b.perkiraan && <p className="rounded-3xl bg-krem p-5"><b className="block">Modalnya masih perkiraan</b>Kalau udah tahu angka aslinya, isi di bawah.</p>}
      {b.dihitung && <p className="text-sekunder">Modal set dijumlah dari modal tiap barang di dalamnya. Ubahnya dari barangnya, ya.</p>}
      {b.sejak && <p className="text-base text-sekunder">Diisi {b.oleh} pada {formatPanjang(b.sejak)}.{b.catatan && ` ${b.catatan}`}</p>}
      {bisa && <Formulir tombol="Simpan modal" kirim={(d) => layanan.aturModal({ jenis: b.jenis, id: b.id, modal, catatan: d('catatan'), dari_awal: awal })} onBeres={onBeres}>{(s) => <>
        <Isian label={`Modal ${b.per}`} name="modal" inputMode="numeric" autoComplete="off" value={modal === '' ? '' : Number(modal).toLocaleString('id-ID')} onChange={(e) => aturModal(angkaSaja(e.target.value).slice(0, 9))} salah={s.modal} bantu="Semua yang kamu keluarin buat ini. Kalau nggak ada, isi 0." />
        <Isian label="Catatan" opsional name="catatan" maxLength={200} defaultValue="" placeholder="Harga dari pemasok" />
        {b.modal !== null && <Saklar nama="Modal yang lama salah ketik" ket="Penjualan yang udah lewat ikut dihitung ulang. Kalau modalnya memang naik, biarin mati." nyala={awal} onUbah={aturAwal} />}
      </>}</Formulir>}
    </>
  );
}
