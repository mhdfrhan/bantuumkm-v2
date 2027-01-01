'use client';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { Centang } from '@bantu/ui/components/checkbox';
import { Button } from '@bantu/ui/components/button';
import { Batang, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurBulanan, tanpaTahap } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import type { Kerjaan } from '@bantu/data/tipe';
import { angkaSaja, Formulir, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { DaftarBulanan } from '@/komponen/bulanan';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JudulBagian, lama, PanelKerja, PanelTambah, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const NEGO = ['Permintaan', 'Penawaran'];
const TAGIH = ['Serahkan', 'Tagih sisa'];
/** Uang yang masuk mengisi tahap bayar dari yang paling depan. */
export function terminKini(k: Kerjaan) {
  let sisa = Number(k.dibayar);
  const isi = k.termin?.length ? k.termin : [{ nama: 'Semua biayanya', jumlah: k.total }];
  return isi.map((t) => { const masuk = Math.min(sisa, Number(t.jumlah)); sisa -= masuk; return { ...t, masuk, kurang: Number(t.jumlah) - masuk }; });
}
const kuota = (k: Kerjaan) => (k.rincian.revisi ? Number(k.rincian.revisi) : null);

export function Proyek({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('proyek');
  const { hak, bisnis, cabang } = useRuang();
  const berlangganan = bagian !== 'tugas' && bagian !== 'tagihan' && kerja.bisaAtur && !!alurBulanan(bisnis, cabang, 'proyek');
  const [lihat, aturLihat] = useState<'proyek' | 'langganan'>('proyek');
  /* Tagihan bulanan nggak punya tugas. Tempatnya di tab Langganan dan menu Tagihan. */
  const lepas = (isi: Kerjaan[]) => isi.filter((k) => !k.bulanan_id);
  return <>{berlangganan && <Pilihan nama="lihat" label="Tampilkan" labelTersembunyi alas="putih" opsi={[{ nilai: 'proyek', teks: 'Proyek' }, { nilai: 'langganan', teks: 'Langganan' }]} nilai={lihat} onUbah={aturLihat} className="mb-5 w-fit grid-cols-2" kelasOpsi="px-6" />}<Ambil dari={kerja.dari}>{({ isi }) => bagian === 'tugas' ? <Tugas isi={kerja.aktif(lepas(isi))} kerja={kerja} /> : bagian === 'tagihan' ? <Tagihan isi={isi.filter((k) => !k.dibatalkan)} kerja={kerja} /> : berlangganan && lihat === 'langganan' ? <DaftarBulanan isi={isi} kerja={kerja} /> : <Semua isi={lepas(isi).filter((k) => !k.dibatalkan)} kerja={kerja} />}</Ambil><PanelKerja kerja={kerja} atas={(k) => (hak('pengeluaran') && !k.bulanan_id && !NEGO.includes(k.tahap) ? <BiayaNyata k={k} /> : null)} /></>;
}
/** Uang yang benar-benar keluar untuk satu proyek. Catatannya sama dengan yang ada di Pengeluaran. */
function BiayaNyata({ k }: { k: Kerjaan }) {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`biaya|${k.id}`, () => layanan.pengeluaran(cabang));
  const [tambah, aturTambah] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('transfer');
  const isi = (dari.data?.isi ?? []).filter((p) => p.kerjaan_id === k.id && !p.dibatalkan);
  const keluar = isi.reduce((a, p) => a + Number(p.jumlah), 0);
  const sisa = Number(k.total) - keluar;
  return (
    <section className="grid gap-3 rounded-3xl bg-abu p-5">
      <p className="flex items-baseline justify-between gap-4"><b>Biaya yang udah keluar</b><b className="text-xl font-extrabold tabular-nums">{rupiah(keluar)}</b></p>
      {isi.length > 0 && <><ul>{isi.map((p) => <li key={p.id} className="flex justify-between gap-4 py-1"><span>{p.untuk}</span><span className="tabular-nums">{rupiah(Number(p.jumlah))}</span></li>)}</ul><p className={cn('rounded-2xl px-4 py-3', sisa < 0 ? 'bg-peach' : 'bg-white')}>{sisa < 0 ? `Biayanya lewat ${rupiah(-sisa)} dari nilai proyek` : `Sisa ${rupiah(sisa)} dari nilai proyek`}</p></>}
      {tambah ? <Formulir tombol="Simpan biaya" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: d('untuk'), kelompok: 'Lainnya', jumlah: angkaSaja(d('jumlah')), cara, kerjaan_id: k.id })} onBeres={() => { aturTambah(false); dari.ulang(); kabari('Biayanya kecatat'); }}>{(salah) => <><Isian label="Buat apa?" name="untuk" maxLength={100} autoComplete="off" placeholder="Misalnya: cetak contoh" salah={salah.untuk} /><Isian label="Berapa?" name="jumlah" inputMode="numeric" autoComplete="off" placeholder="Rp0" salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}</Formulir> : boleh('pengeluaran') && <Button variant="putih" onClick={() => aturTambah(true)}>Catat biaya proyek</Button>}
    </section>
  );
}
const Tenggat = ({ k, kini }: { k: Kerjaan; kini: number }) => { if (!k.tenggat) return <span className="text-sekunder">Tanpa tenggat</span>; const b = +new Date(k.tenggat) - kini; return <span className={cn(b < 0 && 'font-bold text-bahaya')}>{b < 0 ? `Lewat ${lama(-b)}` : `${lama(b)} lagi`}</span>; };

