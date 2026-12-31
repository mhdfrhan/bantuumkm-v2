'use client';
import { useState, type ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { petakPilihan, Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurBawa, alurPapan, cariAlur, diPapan, type Alur } from '@bantu/data/alur';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { angkaBiasa, dariRibu } from '@bantu/data/hitung';
import { nilaiBawaan, sisaBawaan, tagihanBawaan } from '@bantu/data/titip';
import type { Bawaan, Transaksi } from '@bantu/data/tipe';
import { angkaSaja, desimal, Formulir, JanjiBayar, kapan } from './alat';
import { DaftarTambahan } from './biaya';
import { layanan } from './layanan';
import { PilihBanyak, type Pilih } from './pilih-banyak';
import { Ambil, useAmbil, useKabar, useRuang } from './ruang';
import { StrukNota } from './struk-nota';

const KATA = {
  sales: { tab: 'Dibawa sales', baru: 'Catat yang dibawa', kosong: 'Belum ada barang yang dibawa', ket: 'Pilih siapa yang bawa dan barangnya. Nanti waktu balik, tinggal dihitung yang laku.', cek: 'Udah balik', beres: 'Udah balik semua' },
  warung: { tab: 'Titip jual', baru: 'Titip barang', kosong: 'Belum ada barang yang dititip', ket: 'Pilih warungnya dan barangnya. Tiap mampir, tinggal dihitung yang laku.', cek: 'Cek yang laku', beres: 'Udah beres semua' },
} as const;
const ribu = (n: number) => angkaBiasa(dariRibu(n));

/** Papan pesanan ditambah tab barang yang lagi di luar, kalau usahanya pakai cara itu. */
export function DenganBawaan({ children }: { children: ReactNode }) {
  const { bisnis, cabang, boleh, hak } = useRuang();
  const alur = alurBawa(bisnis, cabang);
  const adaPesanan = alurPapan(bisnis, cabang, 'pesanan').some(diPapan);
  const [lihat, aturLihat] = useState<'pesanan' | 'bawaan'>(adaPesanan ? 'pesanan' : 'bawaan');
  if (!alur || !boleh('pesanan') || hak('pesanan') === 'sendiri') return children;
  return <><Pilihan nama="lihat-pesanan" label="Tampilkan" labelTersembunyi alas="putih" opsi={[{ nilai: 'pesanan', teks: 'Pesanan' }, { nilai: 'bawaan', teks: KATA[alur.bawa!].tab }]} nilai={lihat} onUbah={aturLihat} className="mb-5 w-fit grid-cols-2" kelasOpsi="px-6" />{lihat === 'bawaan' ? <DaftarBawaan alur={alur} /> : children}</>;
}

function DaftarBawaan({ alur }: { alur: Alur }) {
  const { cabang } = useRuang();
  const kata = KATA[alur.bawa!];
  const dari = useAmbil(`bawaan|${cabang}`, () => layanan.bawaan(cabang));
  useKabar('pesanan', dari.ulang);
  const [tambah, aturTambah] = useState(false);
  const [cek, aturCek] = useState<string | null>(null);
  const tombol = <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />{kata.baru}</Button>;
  return <Ambil dari={dari}>{({ isi }) => {
    const luar = isi.filter((x) => !x.selesai), beres = isi.filter((x) => x.selesai);
    const nilai = luar.reduce((a, x) => a + nilaiBawaan(x), 0);
    const dibuka = isi.find((x) => x.id === cek);
    return (
      <>
        {!isi.length ? <Keadaan gambar="truk" judul={kata.kosong} tindakan={tombol}>{kata.ket}</Keadaan> : <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><p className="text-xl">{luar.length ? <><b>{rupiah(nilai)}</b> barangmu lagi di luar</> : kata.beres}</p>{tombol}</div>
          <ul className="grid gap-4 lg:grid-cols-2">{luar.map((x, n) => <Kartu key={x.id} x={x} n={n} teks={KATA[cariAlur(x.alur)?.bawa ?? alur.bawa!].cek} onCek={() => aturCek(x.id)} />)}</ul>
          {beres.length > 0 && <details className={cn(luar.length > 0 && 'mt-6')} open={!luar.length}><summary className="flex min-h-12 cursor-pointer items-center px-4 text-lg font-extrabold">Udah beres ({beres.length})</summary><ul className="grid gap-4 lg:grid-cols-2">{beres.map((x, n) => <Kartu key={x.id} x={x} n={n} />)}</ul></details>}
        </>}
        <Panel buka={tambah} onBuka={aturTambah} judul={kata.baru} ket="Stoknya langsung berkurang. Uangnya baru dihitung waktu laku.">{tambah && <FormBawa alur={alur} onBeres={(x) => { aturTambah(false); dari.ulang(); kabari(`${x.nomor} udah kecatat`); }} />}</Panel>
        <Panel buka={!!dibuka} onBuka={() => aturCek(null)} judul={dibuka?.pembawa ?? ''} ket={dibuka ? `${dibuka.nomor}, ${kapan(dibuka.waktu)}` : undefined}>{dibuka && <CekBawaan key={dibuka.id} x={dibuka} onTutup={() => aturCek(null)} onUbah={dari.ulang} />}</Panel>
      </>
    );
  }}</Ambil>;
}

function Kartu({ x, n, teks, onCek }: { x: Bawaan; n: number; teks?: string; onCek?: () => void }) {
  return (
    <li style={urut(n)} className="flex animate-naik flex-col rounded-[2rem] bg-white p-6 sm:p-7">
      <div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block text-xl leading-tight font-extrabold tracking-[-0.03em]">{x.pembawa}</b><span className="text-base text-sekunder">{x.nomor}, {kapan(x.waktu)}{x.catatan && `. ${x.catatan}`}</span></span>{x.selesai ? <Lencana nada="aman">Beres</Lencana> : <b className="shrink-0 text-xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(nilaiBawaan(x))}</b>}</div>
      <ul className="py-4">{x.baris.map((b) => { const sudah = [['laku', b.laku], ['balik', b.balik], ['hilang', b.hilang]].filter(([, j]) => Number(j)).map(([t, j]) => `${t} ${angkaBiasa(j!)}`).join(', '); return <li key={b.barang_id} className="flex justify-between gap-4 border-b-2 border-abu py-2.5 last:border-0"><span className="min-w-0"><b>{b.nama}</b>{sudah && <span className="block text-base text-sekunder">{sudah}</span>}</span><span className="shrink-0 tabular-nums">{x.selesai ? angkaBiasa(b.jumlah) : ribu(sisaBawaan(b))} {b.satuan}</span></li>; })}</ul>
      {x.cek.filter((c) => c.nomor).length > 0 && <p className="pb-4 text-base text-sekunder">{x.cek.filter((c) => c.nomor).map((c) => `Nota ${c.nomor} ${rupiah(Number(c.total))}`).join(', ')}</p>}
      {onCek && <Button size="lg" className="mt-auto" onClick={onCek}>{teks}</Button>}
    </li>
  );
}

