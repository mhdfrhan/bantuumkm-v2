'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRightIcon, ClipboardListIcon, PlusIcon, ShoppingBasketIcon, TagIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Batang, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { KepalaDaftar, useTampilan } from '@bantu/ui/components/tampilan';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { batchUrut, hariIni, layakJual, lewatTanggal } from '@bantu/data/batch';
import { angkaBiasa, dariRibu, jumlahBenar, keRibu } from '@bantu/data/hitung';
import { cariKode, pakaiKode } from '@bantu/data/pindai';
import type { Barang, Pindahan } from '@bantu/data/tipe';
import { Bilah, Cari, desimal, Formulir, kapan, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { CetakLabel } from '@/komponen/cetak-label';
import { RencanaBeliCabang } from '@/komponen/rencana-beli';
import { TombolFitur } from '@/komponen/tombol-fitur';
import { usePindai } from '@/komponen/pindai';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { FotoBarang } from './katalog';

const tipis = (b: Barang) => !!b.stok && !!b.batas_menipis && keRibu(b.stok) <= keRibu(b.batas_menipis);
const PILIH = [{ nilai: 'semua', teks: 'Semua' }, { nilai: 'tipis', teks: 'Mau habis' }] as const;
type Mode = 'lihat' | 'hitung' | 'rusak' | 'tanggal';
const tulisTanggal = (t: string | null) => (t ? t.split('-').reverse().join('/') : 'Tanpa tanggal');
const jumlahLewat = (b: Barang) => keRibu(b.stok ?? '0') - (layakJual(b) ?? 0);
export default function Stok() {
  const { cabang, boleh, bisnis, aktif } = useRuang();
  const pakaiTanggal = aktif('kedaluwarsa');
  const dari = useAmbil(`stok|${cabang}`, () => layanan.barang(cabang, ''));
  const [cari, aturCari] = useState('');
  const [saring, aturSaring] = useState<'semua' | 'tipis'>('semua');
  const [buka, aturBuka] = useState<{ b: Barang; mode: Mode } | null>(null);
  const [fisik, aturFisik] = useState(false);
  const [pindah, aturPindah] = useState(false);
  const [label, aturLabel] = useState(false);
  const [rencana, aturRencana] = useState(false);
  const tampilan = useTampilan('stok');
  const b = buka?.b;
  const beres = (x: Barang) => { aturBuka(null); dari.ulang(); kabari(`Stok ${x.nama} jadi ${angkaBiasa(x.stok!)} ${x.satuan_dasar}`); };
  const punya = (dari.data?.isi ?? []).filter((x) => x.stok !== null && !x.arsip);
  usePindai(pakaiKode(bisnis) && !buka && !fisik && !pindah && !label && !rencana, (kode) => { const x = cariKode(punya, kode); if (x) aturBuka({ b: x.barang, mode: 'lihat' }); else ingatkan('Kode ini belum ada di daftar stok'); });
  return (
    <>
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari barang" /><Pilihan nama="saring" label="Tampilkan" labelTersembunyi alas="putih" opsi={PILIH} nilai={saring} onUbah={aturSaring} className="grid-cols-[auto_auto]" kelasOpsi="px-5" />
        <div className="grid w-full grid-cols-2 gap-2.5 sm:contents max-sm:[&>*]:gap-1.5 max-sm:[&>*]:px-1 max-sm:[&>*]:text-base max-[22rem]:[&>*]:gap-1 max-[22rem]:[&>*]:text-[0.875rem] max-[22rem]:[&>*]:tracking-tight max-sm:[&>*]:whitespace-nowrap max-[22rem]:[&_svg]:size-4 max-sm:[&>:last-child:nth-child(odd)]:col-span-2">{punya.length > 0 && <TombolFitur kunci="stok_lanjutan" teks="Rencana beli" ikon={<ShoppingBasketIcon />} onBuka={() => aturRencana(true)} />}
        {bisnis.cabang.length > 1 && <Button variant="putih" className="min-h-[52px]" onClick={() => aturPindah(true)}><ArrowLeftRightIcon />Antar cabang</Button>}{boleh('stok') && punya.length > 0 && <Button variant="putih" className="min-h-[52px]" onClick={() => aturFisik(true)}><ClipboardListIcon />Hitung semua</Button>}{boleh('stok') && punya.length > 0 && <Button variant="putih" className="min-h-[52px]" onClick={() => aturLabel(true)}><TagIcon />Cetak label</Button>}</div></Bilah>
      <Ambil dari={dari}>{() => {
        if (!punya.length) return <Keadaan gambar="dus" judul="Belum ada stok yang dihitung" tindakan={boleh('katalog') && <Button asChild><Link href="/katalog">Tambah barang</Link></Button>}>Isi jumlah stoknya waktu kamu nambah jualan atau bahan.</Keadaan>;
        const tampil = punya.filter((x) => (saring === 'semua' || tipis(x)) && x.nama.toLowerCase().includes(cari.trim().toLowerCase())).sort((x, y) => Number(pakaiTanggal && jumlahLewat(y) > 0) - Number(pakaiTanggal && jumlahLewat(x) > 0) || Number(tipis(y)) - Number(tipis(x)));
        return tampil.length ? (<>
          <KepalaDaftar dari={tampilan}>{tampil.length} barang</KepalaDaftar>
          <Daftar key={saring}>{tampil.map((x, n) => { const batas = x.batas_menipis ? keRibu(x.batas_menipis) : 0; return (
            <Baris key={x.id} n={n} ringkas={tampilan.ringkas} depan={<FotoBarang nama={x.nama} />} judul={x.nama} ket={tampilan.ringkas ? undefined : batas ? `Ingatkan kalau tinggal ${angkaBiasa(x.batas_menipis!)} ${x.satuan_dasar}` : x.satuan_dasar} kanan={<><b className="text-lg">{angkaBiasa(x.stok!)} {x.satuan_dasar}</b>{pakaiTanggal && jumlahLewat(x) > 0 ? <Lencana nada="penting">Lewat tanggal {angkaBiasa(dariRibu(jumlahLewat(x)))}</Lencana> : tipis(x) && <Lencana nada="penting">Mau habis</Lencana>}</>}
              bawah={batas > 0 && <Batang bagian={Math.min(keRibu(x.stok!) / (batas * 4), 1)} n={n} warna={tipis(x) ? 'bg-[#e0765a]' : 'bg-hijau'} />} onTekan={() => aturBuka({ b: x, mode: 'lihat' })} />); })}</Daftar>
        </>) : <p className="py-10 text-center text-lg">{saring === 'tipis' ? 'Aman, belum ada yang mau habis.' : 'Nggak ketemu. Coba kata lain.'}</p>;
      }}</Ambil>
      <Panel buka={!!b} onBuka={() => aturBuka(null)} judul={buka?.mode === 'hitung' ? `Hitung ulang ${b!.nama}` : buka?.mode === 'rusak' ? `${b!.nama} rusak` : buka?.mode === 'tanggal' ? `Tanggal ${b!.nama}` : b?.nama ?? ''} ket={b ? `Di catatan sekarang ada ${angkaBiasa(b.stok!)} ${b.satuan_dasar}.` : undefined}>
        {b && buka.mode === 'lihat' && <>{boleh('stok') && <div className="grid grid-cols-2 gap-2"><Button onClick={() => aturBuka({ b, mode: 'hitung' })}>Hitung ulang</Button><Button variant="secondary" onClick={() => aturBuka({ b, mode: 'rusak' })}>Catat rusak</Button></div>}{pakaiTanggal && <Tanggal b={b} onAtur={boleh('stok') ? () => aturBuka({ b, mode: 'tanggal' }) : undefined} />}<Riwayat b={b} /></>}
        {b && buka.mode === 'tanggal' && <AturTanggal b={b} onBeres={beres} />}
        {b && buka.mode === 'hitung' && <Formulir tombol="Simpan hitungan" kirim={(d) => layanan.ubahStok(cabang, b.id, desimal(d('stok')), d('alasan'))} onBeres={beres}>
          {(salah) => <><Isian label="Yang ada sekarang" name="stok" inputMode="decimal" autoComplete="off" salah={salah.stok} /><IsianPilih label="Kenapa beda?" name="alasan" defaultValue="" salah={salah.alasan}><option value="" disabled>Pilih alasannya</option><option>Hitungan fisik</option><option>Barang hilang</option><option>Salah catat</option></IsianPilih></>}
        </Formulir>}
        {b && buka.mode === 'rusak' && <Formulir tombol="Kurangi stoknya" kirim={(d) => layanan.catatRusak(cabang, b.id, desimal(d('jumlah')), d('alasan'), d('batch') || null)} onBeres={beres}>
          {(salah) => <><Isian label={`Berapa ${b.satuan_dasar} yang rusak?`} name="jumlah" inputMode="decimal" autoComplete="off" salah={salah.jumlah} />{pakaiTanggal && batchUrut(b).length > 1 && <IsianPilih label="Yang tanggal berapa?" name="batch" defaultValue={batchUrut(b)[0]!.id}>{batchUrut(b).map((x) => <option key={x.id} value={x.id}>{tulisTanggal(x.kedaluwarsa)}, ada {angkaBiasa(x.jumlah)}</option>)}</IsianPilih>}<Isian label="Kenapa rusak?" name="alasan" maxLength={120} autoComplete="off" placeholder="Misalnya: busuk, pecah, lewat tanggal" salah={salah.alasan} /></>}
        </Formulir>}
      </Panel>
      <Panel buka={fisik} onBuka={aturFisik} judul="Hitung stok" ket="Isi yang udah dihitung aja. Yang kosong nggak berubah."><HitungFisik barang={punya} onBeres={(beda) => { aturFisik(false); dari.ulang(); kabari(beda ? `${beda} barang dibetulin` : 'Semuanya cocok'); }} /></Panel>
      <Panel buka={rencana} onBuka={aturRencana} judul="Rencana beli" ket="Dihitung dari penjualan 30 hari terakhir. Kami nggak pernah belanja sendiri.">{rencana && <RencanaBeliCabang barang={punya} onStok={dari.ulang} />}</Panel>
      <Panel buka={label} onBuka={(x) => { aturLabel(x); if (!x) dari.ulang(); }} judul="Cetak label" ket="Buat stiker A4 biasa."><CetakLabel barang={(dari.data?.isi ?? []).filter((x) => !x.arsip && (x.jenis === 'barang' || x.jenis === 'paket'))} pakaiTanggal={pakaiTanggal} /></Panel>
      <Panel buka={pindah} onBuka={(x) => { aturPindah(x); if (!x) dari.ulang(); }} judul="Antar cabang" ket="Barang yang masih di jalan nggak dihitung di dua cabang."><AntarCabang barang={punya} onUbah={dari.ulang} /></Panel>
    </>
  );
}
/** Yang tanggalnya paling dekat di atas, karena itu yang keluar duluan. */
function Tanggal({ b, onAtur }: { b: Barang; onAtur?: () => void }) {
  const isi = batchUrut(b);
  const tercatat = isi.reduce((a, x) => a + keRibu(x.jumlah), 0);
  const tanpa = keRibu(b.stok!) - tercatat;
  const depan = isi.find((x) => !lewatTanggal(x));
  return (
    <section><h3 className="pb-2 font-bold">Tanggal kedaluwarsanya</h3>
      {isi.length ? <ul className="grid gap-2">{isi.map((x) => { const lewat = lewatTanggal(x); return <li key={x.id} className={`flex items-center justify-between gap-3 rounded-3xl px-5 py-3.5 ${lewat ? 'bg-peach' : x === depan ? 'bg-mint' : 'bg-abu'}`}><span><b className="block tabular-nums">{tulisTanggal(x.kedaluwarsa)}</b><span className="text-base">{lewat ? 'Udah lewat, nggak bisa dijual' : x === depan ? 'Keluar duluan' : 'Nunggu giliran'}{x.kode && `, ${x.kode}`}</span></span><b className="shrink-0 text-lg tabular-nums">{angkaBiasa(x.jumlah)} {b.satuan_dasar}</b></li>; })}{tanpa > 0 && <li className="flex justify-between gap-3 rounded-3xl bg-abu px-5 py-3.5"><span>Tanpa tanggal</span><b>{angkaBiasa(dariRibu(tanpa))} {b.satuan_dasar}</b></li>}</ul> : <p className="text-sekunder">Belum ada tanggalnya, jadi semua dianggap masih layak.</p>}
      {onAtur && <Button variant="secondary" className="mt-3 w-full" onClick={onAtur}>Betulin tanggal</Button>}
    </section>
  );
}
function AturTanggal({ b, onBeres }: { b: Barang; onBeres: (b: Barang) => void }) {
  const { cabang } = useRuang();
  const [isi, aturIsi] = useState(() => { const ada = batchUrut(b).map((x) => ({ id: x.id as string | null, kode: x.kode, kedaluwarsa: x.kedaluwarsa ?? '', jumlah: x.jumlah.replace('.', ',') })); return ada.length ? ada : [{ id: null, kode: '', kedaluwarsa: '', jumlah: b.stok!.replace('.', ',') }]; });
  const ubah = (n: number, baru: Partial<(typeof isi)[number]>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  const jumlah = isi.reduce((a, x) => a + (jumlahBenar(desimal(x.jumlah)) ? keRibu(desimal(x.jumlah)) : 0), 0);
  const beda = jumlah - keRibu(b.stok!);
  const kolom = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
  return (
    <Formulir tombol="Simpan tanggal" onBeres={onBeres} kirim={(d) => layanan.aturBatch(cabang, b.id, isi.map((x) => ({ ...x, kedaluwarsa: x.kedaluwarsa || null, jumlah: desimal(x.jumlah) || '0' })), d('alasan'))}>
      {(salah) => <>
        <ul className="grid gap-2">{isi.map((x, n) => <li key={x.id ?? n} className="grid gap-2 rounded-3xl bg-abu p-3"><div className="grid grid-cols-[1fr_3rem] gap-2"><input type="date" aria-label={`Tanggal kedaluwarsa ${n + 1}`} value={x.kedaluwarsa} onChange={(e) => ubah(n, { kedaluwarsa: e.target.value })} className={kolom} /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus tanggal ${n + 1}`} onClick={() => aturIsi(isi.filter((_, i) => i !== n))}><Trash2Icon /></Button></div><div className="grid grid-cols-[6rem_1fr] gap-2"><input aria-label={`Jumlah tanggal ${n + 1}`} inputMode="decimal" value={x.jumlah} onFocus={(e) => e.target.select()} onChange={(e) => ubah(n, { jumlah: e.target.value.slice(0, 13) })} className={`${kolom} text-center`} /><input aria-label={`Nomor batch ${n + 1}`} placeholder="Nomor batch" maxLength={40} value={x.kode} onChange={(e) => ubah(n, { kode: e.target.value })} className={kolom} /></div><p role="alert" className="px-2 text-base font-bold text-bahaya empty:hidden">{salah[`batch.${n}`]}</p>{x.kedaluwarsa && x.kedaluwarsa < hariIni() && <p className="px-2 text-base">Udah lewat, jadi nggak bakal bisa dijual.</p>}</li>)}</ul>
        <Button type="button" variant="secondary" size="sm" onClick={() => aturIsi([...isi, { id: null, kode: '', kedaluwarsa: '', jumlah: beda < 0 ? dariRibu(-beda).replace('.', ',') : '0' }])}><PlusIcon />Tambah tanggal</Button>
        <p aria-live="polite" className={`rounded-2xl px-5 py-4 ${beda ? 'bg-krem' : 'bg-mint'}`}>Jumlahnya {angkaBiasa(dariRibu(jumlah))} {b.satuan_dasar}{beda ? `. Stoknya ikut ${beda > 0 ? 'nambah' : 'berkurang'} ${angkaBiasa(dariRibu(Math.abs(beda)))}.` : ', sama dengan stoknya.'}</p>
        <Isian label="Kenapa diubah?" name="alasan" maxLength={120} autoComplete="off" placeholder="Misalnya: salah tulis tanggal" salah={salah.alasan} />
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.batch}</p>
      </>}
    </Formulir>
  );
}
/** Tiap gerakan dan sisanya, jadi selisih bisa ditelusuri sampai ke sebabnya. */
function Riwayat({ b }: { b: Barang }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`mutasi|${cabang}|${b.id}`, () => layanan.riwayatStok(cabang, b.id));
  return <section><h3 className="pb-2 font-bold">Keluar masuknya</h3><Ambil dari={dari}>{({ isi }) => isi.length ? <ul>{isi.map((m) => { const naik = !m.jumlah.startsWith('-'); return <li key={m.id} className="flex items-start justify-between gap-4 border-b-2 border-abu py-3 last:border-0"><span className="min-w-0"><b className="block leading-snug">{m.sebab}</b><span className="text-base text-sekunder">{kapan(m.waktu)}, {m.oleh}{m.rujukan && `, ${m.rujukan}`}{m.nilai && Number(m.nilai) ? `, ${rupiah(Number(m.nilai))}` : ''}</span></span><span className="shrink-0 text-right tabular-nums"><b className={naik ? 'text-hijau' : ''}>{naik ? '+' : '-'}{angkaBiasa(m.jumlah.replace('-', ''))}</b><span className="block text-base text-sekunder">jadi {angkaBiasa(m.sisa)}</span></span></li>; })}</ul> : <p className="text-sekunder">Belum ada yang keluar atau masuk sejak dicatat.</p>}</Ambil></section>;
}
function HitungFisik({ barang, onBeres }: { barang: Barang[]; onBeres: (beda: number) => void }) {
  const { cabang } = useRuang();
  const [isi, aturIsi] = useState<Record<string, string>>({});
  const terisi = Object.entries(isi).filter(([, n]) => n.trim());
  return (
    <Formulir tombol={terisi.length ? `Simpan ${terisi.length} hitungan` : 'Simpan hitungan'} kirim={() => layanan.hitungFisik(cabang, terisi.map(([barang_id, stok]) => ({ barang_id, stok: desimal(stok) })))} onBeres={(h) => onBeres(h.beda)}>
      {(salah) => <><ul className="grid gap-2">{barang.map((b) => { const n = isi[b.id]?.trim(); const sah = !!n && /^\d{1,9}([.,]\d{1,3})?$/.test(n); const beda = sah ? keRibu(desimal(n)) - keRibu(b.stok!) : 0; return (
        <li key={b.id} className="rounded-3xl bg-abu p-3 pl-5"><label className="flex items-center gap-3"><span className="min-w-0 flex-1"><b className="block leading-snug">{b.nama}</b><span className="text-base text-sekunder">Catatan {angkaBiasa(b.stok!)} {b.satuan_dasar}{beda !== 0 && <b className="text-teks">, {beda > 0 ? 'lebih' : 'kurang'} {angkaBiasa(dariRibu(Math.abs(beda)))}</b>}</span></span><input name={b.id} inputMode="decimal" autoComplete="off" value={isi[b.id] ?? ''} onChange={(e) => aturIsi({ ...isi, [b.id]: e.target.value.slice(0, 13) })} aria-label={`Hitungan ${b.nama}`} aria-invalid={!!salah[b.id] || undefined} className="h-12 w-24 rounded-xl border-2 border-transparent bg-white text-center font-bold focus:border-hijau aria-invalid:border-bahaya" /></label><p role="alert" className="text-base font-bold text-bahaya not-empty:pt-1">{salah[b.id]}</p></li>); })}</ul>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.semua}</p></>}
    </Formulir>
  );
}
const STATUS = { jalan: ['tunggu', 'Di jalan'], sampai: ['aman', 'Udah sampai'], dibatalkan: ['biasa', 'Dibatalin'] } as const;
function AntarCabang({ barang, onUbah }: { barang: Barang[]; onUbah: () => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const dari = useAmbil(`pindahan|${cabang}`, () => layanan.pindahan(cabang));
  const [kirim, aturKirim] = useState(false);
  const [terima, aturTerima] = useState<Pindahan | null>(null);
  const [isi, aturIsi] = useState<Pilih[]>([]);
  const beres = (pesan: string) => { aturKirim(false); aturTerima(null); aturIsi([]); dari.ulang(); onUbah(); kabari(pesan); };
  if (terima) return <Terima p={terima} onBeres={beres} />;
  if (kirim) return (
    <Formulir tombol="Kirim" kirim={(d) => layanan.kirimStok(cabang, { ke: d('ke'), catatan: d('catatan'), baris: isi.filter((x) => x.barang_id).map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah) })) })} onBeres={(p) => beres(`${p.nomor} dikirim ke ${p.nama_ke}`)}>
      {(salah) => <><p className="rounded-3xl bg-krem px-5 py-4">Dari <b>{bisnis.cabang.find((c) => c.id === cabang)!.nama}</b></p><IsianPilih label="Dikirim ke mana?" name="ke" defaultValue="" salah={salah.ke}><option value="" disabled>Pilih cabang</option>{bisnis.cabang.filter((c) => c.id !== cabang).map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</IsianPilih><PilihBanyak mode="resep" label="Barangnya" barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} /><Isian label="Catatan" opsional name="catatan" maxLength={160} autoComplete="off" placeholder="Misalnya: dibawa Dodi" /></>}
    </Formulir>
  );
  return <>
    {boleh('stok') && <Button size="lg" onClick={() => aturKirim(true)}><PlusIcon />Kirim ke cabang lain</Button>}
    <Ambil dari={dari}>{({ isi: semua }) => semua.length ? <ul className="grid gap-2">{semua.map((p) => { const [nada, teks] = STATUS[p.status]; const masuk = p.ke === cabang; return (
      <li key={p.id} className="grid gap-2 rounded-3xl bg-abu p-5"><span className="flex items-start justify-between gap-3"><span><b className="block leading-snug">{masuk ? `Dari ${p.nama_dari}` : `Ke ${p.nama_ke}`}</b><span className="text-base text-sekunder">{p.nomor}, {kapan(p.waktu)}, {p.oleh}</span></span><Lencana nada={nada}>{teks}</Lencana></span>
        <ul>{p.baris.map((x, n) => <li key={n}>{x.nama} {angkaBiasa(x.jumlah)} {x.satuan}{x.diterima !== null && x.diterima !== x.jumlah && <b>, yang sampai {angkaBiasa(x.diterima)}</b>}</li>)}</ul>{p.catatan && <p className="text-base text-sekunder">{p.catatan}</p>}{p.selisih && <p className="text-base font-bold">Bedanya karena: {p.selisih}</p>}
        {p.status === 'jalan' && boleh('stok') && (masuk ? <Button onClick={() => aturTerima(p)}>Udah sampai</Button> : <TombolYakin teks="Batalin kiriman" yakin="Yakin? Stoknya balik ke sini" onYakin={async () => { const h = await layanan.batalkanPindahan(cabang, p.id); if (h.ok) beres('Dibatalin, stoknya balik'); else ingatkan(h.galat.pesan); }} />)}</li>); })}</ul> : <p className="text-sekunder">Belum pernah ada kiriman.</p>}</Ambil>
  </>;
}
function Terima({ p, onBeres }: { p: Pindahan; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [jumlah, aturJumlah] = useState(() => p.baris.map((x) => x.jumlah.replace('.', ',')));
  const beda = jumlah.some((n, i) => !/^\d{1,9}([.,]\d{1,3})?$/.test(n) || keRibu(desimal(n)) !== keRibu(p.baris[i]!.jumlah));
  return (
    <Formulir tombol="Masukin ke stok" kirim={(d) => layanan.terimaStok(cabang, p.id, { diterima: jumlah.map(desimal), alasan: d('alasan') })} onBeres={() => onBeres('Udah masuk stok di sini')}>
      {(salah) => <><p>Hitung dulu yang sampai dari {p.nama_dari}.</p><ul className="grid gap-2">{p.baris.map((x, n) => <li key={n} className="flex items-center gap-3 rounded-3xl bg-abu p-3 pl-5"><span className="min-w-0 flex-1"><b className="block leading-snug">{x.nama}</b><span className="text-base text-sekunder">Dikirim {angkaBiasa(x.jumlah)} {x.satuan}</span></span><input aria-label={`Yang sampai, ${x.nama}`} inputMode="decimal" value={jumlah[n]} onFocus={(e) => e.target.select()} onChange={(e) => aturJumlah(jumlah.map((y, i) => (i === n ? e.target.value.slice(0, 13) : y)))} className="h-12 w-24 rounded-xl border-2 border-transparent bg-white text-center font-bold focus:border-hijau" /></li>)}</ul><p role="alert" className="font-bold text-bahaya empty:hidden">{salah.diterima}</p>{beda && <Isian label="Kenapa beda?" name="alasan" maxLength={160} autoComplete="off" placeholder="Misalnya: pecah di jalan" salah={salah.alasan} />}</>}
    </Formulir>
  );
}