/* Proyek: yang masih nego di atas, yang jalan memperlihatkan kemajuan kerja dan uangnya. */
function Semua({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const [tambah, aturTambah] = useState(false);
  const langkah = khas(bisnis.subkategori).langkah;
  const nego = isi.filter((k) => NEGO.includes(k.tahap));
  const jalan = isi.filter((k) => !NEGO.includes(k.tahap) && !(k.tahap === 'Tagih sisa' && !sisaBayar(k)));
  const beres = isi.filter((k) => k.tahap === 'Tagih sisa' && !sisaBayar(k));
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><p className="text-xl">{jalan.length ? <><b>{jalan.length} proyek jalan</b>, nilainya {rupiah(jalan.reduce((a, k) => a + Number(k.total), 0))}</> : 'Belum ada proyek yang jalan'}</p>{kerja.bisaAtur && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Proyek baru</Button>}</div>
      {!isi.length && <Keadaan gambar="laptop" judul="Mulai dari permintaan pertama">Catat maunya klien, kirim penawaran, baru dikerjain setelah sepakat.</Keadaan>}
      {nego.length > 0 && <section className="pb-8"><JudulBagian jumlah={nego.length}>Masih ngobrol</JudulBagian><ul className="grid gap-4 lg:grid-cols-2 lg:*:last:odd:col-span-full">{nego.map((k, n) => <Nego key={k.id} k={k} n={n} kerja={kerja} />)}</ul></section>}
      {jalan.length > 0 && <section><JudulBagian jumlah={jalan.length}>Udah sepakat</JudulBagian><ul className="grid gap-4">{jalan.map((k, n) => { const done = langkah.filter((l) => k.centang?.includes(l)).length; const q = kuota(k); const lewat = q !== null && (k.revisi ?? 0) > q; return (
        <li key={k.id} className="animate-naik rounded-[2rem] bg-white p-6 sm:p-8" style={urut(n)}>
          <div className="flex flex-wrap items-start justify-between gap-3"><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="text-left"><h3 className="text-2xl leading-tight font-extrabold tracking-[-0.035em]">{k.judul}</h3><span className="text-sekunder">{k.pelanggan}{k.petugas && `, dipegang ${k.petugas}`}</span></button><span className="text-lg"><Tenggat k={k} kini={kini} /></span></div>
          <div className="grid gap-6 pt-6 md:grid-cols-2">
            <div><p className="flex justify-between pb-2"><span>Kerjaannya</span><b>{done} dari {langkah.length}</b></p><Batang bagian={done / langkah.length} /><p className="pt-2 text-base text-sekunder">{TAGIH.includes(k.tahap) ? 'Udah diserahin' : k.tahap === 'Tinjau' ? 'Lagi ditinjau klien' : langkah.find((l) => !k.centang?.includes(l)) ?? 'Tinggal ditinjau klien'}</p></div>
            <div><p className="flex justify-between pb-2"><span>Uangnya</span><b className="tabular-nums">{rupiah(Number(k.dibayar))} <span className="font-medium text-sekunder">/ {rupiah(Number(k.total))}</span></b></p><Batang bagian={Number(k.dibayar) / Math.max(Number(k.total), 1)} n={1} warna="bg-terang" /><p className="pt-2 text-base text-sekunder">{terminKini(k).find((t) => t.kurang)?.nama ?? 'Lunas'}{sisaBayar(k) > 0 && ` belum dibayar`}</p></div>
          </div>
          {q !== null && <div className="flex flex-wrap items-center gap-3 pt-5"><span className="font-bold">Revisi</span><span className="flex gap-1.5" aria-label={`${k.revisi ?? 0} dari ${q} revisi kepakai`} role="img">{Array.from({ length: Math.max(q, k.revisi ?? 0) }, (_, i) => <span key={i} className={cn('size-5 rounded-full', i >= q ? 'bg-bahaya' : i < (k.revisi ?? 0) ? 'bg-hijau' : 'bg-abu')} />)}</span>{lewat && <Lencana nada="penting">Lewat {k.revisi! - q}, boleh nambah biaya</Lencana>}{kerja.bisaGerak && !TAGIH.includes(k.tahap) && <Button size="sm" variant="ghost" className="ml-auto bg-abu" onClick={() => kerja.catat(k, { revisi: (k.revisi ?? 0) + 1 }, 'Revisinya dicatat')}>Ada revisi</Button>}</div>}
        </li>); })}</ul></section>}
      {beres.length > 0 && <details className="mt-6"><summary className="flex min-h-12 cursor-pointer items-center px-1 text-lg font-extrabold">Udah beres dan lunas ({beres.length})</summary><ul className="grid gap-2 sm:grid-cols-2">{beres.map((k) => <li key={k.id}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="w-full rounded-3xl bg-white px-5 py-4 text-left"><b className="block">{k.judul}</b><span className="text-sekunder">{k.pelanggan}, {rupiah(Number(k.total))}</span></button></li>)}</ul></details>}
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Proyek baru" ket="Belum tahu biayanya? Kosongin dulu, isi waktu bikin penawaran." sesudah={(k) => { kabari('Permintaannya kecatat'); if (tanpaTahap(k, 'Penawaran')) void kerja.majukan(k, 'Disepakati'); else if (Number(k.total)) void kerja.majukan(k, 'Penawaran'); }} />
    </>
  );
}
/** Penawaran digambar seperti lembar yang dikirim ke klien. */
function Nego({ k, n, kerja }: { k: Kerjaan; n: number; kerja: Kerja }) {
  const kirim = k.tahap === 'Penawaran';
  /* Harganya udah tetap, jadi nggak lewat penawaran. */
  const langsung = tanpaTahap(k, 'Penawaran');
  return (
    <li className="flex animate-naik flex-col rounded-[2rem] bg-white p-6" style={urut(n)}>
      <p className="flex justify-between gap-3 text-base text-sekunder"><span>{k.nomor}</span><span>{kirim ? 'Nunggu jawaban klien' : langsung ? 'Siap dimulai' : 'Perlu dibikinin penawaran'}</span></p>
      <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="text-left"><h3 className="pt-1 text-xl leading-tight font-extrabold tracking-[-0.03em]">{k.judul}</h3><span>{k.pelanggan}</span></button>
      {kirim ? <div className="my-5 rounded-3xl bg-krem p-5"><p className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(k.total))}</p>{k.rincian.penawaran && <p className="pt-1">{k.rincian.penawaran}</p>}{!!k.termin?.length && <ul className="mt-3 border-t-2 border-dashed border-garis pt-3">{k.termin.map((t, i) => <li key={i} className="flex justify-between gap-3 py-0.5"><span>{t.nama}</span><b className="tabular-nums">{rupiah(Number(t.jumlah))}</b></li>)}</ul>}</div> : <p className="my-5 rounded-3xl border-2 border-dashed border-garis p-5 text-sekunder">Biaya, isi penawaran, dan pembagian bayarnya belum diisi.</p>}
      {kerja.bisaAtur && <div className="mt-auto flex flex-wrap gap-2">{kirim ? <><Button className="flex-auto" disabled={kerja.sibuk === k.id} onClick={() => kerja.majukan(k, 'Disepakati', `${k.pelanggan} setuju`)}>Klien setuju</Button><Button variant="secondary" onClick={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })}>Nego lagi</Button><Button variant="ghost" className="bg-abu" onClick={() => kerja.aturBuka({ id: k.id, mode: 'batal' })}>Nggak jadi</Button></> : langsung ? <><Button className="flex-auto" disabled={kerja.sibuk === k.id} onClick={() => kerja.majukan(k, 'Disepakati', `${k.judul} siap dikerjain`)}>{k.alur === 'R3' ? 'Kunci tanggalnya' : 'Udah pas, lanjut'}</Button><Button variant="secondary" onClick={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })}>Ubah</Button></> : <><Button className="flex-auto" onClick={() => (Number(k.total) ? void kerja.majukan(k, 'Penawaran', 'Penawarannya siap dikirim') : kerja.aturBuka({ id: k.id, mode: 'ubah', lalu: 'Penawaran' }))}>{Number(k.total) ? 'Penawarannya siap' : 'Isi penawaran'}</Button></>}</div>}
    </li>
  );
}

