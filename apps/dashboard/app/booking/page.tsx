'use client';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCwIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Logo } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { idBaru } from '@bantu/data/hitung';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { HalamanBooking, JamBooking, KeadaanBooking } from '@bantu/data/tipe';
import { formatHari, formatHariPanjang, formatJam, pakaiZona, tanggalKe } from '@bantu/data/waktu';
import { Formulir } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { tanyaMelar } from '@bantu/data/pendengar';

const kode = () => decodeURIComponent(location.hash.slice(1));
const SIMPAN = 'bantu-booking';
/* Nomor permintaannya cuma disimpan di HP ini, buat melihat jawabannya lagi sesudah halamannya ditutup. */
const bacaNomor = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SIMPAN) ?? 'null'); return x?.kode === kode() && Array.isArray(x.ids) ? x.ids.filter((n: unknown) => typeof n === 'string').slice(-5) : []; } catch { return []; } };
const simpanNomor = (ids: string[]) => { try { localStorage.setItem(SIMPAN, JSON.stringify({ kode: kode(), ids: ids.slice(-5) })); } catch { /* Penyimpanannya dimatikan. Permintaannya tetap kekirim. */ } };
const KATA = {
  menunggu: { teks: 'Nunggu dijawab', nada: 'tunggu', isi: 'Jamnya udah ditahan buat kamu. Cek lagi halaman ini, paling lama 2 jam dijawab.' },
  diterima: { teks: 'Udah diterima', nada: 'aman', isi: 'Sampai ketemu. Datang sesuai jamnya, ya.' },
  ditolak: { teks: 'Nggak bisa diterima', nada: 'penting', isi: '' },
  lewat: { teks: 'Nggak dijawab', nada: 'penting', isi: 'Jamnya udah dilepas lagi. Coba pilih jam lain atau hubungi tempatnya.' },
  dibatalkan: { teks: 'Dibatalin', nada: 'penting', isi: 'Dibatalin sama tempatnya. Hubungi langsung kalau mau tanya.' },
} as const;
const lamanya = (m: number) => (m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ''}`);
const PIL = 'min-h-14 rounded-2xl bg-abu px-3 font-bold tabular-nums transition-[background-color,color,scale] duration-150 ease-pegas active:scale-95 aria-pressed:bg-hijau aria-pressed:text-white disabled:bg-transparent disabled:font-medium disabled:text-sekunder disabled:line-through';

/** Buat pelanggan yang membuka tautan booking. Yang kelihatan cuma kosong atau penuh, dan nggak ada pembayaran di sini. */
export default function Booking() {
  const [isi, aturIsi] = useState<HalamanBooking | null>(null);
  const [galat, aturGalat] = useState<{ kode: string; pesan: string } | null>(null);
  const [pilih, aturPilih] = useState<string | null>(null);
  const [hari, aturHari] = useState<string | null>(null);
  const [jam, aturJam] = useState<JamBooking[] | null>(null);
  const [mulai, aturMulai] = useState<string | null>(null);
  const [nomor, aturNomor] = useState<string | null>(null);
  const [kiriman, aturKiriman] = useState<KeadaanBooking[]>([]);

  const muat = useCallback(async () => { const h = await layanan.halamanBooking(kode()); if (h.ok) { pakaiZona(h.data.zona_waktu); aturIsi(h.data); aturGalat(null); } else aturGalat(h.galat); }, []);
  const lihat = useCallback(async () => {
    const h = await Promise.all(bacaNomor().map((id) => layanan.keadaanBooking(kode(), id)));
    aturKiriman(h.flatMap((x) => (x.ok ? [x.data] : [])).reverse());
  }, []);
  useEffect(() => { void muat().then(lihat); }, [muat, lihat]);
  const nunggu = kiriman.some((k) => k.status === 'menunggu');
  useEffect(() => (nunggu ? tanyaMelar(() => void lihat(), 20000, 60000) : undefined), [nunggu, lihat]);
  const jasa = isi?.layanan.find((x) => x.barang_id + x.satuan_id === pilih) ?? null;
  const muatJam = useCallback(async () => {
    if (!jasa || !hari) return;
    const h = await layanan.jamBooking(kode(), jasa.barang_id, jasa.satuan_id, hari);
    if (h.ok) aturJam(h.data); else { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); aturJam([]); }
  }, [jasa, hari]);
  useEffect(() => { aturJam(null); aturMulai(null); void muatJam(); }, [muatJam]);

  if (galat && !isi) return <main className="grid min-h-dvh place-items-center p-4"><Keadaan gambar="gunting" judul={galat.kode === 'booking_tidak_ada' ? 'Tautannya nggak dipakai lagi' : 'Belum bisa booking dari sini'} tindakan={<Button onClick={() => void muat()}><RefreshCwIcon />Coba lagi</Button>}>{galat.pesan}</Keadaan></main>;
  if (!isi) return <main className="grid min-h-dvh place-items-center"><Memuat /></main>;
  const dipilih = jam?.find((x) => x.waktu === mulai && x.kosong);
  return (
    <main className="mx-auto grid w-full max-w-[720px] gap-5 px-4 py-6">
      <header className="animate-naik rounded-[2rem] bg-biru p-7">{isi.cabang !== isi.usaha && <p className="pb-1 font-bold">{isi.cabang}</p>}<h1 className="text-4xl font-extrabold tracking-[-0.05em]">Booking di {isi.usaha}</h1><p className="pt-3">Pilih layanan dan jamnya, terus kirim. Tempatnya jawab dulu, baru jadi.</p></header>
      {kiriman.map((k) => <section key={k.id} aria-live="polite" className="animate-naik grid gap-2 rounded-[2rem] bg-white p-6"><div className="flex items-start justify-between gap-3"><b className="text-lg">{k.layanan}, {formatHariPanjang(k.mulai)} jam {formatJam(k.mulai)}</b><Lencana nada={KATA[k.status].nada}>{KATA[k.status].teks}</Lencana></div><p className="text-sekunder">{k.status === 'ditolak' ? k.alasan : KATA[k.status].isi}</p></section>)}
      <section className="animate-naik rounded-[2rem] bg-white p-6"><h2 className="pb-3 text-2xl font-extrabold tracking-[-0.04em]">Mau apa?</h2>
        {isi.layanan.length ? <ul className="grid gap-2">{isi.layanan.map((x) => { const k = x.barang_id + x.satuan_id; return <li key={k}><button type="button" aria-pressed={pilih === k} onClick={() => aturPilih(k)} className="flex min-h-20 w-full items-center justify-between gap-4 rounded-3xl bg-abu px-5 py-3 text-left transition-[background-color,scale] duration-150 ease-pegas active:scale-[0.985] aria-pressed:bg-hijau aria-pressed:text-white"><span><b className="block text-lg leading-snug">{x.nama}</b>{lamanya(x.menit)}</span><b className="shrink-0 tabular-nums">{rupiah(Number(x.harga))}</b></button></li>; })}</ul> : <p className="text-sekunder">Layanannya lagi nggak ada yang dibuka. Hubungi tempatnya langsung, ya.</p>}
      </section>
      {jasa && <section className="animate-naik rounded-[2rem] bg-white p-6"><h2 className="pb-3 text-2xl font-extrabold tracking-[-0.04em]">Hari dan jam</h2>
        {isi.hari.length ? <div role="group" aria-label="Pilih hari" className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-4 [scrollbar-width:none]">{isi.hari.map((h) => <button key={h} type="button" aria-label={formatHariPanjang(h)} aria-pressed={hari === h} onClick={() => aturHari(h)} className={cn(PIL, 'shrink-0 px-5 py-2')}><span className="block text-base font-medium">{formatHari(h)}</span><span className="text-xl">{tanggalKe(h)}</span></button>)}</div> : <p className="text-sekunder">Belum ada hari yang dibuka.</p>}
        {hari && (jam ? jam.length ? <div role="group" aria-label={`Jam di ${formatHariPanjang(hari)}`} className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">{jam.map((x) => <button key={x.waktu} type="button" disabled={!x.kosong} aria-pressed={mulai === x.waktu} aria-label={`Jam ${formatJam(x.waktu)}${x.kosong ? '' : ', penuh'}`} onClick={() => { aturMulai(x.waktu); aturNomor(null); }} className={PIL}>{formatJam(x.waktu)}</button>)}</div> : <p>Nggak ada jam yang bisa dipilih di hari itu. Coba hari lain.</p> : <Memuat />)}
      </section>}
      {jasa && dipilih && <section className="animate-naik grid gap-5 rounded-[2rem] bg-white p-6"><div><h2 className="text-2xl font-extrabold tracking-[-0.04em]">{jasa.nama}</h2><p className="pt-1">{formatHariPanjang(dipilih.waktu)}, jam {formatJam(dipilih.waktu)}, {lamanya(jasa.menit)}</p><p className="flex items-baseline justify-between gap-4 pt-3">Harganya<b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(dipilih.harga))}</b></p>{isi.pajak_nama && <p className="text-base">Udah termasuk {isi.pajak_nama}.</p>}{dipilih.harga !== jasa.harga && <p className="text-base text-sekunder">Udah termasuk tarif jam ramai.</p>}</div>
        {isi.aturan && <p className="rounded-3xl bg-krem px-5 py-4 whitespace-pre-line"><b className="block">Baca dulu, ya</b>{isi.aturan}</p>}
        {/* Nomor yang sama dipakai lagi kalau kirimannya gagal di jalan, jadi nggak dobel. */}
        <Formulir tombol="Kirim booking" kirim={async (d) => {
          const id = nomor ?? idBaru(); aturNomor(id);
          const h = await layanan.kirimBooking({ kode: kode(), id, barang_id: jasa.barang_id, satuan_id: jasa.satuan_id, mulai: dipilih.waktu, nama: d('nama'), nomor_wa: d('nomor_wa'), catatan: d('catatan'), total: dipilih.harga });
          if (h.ok) simpanNomor([...bacaNomor(), id]);
          else if (h.galat.kode === 'jam_penuh' || h.galat.kode === 'harga_berubah') { aturNomor(null); aturMulai(null); await muatJam(); ingatkan(h.galat.pesan); }
          return h;
        }} onBeres={() => { aturNomor(null); aturPilih(null); aturHari(null); aturMulai(null); kabari('Bookingnya udah dikirim'); scrollTo({ top: 0 }); void lihat(); }}>{(salah) => <>
          <Isian label="Namamu" name="nama" maxLength={60} autoComplete="name" salah={salah.nama} />
          <Isian label="Nomor WA" name="nomor_wa" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0812 3456 7890" bantu="Cuma dipakai tempatnya buat ngabarin booking ini." salah={salah.nomor_wa} />
          <Isian label="Catatan" opsional name="catatan" maxLength={200} autoComplete="off" salah={salah.catatan} />
        </>}</Formulir>
        <p className="text-base text-sekunder">Di halaman ini nggak ada pembayaran. Kalau ada yang minta transfer lewat orang lain, cek dulu ke tempatnya.</p>
        <p className="text-base text-sekunder">Nama dan nomormu dikirim ke tempat ini. <a className="font-bold underline underline-offset-4" href={`${ALAMAT.web}/privasi`} target="_blank" rel="noreferrer">Cara kami jaga datamu</a></p>
      </section>}
      <p className="flex items-center justify-center gap-2 pt-2 text-base text-sekunder">Dibuat pakai <Logo className="h-5 w-auto" /></p>
    </main>
  );
}
