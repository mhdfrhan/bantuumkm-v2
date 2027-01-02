'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { Panel } from '@bantu/ui/components/panel';
import { petakPilihan, Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { kolomAlur, type Alur } from '@bantu/data/alur';
import { barisBulat, barisTambahan, hitungTambahan, jumlahTambahan, selisihBulat, TANPA_ATURAN } from '@bantu/data/biaya-nota';
import { daftarWadah } from '@bantu/data/khas';
import { keRibu } from '@bantu/data/hitung';
import { cariModul } from '@bantu/data/peta';
import { POIN_AWAL, poinBisa, sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { BagianBayar, CaraBayar, KirimJual, Pelanggan, Transaksi } from '@bantu/data/tipe';
import { KolomFitur } from '@/halaman/papan';
import { angkaSaja, JanjiBayar } from './alat';
import { DaftarTambahan } from './biaya';
import { GalatUmum } from './galat-umum';
import { notaGantung } from './nota-gantung';
import { useRuang } from './ruang';
import { StrukNota } from './struk-nota';
import { FormWadah, tulisWadah } from './wadah';

const CARA = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }] as const;
type Cara = CaraBayar | 'campur';
const pecahan = (t: number) => [...new Set([t, ...[10000, 20000, 50000, 100000].map((p) => Math.ceil(t / p) * p)])].slice(0, 4);
type Props = { /** Milik keranjangnya, bukan panelnya. Ditutup lalu dibuka lagi tetap satu nota. */ idKirim: string; meja?: string | null; cara?: Alur; onSelesai: () => void; buka: boolean; onBuka: (b: boolean) => void; nota: Pick<KirimJual, 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga' | 'sales' | 'tahan_id' | 'rincian' | 'ongkir'>; total: number; pelanggan: Pelanggan[]; onTerjual: () => void };
export function Bayar({ idKirim, buka, onBuka, nota: kiriman, total: semula, meja, cara: alur, pelanggan, onTerjual, onSelesai }: Props) {
  const { cabang, bisnis, aktif, modul, boleh, sesi } = useRuang();
  const [cara, aturCara] = useState<Cara>('tunai');
  const [sisanya, aturSisanya] = useState<CaraBayar>('qris');
  const [sebagian, aturSebagian] = useState('');
  const [uang, aturUang] = useState('');
  const [orang, aturOrang] = useState(kiriman.pelanggan_id ?? '');
  const [tempo, aturTempo] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [pakaiPoin, aturPakaiPoin] = useState(false);
  const [nota, aturNota] = useState<{ t: Transaksi & { kembalian: string }; diterima: number } | null>(null);
  const [wadah, aturWadah] = useState<'tanya' | 'isi' | string>('tanya');
  const form = useRef<HTMLDivElement>(null);
  const kunci = useRef(false);
  const bisaNanti = aktif('bayar_nanti');
  const kolom = modul.map((m) => cariModul(m.kunci)!).filter((m) => m.isian?.di.includes('kasir') && kolomAlur(bisnis, cabang, alur, m.kunci));
  const campur = cara === 'campur';
  const pemilikPoin = pelanggan.find((p) => p.id === kiriman.pelanggan_id);
  const bisaPoin = poinBisa(pemilikPoin, bisnis.poin, semula);
  const poin = pakaiPoin ? bisaPoin : 0;
  const nilaiPoin = (bisnis.poin ?? POIN_AWAL).nilai;
  const biaya = bisnis.biaya ?? TANPA_ATURAN, barangnya = semula - poin * nilaiPoin, tambahan = hitungTambahan(barangnya, biaya, Number(kiriman.ongkir || 0));
  const pas = barangnya + jumlahTambahan(tambahan);
  /* Cuma dibulatkan kalau seluruhnya tunai. */
  const bulat = cara === 'tunai' ? selisihBulat(pas, biaya) : 0, total = pas + bulat;
  const susunan: [string, number][] = poin || tambahan.length || bulat ? [['Barangnya', semula], ...(poin ? [[`Potong ${tulisPoin(poin)}`, -poin * nilaiPoin] as [string, number]] : []), ...barisTambahan([...tambahan, ...barisBulat(bulat)])] : [];
  const tunai = campur ? Number(sebagian || 0) : cara === 'tunai' ? total : 0;
  const lain = total - tunai;
  const adaNanti = cara === 'nanti' || (campur && sisanya === 'nanti');
  const diterima = Number(uang || 0) || (total === 0 ? 0 : campur ? tunai : 0);
  const kurang = (tunai > 0 && diterima < tunai) || (adaNanti && !orang) || (campur && (tunai <= 0 || lain <= 0));
  async function kirim() {
    if (kunci.current) return;
    kunci.current = true; aturSibuk(true); aturGalat(null);
    const bayar: BagianBayar[] | undefined = campur ? [{ cara: 'tunai', jumlah: String(tunai) }, { cara: sisanya, jumlah: String(lain) }] : undefined;
    const rincian = Object.fromEntries(kolom.map((m) => [m.kunci, form.current?.querySelector<HTMLInputElement>(`[name="rincian.${m.kunci}"]`)?.value.trim() ?? '']));
    /* Pembeli yang mengubah harga sudah dipilih di keranjang, jadi totalnya tidak bergeser di sini. */
    const h = await notaGantung.bayar({ cabang, user: sesi.pengguna.id, total: String(total), isi: { ...kiriman, alur: alur?.kunci, id_kirim: idKirim, tagih: String(total), poin: poin ? String(poin) : undefined, rincian: { ...kiriman.rincian, ...rincian }, cara_bayar: campur ? 'tunai' : cara, bayar, diterima: String(diterima), jatuh_tempo: (adaNanti && tempo) || undefined, pelanggan_id: kiriman.pelanggan_id || (adaNanti ? orang : null) } });
    kunci.current = false; aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.kode === 'harga_berubah' ? `${h.galat.pesan} Tutup dulu, terus tekan Bayar lagi.` : Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    aturNota({ t: h.data, diterima });
    onTerjual();
  }
  /* Tanpa nomor meja, yang dipanggil nomor notanya. */
  const diantar = !alur?.diambil && /\d/.test(nota?.t.rincian.meja ?? '');
  if (nota) return (
    <Panel buka={buka} onBuka={(b) => { onBuka(b); if (!b) onSelesai(); }} judul={Number(nota.t.utang) ? 'Udah dicatat' : 'Lunas!'} ket={Number(nota.t.utang) ? `${nota.t.pelanggan} masih punya sisa ${rupiah(Number(nota.t.utang))}.` : Number(nota.t.kembalian) ? `Kembaliannya ${rupiah(Number(nota.t.kembalian))}` : 'Uangnya pas.'}>
      {alur?.lunas && <p className="animate-lompat rounded-[1.75rem] bg-terang p-6 text-center">{diantar ? 'Diantar ke meja' : 'Nomor antreannya'}<b className="block text-6xl leading-tight font-extrabold tracking-[-0.055em] tabular-nums">{diantar ? nota.t.rincian.meja : nota.t.nomor}</b>{diantar ? `Nota ${nota.t.nomor}` : 'Dipanggil kalau udah jadi.'}</p>}
      {daftarWadah(bisnis).length > 0 && pelanggan.length > 0 && boleh('pelanggan') && (wadah === 'isi'
        ? <section className="rounded-3xl bg-biru p-5"><h3 className="pb-3 text-lg font-extrabold">Wadahnya gimana?</h3><FormWadah pelanggan={pelanggan} awal={{ pelanggan_id: nota.t.pelanggan_id, tukar: Math.min(Math.trunc((nota.t.baris).reduce((a, b) => a + keRibu(b.jumlah), 0) / 1000), 99) }} onBeres={(p) => { aturWadah(p.wadah?.length ? `${p.nama} sekarang bawa ${tulisWadah(p)}` : `${p.nama} nggak bawa wadah`); onTerjual(); }} /></section>
        : wadah === 'tanya' ? <Button variant="secondary" onClick={() => aturWadah('isi')}>Catat {daftarWadah(bisnis).map((w) => w.nama.toLowerCase()).join(' atau ')} yang dibawa</Button> : <p role="status" className="rounded-2xl bg-mint px-5 py-4 font-bold">{wadah}</p>)}
      <StrukNota t={nota.t} tunai={nota.diterima} kembalian={Number(nota.t.kembalian)} />
      <Button size="lg" onClick={() => { onBuka(false); onSelesai(); }}>Pembeli berikutnya</Button>
    </Panel>
  );
  /* Harga pelanggan ikut kelompoknya, jadi yang belum dipilih di keranjang cuma boleh yang tanpa kelompok. */
  const bisaDipilih = pelanggan.filter((p) => !p.kelompok || p.id === kiriman.pelanggan_id);
  const pilihOrang = pelanggan.length ? <IsianPilih label="Siapa yang bayar nanti?" value={orang} disabled={!!kiriman.pelanggan_id} onChange={(e) => aturOrang(e.target.value)} bantu={bisaDipilih.length < pelanggan.length && !kiriman.pelanggan_id ? 'Pelanggan yang punya harga khusus dipilih dari keranjang.' : undefined}><option value="" disabled>Pilih pelanggan</option>{bisaDipilih.map((p) => <option key={p.id} value={p.id}>{p.nama}{Number(p.belum_bayar) ? `, masih ${rupiah(Number(p.belum_bayar))}` : ''}</option>)}</IsianPilih>
    : <p className="rounded-2xl bg-krem px-5 py-4">Belum ada pelanggan yang dicatat. <Link href="/pelanggan" className="font-bold underline underline-offset-4">Tambah pelanggan</Link></p>;
  const opsi: { nilai: Cara; teks: string }[] = [...CARA, ...(bisaNanti ? [{ nilai: 'nanti' as const, teks: 'Bayar nanti' }] : []), { nilai: 'campur', teks: 'Dua cara' }];
  return (
    <Panel buka={buka} onBuka={onBuka} judul="Bayar">
      <div className="rounded-3xl bg-mint px-6 py-5">Total<b className="block text-[2.75rem] leading-tight font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(total)}</b><DaftarTambahan className="pt-2" isi={susunan} /></div>
      {bisaPoin > 0 && <Button type="button" variant="ghost" aria-pressed={pakaiPoin} className="h-auto min-h-14 justify-between gap-4 bg-abu px-5 py-3 text-left whitespace-normal aria-pressed:bg-mint" onClick={() => { aturPakaiPoin(!pakaiPoin); aturUang(''); aturSebagian(''); }}><span>{pakaiPoin ? 'Poinnya dipakai' : `Pakai poin ${pemilikPoin!.nama}`}<span className="block text-base font-normal">Punya {tulisPoin(sisaPoin(pemilikPoin!))}</span></span><b className="tabular-nums">-{rupiah(bisaPoin * nilaiPoin)}</b></Button>}
      <div ref={form} className="grid gap-4 empty:hidden">{kolom.map((m) => <KolomFitur key={m.kunci} wajib={!!alur?.wajib?.[m.kunci]} m={m} awal={m.kunci === 'meja' ? meja ?? undefined : undefined} />)}</div>
      <Pilihan nama="cara" label="Bayar pakai apa?" opsi={opsi} nilai={cara} onUbah={(c) => { aturCara(c); aturGalat(null); aturUang(''); }} className={petakPilihan(opsi.length)} kelasOpsi="max-sm:px-1" />
      {campur && <div className="grid animate-samping gap-4"><Isian label="Tunainya berapa?" inputMode="numeric" placeholder="Rp0" value={sebagian ? rupiah(Number(sebagian)) : ''} onChange={(e) => aturSebagian(angkaSaja(e.target.value).slice(0, 11))} salah={sebagian && lain <= 0 ? 'Harus kurang dari totalnya.' : undefined} /><Pilihan nama="sisanya" label={`Sisanya ${lain > 0 && tunai > 0 ? rupiah(lain) : ''} pakai`} opsi={[CARA[1], CARA[2], ...(bisaNanti ? [{ nilai: 'nanti' as const, teks: 'Bayar nanti' }] : [])]} nilai={sisanya} onUbah={(c) => aturSisanya(c as CaraBayar)} className={bisaNanti ? 'grid-cols-3' : 'grid-cols-2'} kelasOpsi="px-1" /></div>}
      {tunai > 0 && (!campur || lain > 0) && (
        <div className="grid gap-3">
          <Isian label="Uang tunai yang diterima" inputMode="numeric" value={uang ? rupiah(Number(uang)) : ''} onChange={(e) => aturUang(angkaSaja(e.target.value).slice(0, 11))} placeholder={campur ? rupiah(tunai) : 'Rp0'} />
          {!campur && <div className="grid grid-cols-2 gap-2">{pecahan(tunai).map((p) => <Button key={p} type="button" variant="ghost" className="bg-abu data-pas:bg-mint" data-pas={diterima === p ? '' : undefined} onClick={() => aturUang(String(p))}>{p === tunai ? 'Uang pas' : rupiah(p)}</Button>)}</div>}
          <p className="flex items-baseline justify-between pt-1" aria-live="polite"><span>{diterima < tunai && uang ? 'Masih kurang' : 'Kembalian'}</span><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(uang ? Math.abs(diterima - tunai) : 0)}</b></p>
        </div>
      )}
      {adaNanti && pilihOrang}
      {adaNanti && pelanggan.length > 0 && <JanjiBayar nilai={tempo} onUbah={aturTempo} />}
      {((!campur && (cara === 'qris' || cara === 'transfer')) || (campur && sisanya !== 'nanti')) && <p className="rounded-2xl bg-krem px-5 py-4">Cek dulu uangnya udah masuk, baru tandai lunas. Pengecekan otomatis belum ada.</p>}
      <GalatUmum pesan={galat} />
      <Button size="lg" disabled={kurang || sibuk} onClick={kirim}>{sibuk ? 'Lagi dicatat' : cara === 'nanti' ? 'Catat bayar nanti' : cara === 'tunai' ? 'Terima uangnya' : 'Uangnya udah masuk'}</Button>
    </Panel>
  );
}