/* Tugas: satu daftar centang untuk semua proyek, dibagi per orang. */
function Tugas({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const langkah = khas(bisnis.subkategori).langkah;
  const jalan = isi.filter((k) => ['Disepakati', 'Kerjakan', 'Tinjau'].includes(k.tahap)).sort((a, b) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z'));
  const orang = [...new Set(jalan.map((k) => k.petugas ?? 'Belum ada yang pegang'))];
  async function tandai(k: Kerjaan, l: string) {
    const ada = k.centang?.includes(l);
    const centang = ada ? k.centang!.filter((x) => x !== l) : [...(k.centang ?? []), l];
    if (await kerja.catat(k, { centang }) && k.tahap === 'Disepakati') await kerja.majukan(k, 'Kerjakan');
  }
  if (!jalan.length) return <Keadaan gambar="laptop" judul="Nggak ada tugas">Tugasnya muncul begitu ada proyek yang disepakati.</Keadaan>;
  return (
    <div className="grid items-start gap-8 xl:grid-cols-2">{orang.map((o, i) => { /* Orang yang sendirian di barisnya memakai lebar penuh, kartunya yang dibagi dua. */ const penuh = i === orang.length - 1 && i % 2 === 0; return <section key={o} className={cn(penuh && 'xl:col-span-full')}><JudulBagian>{o}</JudulBagian><ul className={cn('grid items-start gap-4', penuh && 'xl:grid-cols-2 xl:*:last:odd:col-span-full')}>{jalan.filter((k) => (k.petugas ?? 'Belum ada yang pegang') === o).map((k, n) => { const semua = langkah.every((l) => k.centang?.includes(l)); return (
      <li key={k.id} className="animate-naik rounded-[2rem] bg-white p-6" style={urut(n)}>
        <p className="flex items-start justify-between gap-3 pb-3"><span><b className="block text-lg leading-tight">{k.judul}</b><span className="text-base text-sekunder">{k.pelanggan}</span>{k.mulai && <span className="block pt-1">{[kapan(k.mulai), k.rincian['khas.alamat']].filter(Boolean).join(', ')}</span>}</span><Tenggat k={k} kini={kini} /></p>
        <ul className="grid gap-1.5">{langkah.map((l) => <li key={l}><Centang coret nyala={!!k.centang?.includes(l)} mati={!kerja.bisaGerak || k.tahap === 'Tinjau'} onUbah={() => tandai(k, l)}>{l}</Centang></li>)}</ul>
        {kerja.bisaGerak && (k.tahap === 'Tinjau' ? <div className="flex flex-wrap gap-2 pt-3"><Button className="flex-auto" onClick={() => kerja.majukan(k, 'Serahkan', 'Kliennya cocok, tinggal ditagih')}>Klien cocok</Button><Button variant="secondary" onClick={async () => { if (await kerja.catat(k, { revisi: (k.revisi ?? 0) + 1, centang: k.centang?.filter((x) => x !== langkah.at(-1)) })) { const h = await layanan.ubahTahap(kerja.cabang, k.id, 'Kerjakan'); if (h.ok) { kerja.taruh(h.data); kabari('Balik dikerjain, revisinya dicatat'); } else ingatkan(h.galat.pesan); } }}>Minta revisi</Button></div> : semua && (tanpaTahap(k, 'Tinjau') ? <Button className="mt-3 w-full" onClick={() => kerja.majukan(k, 'Serahkan', 'Beres, tinggal ditagih')}>Udah beres</Button> : <Button className="mt-3 w-full" onClick={() => kerja.majukan(k, 'Tinjau', 'Tinggal nunggu kata klien')}>Kasih ke klien</Button>))}
      </li>); })}</ul></section>; })}</div>
  );
}

/* Tagihan: tiap tahap bayar jadi satu baris yang bisa langsung ditagih. */
function Tagihan({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang } = useRuang();
  const ada = isi.filter((k) => !NEGO.includes(k.tahap) && Number(k.total) > 0 && (sisaBayar(k) || k.tahap !== 'Tagih sisa'));
  const [bayar, aturBayar] = useState<string | null>(null);
  if (!ada.length) return <Keadaan gambar="koin" judul="Semua udah lunas">Proyek yang disepakati bakal muncul di sini, lengkap sama tahap bayarnya.</Keadaan>;
  return (
    <>
      <p className="mb-6 rounded-[2rem] bg-krem p-7">Yang masih harus ditagih<UangBesar nilai={ada.reduce((a, k) => a + sisaBayar(k), 0)} paling={3.5} /></p>
      <ul className="grid gap-4 xl:grid-cols-2 xl:*:last:odd:col-span-full">{ada.map((k, n) => { const t = terminKini(k); const giliran = t.findIndex((x) => x.kurang > 0); return (
        <li key={k.id} className="animate-naik rounded-[2rem] bg-white p-6" style={urut(n)}>
          <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="block pb-4 text-left"><b className="block text-xl leading-tight">{k.judul}</b><span className="text-sekunder">{k.pelanggan}{TAGIH.includes(k.tahap) ? ', udah diserahin' : ', masih jalan'}</span></button>
          <ol className="grid gap-2">{t.map((x, i) => { const kunci = `${k.id}|${i}`; return <li key={i} className={cn('rounded-3xl p-4', !x.kurang ? 'bg-mint' : i === giliran ? 'bg-abu' : 'shadow-[inset_0_0_0_2px_var(--abu)]')}><div className="flex flex-wrap items-center gap-3"><span className="flex-1"><b className="block">{x.nama}</b><span className="tabular-nums">{rupiah(Number(x.jumlah))}{x.masuk > 0 && x.kurang > 0 && `, masuk ${rupiah(x.masuk)}`}</span></span>{!x.kurang ? <Lencana nada="aman"><CheckIcon aria-hidden />Lunas</Lencana> : i === giliran && kerja.bisaTerimaUang ? bayar !== kunci && <Button onClick={() => aturBayar(kunci)}>Terima</Button> : <span className="text-base text-sekunder">Nanti</span>}</div>
            {bayar === kunci && <div className="pt-4"><Formulir tombol="Uangnya udah masuk" kirim={(d) => layanan.bayarKerjaan(cabang, k.id, d('jumlah').replace(/\D/g, ''), 'transfer')} onBeres={(h) => { aturBayar(null); kerja.taruh(h); kabari(`${x.nama} kecatat`); }}>{(salah) => <Isian label="Transfer yang masuk" name="jumlah" inputMode="numeric" defaultValue={String(x.kurang)} salah={salah.jumlah} bantu="Bayar tunai atau QRIS? Buka proyeknya, lalu Terima bayaran." />}</Formulir></div>}</li>; })}</ol>
          {k.tahap === 'Serahkan' && kerja.bisaGerak && <Button variant="secondary" className="mt-3 w-full" onClick={() => kerja.majukan(k, 'Tagih sisa', sisaBayar(k) ? 'Tinggal nunggu bayarannya' : 'Proyeknya beres')}>{sisaBayar(k) ? 'Tagih sisanya' : 'Tutup proyek'}</Button>}
        </li>); })}</ul>
    </>
  );
}