function FormBawa({ alur, onBeres }: { alur: Alur; onBeres: (x: Bawaan) => void }) {
  const { bisnis, cabang, hak } = useRuang();
  const sales = alur.bawa === 'sales';
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [isi, aturIsi] = useState<Pilih[]>([{ barang_id: '', satuan_id: '', jumlah: '1', total: '' }]);
  const barang = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.stok !== null);
  const pakai = isi.filter((x) => x.barang_id);
  const kosong = sales ? orang.data && !orang.data.length : kenal.data && !kenal.data.isi.length;
  if (kosong) return <p className="rounded-2xl bg-krem px-5 py-4">{sales ? 'Belum ada karyawan di cabang ini. Tambah dulu di menu Karyawan, ya.' : 'Belum ada pelanggan. Catat dulu warungnya di menu Pelanggan, ya.'}</p>;
  return (
    <Formulir tombol={sales ? 'Catat dan keluarin stoknya' : 'Titip dan keluarin stoknya'} onBeres={onBeres} kirim={(d) => layanan.bawaBarang(cabang, { alur: alur.kunci, petugas: sales ? d('petugas') || null : null, pelanggan_id: sales ? null : d('pelanggan_id') || null, catatan: d('catatan'), baris: pakai.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah), ...(angkaSaja(d(`harga.${x.barang_id}`)) && { harga: angkaSaja(d(`harga.${x.barang_id}`)) }) })) })}>
      {(salah) => <>
        {sales ? <IsianPilih label="Siapa yang bawa?" name="petugas" defaultValue="" salah={salah.petugas}><option value="" disabled>Pilih orangnya</option>{orang.data?.map((n) => <option key={n}>{n}</option>)}</IsianPilih>
          : <IsianPilih label="Dititip di mana?" name="pelanggan_id" defaultValue="" salah={salah.pelanggan_id}><option value="" disabled>Pilih warungnya</option>{kenal.data?.isi.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih>}
        {hak('katalog') && <PilihBanyak mode="resep" pindai label="Barangnya" barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} />}
        {pakai.length > 0 && <fieldset className="grid min-w-0 gap-4"><legend className="pb-1 font-bold">Harga jualnya</legend><p className="text-base text-sekunder">Kosongin kalau pakai harga toko. Harganya dikunci dari sekarang.</p>{pakai.map((x) => { const b = barang.find((y) => y.id === x.barang_id); return b && <Isian key={b.id} label={`${b.nama}, per ${b.satuan_dasar}`} opsional name={`harga.${b.id}`} inputMode="numeric" autoComplete="off" placeholder={rupiah(Number(b.satuan[0]!.harga))} />; })}</fieldset>}
        <Isian label="Catatan" opsional name="catatan" maxLength={160} autoComplete="off" placeholder={sales ? 'Misalnya: rute pasar timur' : 'Misalnya: dicek tiap Senin'} salah={salah.catatan} />
      </>}
    </Formulir>
  );
}

