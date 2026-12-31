'use client';
import { kabarHargaFitur } from '@bantu/data/harga-naik';
import { useState } from 'react';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { Centang } from '@bantu/ui/components/checkbox';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Susun } from '@bantu/ui/components/susun';
import { ContohFitur } from '@bantu/ui/components/contoh-fitur';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { angkaBiasa } from '@bantu/data/hitung';
import { cariSub } from '@bantu/data/peta';
import { aturanBalik, bisaDitambah, cariTambahan, bisaDibeli, cocokBuat, induknya, katalogTambahan, kelompokTambahan, layakTampil, masihJalan, perKelompok, saranTambahan, satuanHarga, sisaBeli, type TambahanJual } from '@bantu/data/tambahan';
import type { Pembayaran, TambahanKu, TambahanUsaha } from '@bantu/data/tipe';
import { formatPanjang } from '@/komponen/alat';
import { BayarDitutup, BayarTagihan, MulaiBayar, RincianBayar } from '@/komponen/bayar-tagihan';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const cari = cariTambahan;
const ALAS = ['bg-krem', 'bg-biru', 'bg-peach'];
type Buka = { t: TambahanJual; langkah: 'lihat' | 'beli'; punya?: TambahanKu };

/** Toko fitur tambahan. Cuma pemilik yang bisa lihat, dan yang ditawarin cuma yang cocok sama jenis usahanya. */
export default function Tambahan() {
  const { bisnis, muatUlang } = useRuang();
  const dari = useAmbil('tambahan', () => layanan.tambahanUsaha(bisnis.id));
  const [tab, aturTab] = useState<'pilih' | 'punya'>('pilih');
  const [buka, aturBuka] = useState<Buka | null>(null);
  const jalan = (dari.data?.punya ?? []).filter((p) => masihJalan(p));
  const beres = async (nama: string) => { aturBuka(null); aturTab('punya'); await muatUlang(); dari.ulang(); kabari(`${nama} masuk ke Punyaku`); };
  return (
    <div className="grid gap-5">
      <Pilihan nama="bagian_tambahan" label="Bagian" labelTersembunyi alas="putih" opsi={[{ nilai: 'pilih', teks: 'Pilih fitur' }, { nilai: 'punya', teks: jalan.length ? `Punyaku (${jalan.length})` : 'Punyaku' }]} nilai={tab} onUbah={aturTab} className="grid-cols-2 sm:grid-cols-[repeat(2,auto)] sm:justify-start" kelasOpsi="sm:px-8" />
      <Ambil dari={dari}>{(d) => <>{d.dibuka === false && <BayarDitutup />}{tab === 'pilih' ? <Pilih dijual={d.dijual} punya={jalan} onLihat={(t) => aturBuka({ t, langkah: 'lihat' })} /> : <Punyaku d={d} onPilih={() => aturTab('pilih')} onBeli={(p) => aturBuka({ t: cari(p.kunci), langkah: 'beli', punya: p })} onUbah={(x) => dari.ubah(() => x)} />}</>}</Ambil>
      <PanelFitur buka={buka} punya={jalan} dijual={dari.data?.dijual} onBuka={aturBuka} onBeres={(n) => void beres(n)} />
    </div>
  );
}

