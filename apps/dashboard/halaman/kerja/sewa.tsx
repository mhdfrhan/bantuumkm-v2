'use client';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import { Centang } from '@bantu/ui/components/checkbox';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import Link from 'next/link';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { angkaBiasa, jumlahBenar, keRibu } from '@bantu/data/hitung';
import { cariAlur, kolomAlur, tertahan } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import { lagiDirawat, sisaDiLuar, sisaTerpakai, tulisSisa } from '@bantu/data/sebagian';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { formatHari, awalHari, tanggalKe } from '@bantu/data/waktu';
import { angkaSaja, dariKolom, desimal, Formulir, kapan, keKolom, PilihCara, type CaraUang } from '@/komponen/alat';
import { JumlahBaris, teksJumlah } from '@/komponen/jumlah-baris';
import { layanan } from '@/komponen/layanan';
import { CaraIni, useCara } from '@/komponen/pilih-alur';
import { useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { bacaKhas, Cara, IsianKhas } from '../papan';
import { JAM, JudulBagian, lama, PanelKerja, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const HARI = 24 * JAM;
const DI_LUAR = ['Dipakai', 'Dikembalikan'];
/** Yang telat balik dianggap masih keluar sampai sekarang. */
/** Yang diambil lebih awal dari janjinya sudah dihitung keluar sejak sekarang. */
const sejak = (k: Kerjaan, kini: number) => ([...DI_LUAR, 'Periksa'].includes(k.tahap) ? Math.min(+new Date(k.mulai!), kini) : +new Date(k.mulai!));
const sampai = (k: Kerjaan, kini: number) => ([...DI_LUAR, 'Periksa'].includes(k.tahap) ? Math.max(+new Date(k.tenggat!), kini + 1) : +new Date(k.tenggat!));

export function Sewa({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('sewa');
  const { cabang } = useRuang();
  const barang = useAmbil(`unit|${cabang}`, () => layanan.barang(cabang, ''));
  const unit = (barang.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  return <><Ambil dari={kerja.dari}>{({ isi }) => bagian === 'keluar' ? <Keluar isi={isi} kerja={kerja} /> : bagian === 'kembali' ? <Kembali isi={isi} kerja={kerja} /> : barang.data || barang.galat ? <Kalender isi={isi} unit={unit} kerja={kerja} /> : null}</Ambil><PanelKerja kerja={kerja} /></>;
}

/* Satu baris untuk satu unit. Batangnya memanjang dari diambil sampai balik. */
function Kalender({ isi, unit, kerja }: { isi: Kerjaan[]; unit: Barang[]; kerja: Kerja }) {
  const { boleh } = useRuang();
  const kini = useKini();
  const [geser, aturGeser] = useState(0);
  const [baru, aturBaru] = useState<{ barang: Barang | null; mulai: number } | null>(null);
  const [serah, aturSerah] = useState<Kerjaan | null>(null);
  const awal = awalHari(kini, geser - 1);
  /* Di tablet dan HP cukup seminggu, supaya nama penyewanya kebaca. */
  const [HARIAN] = useState(() => (window.innerWidth < 1440 ? 7 : 14));
  const akhir = awalHari(awal, HARIAN);
  const hari = Array.from({ length: HARIAN }, (_, n) => awalHari(awal, n));
  const sewa = isi.filter((k) => !k.dibatalkan && k.mulai && k.tenggat).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  /** Tiap sewa ditaruh di unit pertama yang kosong pada waktunya. */
  const jalur = (b: Barang) => {
    const n = Math.max(Math.round(keRibu(b.stok ?? '1') / 1000), 1);
    const baris: { k: Kerjaan; a: number; z: number }[][] = Array.from({ length: Math.min(n, 30) }, () => []);
    for (const k of sewa) {
      const pakai = k.tahap === 'Tutup' ? k.barang.map((x) => keRibu(x.jumlah)) : sisaTerpakai(k);
      const butuh = Math.round(k.barang.reduce((a, x, i) => a + (x.barang_id === b.id ? pakai[i]! : 0), 0) / 1000);
      const [a, z] = [sejak(k, kini), sampai(k, kini)];
      let sisa = butuh;
      for (const r of baris) if (sisa && !r.some((x) => x.a < z && x.z > a)) { r.push({ k, a, z }); sisa -= 1; }
    }
    return baris;
  };
  const kosong = (b: Barang) => jalur(b).filter((r) => !r.some((x) => x.a <= kini && x.z > kini && x.k.tahap !== 'Tutup')).length;
  if (!unit.length) return <Keadaan gambar="kamera" judul="Belum ada barang sewaan" tindakan={boleh('katalog') && <Button asChild><Link href="/katalog">Isi barangnya</Link></Button>}>Isi dulu barang dan jumlah unitnya di menu Barang dan layanan.</Keadaan>;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Button size="icon" variant="putih" aria-label="Minggu sebelumnya" onClick={() => aturGeser(geser - 7)}><ChevronLeftIcon /></Button><Button size="sm" variant="putih" onClick={() => aturGeser(0)}>Hari ini</Button><Button size="icon" variant="putih" aria-label="Minggu berikutnya" onClick={() => aturGeser(geser + 7)}><ChevronRightIcon /></Button></div>
        {kerja.bisaAtur && <Button className="min-h-[52px]" onClick={() => aturBaru({ barang: null, mulai: Math.ceil(kini / JAM) * JAM })}><PlusIcon />Sewa baru</Button>}
      </div>
      <div className="overflow-x-auto overscroll-x-contain rounded-[2rem] bg-white" tabIndex={0} role="region" aria-label="Kalender ketersediaan">
        <div className="min-w-[620px]">
          <div className="flex border-b-2 border-abu"><span className="sticky left-0 z-20 w-36 shrink-0 bg-white px-5 py-4 font-bold sm:w-52">Unit</span>{hari.map((h) => <span key={h} className={cn('flex-1 py-3 text-center text-base leading-tight', h === awalHari(kini) && 'bg-mint font-extrabold')}>{formatHari(h)}<b className="block text-lg tabular-nums">{tanggalKe(h)}</b></span>)}</div>
          {unit.map((b, u) => (
            <div key={b.id} className="flex animate-naik border-b-2 border-abu last:border-0" style={urut(u)}>
              <div className="sticky left-0 z-20 w-36 shrink-0 bg-white px-5 py-4 sm:w-52"><b className="block leading-tight">{b.nama}</b><span className={cn('text-base', kosong(b) ? 'text-sekunder' : 'font-bold text-bahaya')}>{kosong(b) ? `${kosong(b)} dari ${angkaBiasa(b.stok ?? '1')} ada` : 'Lagi keluar semua'}</span></div>
              <div className="min-w-0 flex-1 py-2">{jalur(b).map((r, i) => (
                <div key={i} className="relative h-14"><div className="absolute inset-0 flex">{hari.map((h) => { const lewat = awalHari(h, 1) <= kini; return <button key={h} type="button" disabled={!kerja.bisaAtur || lewat} aria-label={`Sewain ${b.nama} unit ${i + 1} tanggal ${tanggalKe(h)}`} onClick={() => aturBaru({ barang: b, mulai: Math.max(h + 9 * JAM, Math.ceil(kini / JAM) * JAM) })} className={cn('group flex-1 border-l-2 border-abu transition-colors enabled:hover:bg-mint', h === awalHari(kini) && 'bg-abu')}><PlusIcon className="mx-auto size-4 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden /></button>; })}</div>
                  {r.filter((x) => x.z > awal && x.a < akhir).map(({ k, a, z }) => { const kiri = Math.max((a - awal) / (akhir - awal), 0); const kanan = Math.min((z - awal) / (akhir - awal), 1); const telat = k.tahap === 'Dipakai' && +new Date(k.tenggat!) < kini; return <button key={k.id} type="button" title={`${k.pelanggan}, balik ${kapan(k.tenggat!)}`} onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className={cn('absolute top-1.5 bottom-1.5 z-10 origin-left animate-panjang truncate rounded-xl px-2.5 text-left text-base font-bold', telat ? 'bg-peach' : k.tahap === 'Dipakai' ? 'bg-hijau text-white' : k.tahap === 'Tutup' ? 'bg-garis' : k.tahap === 'Periksa' ? 'bg-krem' : 'bg-terang')} style={{ left: `${kiri * 100}%`, width: `${Math.max(kanan - kiri, 0.02) * 100}%` }}>{k.pelanggan}</button>; })}
                </div>))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 px-2 pt-4 text-base">{[['bg-terang', 'Udah dipesan'], ['bg-hijau', 'Lagi dipakai'], ['bg-peach', 'Telat balik'], ['bg-krem', 'Lagi dirawat'], ['bg-garis', 'Udah balik']].map(([w, t]) => <li key={t} className="flex items-center gap-2"><span className={cn('size-4 rounded-md', w)} />{t}</li>)}</ul>
      <Panel buka={!!baru} onBuka={() => aturBaru(null)} judul="Sewa baru" ket="Unitnya dicek dulu, jadi nggak bakal dobel.">{baru && <SewaBaru unit={unit} awal={baru} onBeres={(k) => { aturBaru(null); kerja.taruh(k); if (k.alur === 'S2' && kerja.bisaGerak) mulaiSerah(k, kerja, aturSerah); else void kerja.majukan(k, 'Reservasi', `${k.pelanggan} udah kepesan`); }} />}</Panel>
      <PanelSerah serah={serah} onTutup={() => aturSerah(null)} kerja={kerja} />
    </>
  );
}
/** Yang belum memenuhi syarat bayarnya diterima dulu uangnya, baru barangnya keluar. */
const tahanSerah = (k: Kerjaan) => tertahan('rental', k, 'Dipakai');
function mulaiSerah(k: Kerjaan, kerja: Kerja, buka: (k: Kerjaan) => void) {
  const t = tahanSerah(k);
  if (!t) buka(k);
  else if (t.kode === 'belum_harga' || !kerja.bisaTerimaUang) ingatkan(t.pesan);
  else kerja.aturBuka({ id: k.id, mode: 'bayar', muka: t.kode === 'belum_muka' });
}
const PanelSerah = ({ serah, onTutup, kerja }: { serah: Kerjaan | null; onTutup: () => void; kerja: Kerja }) => <Panel buka={!!serah} onBuka={onTutup} judul={`Serahin ke ${serah?.pelanggan ?? ''}`} ket={serah ? `Balik ${kapan(serah.tenggat!)}` : undefined}>{serah && <FormSerah k={serah} onBeres={(h) => { onTutup(); kerja.taruh(h); kabari(`Barangnya udah dibawa ${h.pelanggan}`); }} />}</Panel>;
function SewaBaru({ unit, awal, onBeres }: { unit: Barang[]; awal: { barang: Barang | null; mulai: number }; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const [pilih, aturPilih] = useState<Record<string, number>>(awal.barang ? { [awal.barang.id]: 1 } : {});
  const [hari, aturHari] = useState(1);
  const [mulai, aturMulai] = useState(keKolom(new Date(awal.mulai).toISOString()));
  const [muka, aturMuka] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const isi = unit.filter((b) => pilih[b.id]);
  const perJam = (b: Barang) => b.satuan_dasar === 'jam';
  const [punya, aturPunya] = useState('');
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const hitung = useHitungPilih(isi.map((b) => ({ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(pilih[b.id]), total: '' })), unit, null, kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok);
  const total = isi.reduce((a, b, n) => a + Number(hitung.baris[n]?.total ?? 0) * (perJam(b) ? hari * 24 : hari), 0);
  const tagih = useTagihan('sewa', total);
  const pilihan = useCara('sewa');
  const alur = pilihan.cara;
  const kolom = [...khas(bisnis.subkategori).isian, ...(alur?.isian ?? [])];
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const langsung = alur?.kunci === 'S2';
  /* Yang langsung dibawa bayarnya sekarang, jadi uangnya udah keisi penuh. */
  const uangnya = boleh('kas') && total > 0 ? muka ?? (langsung ? String(tagih.tagihan) : '') : '';
  const adaKirim = aktif('kirim') && kolomAlur(bisnis, cabang, alur, 'kirim');
  return (
    <Formulir tombol={langsung ? 'Lanjut serahin barangnya' : 'Pesan'} onBeres={onBeres} kirim={(d) => { const m = langsung ? new Date().toISOString() : dariKolom(mulai); return layanan.tambahKerjaan(cabang, 'sewa', { ...(pilihan.opsi.length > 1 && { alur: alur!.kunci }), petugas: d('petugas') || null, judul: '', pelanggan: d('pelanggan'), total: String(total), ...tagih.kirim, dibayar: angkaSaja(uangnya) || '0', cara_bayar: cara, mulai: m, tenggat: m && new Date(+new Date(m) + hari * HARI).toISOString(), barang: isi.map((b) => ({ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(pilih[b.id]) })), rincian: { tarif_jam: `${hari} hari`, jaminan: angkaSaja(d('jaminan')), kirim: d('kirim'), ...bacaKhas(kolom, d) } }); }}>
      {(salah) => <>
        <CaraIni {...pilihan} />
        <fieldset className="min-w-0"><legend className="pb-2.5 font-bold">Mau sewa apa?</legend><ul className="grid gap-2">{unit.map((b) => <li key={b.id} className={cn('flex items-center gap-3 rounded-3xl p-2.5 pl-5 transition-colors', pilih[b.id] ? 'bg-mint' : 'bg-abu')}><span className="min-w-0 flex-1"><b className="block leading-tight">{b.nama}</b><span className="text-base text-sekunder">{rupiah(Number(b.satuan[0]!.harga))} / {b.satuan[0]!.nama}</span></span><label className="flex items-center gap-2 text-base"><span className="sr-only">Jumlah {b.nama}</span><select value={pilih[b.id] ?? 0} onChange={(e) => aturPilih({ ...pilih, [b.id]: Number(e.target.value) })} className="h-12 rounded-xl bg-white px-3 font-bold">{Array.from({ length: Math.min(Math.round(keRibu(b.stok ?? '1') / 1000), 20) + 1 }, (_, n) => <option key={n} value={n}>{n ? `${n} unit` : 'Nggak'}</option>)}</select></label></li>)}</ul><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.barang}</p></fieldset>
        <Isian label="Siapa yang sewa?" name="pelanggan" list="kenal-sewa" value={punya} onChange={(e) => aturPunya(e.target.value)} maxLength={80} autoComplete="off" salah={salah.pelanggan} />
        <datalist id="kenal-sewa">{kenal.data?.isi.map((p) => <option key={p.id} value={p.nama} />)}</datalist>
        {!langsung && <Isian label={alur?.kunci === 'S3' ? 'Diantar kapan?' : alur?.sopir ? 'Dijemput kapan?' : 'Diambil kapan?'} type="datetime-local" name="mulai" value={mulai} onChange={(e) => aturMulai(e.target.value)} salah={salah.mulai} />}
        <div><p className="pb-2.5 font-bold">Berapa hari?</p><div className="flex items-center gap-2">{[1, 2, 3, 7].map((n) => <Button key={n} type="button" variant="ghost" className="min-w-0 flex-1 bg-abu px-2 aria-pressed:bg-hijau aria-pressed:text-white" aria-pressed={hari === n} onClick={() => aturHari(n)}>{n}</Button>)}<input aria-label="Lama sewa, hari" inputMode="numeric" value={hari} onChange={(e) => aturHari(Math.min(Number(angkaSaja(e.target.value)) || 1, 90))} className="h-12 w-20 rounded-xl bg-abu text-center font-bold" /></div>{(langsung || dariKolom(mulai)) && <p className="pt-2 text-base text-sekunder">Balik {kapan(new Date((langsung ? Date.now() : +new Date(dariKolom(mulai)!)) + hari * HARI).toISOString())}</p>}<p role="alert" className="font-bold text-bahaya">{salah.tenggat}</p></div>
        {alur?.sopir && <IsianPilih label="Sopirnya siapa?" name="petugas" defaultValue="" salah={salah.petugas}><option value="" disabled>Pilih sopir</option>{orang.data?.map((n) => <option key={n}>{n}</option>)}</IsianPilih>}
        {aktif('jaminan') && !alur?.sopir && !langsung && <Isian label="Jaminannya nanti" opsional name="jaminan" inputMode="numeric" placeholder="Rp0" bantu="Diterima waktu barangnya keluar, dan dipisah dari uang sewa." />}
        {adaKirim && <Isian label="Alamat antar" opsional name="kirim" maxLength={160} />}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} wajib={!!alur?.wajib?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} />)}
        <p className="flex items-baseline justify-between rounded-3xl bg-mint px-6 py-4"><span>Uang sewa</span><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums" aria-live="polite">{rupiah(total)}</b></p>
        <BiayaKerja t={tagih} salah={salah.ongkir} />
        {boleh('kas') && total > 0 && <><Isian label="Dibayar sekarang" bantu={alur && `Di cara ini ${alur.muka ? 'uang mukanya diterima sebelum barangnya keluar' : 'harus lunas sebelum barangnya dibawa'}.`} opsional name="dibayar" inputMode="numeric" placeholder="Rp0" value={uangnya ? rupiah(Number(uangnya)) : ''} onChange={(e) => aturMuka(angkaSaja(e.target.value).slice(0, 11))} salah={salah.dibayar} />{uangnya && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
      </>}
    </Formulir>
  );
}

/* Keluar: yang harus diserahkan hari ini, lalu yang sedang di tangan penyewa. */
function Keluar({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const kini = useKini();
  const [serah, aturSerah] = useState<Kerjaan | null>(null);
  const jalan = kerja.aktif(isi);
  const siap = jalan.filter((k) => ['Cek ketersediaan', 'Reservasi', 'Serah keluar'].includes(k.tahap)).sort((a, b) => (a.mulai ?? '').localeCompare(b.mulai ?? ''));
  const luar = jalan.filter((k) => k.tahap === 'Dipakai');
  const pegang = luar.reduce((a, k) => a + (k.titipan && k.titipan.kembali === null ? Number(k.titipan.jumlah) : 0), 0);
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
      <section><JudulBagian jumlah={siap.length}>Mau diambil</JudulBagian>
        {siap.length ? <ul className="grid gap-3">{siap.map((k, n) => { const hariIni = +new Date(k.mulai!) < awalHari(kini, 1); return <li key={k.id} className="animate-naik rounded-[2rem] bg-white p-5 sm:flex sm:items-center sm:gap-5" style={urut(n)}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="block min-w-0 flex-1 text-left max-sm:w-full"><span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-1 sm:justify-start"><b className="text-lg">{k.pelanggan}</b><span className={cn('rounded-xl px-3 py-1 text-base font-bold whitespace-nowrap', hariIni ? 'bg-terang' : 'bg-abu')}>{kapan(k.mulai!)}</span></span><span className="text-sekunder">{k.barang.map((b) => `${angkaBiasa(b.jumlah)} ${b.nama}`).join(', ') || k.judul}</span><Cara k={k} />{(k.rincian['khas.acara'] ?? k.rincian['khas.tujuan']) && <span className="block">{[k.rincian['khas.acara'] ?? k.rincian['khas.tujuan'], cariAlur(k.alur)?.sopir && `sopirnya ${k.petugas}`].filter(Boolean).join(', ')}</span>}{sisaBayar(k) > 0 && <span className="block pt-1 font-bold">Sewanya kurang {rupiah(sisaBayar(k))}</span>}</button>{kerja.bisaGerak && <Button className="max-sm:mt-4 max-sm:w-full" variant={hariIni ? 'default' : 'secondary'} onClick={() => mulaiSerah(k, kerja, aturSerah)}>{!tahanSerah(k) ? (k.alur === 'S3' ? 'Udah dipasang' : cariAlur(k.alur)?.sopir ? 'Berangkat' : 'Serahin') : tahanSerah(k)!.kode === 'belum_muka' ? 'Terima uang muka' : 'Terima bayaran'}</Button>}</li>; })}</ul> : <Sepi>Belum ada yang mau diambil. Pesanan baru dicatat dari Kalender.</Sepi>}
      </section>
      <section className="rounded-[2rem] bg-hijau p-6 text-white sm:p-8"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Lagi di luar</h2>
        <p className="pt-1">Uang jaminan yang kamu pegang</p><span className="block pb-4"><UangBesar nilai={pegang} paling={2.25} /></span>
        {luar.length ? <ul className="grid gap-2">{luar.map((k) => { const telat = +new Date(k.tenggat!) < kini; return <li key={k.id}><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-center justify-between gap-4 rounded-3xl bg-white p-4 text-left text-teks"><span><b className="block">{k.pelanggan}</b><span className="text-base text-sekunder">{tulisSisa(k, sisaDiLuar(k)) || k.judul}{!!k.kembali?.length && ' belum balik'}</span></span><Lencana nada={telat ? 'penting' : 'aman'}>{telat ? `Telat ${lama(kini - +new Date(k.tenggat!))}` : `${lama(+new Date(k.tenggat!) - kini)} lagi`}</Lencana></button></li>; })}</ul> : <p>Semua barang ada di tempatmu.</p>}
      </section>
      <PanelSerah serah={serah} onTutup={() => aturSerah(null)} kerja={kerja} />
    </div>
  );
}
const Cek = ({ nilai, isi, onUbah, judul }: { nilai: string[]; isi: string[]; onUbah: (n: string[]) => void; judul: string }) => <fieldset className="min-w-0"><legend className="pb-2.5 font-bold">{judul}</legend><div className="grid gap-2">{isi.map((c) => <Centang key={c} nyala={nilai.includes(c)} onUbah={(ya) => onUbah(ya ? [...nilai, c] : nilai.filter((x) => x !== c))}>{c}</Centang>)}</div></fieldset>;
function FormSerah({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const [centang, aturCentang] = useState<string[]>([]);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const pakaiJaminan = aktif('jaminan') && boleh('kas') && !cariAlur(k.alur)?.sopir;
  return (
    <Formulir tombol="Barangnya udah dibawa" onBeres={onBeres} kirim={(d) => layanan.serahkanSewa(cabang, k.id, { jaminan: angkaSaja(d('jaminan')) || '0', cara, kondisi: d('kondisi'), centang })}>
      {(salah) => <>
        <Cek judul="Cek bareng penyewanya" isi={khas(bisnis.subkategori).cek} nilai={centang} onUbah={aturCentang} />
        {aktif('cek_kondisi') && <Isian label="Kondisinya waktu keluar" opsional name="kondisi" maxLength={160} placeholder="Misalnya: mulus, baterai 2" defaultValue={k.rincian.cek_kondisi} />}
        {pakaiJaminan && <><Isian label="Jaminan yang diterima" opsional name="jaminan" inputMode="numeric" placeholder="Rp0" defaultValue={k.rincian.jaminan} bantu="Ini titipan, jadi nggak dihitung uang masuk." salah={salah.jaminan} /><PilihCara label="Jaminannya pakai apa?" nilai={cara} onUbah={aturCara} /></>}
        {sisaBayar(k) > 0 && <p className="rounded-2xl bg-krem px-5 py-4">Sewanya masih kurang <b>{rupiah(sisaBayar(k))}</b>. Harus lunas sebelum barangnya balik.</p>}
      </>}
    </Formulir>
  );
}

/* Kembali: yang paling telat paling atas, lalu barang yang masih dirawat. */
function Kembali({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const kini = useKini();
  const [terima, aturTerima] = useState<Kerjaan | null>(null);
  const jalan = kerja.aktif(isi);
  const luar = jalan.filter((k) => DI_LUAR.includes(k.tahap)).sort((a, b) => a.tenggat!.localeCompare(b.tenggat!));
  const rawat = jalan.filter((k) => k.tahap === 'Periksa' || lagiDirawat(k).some((n) => n > 0));
  return (
    <>
      <JudulBagian jumlah={luar.length}>Harus balik</JudulBagian>
      {luar.length ? <ul className="grid gap-4 md:grid-cols-2 md:*:only:col-span-full 2xl:grid-cols-3">{luar.map((k, n) => { const beda = kini - +new Date(k.tenggat!); const telat = beda > 0; return (
        <li key={k.id} className="flex animate-naik flex-col rounded-[2rem] bg-white p-6" style={urut(n)}>
          <p className={cn('-mx-3 -mt-3 mb-4 rounded-[1.5rem] px-5 py-4', telat ? 'bg-peach' : beda > -HARI ? 'bg-krem' : 'bg-mint')}>{telat ? 'Telat' : 'Balik'}<b className="block text-3xl font-extrabold tracking-[-0.045em]">{telat ? lama(beda) : `${lama(-beda)} lagi`}</b></p>
          <b className="text-xl">{k.pelanggan}</b><p className="pb-3 text-sekunder">{tulisSisa(k, sisaDiLuar(k)) || k.judul}</p>{!!k.kembali?.length && <p className="mb-2 w-fit rounded-xl bg-mint px-3 py-1.5 font-bold">Udah balik {tulisSisa(k, k.barang.map((b, i) => keRibu(b.jumlah) - sisaDiLuar(k)[i]!))}</p>}
          {k.titipan && k.titipan.kembali === null && <p className="pt-2 pb-5">Jaminannya <b className="tabular-nums">{rupiah(Number(k.titipan.jumlah))}</b></p>}
          {kerja.bisaGerak && <Button size="lg" className="mt-auto w-full" onClick={() => aturTerima(k)}>{k.kembali?.length ? 'Terima sisanya' : 'Terima barangnya'}</Button>}
        </li>); })}</ul> : <Sepi>Nggak ada barang di luar.</Sepi>}
      {rawat.length > 0 && <div className="pt-8"><JudulBagian jumlah={rawat.length}>Belum bisa disewain</JudulBagian><ul className="grid gap-3 md:grid-cols-2 md:*:last:odd:col-span-full">{rawat.map((k) => <li key={k.id} className="flex flex-wrap items-center gap-4 rounded-[1.75rem] bg-krem p-5"><span className="min-w-[10rem] flex-1"><b className="block text-lg">{tulisSisa(k, lagiDirawat(k)) || k.judul}</b><span>Habis dipakai {k.pelanggan}{k.rincian.cek_kondisi ? `, ${k.rincian.cek_kondisi}` : ''}</span></span>{kerja.bisaGerak && <Button disabled={kerja.sibuk === k.id} onClick={() => kerja.jalankan(k, layanan.siapSewa(kerja.cabang, k.id), 'Udah siap disewain lagi')}>Udah siap lagi</Button>}</li>)}</ul></div>}
      <Panel buka={!!terima} onBuka={() => aturTerima(null)} judul={`Balik dari ${terima?.pelanggan ?? ''}`} ket={terima ? `Harusnya ${kapan(terima.tenggat!)}` : undefined}>{terima && <FormTerima k={terima} onBeres={(h) => { aturTerima(null); kerja.taruh(h); kabari(h.tahap === 'Tutup' ? 'Udah balik dan siap disewain lagi' : h.tahap === 'Periksa' ? 'Udah balik, dirawat dulu' : `Kecatat. ${tulisSisa(h, sisaDiLuar(h))} masih di luar`); }} onBayar={() => { const { id } = terima; aturTerima(null); kerja.aturBuka({ id, mode: 'bayar' }); }} />}</Panel>
    </>
  );
}
function FormTerima({ k, onBeres, onBayar }: { k: Kerjaan; onBeres: (k: Kerjaan) => void; onBayar: () => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const sisa = sisaDiLuar(k);
  const [jumlah, aturJumlah] = useState(() => teksJumlah(sisa));
  const [sisanya, aturSisanya] = useState<'tunggu' | 'hilang'>('tunggu');
  const angka = jumlah.map((n) => desimal(n) || '0');
  const kurang = sisa.map((n, i) => (jumlahBenar(angka[i]!) ? Math.max(n - keRibu(angka[i]!), 0) : 0));
  const adaKurang = kurang.some((n) => n > 0);
  const sebagian = adaKurang && sisanya === 'tunggu';
  const kini = useKini();
  const [centang, aturCentang] = useState<string[]>([]);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [kondisi, aturKondisi] = useState<'siap' | 'rawat'>('siap');
  const pegang = k.titipan && k.titipan.kembali === null ? Number(k.titipan.jumlah) : 0;
  const [denda, aturDenda] = useState('');
  const telat = kini - +new Date(k.tenggat!);
  return (
    <Formulir tombol={sebagian ? 'Catat yang balik' : pegang ? `Balikin ${rupiah(Math.max(pegang - Number(denda || 0), 0))}` : 'Barangnya udah balik'} onBeres={onBeres} kirim={(d) => layanan.terimaSewa(cabang, k.id, { denda: sebagian ? '0' : denda || '0', alasan: d('alasan'), cara, centang, rawat: kondisi === 'rawat', ...(k.barang.length && { jumlah: angka, hilang: adaKurang && !sebagian }) })}>
      {(salah) => <>
        {k.barang.length > 0 && <JumlahBaris judul="Yang balik berapa?" kata="Di luar" barang={k.barang} sisa={sisa} nilai={jumlah} onUbah={aturJumlah} salah={salah.jumlah} />}
        {adaKurang && <><Pilihan nama="sisanya" label={`${tulisSisa(k, kurang)} gimana?`} opsi={[{ nilai: 'tunggu', teks: 'Nyusul' }, { nilai: 'hilang', teks: 'Hilang' }]} nilai={sisanya} onUbah={aturSisanya} className="grid-cols-2" /><p className="text-base text-sekunder">{sebagian ? 'Sisanya tetap kecatat di luar. Jaminannya ditahan sampai semuanya balik.' : 'Yang hilang dikurangi dari jumlah unitmu. Kalau nanti beli gantinya, catat di Pengeluaran, ya.'}</p></>}
        {!sebagian && sisaBayar(k) > 0 && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>Sewanya masih kurang <b>{rupiah(sisaBayar(k))}</b>. Lunasin dulu sebelum ditutup.</p>{boleh('kas') && <Button type="button" onClick={onBayar}>Terima bayarannya</Button>}</div>}
        {k.rincian.cek_kondisi && <p className="rounded-2xl bg-krem px-5 py-4">Waktu keluar: <b>{k.rincian.cek_kondisi}</b></p>}
        <Cek judul="Yang balik lengkap?" isi={khas(bisnis.subkategori).cek} nilai={centang} onUbah={aturCentang} />
        <Pilihan nama="kondisi" label="Bisa langsung disewain lagi?" opsi={[{ nilai: 'siap', teks: 'Bisa' }, { nilai: 'rawat', teks: 'Dirawat dulu' }]} nilai={kondisi} onUbah={aturKondisi} className="grid-cols-2" />
        {!sebagian && adaKurang && !(pegang > 0 && Number(denda) > 0) && <Isian label="Kenapa nggak balik?" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} />}
        {!sebagian && pegang > 0 && <><Isian label="Potong jaminan" opsional name="denda" inputMode="numeric" placeholder="Rp0" value={denda ? rupiah(Number(denda)) : ''} onChange={(e) => aturDenda(angkaSaja(e.target.value).slice(0, 11))} bantu={telat > 0 ? `Telat ${lama(telat)}. Jaminannya ${rupiah(pegang)}.` : `Buat rusak atau hilang. Jaminannya ${rupiah(pegang)}.`} salah={salah.denda} />{Number(denda) > 0 && <Isian label="Kenapa dipotong?" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} />}<PilihCara label="Jaminannya dibalikin pakai apa?" nilai={cara} onUbah={aturCara} /></>}
      </>}
    </Formulir>
  );
}