const CARA = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }, { nilai: 'nanti', teks: 'Bayar nanti' }, { nilai: 'sebagian', teks: 'Sebagian dulu' }] as const;
type Hitungan = { laku: string; balik: string; hilang: string };
const BAGIAN = [['laku', 'Laku'], ['balik', 'Balik'], ['hilang', 'Hilang, rusak']] as const;
function CekBawaan({ x, onTutup, onUbah }: { x: Bawaan; onTutup: () => void; onUbah: () => void }) {
  const { bisnis, cabang, boleh } = useRuang();
  const sales = cariAlur(x.alur)?.bawa === 'sales';
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [isi, aturIsi] = useState<Hitungan[]>(() => x.baris.map(() => ({ laku: '', balik: '', hilang: '' })));
  const [cara, aturCara] = useState<(typeof CARA)[number]['nilai']>('tunai');
  const [uang, aturUang] = useState(''), [tempo, aturTempo] = useState('');
  const [nota, aturNota] = useState<{ t: Transaksi; kembali: number; diterima: number } | null>(null);
  const angka = isi.map((y) => ({ laku: desimal(y.laku || '0'), balik: desimal(y.balik || '0'), hilang: desimal(y.hilang || '0') }));
  const { harga, tambahan, total } = tagihanBawaan(x.baris, angka.map((y) => y.laku), bisnis.biaya, cara === 'tunai');
  const masuk = Number(uang || 0), sebagian = cara === 'sebagian', utang = cara === 'nanti' || sebagian;
  const ubah = (i: number, b: Partial<Hitungan>) => aturIsi(isi.map((y, n) => (n === i ? { ...y, ...b } : y)));
  if (nota) return <><StrukNota t={nota.t} tunai={nota.diterima} kembalian={nota.kembali} /><Button size="lg" onClick={onTutup}>Selesai</Button></>;
  if (x.selesai) return <p className="rounded-2xl bg-mint px-5 py-4 font-bold">Yang ini udah beres.</p>;
  return (
    <Formulir tombol={total > 0 ? 'Simpan dan bikin notanya' : 'Simpan hitungannya'} kirim={async (d) => {
      if (total > 0 && sebagian && (masuk <= 0 || masuk >= total)) return { ok: false, galat: { kode: 'isian_salah', pesan: 'Cek lagi isiannya.', request_id: '', isian: { bayar: 'Isi yang dibayar sekarang, kurang dari totalnya.' } } };
      return layanan.cekBawaan(cabang, x.id, { baris: angka, alasan: d('alasan'), pelanggan_id: d('pelanggan_id') || null, cara_bayar: sebagian ? 'nanti' : cara, jatuh_tempo: (utang && tempo) || undefined, ...(sebagian && { bayar: [{ cara: 'tunai' as const, jumlah: String(masuk) }, { cara: 'nanti' as const, jumlah: String(total - masuk) }] }), diterima: cara === 'tunai' ? String(masuk || total) : sebagian ? String(masuk) : '0', ...(total > 0 && { tagih: String(total) }) });
    }} onBeres={(h) => { onUbah(); if (h.nota) aturNota({ t: h.nota, kembali: Number(h.kembalian), diterima: cara === 'tunai' ? masuk || total : sebagian ? masuk : 0 }); else { onTutup(); kabari('Hitungannya disimpan'); } }}>
      {(salah) => <>
        <p className="text-sekunder">{sales ? 'Hitung semuanya. Laku, balik, dan hilang harus pas dengan yang dibawa.' : 'Isi yang laku dan yang kamu ambil lagi. Sisanya tetap di warung.'}</p>
        <ul className="grid gap-3">{x.baris.map((b, i) => { const sisa = sisaBawaan(b); return sisa > 0 && (
          <li key={b.barang_id} className="rounded-3xl bg-abu p-4 sm:p-5"><p className="flex flex-wrap items-baseline justify-between gap-x-4 pb-3"><b>{b.nama}</b><span className="text-base text-sekunder">Ada {ribu(sisa)} {b.satuan}, {rupiah(Number(b.harga))} per {b.satuan}</span></p>
            <div className="grid grid-cols-3 gap-2">{BAGIAN.map(([kunci, teks]) => <label key={kunci} className="grid content-end gap-1 text-base leading-tight">{teks}<input inputMode="decimal" autoComplete="off" placeholder="0" aria-label={`${teks}, ${b.nama}`} value={isi[i]![kunci]} onFocus={(e) => e.target.select()} onChange={(e) => ubah(i, { [kunci]: e.target.value.replace(/[^\d,.]/g, '').slice(0, 10) })} className="h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 text-center font-bold focus:border-hijau" /></label>)}</div>
          </li>); })}</ul>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.baris}</p>
        {angka.some((y) => Number(y.hilang) > 0) && <Isian label="Kenapa hilang atau rusak?" name="alasan" maxLength={160} autoComplete="off" salah={salah.alasan} />}
        {total > 0 && (!boleh('kas') ? <p className="rounded-2xl bg-krem px-5 py-4">Yang laku {rupiah(total)}. Notanya dibikin sama yang pegang kas, ya.</p> : <>
          <div className="rounded-3xl bg-mint px-6 py-5">Total<b className="block text-[2.75rem] leading-tight font-extrabold tracking-[-0.05em] tabular-nums" aria-live="polite">{rupiah(total)}</b>{tambahan.length > 0 && <DaftarTambahan className="pt-2" isi={[['Barangnya', harga], ...barisTambahan(tambahan)]} />}</div>
          <Pilihan nama="cara_bayar" label="Uangnya gimana?" opsi={CARA} nilai={cara} onUbah={(c) => { aturCara(c); aturUang(''); }} className={petakPilihan(CARA.length)} kelasOpsi="max-sm:px-1" />
          {(cara === 'tunai' || sebagian) && <Isian label={sebagian ? 'Dibayar tunai sekarang' : 'Uang tunai yang diterima'} opsional={!sebagian} inputMode="numeric" autoComplete="off" placeholder={sebagian ? 'Rp0' : rupiah(total)} value={uang ? rupiah(masuk) : ''} onChange={(e) => aturUang(angkaSaja(e.target.value).slice(0, 11))} bantu={sebagian ? masuk > 0 && masuk < total ? `Sisanya ${rupiah(total - masuk)} jadi utang.` : undefined : masuk > total ? `Kembaliannya ${rupiah(masuk - total)}.` : 'Kosongin kalau uangnya pas.'} salah={salah.bayar} />}
          {utang && (sales ? <IsianPilih label="Siapa yang bayar nanti?" name="pelanggan_id" defaultValue="" salah={salah.pelanggan_id}><option value="" disabled>Pilih pelanggan</option>{kenal.data?.isi.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih> : <p className="rounded-2xl bg-krem px-5 py-4">Dicatat jadi utang {x.pembawa}. {salah.pelanggan_id && <b className="text-bahaya">{salah.pelanggan_id}</b>}</p>)}
          {utang && <JanjiBayar nilai={tempo} onUbah={aturTempo} salah={salah.jatuh_tempo} />}
          {(cara === 'qris' || cara === 'transfer') && <p className="rounded-2xl bg-krem px-5 py-4">Cek dulu uangnya udah masuk, baru disimpan. Pengecekan otomatis belum ada.</p>}
        </>)}
      </>}
    </Formulir>
  );
}