function Pilih({ punya, dijual, onLihat }: { dijual?: string[]; punya: TambahanKu[]; onLihat: (t: TambahanJual) => void }) {
  const { bisnis } = useRuang();
  const [kelompok, aturKelompok] = useState<string>('semua');
  const sub = cariSub(bisnis.subkategori)!;
  const cocok = katalogTambahan().filter((t) => layakTampil(t, dijual) && cocokBuat(t, sub));
  const saran = saranTambahan(sub, dijual, punya.map((p) => p.kunci));
  /* Yang udah bisa dibeli didahulukan, yang masih disiapin di bawahnya. */
  const nanti = (t: TambahanJual) => Number(!bisaDibeli(dijual, t.kunci));
  const isi = perKelompok([...cocok].sort((a, b) => nanti(a) - nanti(b))).sort((a, b) => nanti(a.isi[0]!) - nanti(b.isi[0]!));
  return <>
    {saran.length > 0 && <section><h2 className="px-2 pt-3 pb-4 text-2xl font-extrabold tracking-[-0.035em]">Cocok buat {sub.nama}</h2>
      <ul className={cn('grid gap-4', saran.length > 1 && 'md:grid-cols-2', saran.length > 2 && 'xl:grid-cols-3')}>{saran.map((t, n) => (
        <li key={t.kunci} style={urut(n)} className={cn('flex animate-naik flex-col rounded-[2rem] p-7', saran.length === 1 && 'md:flex-row md:flex-wrap md:items-center md:gap-x-7', ALAS[n])}>
          <Gambar nama={kelompokTambahan(t.kunci).gambar} kecil className="size-20 object-contain" />
          <div className="min-w-0 flex-1"><h3 className="pt-4 text-xl leading-snug font-extrabold tracking-[-0.03em]">{t.nama}</h3><p className="pt-2">{t.guna}</p></div>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-7"><p><b className="block text-3xl font-extrabold tracking-[-0.045em]">{rupiah(t.harga)}</b>{satuanHarga(t)}</p><Button variant="putih" aria-label={`Lihat ${t.nama}`} onClick={() => onLihat(t)}>Lihat</Button></div>
        </li>
      ))}</ul></section>}
    <section><h2 className="px-2 pt-5 pb-4 text-2xl font-extrabold tracking-[-0.035em]">Semua fitur tambahan</h2>
      <div role="group" aria-label="Kelompok" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">{[{ kunci: 'semua', singkat: 'Semua' }, ...isi].map((k) => <button key={k.kunci} type="button" aria-pressed={kelompok === k.kunci} onClick={() => aturKelompok(k.kunci)} className="min-h-11 shrink-0 rounded-full bg-white px-4 font-bold transition-colors aria-pressed:bg-hijau aria-pressed:text-white">{k.singkat}</button>)}</div>
      <Susun key={kelompok}>{isi.filter((k) => kelompok === 'semua' || k.kunci === kelompok).map((k) => (
        <div key={k.kunci} className="rounded-[2rem] bg-white pt-4"><h3 className="mx-4 flex items-center gap-4 rounded-3xl bg-abu px-5 py-3 text-xl max-[359px]:mx-3 max-[359px]:gap-2.5 max-[359px]:px-3.5 max-[359px]:text-lg font-extrabold tracking-[-0.03em]"><Gambar nama={k.gambar} kecil className="size-12 object-contain max-[359px]:size-10" /><span className="min-w-0 flex-1 leading-tight">{k.nama}</span><span className="text-base font-medium tracking-normal text-sekunder">{k.isi.length} fitur</span></h3>
          <Daftar className="*:not-first:border-t *:not-first:border-garis *:not-first:pt-1">{k.isi.map((t, n) => <Baris key={t.kunci} n={n} judul={t.nama} ket={t.guna} kanan={<><b className="text-lg whitespace-nowrap">{rupiah(t.harga)}</b><span className="text-base text-sekunder">{satuanHarga(t)}</span>{punya.some((p) => p.kunci === t.kunci) ? <Lencana nada="aman">Punyamu</Lencana> : !bisaDibeli(dijual, t.kunci) && <Lencana nada="biasa">Segera</Lencana>}</>} onTekan={() => onLihat(t)} />)}</Daftar></div>
      ))}</Susun>
      <p className="px-2 pt-5 text-sekunder">Kasir, stok, untung, nota, dan unduh data nggak pernah dijual terpisah.</p></section>
  </>;
}

