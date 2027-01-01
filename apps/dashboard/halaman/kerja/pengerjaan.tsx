'use client';
import { useState } from 'react';
import { CheckIcon, MinusIcon, PlusIcon, SearchXIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { cariAlur, kolomAlur } from '@bantu/data/alur';
import { hargaBerlaku } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { sisaDiambil, tulisSisa } from '@bantu/data/sebagian';
import type { Kerjaan } from '@bantu/data/tipe';
import { awalHari } from '@bantu/data/waktu';
import { angkaSaja, Cari, desimal, formatTanggal, Formulir, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { JumlahBaris, teksJumlah } from '@/komponen/jumlah-baris';
import { LabelKerja } from '@/komponen/label-kerja';
import { layanan } from '@/komponen/layanan';
import { jumlahSah } from '@/komponen/keranjang';
import { CaraIni, useCara } from '@/komponen/pilih-alur';
import { useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { bacaKhas, Cara, IsianKhas, KolomFitur } from '../papan';
import { JAM, JudulBagian, lama, PanelKerja, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

/** Sebutan barangnya ikut jenis usaha, jadi bengkel jahit tidak melihat kata cucian. */
const BENDA: Record<string, string> = { laundry: 'cucian', laundry_item: 'cucian', shoes: 'sepatu atau tas', print: 'cetakan', tailor: 'jahitan', wash: 'kendaraan' };
export const benda = (sub: string) => BENDA[sub] ?? 'barang';

/** Yang masih harus dijemput, atau yang masih nunggu pelanggannya setuju. Dua-duanya belum boleh dikerjain. */
const perluJemput = (k: Kerjaan) => k.tahap === 'Terima barang' && !!cariAlur(k.alur)?.wajib?.kirim;
const nungguSetuju = (k: Kerjaan) => ['Terima barang', 'Hitung tarif'].includes(k.tahap) && !!cariAlur(k.alur)?.setuju;

export function Pengerjaan({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pekerjaan');
  return (
    <>
      <Ambil dari={kerja.dari}>{({ isi }) => bagian === 'proses' ? <Proses isi={kerja.aktif(isi)} kerja={kerja} /> : bagian === 'siap-diambil' ? <RakAmbil isi={kerja.aktif(isi)} kerja={kerja} /> : <Loket semua={isi} isi={kerja.aktif(isi)} kerja={kerja} />}</Ambil>
      <PanelKerja kerja={kerja} />
    </>
  );
}

/* Loket: terima barang di kiri, janji selesai di kanan. */
function Loket({ semua, isi, kerja }: { semua: Kerjaan[]; isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const [terima, aturTerima] = useState(false);
  const [baru, aturBaru] = useState<Kerjaan | null>(null);
  const [cari, aturCari] = useState('');
  const nama = benda(bisnis.subkategori);
  const kata = cari.trim().toLowerCase();
  const cocok = isi.filter((k) => k.tahap !== 'Siap diambil' && `${k.nomor} ${k.pelanggan} ${k.judul}`.toLowerCase().includes(kata));
  const [jemput, setuju] = [cocok.filter(perluJemput), cocok.filter(nungguSetuju)];
  const belum = cocok.filter((k) => !perluJemput(k) && !nungguSetuju(k));
  const besok = awalHari(kini, 1);
  const bagi: [string, Kerjaan[], string][] = [
    ['Telat', belum.filter((k) => k.tenggat && +new Date(k.tenggat) < kini), 'bg-peach'],
    ['Janji hari ini', belum.filter((k) => k.tenggat && +new Date(k.tenggat) >= kini && +new Date(k.tenggat) < besok), 'bg-krem'],
    ['Besok dan seterusnya', belum.filter((k) => !k.tenggat || +new Date(k.tenggat) >= besok), 'bg-abu'],
  ];
  const batal = semua.filter((k) => k.dibatalkan);
  const sukses = (k: Kerjaan) => { kerja.taruh(k); aturTerima(false); aturBaru(k); if (!perluJemput(k)) void kerja.majukan(k, nungguSetuju(k) ? 'Hitung tarif' : 'Konfirmasi'); };
  return (
    <div className={cn('grid items-start gap-6', kerja.bisaAtur && 'xl:grid-cols-[440px_1fr]')}>
      {kerja.bisaAtur && <section className="rounded-[2rem] bg-white p-6 max-xl:hidden"><h2 className="pb-5 text-2xl font-extrabold tracking-[-0.035em]">Terima {nama}</h2>{baru ? <Label k={baru} onLagi={() => aturBaru(null)} /> : <TerimaBarang kerja={kerja} onBeres={sukses} />}</section>}
      <section className="min-w-0">
        <div className="mb-5 flex flex-wrap gap-3"><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" />{kerja.bisaAtur && <Button className="min-h-[52px] xl:hidden" onClick={() => { aturBaru(null); aturTerima(true); }}><PlusIcon />Terima {nama}</Button>}</div>
        {jemput.length > 0 && <div className="pb-6"><JudulBagian jumlah={jemput.length}>Perlu dijemput</JudulBagian><ul className="grid gap-3">{jemput.map((k, n) => <Tunggu key={k.id} k={k} n={n} ket={k.rincian.kirim}>
          {kerja.bisaAtur && <Button disabled={kerja.sibuk === k.id} onClick={() => kerja.aturBuka({ id: k.id, mode: 'ubah', lalu: 'Konfirmasi' })}>Udah dijemput, isi jumlahnya</Button>}
        </Tunggu>)}</ul></div>}
        {setuju.length > 0 && <div className="pb-6"><JudulBagian jumlah={setuju.length}>Nunggu pelanggan setuju</JudulBagian><ul className="grid gap-3">{setuju.map((k, n) => <Tunggu key={k.id} k={k} n={n} ket={Number(k.total) ? rupiah(Number(k.total)) : 'Biayanya belum diisi'}>
          {kerja.bisaAtur && <><Button disabled={kerja.sibuk === k.id} onClick={() => kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} setuju`)}>Pelanggan setuju</Button><Button variant="secondary" onClick={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })}>Ubah</Button></>}
        </Tunggu>)}</ul></div>}
        {!cocok.length && !kata && <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul={`Belum ada ${nama} masuk`}>Begitu diterima, langsung kelihatan harus selesai kapan.</Keadaan>}
        {bagi.map(([judul, k, alas]) => k.length > 0 && (
          <div key={judul} className="pb-6"><JudulBagian jumlah={k.length}>{judul}</JudulBagian>
            <ul className="grid gap-2.5">{k.sort((a, b) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z')).map((x, n) => (
              <li key={x.id} className="animate-samping" style={urut(n)}><button type="button" onClick={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} className="flex w-full items-center gap-4 rounded-[1.75rem] bg-white p-3.5 text-left transition-[scale] active:scale-[0.985]">
                <span className={cn('grid min-h-16 w-20 shrink-0 place-items-center rounded-2xl px-1 text-center text-lg leading-tight font-extrabold tabular-nums', alas)}>{x.nomor.split('-').at(-1)}</span>
                <span className="min-w-0 flex-1"><b className="block truncate text-lg leading-snug">{x.pelanggan}</b><span className="block truncate text-base text-sekunder">{x.judul}</span></span>
                <span className="grid justify-items-end gap-1 text-right max-sm:hidden"><span className="font-bold">{x.tenggat ? kapan(x.tenggat) : 'Tanpa janji'}</span><Lencana>{tahapKini(x, bisnis.subkategori)}</Lencana></span>
              </button></li>
            ))}</ul></div>
        ))}
        {kata && !belum.length && <Sepi>Nggak ada yang cocok. Yang udah jadi ada di menu Siap diambil.</Sepi>}
        {batal.length > 0 && <details><summary className="flex min-h-12 cursor-pointer items-center px-1 text-lg font-extrabold">Yang dibatalin ({batal.length})</summary><ul className="grid gap-2">{batal.map((k) => <li key={k.id} className="rounded-3xl bg-white px-5 py-4"><b>{k.pelanggan}</b><span className="block text-base text-sekunder">{k.nomor}, {k.dibatalkan!.alasan}</span></li>)}</ul></details>}
      </section>
      <Panel buka={terima || (!!baru && terima)} onBuka={aturTerima} judul={`Terima ${nama}`}><TerimaBarang kerja={kerja} onBeres={(k) => { sukses(k); kabari(`Tempel nomor ${k.nomor}`); }} /></Panel>
    </div>
  );
}
const Tunggu = ({ k, n, ket, children }: { k: Kerjaan; n: number; ket?: string; children: React.ReactNode }) => (
  <li className="flex animate-samping flex-wrap items-center justify-between gap-4 rounded-[1.75rem] bg-white p-5" style={urut(n)}><span className="min-w-0 flex-1 basis-56"><b className="block text-lg leading-snug">{k.pelanggan}</b><span className="block text-base text-sekunder">{k.judul}</span>{ket && <span className="block pt-1 font-bold">{ket}</span>}</span><span className="flex flex-wrap gap-2">{children}</span></li>
);
const tahapKini = (k: Kerjaan, sub: string) => (k.tahap === 'Kerjakan' ? khas(sub).langkah.find((l) => !k.centang?.includes(l)) ?? 'Dicek' : k.tahap === 'Periksa' ? 'Dicek' : 'Antre');

function Label({ k, onLagi }: { k: Kerjaan; onLagi: () => void }) {
  return (
    <div className="grid gap-4"><div className="animate-lompat rounded-[1.75rem] bg-terang p-6 text-center"><p>Tempel nomor ini</p><b className="block text-6xl font-extrabold tracking-[-0.055em] tabular-nums">{k.nomor}</b><p className="pt-1 text-lg font-bold">{k.pelanggan}</p><p>{k.judul}</p>{k.tenggat && <p className="pt-2">Janji selesai <b>{kapan(k.tenggat)}</b></p>}</div>
      <p className="flex justify-between px-1 text-lg"><span>{!sisaBayar(k) ? 'Udah lunas' : cariAlur(k.alur)?.bayar ?? 'Dibayar waktu ambil'}</span><b className="tabular-nums">{rupiah(sisaBayar(k) || Number(k.total))}</b></p><LabelKerja k={k} /><Button size="lg" onClick={onLagi}>Terima berikutnya</Button></div>
  );
}

const JANJI = [{ nilai: '6', teks: 'Hari ini' }, { nilai: '24', teks: 'Besok' }, { nilai: '48', teks: '2 hari' }, { nilai: '72', teks: '3 hari' }] as const;
const LUAS = /^(m²|m2|meter persegi)\b|^m²/i;
/** Banner dan spanduk ditagih per meter persegi, jadi cukup isi panjang dan lebarnya. */
function Luas({ nama, onUbah }: { nama: string; onUbah: (n: string) => void }) {
  const [p, aturP] = useState('');
  const [l, aturL] = useState('');
  const hitung = (a: string, b: string) => { aturP(a); aturL(b); if (jumlahSah(a) && jumlahSah(b)) onUbah(dariRibu(Math.max(Math.round((keRibu(desimal(a)) * keRibu(desimal(b))) / 1000), 1)).replace('.', ',')); };
  const kelas = 'h-12 min-w-0 rounded-xl bg-white px-3 text-center font-bold text-teks';
  return <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-4"><input aria-label={`Panjang ${nama}, meter`} placeholder="Panjang (m)" inputMode="decimal" value={p} onChange={(e) => hitung(e.target.value.slice(0, 6), l)} className={kelas} /><span>x</span><input aria-label={`Lebar ${nama}, meter`} placeholder="Lebar (m)" inputMode="decimal" value={l} onChange={(e) => hitung(p, e.target.value.slice(0, 6))} className={kelas} /></div>;
}
function TerimaBarang({ kerja, onBeres }: { kerja: Kerja; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [pilih, aturPilih] = useState<Record<string, string>>({});
  const [janji, aturJanji] = useState<(typeof JANJI)[number]['nilai']>('48');
  const [muka, aturMuka] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const layananku = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan').flatMap((b) => b.satuan.map((s) => ({ kunci: `${b.id}|${s.id}`, b, s, minimum: s.faktor === '1' ? b.minimum ?? null : null })));
  const terpilih = layananku.filter((x) => pilih[x.kunci] !== undefined);
  const [punya, aturPunya] = useState('');
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok;
  const hitung = useHitungPilih(terpilih.map((x) => ({ barang_id: x.b.id, satuan_id: x.s.id, jumlah: pilih[x.kunci]!, total: '' })), katalog.data?.isi ?? [], null, kelompok);
  const harga = (x: (typeof layananku)[number]) => Number(hitung.baris[terpilih.indexOf(x)]?.total ?? 0);
  const total = hitung.total;
  const tagih = useTagihan('pekerjaan', total);
  const geser = (k: string, beda: number) => aturPilih((p) => ({ ...p, [k]: dariRibu(Math.max(keRibu(jumlahSah(p[k]!) ? desimal(p[k]!) : '0') + beda, 0)).replace('.', ',') }));
  const kolom = khas(bisnis.subkategori).isian;
  const pilihan = useCara('pekerjaan');
  const alur = pilihan.cara;
  /* Di cara bayar di awal, uangnya langsung diisi penuh. Tetap bisa diganti. */
  const diawal = !!alur?.lunas;
  const bolehMuka = boleh('kas') && total > 0;
  const uangnya = bolehMuka ? muka ?? (diawal ? String(tagih.tagihan) : '') : '';
  return (
    <Formulir tombol="Terima" onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'pekerjaan', {
      ...(pilihan.opsi.length > 1 && { alur: alur!.kunci }), judul: '', pelanggan: d('pelanggan'), total: terpilih.length ? '' : '0', ...tagih.kirim, dibayar: angkaSaja(uangnya) || '0', cara_bayar: cara, barang: terpilih.map((x) => ({ barang_id: x.b.id, satuan_id: x.s.id, jumlah: desimal(pilih[x.kunci]!) })),
      tenggat: aktif('tenggat') ? new Date(Date.now() + Number(janji) * JAM).toISOString() : null, rincian: { ...bacaKhas(kolom, d), kirim: d('rincian.kirim') },
    })}>
      {(salah) => <>
        <CaraIni {...pilihan} />
        <Isian label="Punya siapa?" name="pelanggan" list="kenal-loket" autoComplete="off" maxLength={80} value={punya} onChange={(e) => aturPunya(e.target.value)} salah={salah.pelanggan} /><datalist id="kenal-loket">{kenal.data?.isi.map((p) => <option key={p.id} value={p.nama} />)}</datalist>
        <fieldset className="min-w-0"><legend className="pb-2.5 font-bold">Mau diapain?</legend>
          <div className="grid grid-cols-2 gap-2">{layananku.map((x) => (
            <button key={x.kunci} type="button" aria-pressed={pilih[x.kunci] !== undefined} onClick={() => aturPilih((p) => { const { [x.kunci]: ada, ...sisa } = p; return ada === undefined ? { ...p, [x.kunci]: x.minimum?.replace('.', ',') ?? '1' } : sisa; })} className="flex min-h-[84px] flex-col justify-between gap-1 rounded-3xl bg-abu p-4 text-left transition-[scale,background-color] duration-150 ease-pegas active:scale-96 aria-pressed:bg-mint"><b className="leading-tight">{x.b.nama}{x.s.faktor === '1' && x.b.satuan[0] !== x.s ? `, ${x.s.nama.split(', ').at(-1)}` : ''}</b><span className="text-base">{rupiah(Number(hargaBerlaku(x.b, x.s, '1', { bertingkat: false, kelompok }).harga))} <span className="text-sekunder">/ {x.s.nama.split(', ')[0]}</span></span></button>
          ))}</div>
          {katalog.data && !layananku.length && <p className="rounded-2xl bg-krem px-5 py-4">Isi dulu layananmu di menu Barang dan layanan.</p>}
          <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.barang ?? salah.judul}</p>
        </fieldset>
        {terpilih.map((x) => {
          const berat = x.s.nama.startsWith('kg');
          const kena = x.minimum && jumlahSah(pilih[x.kunci]!) && keRibu(desimal(pilih[x.kunci]!)) < keRibu(x.minimum);
          return (
            <div key={x.kunci} className="animate-lompat rounded-[1.75rem] bg-teks p-5 text-white">
              <p className="flex justify-between gap-3"><span>{berat ? 'Hasil timbangan' : 'Jumlahnya'}</span><span className="text-right">{x.b.nama}</span></p>
              <div className="flex items-center justify-between gap-2 pt-2">
                <Button type="button" size="icon" variant="putih" className="size-12" aria-label={`Kurangi ${x.b.nama}`} onClick={() => geser(x.kunci, berat ? -100 : -1000)}><MinusIcon /></Button>
                <label className="flex min-w-0 flex-1 flex-wrap items-baseline justify-center gap-x-1.5"><span className="sr-only">{berat ? 'Berat' : 'Jumlah'} {x.b.nama}</span><input inputMode="decimal" value={pilih[x.kunci]} onFocus={(e) => e.target.select()} onChange={(e) => aturPilih((p) => ({ ...p, [x.kunci]: e.target.value.slice(0, 7) }))} aria-invalid={!jumlahSah(pilih[x.kunci]!) || undefined} className="w-[2.6em] rounded-xl bg-transparent text-center text-6xl leading-none font-extrabold tracking-[-0.05em] tabular-nums outline-offset-4 focus-visible:outline-white aria-invalid:text-peach" /><b className="text-xl">{x.s.nama.split(', ')[0]}</b></label>
                <Button type="button" size="icon" variant="putih" className="size-12" aria-label={`Tambah ${x.b.nama}`} onClick={() => geser(x.kunci, berat ? 100 : 1000)}><PlusIcon /></Button>
              </div>
              {LUAS.test(x.s.nama) && <Luas nama={x.b.nama} onUbah={(n) => aturPilih((p) => ({ ...p, [x.kunci]: n }))} />}
              <p className="flex justify-between gap-3 pt-3"><span>{kena ? `Minimal ${angkaBiasa(x.minimum!)}, jadi dihitung segitu` : ''}</span><b className="tabular-nums">{rupiah(harga(x))}</b></p>
            </div>
          );
        })}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} salah={salah[`rincian.${m.kunci}`]} />)}
        {aktif('kirim') && kolomAlur(bisnis, cabang, alur, 'kirim') && <KolomFitur m={cariModul('kirim')!} wajib={!!alur?.wajib?.kirim} salah={salah['rincian.kirim']} />}
        {aktif('tenggat') && <Pilihan nama="janji" label="Selesai kapan?" opsi={JANJI} nilai={janji} onUbah={aturJanji} className="grid-cols-2 sm:grid-cols-4" />}
        {total > 0 && <p className="flex items-baseline justify-between"><span>Total</span><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums" aria-live="polite">{rupiah(total)}</b></p>}
        <BiayaKerja t={tagih} salah={salah.ongkir} />
        {bolehMuka && <><Isian label="Dibayar sekarang" opsional name="dibayar" inputMode="numeric" placeholder={alur?.kunci === 'K1' || !alur ? 'Rp0, dibayar waktu ambil' : 'Rp0'} bantu={diawal ? 'Di cara ini baru dikerjain setelah lunas.' : alur?.muka ? 'Uang mukanya diterima setelah pelanggan setuju juga boleh.' : undefined} value={uangnya ? rupiah(Number(uangnya)) : ''} onChange={(e) => aturMuka(angkaSaja(e.target.value).slice(0, 11))} salah={salah.dibayar} />{uangnya && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
        {kerja.sibuk && <span className="sr-only" role="status">Lagi disimpan</span>}
      </>}
    </Formulir>
  );
}

/* Proses: satu rak untuk tiap langkah, jadi petugas cukup melihat raknya sendiri. */
function Proses({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const langkah = khas(bisnis.subkategori).langkah;
  const di = (k: Kerjaan) => (k.tahap === 'Periksa' ? 'Cek akhir' : k.tahap === 'Kerjakan' ? langkah.find((l) => !k.centang?.includes(l)) ?? 'Cek akhir' : 'Antre');
  const rak = ['Antre', ...langkah, 'Cek akhir'];
  const jalan = isi.filter((k) => k.tahap !== 'Siap diambil' && !perluJemput(k) && !nungguSetuju(k)).sort((a, b) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z'));
  const [dipilih, pilih] = useState<string | null>(null);
  const tampil = dipilih ?? rak.find((r) => jalan.some((k) => di(k) === r)) ?? rak[0]!;
  async function maju(k: Kerjaan) {
    const r = di(k);
    if (r === 'Antre') { await kerja.majukan(k, 'Kerjakan', `${k.nomor} mulai ${langkah[0]!.toLowerCase()}`); return; }
    if (r === 'Cek akhir') { await kerja.majukan(k, 'Siap diambil', `${k.nomor} pindah ke rak Siap diambil`); return; }
    const centang = [...(k.centang ?? []), r];
    if (await kerja.catat(k, { centang }, `${k.nomor}: ${r.toLowerCase()} beres`) && r === langkah.at(-1)) await kerja.majukan(k, 'Periksa');
  }
  if (!jalan.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul="Nggak ada yang antre">Semua udah beres. Yang baru diterima bakal muncul di rak pertama.</Keadaan>;
  return (
    <>
      <div role="group" aria-label="Rak" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 xl:hidden">{rak.map((r) => <button key={r} type="button" aria-pressed={r === tampil} onClick={() => pilih(r)} className="flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-5 font-bold aria-pressed:bg-hijau aria-pressed:text-white">{r}<span className="tabular-nums opacity-80">{jalan.filter((k) => di(k) === r).length}</span></button>)}</div>
      <div className="xl:flex xl:items-stretch xl:gap-3 xl:overflow-x-auto xl:pb-4">
        {rak.map((r, i) => { const k = jalan.filter((x) => di(x) === r); return (
          <section key={r} aria-label={r} className={cn('flex-1 xl:flex xl:min-w-[210px] xl:flex-col', r !== tampil && 'max-xl:hidden')}>
            <h2 className="hidden items-baseline justify-between px-2 pb-2 text-lg font-extrabold xl:flex">{r}<span className="tabular-nums">{k.length}</span></h2>
            <ul className="grid flex-1 content-end gap-2.5 sm:max-xl:grid-cols-2">{k.map((x, n) => { const telat = !!x.tenggat && +new Date(x.tenggat) < kini; return (
              <li key={x.id} className="animate-lompat rounded-[1.5rem] bg-white p-4" style={urut(n)}>
                <button type="button" onClick={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} className="w-full text-left"><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{x.nomor.split('-').at(-1)}</b><span className="block font-bold">{x.pelanggan}</span><span className="block text-base leading-snug text-sekunder">{x.judul}</span><Cara k={x} />{x.rincian['khas.pesan'] && <span className="mt-2 block w-fit rounded-lg bg-krem px-2.5 py-0.5 font-bold">{x.rincian['khas.pesan']}</span>}</button>
                {x.tenggat && <p className={cn('pt-2 text-base', telat && 'font-bold text-bahaya')}>{telat ? `Telat ${lama(kini - +new Date(x.tenggat))}` : `${lama(+new Date(x.tenggat) - kini)} lagi`}</p>}
                {kerja.bisaGerak && <Button className="mt-3 h-auto min-h-12 w-full px-3 py-2 leading-tight whitespace-normal" variant={r === 'Antre' ? 'default' : 'secondary'} disabled={kerja.sibuk === x.id} onClick={() => maju(x)}>{r === 'Antre' ? `Mulai ${langkah[0]!.toLowerCase()}` : <><CheckIcon />{r === 'Cek akhir' ? 'Lolos, siap diambil' : `${r} beres`}</>}</Button>}
              </li>); })}</ul>
            {!k.length && <p className="grid min-h-28 flex-1 place-items-center rounded-[1.5rem] border-2 border-dashed border-garis text-sekunder">Kosong</p>}
            <div aria-hidden className={cn('mt-3 hidden h-3 rounded-full xl:block', i === rak.length - 1 ? 'bg-terang' : 'bg-hijau')} />
          </section>); })}
      </div>
    </>
  );
}

/* Rak ambil: cari nomor tiketnya, terima sisa bayarannya, lalu serahkan. */
function RakAmbil({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const [cari, aturCari] = useState('');
  const [sebagian, aturSebagian] = useState<Kerjaan | null>(null);
  const siap = isi.filter((k) => k.tahap === 'Siap diambil').sort((a, b) => sejak(a) - sejak(b));
  const cocok = siap.filter((k) => `${k.nomor} ${k.pelanggan}`.toLowerCase().includes(cari.trim().toLowerCase()));
  const tagih = siap.reduce((a, k) => a + sisaBayar(k), 0);
  if (!siap.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).teman} judul="Raknya kosong">Yang udah lolos cek akhir nunggu diambil di sini.</Keadaan>;
  return (
    <>
      <div className="mb-6 grid items-center gap-5 rounded-[2rem] bg-biru p-6 sm:p-8 lg:grid-cols-[1fr_auto]">
        <div><h2 className="pb-3 text-2xl font-extrabold tracking-[-0.035em]">Yang datang ambil nomor berapa?</h2><Cari nilai={cari} onUbah={aturCari} teks="Nomor tiket atau nama" /></div>
        <p className="lg:pl-8 lg:text-right">{siap.length} nunggu diambil<b className="block text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{tagih ? `${rupiah(tagih)} belum dibayar` : 'Semua lunas'}</b></p>
      </div>
      {cocok.length ? <ul className="grid gap-4 sm:grid-cols-2 sm:*:only:col-span-full xl:grid-cols-3">{cocok.map((k, n) => { const hari = (kini - sejak(k)) / 86400000; const sisa = sisaBayar(k); return (
        <li key={k.id} className="relative flex animate-naik flex-col rounded-[2rem] bg-white p-6 pt-9" style={urut(n)}>
          <span aria-hidden className="absolute top-3 left-1/2 h-3 w-14 -translate-x-1/2 rounded-full bg-abu" />
          <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="text-left"><b className="text-5xl leading-none font-extrabold tracking-[-0.055em] tabular-nums">{k.nomor}</b><span className="block pt-2 text-xl font-bold">{k.pelanggan}</span><span className="text-sekunder">{k.diambil?.length ? `Tinggal ${tulisSisa(k, sisaDiambil(k))}` : k.judul}</span>{k.rincian.kirim && <span className="block pt-2 font-bold">Diantar ke {k.rincian.kirim}</span>}</button>
          <p className="flex flex-wrap items-center gap-2 pt-3">{!!k.diambil?.length && <Lencana nada="tunggu">Baru diambil sebagian</Lencana>}{hari >= 2 ? <Lencana nada="penting">Udah {lama(kini - sejak(k))} belum diambil</Lencana> : <Lencana>Jadi {formatTanggal(new Date(sejak(k)).toISOString())}</Lencana>}{sisa > 0 ? <Lencana nada="tunggu">Kurang {rupiah(sisa)}</Lencana> : <Lencana nada="aman">Lunas</Lencana>}</p>
          {kerja.bisaGerak && <Button size="lg" className="mt-5 w-full" disabled={kerja.sibuk === k.id} onClick={() => (sisa && kerja.bisaTerimaUang ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Serahkan' }) : kerja.majukan(k, 'Serahkan', `${k.nomor} udah diserahin ke ${k.pelanggan}`))}>{sisa ? 'Bayar dan serahin' : k.rincian.kirim && cariAlur(k.alur)?.wajib?.kirim ? 'Udah diantar' : k.diambil?.length ? 'Serahin sisanya' : 'Serahin'}</Button>}
          {kerja.bisaGerak && !sisa && sisaDiambil(k).reduce((a, n) => a + n, 0) > 1000 && <Button variant="ghost" className="mt-2 w-full" onClick={() => aturSebagian(k)}>Diambil sebagian</Button>}
        </li>); })}</ul> : <div className="grid justify-items-center gap-3 rounded-[2rem] bg-white py-12 text-center"><SearchXIcon className="size-10" aria-hidden /><p>Nomor itu belum ada di rak. Cek di menu Proses, ya.</p></div>}
      <Panel buka={!!sebagian} onBuka={() => aturSebagian(null)} tengah judul={`${sebagian?.pelanggan ?? ''} ambil sebagian`} ket="Isi yang beneran dibawa. Sisanya tetap di rak.">{sebagian && <AmbilSebagian k={sebagian} onBeres={(h) => { aturSebagian(null); kerja.taruh(h); kabari(h.tahap === 'Serahkan' ? `${h.nomor} udah diambil semua` : `${tulisSisa(h, sisaDiambil(h))} masih di rak`); }} />}</Panel>
    </>
  );
}
function AmbilSebagian({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const sisa = sisaDiambil(k);
  const [jumlah, atur] = useState(() => teksJumlah(sisa.map(() => 0)));
  return <Formulir tombol="Udah dibawa" onBeres={onBeres} kirim={() => layanan.ambilSebagian(cabang, k.id, jumlah.map((n) => desimal(n) || '0'))}>{(salah) => <JumlahBaris judul="Yang dibawa sekarang" kata="Di rak" barang={k.barang} sisa={sisa} nilai={jumlah} onUbah={atur} salah={salah.jumlah} />}</Formulir>;
}
const sejak = (k: Kerjaan) => +new Date(k.jejak?.['Siap diambil'] ?? k.tenggat ?? Date.now());
