'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CheckIcon, ChevronRightIcon, EyeIcon, EyeOffIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Lencana } from '@bantu/ui/components/daftar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { hargaBerlaku } from '@bantu/data/harga';
import { alurCabang, cariDigital } from '@bantu/data/alur';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { angkaSaja, Cari, Formulir, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { samarkan } from '../papan';
import { JudulBagian, lama, PanelKerja, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const rapiNomor = (n: string) => n.replace(/(\d{4})(?=\d)/g, '$1 ');
const DIPROSES = ['Proses', 'Cek hasil'];

export function Digital({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pesanan');
  return <><Ambil dari={kerja.dari}>{({ isi }) => (bagian === 'diproses' ? <><Diproses isi={kerja.aktif(isi)} kerja={kerja} /><Beres isi={isi} kerja={kerja} /></> : <Loket isi={isi} kerja={kerja} />)}</Ambil><PanelKerja kerja={kerja} /></>;
}

/* Loket: nomor, nominal, bayar. Tiga langkah di satu layar karena pembelinya berdiri di depan. */
function Loket({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, bisnis, aktif } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [kelompok, aturKelompok] = useState<string | null>(null);
  const [pilih, aturPilih] = useState<string | null>(null);
  const [nomor, aturNomor] = useState('');
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [putaran, putar] = useState(0);
  const jual = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  const harga = (x: Barang) => hargaBerlaku(x, x.satuan[0]!, '1', { bertingkat: aktif('harga_bertingkat') }).harga;
  const jenis = [...new Set(jual.map((b) => b.kelompok ?? 'Lainnya'))];
  const kini = kelompok ?? jenis[0] ?? '';
  const b = jual.find((x) => x.id === pilih);
  const tunggu = kerja.aktif(isi).filter((k) => !DIPROSES.includes(k.tahap));
  const proses = kerja.aktif(isi).filter((k) => DIPROSES.includes(k.tahap));
  /* Voucher nggak perlu nomor tujuan, kodenya langsung dikasih. */
  const semuaCara = alurCabang(bisnis, cabang);
  const pakaiNomor = aktif('tujuan') && !(semuaCara.length > 0 && semuaCara.every((a) => a.kunci === 'D2'));
  const token = /token|listrik/i.test(kini);
  const tagih = useTagihan('pesanan', b ? Number(harga(b)) : 0, undefined, true);
  if (!katalog.data && !katalog.galat) return <Memuat />;
  if (!jual.length) return <Keadaan gambar="koin" judul="Belum ada yang dijual">Isi dulu pulsa, kuota, atau vouchernya di menu Barang dan layanan.</Keadaan>;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
      <section className="min-w-0 rounded-[2rem] bg-white p-5 sm:p-8">
        <div role="group" aria-label="Jenis" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-6 [scrollbar-width:none] sm:mx-0 sm:px-0">{jenis.map((j) => <button key={j} type="button" aria-pressed={j === kini} onClick={() => { aturKelompok(j); aturPilih(null); }} className="min-h-12 shrink-0 rounded-full bg-abu px-6 font-bold transition-[background-color,color,scale] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{j}</button>)}</div>
        {pakaiNomor && <label className="block pb-6"><span className="font-bold">{token ? 'Nomor meteran' : 'Nomor yang diisi'}</span><input inputMode="numeric" autoComplete="off" value={rapiNomor(nomor)} onChange={(e) => aturNomor(angkaSaja(e.target.value).slice(0, 20))} placeholder={token ? '5200 0000 1234' : '0812 0000 0000'} className="mt-2 w-full border-b-4 border-abu bg-transparent pb-2 text-[clamp(1.9rem,5.5vw,3.25rem)] leading-tight font-extrabold tracking-[-0.03em] tabular-nums placeholder:text-garis focus:border-hijau focus-visible:outline-none" /></label>}
        <ul key={kini} className="grid grid-cols-2 gap-3 md:grid-cols-3">{jual.filter((x) => (x.kelompok ?? 'Lainnya') === kini).map((x, n) => <li key={x.id} className="animate-naik" style={urut(n)}><button type="button" aria-pressed={x.id === pilih} onClick={() => aturPilih(x.id)} className="flex min-h-28 w-full flex-col justify-between rounded-3xl bg-abu p-4 text-left transition-[background-color,scale] duration-150 ease-pegas active:scale-95 aria-pressed:bg-terang sm:p-5"><b className="text-xl leading-tight">{x.nama.replace(new RegExp(`^${kini} `, 'i'), '')}</b><span className="tabular-nums">{rupiah(Number(harga(x)))}</span></button></li>)}</ul>
      </section>
      <aside className="grid gap-4 xl:sticky xl:top-6">
        <section className="rounded-[2rem] bg-white p-6">
          {b ? (
            <Formulir<Kerjaan> key={`${b.id}|${putaran}`} tombol={`Terima ${rupiah(tagih.tagihan)}`} kirim={async (d) => {
              if (pakaiNomor && nomor.length < 6) return { ok: false, galat: { kode: 'isian_salah', pesan: 'Nomornya belum lengkap.', request_id: '', isian: {} } };
              return layanan.tambahKerjaan(cabang, 'pesanan', { judul: '', pelanggan: d('pelanggan') || 'Pembeli', total: '', dibayar: String(tagih.tagihan), cara_bayar: cara, barang: [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }], rincian: { tujuan: nomor } });
            }} onBeres={async (k) => { kerja.taruh(k); aturPilih(null); aturNomor(''); putar((n) => n + 1); await kerja.majukan(k, 'Proses', 'Uangnya diterima. Sekarang kirim lewat aplikasi pemasokmu'); }}>
              {(salah) => <>
                <div><p className="text-sekunder">{b.nama}{pakaiNomor && ' buat'}</p>{pakaiNomor && <b className="block text-2xl leading-tight tabular-nums">{nomor ? rapiNomor(nomor) : 'Nomornya belum diisi'}</b>}<p className="pt-1 text-base">{pakaiNomor ? 'Baca ulang nomornya ke pembeli. Salah nomor nggak bisa ditarik.' : 'Kodenya dikasih setelah uangnya diterima.'}</p></div>
                <Isian label="Nama pembeli" opsional name="pelanggan" maxLength={80} autoComplete="off" salah={salah.pelanggan ?? salah.dibayar} />
                <BiayaKerja t={tagih} />
                <PilihCara nilai={cara} onUbah={aturCara} />
              </>}
            </Formulir>
          ) : <p className="py-6 text-center text-lg">{pakaiNomor ? 'Isi nomornya, lalu pilih nominalnya.' : 'Pilih dulu yang mau dibeli.'}</p>}
        </section>
        {proses.length > 0 && <Link href="/pesanan?bagian=diproses" className="flex animate-lompat items-center justify-between rounded-[2rem] bg-krem p-6"><span><b className="block text-xl">{proses.length} lagi diproses</b>Cek udah masuk apa belum</span><ChevronRightIcon aria-hidden /></Link>}
        {tunggu.length > 0 && <section className="rounded-[2rem] bg-white p-6"><h2 className="pb-3 text-xl font-extrabold tracking-[-0.03em]">Belum dibayar</h2><ul className="grid gap-2">{tunggu.map((k) => <li key={k.id} className="flex items-center gap-3 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block truncate">{k.judul}</b><span className="text-base text-sekunder">{k.pelanggan}</span></span><Button size="sm" onClick={() => (sisaBayar(k) ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Proses' }) : void kerja.majukan(k, 'Proses', 'Tinggal dikirim'))}>{sisaBayar(k) ? 'Bayar' : 'Proses'}</Button></li>)}</ul></section>}
        <p className="px-2 text-base text-sekunder">{bisnis.nama} belum tersambung ke pemasok, jadi kirimnya masih dari aplikasi pemasokmu.</p>
      </aside>
    </div>
  );
}

/* Diproses: uang sudah diterima, barangnya belum pasti masuk. */
function Diproses({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const kini = useKini();
  const jalan = isi.filter((k) => DIPROSES.includes(k.tahap)).sort((a, b) => (a.dibuat ?? '').localeCompare(b.dibuat ?? ''));
  if (!jalan.length) return <Keadaan gambar="koin" judul="Nggak ada yang nunggu">Pesanan yang udah dibayar dan belum pasti masuk bakal nunggu di sini.</Keadaan>;
  return <><JudulBagian jumlah={jalan.length}>Uangnya udah diterima, tinggal dikirim</JudulBagian><ul className="grid items-start gap-4 lg:grid-cols-2 lg:*:only:col-span-full 2xl:grid-cols-3">{jalan.map((k, n) => <Satu key={k.id} k={k} n={n} kini={kini} kerja={kerja} />)}</ul></>;
}
/** Dibuka waktu pembelinya bilang belum masuk: nomor referensi pemasoknya jadi bukti. */
function Beres({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const [cari, aturCari] = useState('');
  const semua = isi.filter((k) => k.tahap === 'Selesai' || k.dibatalkan).sort((a, b) => (b.dibuat ?? '').localeCompare(a.dibuat ?? ''));
  if (!semua.length) return null;
  const cocok = cariDigital(semua, cari);
  return (
    <section className="mt-8"><JudulBagian jumlah={semua.length}>Udah beres</JudulBagian>
      <Cari nilai={cari} onUbah={aturCari} teks="Cari nama atau referensi" className="mb-3" />
      {cocok.length ? <ul className="grid gap-2 lg:grid-cols-2">{cocok.slice(0, 40).map((k) => <li key={k.id}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-center justify-between gap-4 rounded-3xl bg-white px-5 py-3.5 text-left"><span className="min-w-0"><b className="block">{k.barang[0]?.nama ?? k.judul}</b><span className="text-base text-sekunder">{[k.pelanggan, k.dibuat && kapan(k.dibuat), k.rincian.referensi && `referensi ${k.rincian.referensi}`].filter(Boolean).join(', ')}</span></span>{k.dibatalkan && <Lencana nada="penting">Gagal</Lencana>}</button></li>)}</ul> : <p className="px-2 text-sekunder">Nggak ada yang cocok.</p>}
    </section>
  );
}
function Satu({ k, n, kini, kerja }: { k: Kerjaan; n: number; kini: number; kerja: Kerja }) {
  const { aktif, boleh } = useRuang();
  const [lihat, aturLihat] = useState(false);
  const [jawab, aturJawab] = useState<'berhasil' | 'gagal' | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const nomor = k.rincian.tujuan ?? '';
  const tertunda = k.tahap === 'Cek hasil';
  return (
    <li className="animate-naik rounded-[2rem] bg-white p-6" style={urut(n)}>
      <div className={cn('-mx-3 -mt-3 flex items-center justify-between rounded-[1.5rem] px-5 py-3 font-bold', tertunda ? 'bg-peach' : 'bg-krem')}><span>{tertunda ? 'Masih ditunggu' : 'Belum dipastiin'}</span><span className="tabular-nums">{lama(kini - +new Date(k.jejak?.Proses ?? k.dibuat ?? kini))}</span></div>
      <b className="block pt-4 text-2xl leading-tight font-extrabold tracking-[-0.035em]">{k.barang[0]?.nama ?? k.judul}</b><p className="text-sekunder">{k.pelanggan}, {rupiah(Number(k.total))}{k.dibuat && `, ${kapan(k.dibuat)}`}</p>
      {nomor && <div className="mt-4 flex items-center justify-between rounded-2xl bg-abu py-1.5 pr-1.5 pl-5"><b className="text-xl tracking-wide tabular-nums">{lihat ? rapiNomor(nomor) : samarkan(nomor)}</b><Button size="icon" variant="ghost" aria-label={lihat ? 'Tutup nomornya' : 'Lihat nomornya'} onClick={() => aturLihat(!lihat)}>{lihat ? <EyeOffIcon /> : <EyeIcon />}</Button></div>}
      {kerja.bisaGerak && (jawab === 'berhasil' ? (
        <div className="pt-4"><Formulir<Kerjaan> tombol="Selesai" onBeres={(h) => { kerja.taruh(h); void kerja.majukan(h, 'Selesai', `${k.judul} udah masuk`); }} kirim={(d) => layanan.catatKerjaan(kerja.cabang, k.id, { rincian: { referensi: d('referensi'), kode_digital: d('kode') } })}>{() => <>{aktif('referensi') && <Isian label="Nomor referensi pemasok" opsional name="referensi" maxLength={80} autoComplete="off" bantu="Buat bukti kalau pembelinya nanya lagi." />}{aktif('kode_digital') && <Isian label="Berapa kode yang dikirim?" name="kode" inputMode="numeric" defaultValue="1" />}</>}</Formulir></div>
      ) : jawab === 'gagal' ? (
        <div className="pt-4"><Formulir<Kerjaan> tombol={`Balikin ${rupiah(Number(k.dibayar))}`} onBeres={(h) => { kerja.taruh(h); kabari('Uangnya udah dibalikin'); }} kirim={(d) => layanan.batalkanKerjaan(kerja.cabang, k.id, { alasan: d('alasan') || 'Gagal dari pemasok', uang_kembali: Number(k.dibayar) > 0 ? cara : null })}>{(salah) => <><p className="rounded-2xl bg-peach px-5 py-4">Pastikan di aplikasi pemasok statusnya beneran gagal, bukan tertunda.</p><Isian label="Kenapa gagal?" opsional name="alasan" maxLength={200} salah={salah.alasan} /><PilihCara label="Dibalikin pakai apa?" nilai={cara} onUbah={aturCara} /></>}</Formulir></div>
      ) : (
        <div className="grid grid-cols-2 gap-2 pt-4"><Button className="col-span-2" size="lg" onClick={() => aturJawab('berhasil')}><CheckIcon />Udah masuk</Button>{!tertunda && <Button variant="secondary" className="px-3 whitespace-nowrap" onClick={() => kerja.majukan(k, 'Cek hasil', 'Ditunggu dulu. Jangan kirim ulang, ya')}>Belum pasti</Button>}{boleh('kas') && kerja.bisaAtur && <Button variant="ghost" className={cn('bg-abu', tertunda && 'col-span-2')} onClick={() => aturJawab('gagal')}>Gagal</Button>}</div>
      ))}
      {jawab && <Button variant="ghost" className="mt-2 w-full" onClick={() => aturJawab(null)}>Nggak jadi</Button>}
      {tertunda && !jawab && <p className="pt-3 text-base">Jangan dikirim ulang sebelum pasti gagal, biar nggak keisi dua kali.</p>}
    </li>
  );
}