function Punyaku({ d, onPilih, onBeli, onUbah }: { d: TambahanUsaha; onPilih: () => void; onBeli: (p: TambahanKu) => void; onUbah: (d: TambahanUsaha) => void }) {
  const { bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  if (!d.punya.length) return <Keadaan gambar="label" judul="Belum punya fitur tambahan" tindakan={<Button onClick={onPilih}>Lihat pilihannya</Button>}>Nggak wajib kok. Semua menu dasar usahamu udah kebuka.</Keadaan>;
  const atur = async (p: TambahanKu, nyala: boolean) => { aturSibuk(true); const h = await layanan.aturPerpanjang(bisnis.id, p.id, nyala); aturSibuk(false); if (h.ok) onUbah(h.data); else ingatkan(h.galat.pesan); };
  const satu = (p: TambahanKu, n: number) => {
    const t = cari(p.kunci); const jalan = masihJalan(p); const per = t.per.replace(/^\d+ /, ''); const banyak = p.jumlah * (p.isi ?? t.isi);
    const cabang = p.cabang_id && bisnis.cabang.length > 1 ? bisnis.cabang.find((c) => c.id === p.cabang_id)?.nama : null;
    const ket = p.saldo !== null ? `Sisa ${p.saldo} ${per}` : t.tagihan === 'jasa' ? `Buat ${banyak === 1 ? 'satu' : angkaBiasa(String(banyak))} ${per}, nunggu dijadwalin` : p.sampai ? `${t.jatah ? `+${banyak} ${t.jatah}. ` : ''}${jalan ? 'Sampai' : 'Selesai'} ${formatPanjang(p.sampai)}` : 'Punyamu terus';
    return (
      <li key={p.id} style={urut(n)} className="grid animate-naik content-start gap-5 rounded-[2rem] bg-white p-7">
        <div className="flex items-start justify-between gap-4"><h3 className="text-xl font-extrabold tracking-[-0.03em]">{t.nama}</h3><Lencana nada={jalan ? 'aman' : 'biasa'}>{jalan ? 'Aktif' : 'Selesai'}</Lencana></div>
        <p><b className="block">{ket}</b>{cabang && <span className="text-sekunder">{cabang}</span>}</p>
        {p.sampai && jalan && <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Ingatkan perpanjang</b><span className="text-base text-sekunder">{p.perpanjang ? 'Kami ingatkan 3 hari sebelum habis. Kamu tetap bayar sendiri, nggak kepotong otomatis.' : 'Mati. Berhenti sendiri di tanggal itu.'}</span></span><Switch checked={p.perpanjang} disabled={sibuk} onCheckedChange={(x) => void atur(p, x)} /></label>}
        {(t.tagihan === 'bulan' || t.tagihan === 'kredit') && bisaDibeli(d.dijual, t.kunci) && <Button variant="secondary" className="justify-self-start" onClick={() => onBeli(p)}>{t.tagihan === 'kredit' ? 'Isi kuota' : jalan ? 'Tambah sebulan' : 'Beli lagi'}</Button>}
      </li>
    );
  };
  return <ul className="grid gap-4 lg:grid-cols-2">{[...d.punya].sort((a, b) => Number(masihJalan(b)) - Number(masihJalan(a))).map(satu)}</ul>;
}

function PanelFitur({ buka, punya, dijual, onBuka, onBeres }: { dijual?: string[]; buka: Buka | null; punya: TambahanKu[]; onBuka: (b: Buka | null) => void; onBeres: (nama: string) => void }) {
  const { bisnis } = useRuang();
  const t = buka?.t;
  const milik = t ? punya.filter((p) => p.kunci === t.kunci) : [];
  const penuh = !!t && !bisaDitambah(t) && (t.lingkup === 'cabang' ? bisnis.cabang.every((c) => milik.some((p) => p.cabang_id === c.id)) : milik.length > 0);
  const kurang = t ? induknya(t).find((k) => !punya.some((p) => p.kunci === k)) : undefined;
  return (
    <Panel buka={!!buka} onBuka={() => onBuka(null)} judul={buka?.langkah === 'beli' ? `Beli ${t!.nama}` : t?.nama ?? ''} ket={buka?.langkah === 'lihat' ? t!.guna : undefined}>
      {t && buka.langkah === 'lihat' && <>
        <p><b className="block text-4xl font-extrabold tracking-[-0.05em]">{rupiah(t.harga)}</b>{satuanHarga(t)}</p>
        {kabarHargaFitur(t.kunci) && <p className="rounded-2xl bg-krem px-5 py-4">{kabarHargaFitur(t.kunci)}</p>}
        {kurang && <p className="rounded-2xl bg-peach px-5 py-4">Fitur ini perlu <b>{cari(kurang).nama}</b> yang masih aktif.</p>}
        <ContohFitur kunci={t.kunci} />
        <dl className="grid gap-5">{[['Yang kamu dapat', t.hasil], ['Kalau berhenti', t.berhenti], ['Kalau batal', aturanBalik(t)], ...(t.biaya_lain ? [['Di luar harga ini', t.biaya_lain]] : [])].map(([l, n]) => <div key={l}><dt className="text-base text-sekunder">{l}</dt><dd className="font-bold">{n}</dd></div>)}</dl>
        {!bisaDibeli(dijual, t.kunci) && !milik.length ? <p className="rounded-2xl bg-abu px-5 py-4"><b className="block">Belum bisa dibeli</b>Fitur ini lagi kami siapin. Nanti dikabarin kalau udah ada.</p> : kurang ? <Button size="lg" variant="secondary" onClick={() => onBuka({ t: cari(kurang), langkah: 'lihat' })}>Lihat {cari(kurang).nama}</Button> : penuh ? <p className="font-bold">Udah punyamu. Aturnya di Punyaku.</p> : <Button size="lg" onClick={() => onBuka({ t, langkah: 'beli' })}>Lanjut beli</Button>}
      </>}
      {t && buka.langkah === 'beli' && <Beli key={`${t.kunci}|${buka.punya?.id}`} t={t} milik={milik} punya={buka.punya} onBeres={() => onBeres(t.nama)} />}
    </Panel>
  );
}
function Beli({ t, milik, punya, onBeres }: { t: TambahanJual; milik: TambahanKu[]; punya?: TambahanKu; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const bebas = bisnis.cabang.filter((c) => !c.istirahat && !milik.some((p) => p.cabang_id === c.id));
  const [cabang, aturCabang] = useState<string[]>(punya?.cabang_id ? [punya.cabang_id] : bebas.length === 1 ? [bebas[0]!.id] : []);
  const [jumlah, aturJumlah] = useState(1);
  const [perpanjang, aturPerpanjang] = useState(punya?.perpanjang ?? false);
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const perBulan = t.tagihan === 'bulan';
  const pilihCabang = t.lingkup === 'cabang' && !punya;
  const isi = { kunci: t.kunci, cabang: t.lingkup === 'cabang' ? cabang : [], jumlah, perpanjang, punya: perBulan ? punya?.id ?? null : null };
  const siap = !pilihCabang || cabang.length > 0;
  const tawar = useAmbil(`tawar|${JSON.stringify(isi)}|${milik.length}`, () => layanan.tawarTambahan(bisnis.id, isi));
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); tawar.ulang(); }} />;
  const h = tawar.data;
  const maks = sisaBeli(t, milik);
  const label = t.tagihan === 'kredit' ? `Berapa kali ${t.per}?` : t.jatah ? `Berapa kali ${t.isi} ${t.jatah}?` : `Berapa kali ${t.per.replace('1000', '1.000')}?`;
  return <>
    {t.jatah && !punya && <p className="rounded-2xl bg-abu px-5 py-4">{maks ? `Paling banyak ${t.maks}. Kamu bisa nambah ${maks} lagi.` : `Kamu udah punya ${t.maks}, paling banyaknya. Kalau butuh lebih, naik paket atau kabarin kami.`}</p>}
    {pilihCabang && bisnis.cabang.length > 1 && <fieldset className="grid gap-2"><legend className="pb-2.5 font-bold">Buat cabang mana?</legend>{bebas.map((c) => <Centang key={c.id} nyala={cabang.includes(c.id)} onUbah={(ya) => aturCabang(ya ? [...cabang, c.id] : cabang.filter((x) => x !== c.id))}>{c.nama}</Centang>)}</fieldset>}
    {bisaDitambah(t) && !(punya && perBulan) && <div role="group" aria-label={label} className="flex items-center justify-between gap-4"><b>{label}</b><span className="flex items-center gap-2"><Button variant="secondary" size="icon" className="size-12" aria-label="Kurangi" disabled={jumlah <= 1} onClick={() => aturJumlah(jumlah - 1)}><MinusIcon /></Button><output className="w-10 text-center text-2xl font-extrabold">{jumlah}</output><Button variant="secondary" size="icon" className="size-12" aria-label="Tambah" disabled={jumlah >= maks} onClick={() => aturJumlah(jumlah + 1)}><PlusIcon /></Button></span></div>}
    {perBulan && <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Ingatkan perpanjang</b><span className="text-base text-sekunder">{perpanjang ? 'Kami ingatkan 3 hari sebelum habis. Kamu tetap bayar sendiri, nggak kepotong otomatis.' : 'Mati. Berhenti sendiri kalau masanya habis.'}</span></span><Switch checked={perpanjang} onCheckedChange={aturPerpanjang} /></label>}
    {!siap ? <p className="rounded-2xl bg-abu px-5 py-4">Pilih dulu cabangnya, nanti totalnya muncul di sini.</p> : h ? <>
      <RincianBayar isi={h} label="Bayar hari ini" />
      <dl className="grid gap-2">{[...(h.sampai ? [['Aktif sampai', formatPanjang(h.sampai)]] : []), ...(h.berikutnya ? [['Kalau mau lanjut', `${rupiah(Number(h.berikutnya.jumlah))}, ${formatPanjang(h.berikutnya.tanggal)}`]] : [])].map(([l, n]) => <div key={l} className="flex flex-wrap justify-between gap-x-5"><dt className="text-sekunder">{l}</dt><dd className="font-bold">{n}</dd></div>)}</dl>
      {h.biaya_lain && <p className="text-base text-sekunder">{h.biaya_lain}</p>}
    </> : tawar.galat ? null : <Memuat />}
    <GalatUmum pesan={siap && tawar.galat ? Object.values(tawar.galat.isian)[0] ?? tawar.galat.pesan : null} />
    <MulaiBayar key={JSON.stringify(isi)} untuk={{ jenis: 'tambahan', ...isi }} tawaran={siap ? h : undefined} onTagihan={aturTagihan} onBasi={tawar.ulang} />
  </>;
}
