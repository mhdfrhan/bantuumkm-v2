'use client';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { hariIniTeks, hitungBelanja } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { cocokkanBarang, jumlahDasar } from '@bantu/data/isi-ai';
import type { Belanja, IsiAI, Pemasok } from '@bantu/data/tipe';
import { angkaSaja, Bilah, desimal, Formulir, formatTanggal, kapan, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { PakaiAI } from '@/komponen/isi-ai';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { DaftarSampah } from '@/komponen/sampah';

type Mode = 'lihat' | 'terima' | 'bayar' | 'balik' | 'retur' | 'batal';
const TAB = [{ nilai: 'belanja', teks: 'Belanja' }, { nilai: 'pemasok', teks: 'Pemasok' }, { nilai: 'sampah', teks: 'Sampah' }] as const;
const jalan = (b: Belanja) => b.status === 'dipesan' || b.status === 'sebagian';
/** Yang masih bisa dibayar, termasuk uang muka sebelum barangnya datang. */
const belumLunas = (b: Belanja) => { if (!b.bayar || b.status === 'dibatalkan') return 0; const h = hitungBelanja(b); return Number(b.total) - h.balik - h.dibayar; };
const tempo = (b: Belanja) => (b.jatuh_tempo && belumLunas(b) > 0 ? `${b.jatuh_tempo < hariIniTeks() ? 'Lewat tempo' : 'Bayar sebelum'} ${formatTanggal(`${b.jatuh_tempo}T00:00:00`)}` : null);
export default function Pembelian() {
  const { boleh } = useRuang();
  const [tab, aturTab] = useState<(typeof TAB)[number]['nilai']>('belanja');
  const [tambah, aturTambah] = useState(false);
  const [putaran, putar] = useState(0);
  return <>
    <Bilah><Pilihan nama="tab" label="Bagian" labelTersembunyi alas="putih" opsi={boleh('pembelian') ? TAB : TAB.slice(0, 2)} nilai={tab} onUbah={aturTab} className="mr-auto grid-cols-[repeat(3,auto)]" kelasOpsi="px-3 sm:px-7" />{boleh('pembelian') && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Catat belanja</Button>}</Bilah>
    {tab === 'belanja' ? <DaftarBelanja key={putaran} /> : tab === 'pemasok' ? <DaftarPemasok key={putaran} /> : <DaftarSampah jenis={['pemasok']} kosong="Pemasok yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." />}
    <Panel buka={tambah} onBuka={aturTambah} judul="Catat belanja" ket="Stoknya baru nambah waktu barangnya datang."><FormBelanja onBeres={() => { aturTambah(false); aturTab('belanja'); putar((n) => n + 1); kabari('Belanjaannya kecatat'); }} /></Panel>
  </>;
}
function DaftarBelanja() {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`belanja|${cabang}`, () => layanan.belanja(cabang));
  const [buka, aturBuka] = useState<{ id: string; mode: Mode } | null>(null);
  const b = dari.data?.isi.find((x) => x.id === buka?.id);
  return <>
    <Ambil dari={dari}>{({ isi }) => {
      if (!isi.length) return <Keadaan gambar="truk" judul="Belum ada belanjaan">Catat yang kamu pesan. Begitu barangnya datang, stoknya nambah sendiri.</Keadaan>;
      const beres = isi.filter((x) => !jalan(x));
      const tagihan = isi.reduce((a, x) => a + Math.max(x.bayar && x.status !== 'dibatalkan' ? hitungBelanja(x).sisa : 0, 0), 0);
      return (
        <div className="grid gap-4">
          {tagihan > 0 && <p className="animate-naik rounded-[2rem] bg-krem p-7">Belum dibayar ke pemasok<UangBesar nilai={tagihan} paling={3.5} /></p>}
          {isi.filter(jalan).map((x, n) => { const t = tempo(x); return (
            <article key={x.id} style={urut(n)} className="relative grid animate-naik gap-5 overflow-hidden rounded-[2rem] bg-biru p-7 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="min-w-0"><p>{x.status === 'sebagian' ? 'Baru datang sebagian' : 'Lagi di jalan'}</p><h2 className="pt-1 text-3xl leading-tight font-extrabold tracking-[-0.04em]">{x.dari}</h2><p className="pt-2">{x.ringkas}</p><p className="pt-1 font-bold tabular-nums">{rupiah(Number(x.total))}</p>{t && <p>{t}</p>}<div className="mt-5 flex flex-wrap gap-2">{boleh('pembelian') && <Button onClick={() => aturBuka({ id: x.id, mode: 'terima' })}>{x.status === 'sebagian' ? 'Sisanya datang' : 'Barangnya udah datang'}</Button>}<Button variant="putih" onClick={() => aturBuka({ id: x.id, mode: 'lihat' })}>Rinciannya</Button></div></div>
              <Gambar nama="truk" className="w-40 animate-[samping_1100ms_var(--lepas)_backwards] max-lg:order-first lg:w-64" />
            </article>); })}
          {beres.length > 0 && <section><h2 className="px-4 pt-3 pb-2.5 text-lg font-extrabold">Yang udah datang</h2><Daftar>{beres.map((x, n) => { const kurang = belumLunas(x); return <Baris key={x.id} n={n} onTekan={() => aturBuka({ id: x.id, mode: 'lihat' })} judul={x.dari} ket={<>{x.ringkas}<br />{tempo(x) ?? kapan(x.waktu)}</>} kanan={<><b>{rupiah(Number(x.total))}</b><Lencana nada={x.status === 'dibatalkan' ? 'biasa' : kurang ? 'tunggu' : 'aman'}>{x.status === 'dibatalkan' ? 'Dibatalin' : kurang > 0 ? `Kurang ${rupiah(kurang)}` : kurang ? `Uangmu ${rupiah(-kurang)}` : 'Lunas'}</Lencana></>} />; })}</Daftar></section>}
        </div>
      );
    }}</Ambil>
    <Panel buka={!!b} onBuka={() => aturBuka(null)} judul={b?.dari ?? ''} ket={b ? kapan(b.waktu) : undefined}>{b && <Rincian key={`${b.id}|${buka!.mode}`} b={b} mode={buka!.mode} onMode={(mode) => aturBuka({ id: b.id, mode })} onBeres={(pesan, tutup) => { kabari(pesan); dari.ulang(); aturBuka(tutup ? null : { id: b.id, mode: 'lihat' }); }} />}</Panel>
  </>;
}
function Rincian({ b, mode, onMode, onBeres }: { b: Belanja; mode: Mode; onMode: (m: Mode) => void; onBeres: (pesan: string, tutup?: boolean) => void }) {
  const { cabang, boleh, aktif } = useRuang();
  const pakaiTanggal = mode === 'terima' && aktif('kedaluwarsa');
  const [batch, aturBatch] = useState(() => b.baris.map(() => ({ kode: '', kedaluwarsa: '' })));
  const isiBatch = (n: number, isi: Partial<{ kode: string; kedaluwarsa: string }>) => aturBatch(batch.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  const [cara, aturCara] = useState<CaraUang>('transfer');
  const h = hitungBelanja(b);
  const kurang = belumLunas(b);
  const bisa = (x: Belanja['baris'][number]) => (mode === 'retur' ? keRibu(x.datang ?? '0') - keRibu(x.balik ?? '0') : keRibu(x.jumlah) - keRibu(x.datang ?? '0'));
  const [jumlah, aturJumlah] = useState(() => b.baris.map((x) => (mode === 'retur' ? '0' : dariRibu(bisa(x)).replace('.', ','))));
  const isian = (salah?: string, tiap: Record<string, string> = {}) => b.baris.length > 0 && <fieldset><legend className="pb-2 font-bold">{mode === 'retur' ? 'Yang dibalikin' : 'Yang datang'}</legend><ul className="grid gap-2">{b.baris.map((x, n) => <li key={n} className="flex flex-wrap items-center gap-3 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block leading-snug">{x.nama}</b><span className="text-base text-sekunder">{mode === 'retur' ? 'Ada' : 'Ditunggu'} {angkaBiasa(dariRibu(bisa(x)))} {x.satuan}</span></span><input aria-label={`Jumlah ${x.nama}`} inputMode="decimal" value={jumlah[n]} onFocus={(e) => e.target.select()} onChange={(e) => aturJumlah(jumlah.map((y, i) => (i === n ? e.target.value.slice(0, 10) : y)))} className="h-12 w-24 rounded-xl border-2 border-transparent bg-white text-center font-bold focus:border-hijau" />{pakaiTanggal && bisa(x) > 0 && <span className="grid w-full gap-2 pb-1 pr-2"><label className="grid gap-1 text-base">Kedaluwarsa<input type="date" value={batch[n]!.kedaluwarsa} onChange={(e) => isiBatch(n, { kedaluwarsa: e.target.value })} aria-label={`Kedaluwarsa ${x.nama}`} className="h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau" /></label><label className="grid gap-1 text-base">Nomor batch<input value={batch[n]!.kode} maxLength={40} placeholder="Boleh kosong" onChange={(e) => isiBatch(n, { kode: e.target.value })} aria-label={`Nomor batch ${x.nama}`} className="h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau" /></label></span>}<span role="alert" className="w-full text-base font-bold text-bahaya empty:hidden">{tiap[`batch.${n}`]}</span></li>)}</ul><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p></fieldset>;
  const angka = () => jumlah.map((x) => desimal(x) || '0');
  if (mode === 'terima') return <Formulir tombol="Masukin ke stok" kirim={() => layanan.terimaBelanja(cabang, b.id, b.baris.length ? angka() : undefined, pakaiTanggal ? batch.map((x) => ({ kode: x.kode, kedaluwarsa: x.kedaluwarsa || null })) : undefined)} onBeres={(x) => onBeres(!x.baris.length ? 'Udah datang. Stoknya hitung manual, ya' : x.status === 'sebagian' ? 'Stoknya nambah. Sisanya masih ditunggu' : 'Semuanya udah datang, stoknya nambah')}>{(salah) => <>{!b.baris.length && <p>{b.ringkas}. Catatan ini nggak punya rincian barang, jadi stoknya dihitung manual.</p>}{isian(salah.jumlah, salah)}</>}</Formulir>;
  if (mode === 'bayar') return <Formulir tombol="Udah dibayar" kirim={(d) => layanan.bayarBelanja(cabang, b.id, angkaSaja(d('jumlah')), cara)} onBeres={(x) => onBeres(belumLunas(x) ? `Kecatat. Kurang ${rupiah(belumLunas(x))}` : 'Udah lunas')}>{(salah) => <><Isian label="Berapa yang dibayar?" name="jumlah" inputMode="numeric" defaultValue={String(kurang)} bantu={`Sisanya ${rupiah(kurang)}. Boleh dicicil.`} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} />{cara === 'tunai' && <p className="text-base text-sekunder">Diambil dari uang di laci. Nggak perlu dicatat lagi di Pengeluaran.</p>}</>}</Formulir>;
  if (mode === 'balik') return <Formulir tombol="Uangnya udah balik" kirim={(d) => layanan.uangBalikPemasok(cabang, b.id, angkaSaja(d('jumlah')), cara)} onBeres={() => onBeres('Uang baliknya kecatat')}>{(salah) => <><Isian label="Berapa yang balik?" name="jumlah" inputMode="numeric" defaultValue={String(-kurang)} bantu={`Uangmu di ${b.dari} masih ${rupiah(-kurang)}.`} salah={salah.jumlah} /><PilihCara label="Baliknya lewat apa?" nilai={cara} onUbah={aturCara} /></>}</Formulir>;
  if (mode === 'retur') return <Formulir tombol="Balikin ke pemasok" kirim={(d) => layanan.returBelanja(cabang, b.id, { jumlah: angka(), alasan: d('alasan') })} onBeres={(x) => { const lebih = -hitungBelanja(x).sisa; onBeres(lebih > 0 ? `Dibalikin. Pemasok masih pegang uangmu ${rupiah(lebih)}` : 'Dibalikin, tagihannya ikut turun'); }}>{(salah) => <>{isian(salah.jumlah)}<Isian label="Kenapa dibalikin?" name="alasan" maxLength={200} autoComplete="off" placeholder="Misalnya: kemasannya rusak" salah={salah.alasan} /></>}</Formulir>;
  if (mode === 'batal') { const balik = h.dibayar - (h.datang - h.balik); return <Formulir tombol={b.status === 'sebagian' ? 'Batalin sisanya' : 'Batalin belanjaan'} kirim={() => layanan.batalkanBelanja(cabang, b.id, balik > 0 ? cara : undefined)} onBeres={() => onBeres('Udah dibatalin', true)}>{(salah) => <><p>{b.status === 'sebagian' ? 'Yang udah datang tetap tercatat. Cuma sisanya yang batal.' : 'Belum ada yang datang, jadi stoknya nggak berubah.'}</p>{balik > 0 && <><PilihCara label={`Uang ${rupiah(balik)} balik lewat apa?`} nilai={cara} onUbah={aturCara} /><p role="alert" className="font-bold text-bahaya empty:hidden">{salah.uang_kembali}</p></>}</>}</Formulir>; }
  const baris: [string, number][] = [['Total pesanan', Number(b.total)], ...(h.balik ? [['Dibalikin', -h.balik] as [string, number]] : []), ['Udah dibayar', b.bayar ? h.dibayar : Number(b.total)]];
  return <>
    <ul className="grid gap-2">{b.baris.length ? b.baris.map((x, n) => <li key={n} className="rounded-3xl bg-abu px-5 py-3.5"><span className="flex justify-between gap-4"><b>{x.nama}</b><b className="tabular-nums">{rupiah(Number(x.total))}</b></span><span className="text-base text-sekunder">{angkaBiasa(x.jumlah)} {x.satuan}{b.status === 'sebagian' && `, datang ${angkaBiasa(x.datang ?? '0')}`}{x.balik && x.balik !== '0' ? `, dibalikin ${angkaBiasa(x.balik)}` : ''}</span></li>) : <li>{b.ringkas}</li>}</ul>
    <dl>{baris.map(([l, n]) => <div key={l} className="flex min-h-11 items-center justify-between gap-4"><dt>{l}</dt><dd className="font-bold tabular-nums">{n < 0 ? '-' : ''}{rupiah(Math.abs(n))}</dd></div>)}{b.status !== 'dibatalkan' && <div className="mt-2 flex items-baseline justify-between gap-4 rounded-3xl bg-krem px-5 py-4"><dt>{kurang < 0 ? 'Kelebihan bayar' : 'Belum dibayar'}{tempo(b) && <span className="block text-base">{tempo(b)}</span>}</dt><dd className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(Math.abs(kurang))}</dd></div>}</dl>
    {!!b.bayar?.length && <div><h3 className="pb-1 font-bold">Pembayarannya</h3><ul>{b.bayar.map((x, n) => <li key={n} className="flex justify-between gap-4 py-1.5"><span>{kapan(x.waktu)}, {x.cara === 'qris' ? 'QRIS' : x.cara}, {x.oleh}</span><b className="tabular-nums">{Number(x.jumlah) < 0 ? '-' : ''}{rupiah(Math.abs(Number(x.jumlah)))}</b></li>)}</ul></div>}
    {!!b.retur?.length && <div><h3 className="pb-1 font-bold">Yang dibalikin</h3><ul>{b.retur.map((x, n) => <li key={n} className="py-1.5">{x.ringkas}, {rupiah(Number(x.nilai))}<span className="block text-base text-sekunder">{x.alasan}, {kapan(x.waktu)}</span></li>)}</ul></div>}
    {boleh('pembelian') && <div className="grid gap-2">
      {jalan(b) && <Button size="lg" onClick={() => onMode('terima')}>Barangnya datang</Button>}
      {kurang > 0 && boleh('pengeluaran') && <Button size={jalan(b) ? undefined : 'lg'} variant={jalan(b) ? 'secondary' : 'default'} onClick={() => onMode('bayar')}>Bayar</Button>}
      {kurang < 0 && boleh('pengeluaran') && <Button size="lg" onClick={() => onMode('balik')}>Uangnya udah balik</Button>}
      {!!b.bayar && ['diterima', 'sebagian'].includes(b.status) && b.baris.some((x) => keRibu(x.datang ?? '0') > keRibu(x.balik ?? '0')) && <Button variant="secondary" onClick={() => onMode('retur')}>Balikin ke pemasok</Button>}
      {jalan(b) && <Button variant="ghost" onClick={() => onMode('batal')}>{b.status === 'sebagian' ? 'Sisanya nggak jadi' : 'Batalin belanjaan'}</Button>}
    </div>}
  </>;
}
/** Kontak disamarkan, sama seperti pelanggan. */
const samarkan = (n: string | null) => (n ? `${n.slice(0, 6)}••••${n.slice(-3)}` : 'Tanpa nomor');
function DaftarPemasok() {
  const { bisnis, boleh } = useRuang();
  const dari = useAmbil(`pemasok|${bisnis.id}`, () => layanan.pemasok(bisnis.id));
  const [buka, aturBuka] = useState<Pemasok | 'baru' | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const awal = buka === 'baru' ? null : buka;
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); kabari(pesan); };
  const tekan = (p: Pemasok | 'baru') => { aturGalat(null); aturBuka(p); };
  return <>
    <Ambil dari={dari}>{({ isi }) => !isi.length ? <Keadaan gambar="truk" judul="Belum ada pemasok" tindakan={boleh('pembelian') && <Button onClick={() => tekan('baru')}>Tambah pemasok</Button>}>Pemasok juga kesimpan sendiri tiap kamu catat belanja.</Keadaan>
      : <><Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.nama} ket={`${samarkan(p.nomor_wa)}${p.catatan ? `, ${p.catatan}` : ''}`} kanan={Number(p.tagihan) > 0 ? <><b>{rupiah(Number(p.tagihan))}</b><Lencana nada="tunggu">Belum dibayar</Lencana></> : <Lencana nada="aman">Nggak ada tagihan</Lencana>} onTekan={boleh('pembelian') ? () => tekan(p) : undefined} />)}</Daftar>{boleh('pembelian') && <Button variant="putih" className="mt-4" onClick={() => tekan('baru')}><PlusIcon />Tambah pemasok</Button>}</>}</Ambil>
    <Panel buka={!!buka} onBuka={() => aturBuka(null)} tengah judul={awal?.nama ?? 'Pemasok baru'}>{buka && <>
      <Formulir tombol="Simpan" kirim={(d) => layanan.simpanPemasok(bisnis.id, awal?.id ?? null, { nama: d('nama'), nomor_wa: d('nomor_wa') || null, catatan: d('catatan') })} onBeres={(p) => beres(`${p.nama} disimpan`)}>{(salah) => <><Isian label="Namanya" name="nama" maxLength={80} autoComplete="off" defaultValue={awal?.nama} salah={salah.nama} /><Isian label="Nomor WA" opsional name="nomor_wa" type="tel" autoComplete="off" defaultValue={awal?.nomor_wa ?? ''} salah={salah.nomor_wa} /><Isian label="Catatan" opsional name="catatan" maxLength={200} autoComplete="off" placeholder="Misalnya: kirim tiap Selasa" defaultValue={awal?.catatan} /></>}</Formulir>
      {awal && <TombolYakin teks="Hapus pemasok" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusPemasok(bisnis.id, awal.id); if (h.ok) beres(`${awal.nama} dipindah ke Sampah`); else aturGalat(h.galat.pesan); }} />}<GalatUmum pesan={galat} />
    </>}</Panel>
  </>;
}
function FormBelanja({ onBeres }: { onBeres: () => void }) {
  const { cabang, bisnis } = useRuang();
  const [isi, aturIsi] = useState<Pilih[]>([]);
  const [dari, aturDari] = useState('');
  const [belum, aturBelum] = useState<string[]>([]);
  const { data } = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`pemasok|${bisnis.id}`, () => layanan.pemasok(bisnis.id));
  const total = isi.reduce((a, x) => a + Number(x.total || 0), 0);
  const barang = (data?.isi ?? []).filter((b) => b.jenis !== 'jasa' && b.jenis !== 'paket' && !b.arsip);
  function dariAI(h: IsiAI) {
    if (h.pemasok) aturDari(h.pemasok);
    const [masuk, lewat]: [Pilih[], string[]] = [[], []];
    for (const x of h.baris) {
      const b = cocokkanBarang(x.nama, barang);
      const jumlah = b && x.jumlah ? jumlahDasar(b, x.jumlah, x.satuan) : null;
      if (!b || masuk.some((y) => y.barang_id === b.id)) lewat.push(b ? `${x.nama} (ditulis dua kali)` : `${x.nama} (pilih sendiri, belum ketemu yang cocok)`);
      else {
        masuk.push({ barang_id: b.id, satuan_id: '', jumlah: jumlah?.replace('.', ',') ?? '', total: x.total ?? '' });
        const kurang = [!x.jumlah ? 'jumlahnya belum disebut' : !jumlah && `satuan ${x.satuan} nggak dikenal`, !x.total && 'harganya belum disebut', x.cek.length > 0 && 'angkanya nggak ada di tulisanmu'].filter(Boolean);
        if (kurang.length) lewat.push(`${x.nama} (${kurang.join(', ')})`);
      }
    }
    aturIsi(masuk); aturBelum(lewat);
  }
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.tambahBelanja(cabang, { dari: d('dari'), jatuh_tempo: d('jatuh_tempo') || null, baris: isi.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah), total: x.total })) })} onBeres={onBeres}>
      {(salah) => <>
        <PakaiAI form="belanja" onHasil={dariAI} />
        {belum.length > 0 && <p role="status" className="rounded-3xl bg-krem px-5 py-4"><b>Perlu kamu cek:</b> {belum.join(', ')}.</p>}
        <Isian label="Belanja di mana?" name="dari" value={dari} onChange={(e) => aturDari(e.target.value)} list="kenal-pemasok" maxLength={80} autoComplete="off" placeholder="Misalnya: Grosir Makmur" salah={salah.dari} />
        <datalist id="kenal-pemasok">{kenal.data?.isi.map((p) => <option key={p.id} value={p.nama} />)}</datalist>
        <PilihBanyak pindai mode="belanja" label="Beli apa aja?" bantu="Tulis jumlah dan total harganya. Modalnya kami hitung." barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} />
        {total > 0 && <p className="flex items-baseline justify-between gap-4 rounded-3xl bg-krem px-5 py-4">Total<b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(total)}</b></p>}
        <Isian label="Harus dibayar sebelum" opsional name="jatuh_tempo" type="date" bantu="Isi kalau bayarnya belakangan. Pembayarannya dicatat dari rincian belanja." salah={salah.jatuh_tempo} />
      </>}
    </Formulir>
  );
}
