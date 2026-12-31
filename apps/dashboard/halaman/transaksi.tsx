'use client';
import { useState } from 'react';
import Link from 'next/link';
import { BanknoteIcon, HandCoinsIcon, LandmarkIcon, QrCodeIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { KepalaDaftar, useTampilan } from '@bantu/ui/components/tampilan';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Angka, rupiah } from '@bantu/ui/gerak';
import { jumlahTambahan, tambahanRetur } from '@bantu/data/biaya-nota';
import { bagianBayar, nilaiRetur, uangDiterima, uangLewat } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import type { CaraBayar, Transaksi } from '@bantu/data/tipe';
import { Bilah, Cari, desimal, Formulir, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { namaBayar, StrukNota } from '@/komponen/struk-nota';

const CARA: Record<CaraBayar, [string, typeof BanknoteIcon, string]> = { tunai: ['Tunai', BanknoteIcon, 'bg-mint'], qris: ['QRIS', QrCodeIcon, 'bg-biru'], transfer: ['Transfer', LandmarkIcon, 'bg-krem'], nanti: ['Bayar nanti', HandCoinsIcon, 'bg-peach'] };
const JENIS = { jual: '', pelunasan: 'Pelunasan', retur: 'Uang kembali', titipan: 'Jaminan' } as const;
const pilih = (nanti: boolean) => [{ nilai: 'semua', teks: 'Semua' }, ...(['tunai', 'qris', 'transfer', ...(nanti ? ['nanti' as const] : [])] as const).map((k) => ({ nilai: k as string, teks: CARA[k][0] }))];
export default function RiwayatTransaksi() {
  const { cabang, aktif } = useRuang();
  const nanti = aktif('bayar_nanti');
  const dari = useAmbil(`transaksi|${cabang}`, () => layanan.transaksi(cabang));
  const [cari, aturCari] = useState('');
  const [cara, aturCara] = useState('semua');
  const [detail, aturDetail] = useState<Transaksi | null>(null);
  const tampilan = useTampilan('transaksi');
  return (
    <>
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari nomor atau barang" /><Pilihan nama="cara" label="Cara bayar" labelTersembunyi alas="putih" opsi={pilih(nanti)} nilai={cara} onUbah={aturCara} className={nanti ? 'grid-cols-5 max-sm:w-full max-sm:grid-cols-6 max-sm:*:col-span-2 max-sm:*:nth-last-[-n+2]:col-span-3' : 'grid-cols-[repeat(4,auto)] max-sm:w-full'} kelasOpsi="max-sm:px-1 sm:px-5" /></Bilah>
      <Ambil dari={dari}>{({ isi }) => {
        if (!isi.length) return <Keadaan gambar="koin" judul="Belum ada transaksi">Begitu ada yang bayar, notanya langsung masuk sini.</Keadaan>;
        const tampil = isi.filter((t) => (cara === 'semua' || bagianBayar(t).some((b) => b.cara === cara)) && `${t.nomor} ${t.ringkas}`.toLowerCase().includes(cari.trim().toLowerCase()));
        return <>
          <KepalaDaftar dari={tampilan}><span className="block">{tampil.length} nota, {cara === 'nanti' ? 'uangnya belum masuk' : 'uang yang masuk'}</span><b className="block text-3xl leading-tight font-extrabold tracking-[-0.045em] whitespace-nowrap tabular-nums"><Angka nilai={tampil.reduce((a, t) => a + (t.jenis === 'titipan' ? 0 : cara === 'semua' ? uangDiterima(t) : cara === 'nanti' ? 0 : uangLewat(t, cara as CaraBayar)), 0)} /></b></KepalaDaftar>
          {tampil.length ? <Daftar key={cara}>{tampil.map((t, n) => { const [nama, I, alas] = CARA[t.cara_bayar]; return <Baris key={t.id} n={n} lebar={t.ringkas.length > 20} ringkas={tampilan.ringkas} depan={<span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${alas}`}><I className="size-6" aria-label={nama} /></span>} judul={<span className={tampilan.ringkas ? 'line-clamp-1' : 'line-clamp-2'}>{t.ringkas}</span>} ket={tampilan.ringkas ? `${kapan(t.waktu)}, ${nama}` : `${t.nomor}, ${kapan(t.waktu)}, ${t.oleh}${t.bayar ? `, ${namaBayar(t)}` : ''}`} kanan={<><b className="text-lg">{rupiah(Number(t.total))}</b>{t.jenis !== 'jual' ? <Lencana nada={t.jenis === 'retur' ? 'penting' : 'aman'}>{JENIS[t.jenis]}</Lencana> : t.status === 'dikembalikan' && <Lencana nada="penting">Dikembaliin</Lencana>}</>} onTekan={() => aturDetail(t)} />; })}</Daftar> : <p className="py-10 text-center text-lg">Nggak ada nota yang cocok.</p>}
        </>;
      }}</Ambil>
      <Panel buka={!!detail} onBuka={() => { aturDetail(null); dari.ulang(); }} judul={`Nota ${detail?.nomor ?? ''}`} ket={detail ? `Dicatat ${detail.oleh}` : undefined}>
        {detail && <Detail key={detail.id} t={detail} onBeres={() => { aturDetail(null); dari.ulang(); }} />}
      </Panel>
    </>
  );
}

function Detail({ t, onBeres }: { t: Transaksi; onBeres: () => void }) {
  const { cabang, hak, boleh, bisnis } = useRuang();
  const [retur, aturRetur] = useState(false);
  const [tukar, aturTukar] = useState(false);
  /* Nota yang isinya banyak mulai dari nol, supaya barang yang nggak dibalikin nggak ikut kebayar. */
  const [jumlah, aturJumlah] = useState<string[]>(() => t.baris.map((b) => (t.baris.length > 1 ? '0' : dariRibu(keRibu(b.jumlah) - keRibu(b.kembali)).replace('.', ','))));
  const [layak, aturLayak] = useState<'ya' | 'tidak'>('ya');
  const bisa = t.jenis === 'jual' && t.status === 'selesai' && !t.kerjaan_id;
  /* Yang belum berhak mengembalikan uang tetap bisa mengajukan, lalu atasannya yang memutuskan. */
  const langsung = boleh('transaksi') && hak('transaksi') !== 'sendiri';
  const [cara, aturCara] = useState<CaraUang>(() => ([...bagianBayar(t)].filter((b) => b.cara !== 'nanti').sort((a, b) => Number(b.jumlah) - Number(a.jumlah))[0]?.cara as CaraUang | undefined) ?? 'tunai');
  const ambil = jumlah.map((j) => (/^\d{1,6}([.,]\d{1,3})?$/.test(j) ? desimal(j) : '0'));
  const nilai = t.baris.length ? t.baris.reduce((a, b, n) => a + nilaiRetur(b, ambil[n]!), 0) + jumlahTambahan(tambahanRetur(t, ambil)) : Number(t.total);
  const potong = Math.min(nilai, Number(t.utang ?? (t.cara_bayar === 'nanti' ? t.total : 0)));
  if (tukar) return <div className="grid gap-4"><p className="rounded-3xl bg-mint px-6 py-5 text-lg">Udah dicatat. Pembelinya mau tukar barang lain?</p>{boleh('kasir') && <Button size="lg" asChild><Link href="/kasir">Pilih barang penggantinya</Link></Button>}<Button variant="secondary" onClick={onBeres}>Nggak, selesai</Button></div>;
  if (retur) return (
    <Formulir<Transaksi | null> tombol={!langsung ? 'Ajuin' : !nilai ? 'Kembaliin' : nilai > potong ? `Kembaliin ${rupiah(nilai - potong)}` : 'Kurangi tagihannya'} onBeres={(r) => { kabari(r ? `Dicatat di ${r.nomor}` : 'Udah diajuin. Tinggal nunggu dicek'); if (r) aturTukar(true); else onBeres(); }}
      kirim={(d) => (langsung ? layanan.kembalikan : layanan.ajukanRetur)(cabang, t.id, { cara, baris: t.baris.length ? jumlah.map((j, urutan) => ({ urutan, jumlah: desimal(j) || '0' })) : null, layak: layak === 'ya', alasan: d('alasan') })}>
      {(salah) => <>
        {t.baris.length > 0 && <fieldset><legend className="pb-2 font-bold">Yang dikembaliin</legend><ul className="grid gap-2">{t.baris.map((b, i) => { const sisa = keRibu(b.jumlah) - keRibu(b.kembali); return <li key={i} className="flex items-center gap-4 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">{sisa ? `Paling banyak ${angkaBiasa(dariRibu(sisa))} ${b.satuan}` : 'Udah dikembaliin'}</span></span><input aria-label={`Jumlah ${b.nama} yang dikembaliin`} inputMode="decimal" disabled={!sisa} value={jumlah[i]} onFocus={(e) => e.target.select()} onChange={(e) => aturJumlah(jumlah.map((j, n) => (n === i ? e.target.value.slice(0, 10) : j)))} className="h-12 w-20 rounded-xl border-2 border-transparent bg-white text-center font-bold focus:border-hijau disabled:opacity-50" /></li>; })}</ul><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.baris}</p></fieldset>}
        <Pilihan nama="layak" label="Barangnya masih bisa dijual?" opsi={[{ nilai: 'ya', teks: 'Masih bisa' }, { nilai: 'tidak', teks: 'Nggak bisa' }]} nilai={layak} onUbah={aturLayak} className="grid-cols-2" />
        {nilai > potong && <PilihCara label="Uangnya balik lewat apa?" nilai={cara} onUbah={aturCara} />}
        {potong > 0 && <p className="rounded-2xl bg-krem px-5 py-4">{rupiah(potong)} dipotong dari yang belum dibayar.</p>}
        <Isian label="Kenapa dikembaliin?" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} />
      </>}
    </Formulir>
  );
  return <>
    <StrukNota t={t} lama />
    {t.catatan && <p className="rounded-2xl bg-krem px-5 py-4">{t.catatan}</p>}
    {t.kerjaan_id && t.jenis === 'jual' && <p className="text-base text-sekunder">Nota ini punya kerjaan. Kalau mau dibatalin, buka kerjaannya di papan {bisnis.pola === 'fnb' ? 'Dapur' : 'kerja'}.</p>}
    {bisa && <Button variant="secondary" onClick={() => aturRetur(true)}>{langsung ? 'Kembaliin atau tukar barang' : 'Ajuin pengembalian'}</Button>}
  </>;
}
