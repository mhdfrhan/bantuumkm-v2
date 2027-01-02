'use client';
import { useState } from 'react';
import { MinusIcon, PlusIcon, SlidersHorizontalIcon, TagIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { barisTambahan, hitungTambahan, jumlahTambahan } from '@bantu/data/biaya-nota';
import { type CaraHarga, diubahHarganya, hargaBerlaku, hitungNota, jumlahSenilai, nilaiAwal, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, kaliModal, kaliRupiah, keRibu, modalIsi } from '@bantu/data/hitung';
import { cariKhas, khas, PESANAN_APP } from '@bantu/data/khas';
import type { AturanNota as AturanBiaya, Barang, BarisNota, KirimJual, Pelanggan, Potongan, Tahanan, Tambahan } from '@bantu/data/tipe';
import { angkaSaja, desimal, kapan, TombolYakin } from './alat';
import { DaftarTambahan } from './biaya';
import { IsianPotongan, rapikanPotongan, Untung } from './potongan';
import { useRuang } from './ruang';

export type BarisKeranjang = { barang: Barang; satuan: string; jumlah: string; catatan?: string; diskon?: Potongan | null; harga?: string; alasan?: string; senilai?: string };
/** Yang berlaku untuk seluruh nota. `asal` adalah aplikasi pesan antar. */
export type AturanNota = { diskon: Potongan | null; pelanggan: string; asal: string; sales: string; /** Nomor dari aplikasi pesan antar. */ app?: string; /** Nomor meja atau "Bungkus". Teks kosong berarti sengaja tanpa meja. */ meja?: string; /** Angka polos. */ ongkir?: string };
export const NOTA_POLOS: AturanNota = { diskon: null, pelanggan: '', asal: '', sales: '' };
export type HitunganKeranjang = { baris: BarisNota[]; awal: number; /** Harga barangnya aja. */ total: number; /** Layanan, ongkir, dan pajak. Pembulatan baru dihitung waktu milih cara bayar. */ tambahan: Tambahan[]; tagihan: number; salah: string | null };

export const satuanBaris = (b: BarisKeranjang) => b.barang.satuan.find((s) => s.id === b.satuan)!;
export const jumlahSah = (n: string) => /^\d{1,6}([.,]\d{1,3})?$/.test(n) && keRibu(desimal(n)) > 0;
const barisSah = (b: BarisKeranjang) => !!Number(b.senilai) || jumlahSah(b.jumlah);
export const tambahSatu = (n: string, beda: number) => dariRibu(Math.max(keRibu(jumlahSah(n) ? desimal(n) : '0') + beda * 1000, 0)).replace('.', ',');
export const kirimBaris = (isi: BarisKeranjang[]) => isi.map((b) => ({ barang_id: b.barang.id, satuan_id: b.satuan, jumlah: b.senilai ? '0' : desimal(b.jumlah), catatan: b.catatan, diskon: rapikanPotongan(b.diskon), harga: b.harga || null, alasan: b.alasan, senilai: b.senilai || null }));
export const kirimNota = (isi: BarisKeranjang[], a: AturanNota): Pick<KirimJual, 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga' | 'ongkir'> => ({ isi: kirimBaris(isi), diskon: rapikanPotongan(a.diskon), pelanggan_id: a.pelanggan || null, asal_harga: a.asal || null, ...(Number(a.ongkir) > 0 && { ongkir: a.ongkir }) });
export const rincianNota = (a: AturanNota): Record<string, string> => ({ ...(a.app?.trim() && { [PESANAN_APP]: a.app.trim() }), ...(a.meja && { meja: a.meja }) });

/** Angka di layar. Rumusnya sama persis dengan yang dipakai saat menyimpan, dan saat dibayar tetap dihitung ulang. */
export function hitungKeranjang(isi: BarisKeranjang[], a: AturanNota, cara: { bertingkat: boolean; kelompok?: string | null; ramai?: CaraHarga['ramai']; biaya?: AturanBiaya }): HitunganKeranjang {
  const baris = isi.map((b): BarisNota => {
    const s = satuanBaris(b);
    const toko = hargaBerlaku(b.barang, s, b.senilai || !jumlahSah(b.jumlah) ? '0' : desimal(b.jumlah), { ...cara, asal: a.asal || null });
    const harga = b.harga && b.harga !== '0' ? b.harga : toko.harga;
    const jumlah = b.senilai ? jumlahSenilai(harga, b.senilai) : jumlahSah(b.jumlah) ? desimal(b.jumlah) : '0';
    const minimal = !b.senilai && b.barang.minimum && s.faktor === '1' && jumlah !== '0' && keRibu(jumlah) < keRibu(b.barang.minimum) ? b.barang.minimum : null;
    const modal = b.barang.modal && b.barang.modal !== '0' ? String(modalIsi(b.barang.modal, s.faktor)) : null;
    return { barang_id: b.barang.id, nama: b.barang.nama, jumlah, satuan: s.nama, faktor: s.faktor, harga, total: '0', kembali: '0', modal, ...(toko.jenis !== 'jual' && { jenis_harga: toko.jenis }), ...(harga !== toko.harga && { harga_awal: toko.harga }), ...(b.senilai && { senilai: b.senilai }), ...((minimal ?? (harga === toko.harga && toko.ditagih)) && { ditagih: minimal ?? toko.ditagih }), ...(rapikanPotongan(b.diskon) && { diskon: rapikanPotongan(b.diskon)! }) };
  });
  const awal = baris.reduce((t, b) => t + nilaiAwal(b), 0);
  const h = hitungNota(baris, rapikanPotongan(a.diskon));
  const tambahan = cara.biaya ? hitungTambahan('salah' in h ? awal : h.total, cara.biaya, Number(a.ongkir || 0)) : [];
  if ('salah' in h) return { baris: baris.map((b) => ({ ...b, total: String(nilaiAwal(b)) })), awal, total: awal, tambahan, tagihan: awal + jumlahTambahan(tambahan), salah: 'Diskonnya kelewat besar.' };
  return { baris: h.baris, awal, total: h.total, tambahan, tagihan: h.total + jumlahTambahan(tambahan), salah: isi.every(barisSah) ? (isi.some((b, i) => diubahHarganya(h.baris[i]!) && !b.alasan?.trim()) ? 'Tulis alasan harganya beda.' : null) : 'Ada jumlah yang belum benar.' };
}
const JENIS: Record<string, string> = { grosir: 'Harga grosir', kelompok: 'Harga langganan', aplikasi: 'Harga aplikasi', promo: 'Harga promo', ramai: 'Harga jam ramai' };
const caraHarga = (n: BarisNota) => (n.jenis_harga === 'gratis' ? `Bayar ${angkaBiasa(n.ditagih!)}, sisanya gratis` : `${JENIS[n.jenis_harga!]} ${rupiah(Number(n.harga))}`);

type Props = {
  isi: BarisKeranjang[]; hitung: HitunganKeranjang; aturan: AturanNota; /** Kosong untuk tambahan pesanan: diskonnya diatur di tagihannya. */ onAturan?: (a: AturanNota) => void; onUbah: (i: number, b: Partial<BarisKeranjang> | null) => void;
  pelanggan: Pelanggan[]; petugas: string[]; onBayar?: () => void; onSimpan?: () => void; teksSimpan?: string; kirim?: { teks: string; sibuk: boolean; onTekan: () => void }; utamaKirim?: boolean; sibuk?: boolean;
};
export function Keranjang({ isi, hitung, aturan, onAturan, onUbah, onBayar, onSimpan, teksSimpan = 'Simpan dulu', kirim, utamaKirim, pelanggan, petugas, sibuk }: Props) {
  const { aktif, bisnis } = useRuang();
  const [atur, aturAtur] = useState<number | null>(null);
  const [nota, aturNota] = useState(false);
  const minta = khas(bisnis.subkategori).catatan;
  const app = cariKhas(bisnis.subkategori, PESANAN_APP);
  if (!isi.length) return <div className="grid justify-items-center gap-3 py-10 text-center text-sekunder"><Gambar nama="dus" kecil className="h-24 w-auto opacity-80" /><p className="max-w-[24ch]">Masih kosong. Pilih barang dulu, ya.</p></div>;
  const { baris, awal, total, tambahan, tagihan, salah } = hitung;
  const lihatModal = isi.some((b) => b.barang.modal !== undefined);
  const untung = baris.some((b) => !b.modal) ? null : baris.reduce((a, b) => a + Number(b.total) - kaliModal(b.modal!, b.jumlah), 0);
  const catatan = (b: BarisKeranjang, i: number) => <input aria-label={`Catatan ${b.barang.nama}`} placeholder="Ada pesan khusus?" maxLength={80} value={b.catatan ?? ''} onChange={(e) => onUbah(i, { catatan: e.target.value })} className="h-11 w-full min-w-0 flex-1 rounded-xl bg-abu px-3.5 placeholder:text-sekunder" />;
  const tanda = [aturan.diskon && rapikanPotongan(aturan.diskon) && 'diskon nota', aturan.pelanggan && pelanggan.find((p) => p.id === aturan.pelanggan)?.nama, aturan.asal && bisnis.kelompok_harga?.find((k) => k.id === aturan.asal)?.nama, aturan.sales && `sales ${aturan.sales}`, Number(aturan.ongkir) > 0 && 'ongkir'].filter(Boolean).join(', ');
  return (
    <>
      <ul className="grid max-h-[46dvh] grid-cols-[minmax(0,1fr)] content-start gap-1 overflow-x-hidden overflow-y-auto overscroll-contain xl:max-h-none xl:min-h-0 xl:shrink!">
        {isi.map((b, i) => {
          const n = baris[i]!;
          const beda = Number(n.total) - nilaiAwal(n);
          const ket = [n.jenis_harga && !b.harga && caraHarga(n), b.senilai && `Dapat ${angkaBiasa(n.jumlah)} ${n.satuan}`, n.ditagih && n.jenis_harga !== 'gratis' && `Ditagih minimal ${angkaBiasa(n.ditagih)} ${n.satuan}`, beda < 0 && `Hemat ${rupiah(-beda)}`, tambahanBaris(n) > 0 && `Tambahan harga ${rupiah(tambahanBaris(n))}`].filter(Boolean).join(', ');
          return (
            <li key={b.barang.id + b.satuan} className="grid animate-samping grid-cols-[minmax(0,1fr)] gap-2 border-b-2 border-abu py-3 last:border-0">
              <button type="button" onClick={() => aturAtur(i)} aria-label={`Atur harga ${b.barang.nama}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl text-left transition-[scale] duration-100 active:scale-98"><span className="min-w-0"><b className="leading-snug">{b.barang.nama}</b><SlidersHorizontalIcon className="ml-2 inline size-4 text-sekunder" aria-hidden />{ket && <span className="block text-base text-sekunder">{ket}</span>}</span><b className="whitespace-nowrap tabular-nums">{rupiah(Number(n.total))}</b></button>
              <div className="flex items-center gap-2">
                <Button type="button" size="icon" variant="ghost" className="bg-abu" aria-label={`Kurangi ${b.barang.nama}`} onClick={() => { const x = b.senilai ? '0' : tambahSatu(b.jumlah, -1); onUbah(i, x === '0' ? null : { jumlah: x }); }}>{b.jumlah === '1' || b.senilai ? <Trash2Icon /> : <MinusIcon />}</Button>
                <input aria-label={`Jumlah ${b.barang.nama}`} inputMode="decimal" value={b.senilai ? n.jumlah.replace('.', ',') : b.jumlah} aria-invalid={!barisSah(b) || undefined} onFocus={(e) => e.target.select()} onChange={(e) => onUbah(i, { jumlah: e.target.value, senilai: undefined })} className="h-11 w-16 rounded-xl bg-abu text-center font-bold tabular-nums aria-invalid:bg-peach" />
                <Button type="button" size="icon" variant="ghost" className="bg-abu" aria-label={`Tambah ${b.barang.nama}`} onClick={() => onUbah(i, { jumlah: tambahSatu(b.senilai ? n.jumlah : b.jumlah, 1), senilai: undefined })}><PlusIcon /></Button>
                {b.barang.satuan.length > 1 ? <select aria-label={`Satuan ${b.barang.nama}`} value={b.satuan} onChange={(e) => onUbah(i, { satuan: e.target.value, harga: undefined, alasan: undefined, senilai: undefined, diskon: null })} className="h-11 min-w-0 flex-1 rounded-xl bg-abu px-3 font-bold">{b.barang.satuan.map((s) => <option key={s.id} value={s.id} disabled={isi.some((x, y) => y !== i && x.barang.id === b.barang.id && x.satuan === s.id)}>{s.nama}</option>)}</select> : !kirim && <span className="truncate text-sekunder">{satuanBaris(b).nama}</span>}
                {kirim && b.barang.satuan.length < 2 && catatan(b, i)}
              </div>
              {kirim && <>{b.barang.satuan.length > 1 && catatan(b, i)}
                {minta.length > 0 && <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">{minta.map((m) => { const ada = (b.catatan ?? '').split(', ').includes(m); return <button key={m} type="button" aria-pressed={ada} onClick={() => onUbah(i, { catatan: ada ? (b.catatan ?? '').split(', ').filter((x) => x !== m).join(', ') : [b.catatan, m].filter(Boolean).join(', ').slice(0, 80) })} className="min-h-11 shrink-0 rounded-xl bg-abu px-3 text-base font-bold transition-[scale,background-color] active:scale-95 aria-pressed:bg-mint">{m}</button>; })}</div>}</>}
              {aktif('timbang') && satuanBaris(b).nama === 'kg' && <div className="flex gap-2">{[['0,25', 'Seperempat'], ['0,5', 'Setengah'], ['1', 'Sekilo']].map(([x, t]) => <button key={x} type="button" aria-pressed={!b.senilai && b.jumlah === x} onClick={() => onUbah(i, { jumlah: x, senilai: undefined })} className="min-h-11 flex-1 rounded-xl bg-abu px-2 text-base font-bold transition-[scale] duration-100 active:scale-95 aria-pressed:bg-mint">{t}</button>)}</div>}
            </li>
          );
        })}
        {app && kirim && onAturan && <li className="px-1 pt-2 pb-1"><Isian label={app.label} opsional autoComplete="off" maxLength={40} placeholder={app.contoh} value={aturan.app ?? ''} onChange={(e) => onAturan({ ...aturan, app: e.target.value })} /></li>}
      </ul>
      <div className="mt-2 grid grid-cols-[1fr_auto] gap-2 empty:hidden">
        {onAturan && <button type="button" onClick={() => aturNota(true)} className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl bg-abu px-3.5 text-left text-base font-bold transition-[scale] active:scale-97"><TagIcon className="size-4 shrink-0" aria-hidden /><span className="truncate">{tanda ? tanda[0]!.toUpperCase() + tanda.slice(1) : 'Diskon dan pembeli'}</span></button>}
        {onSimpan && <button type="button" onClick={onSimpan} disabled={!!salah || sibuk} className="min-h-11 rounded-xl bg-abu px-3.5 text-base font-bold transition-[scale] active:scale-97 disabled:opacity-50">{teksSimpan}</button>}
      </div>
      <DaftarTambahan className="mt-3" isi={tambahan.length ? [['Barangnya', total], ...barisTambahan(tambahan)] : []} />
      <div className="mt-3 flex items-baseline justify-between"><span className="text-lg">Total{!tambahan.length && total < awal && <s className="block text-base text-sekunder tabular-nums">{rupiah(awal)}</s>}</span><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums" aria-live="polite">{rupiah(tagihan)}</b></div>
      {lihatModal && <p className="mt-2 flex items-baseline justify-between rounded-2xl bg-mint px-4 py-2.5 text-base"><span>Untung kotor</span><b className={cn('tabular-nums', untung !== null && untung < 0 && 'text-bahaya')}>{untung === null ? 'Modal belum lengkap' : rupiah(untung)}</b></p>}
      <div className={cn('mt-3 grid gap-2', utamaKirim && onBayar && 'grid-cols-2 [&>*]:px-3')}>
        {onBayar && <Button size="lg" variant={utamaKirim ? 'secondary' : 'default'} disabled={!!salah || sibuk || kirim?.sibuk} onClick={onBayar}>{utamaKirim ? 'Bayar sekarang' : 'Bayar'}</Button>}
        {kirim && <Button size="lg" variant={utamaKirim ? 'default' : 'secondary'} disabled={!!salah || kirim.sibuk} onClick={kirim.onTekan}>{kirim.sibuk ? 'Lagi dikirim' : kirim.teks}</Button>}
      </div>
      {salah && <p role="status" className="pt-2 text-center text-base text-bahaya">{salah}</p>}
      <Panel buka={atur !== null && !!isi[atur]} onBuka={() => aturAtur(null)} tengah judul={atur === null ? '' : isi[atur]?.barang.nama ?? ''} ket="Diskon, harga tawar, atau beli seharga berapa.">
        {atur !== null && isi[atur] && <AturBarang key={atur} b={isi[atur]} n={baris[atur]!} onUbah={(x) => onUbah(atur, x)} onTutup={() => aturAtur(null)} />}
      </Panel>
      <Panel buka={nota} onBuka={aturNota} judul="Diskon dan pembeli"><AturNota isi={baris} aturan={aturan} onUbah={onAturan ?? (() => {})} pelanggan={pelanggan} petugas={petugas} onTutup={() => aturNota(false)} pesanan={!!kirim} /></Panel>
    </>
  );
}

const TAKARAN = /^(kg|kilo|gram|gr|g|ons|liter|ltr|l|ml|meter|m)$/i;
/** Buah dan sayur ditimbang bareng wadahnya, yang ditagih cuma isinya. */
function Wadah({ jumlah, onUbah }: { jumlah: string; onUbah: (jumlah: string) => void }) {
  const [kotor, aturKotor] = useState('');
  const [wadah, aturWadah] = useState('');
  const hitung = (k: string, w: string) => { aturKotor(k); aturWadah(w); if (jumlahSah(k) && keRibu(desimal(k)) > Number(w || 0)) onUbah(dariRibu(keRibu(desimal(k)) - Number(w || 0)).replace('.', ',')); };
  const lebih = jumlahSah(kotor) && keRibu(desimal(kotor)) <= Number(wadah || 0);
  return <fieldset className="min-w-0"><legend className="pb-2.5 font-bold">Ditimbang pakai wadah? <span className="font-medium text-sekunder">(boleh kosong)</span></legend>
    <div className="grid grid-cols-2 gap-3"><Isian label="Hasil timbangan (kg)" inputMode="decimal" autoComplete="off" placeholder="0,85" value={kotor} onChange={(e) => hitung(e.target.value.slice(0, 7), wadah)} /><Isian label="Berat wadah (gram)" inputMode="numeric" autoComplete="off" placeholder="50" value={wadah} onChange={(e) => hitung(kotor, angkaSaja(e.target.value).slice(0, 5))} salah={lebih ? 'Wadahnya lebih berat dari isinya.' : undefined} /></div>
    {kotor && !lebih && <p className="pt-2">Yang ditagih {angkaBiasa(jumlah)} kg.</p>}</fieldset>;
}
type UbahHarga = Pick<BarisKeranjang, 'jumlah'> | Pick<BarisKeranjang, 'diskon' | 'harga' | 'alasan' | 'senilai'>;
export function AturBarang({ b, n, onUbah, onTutup, tanpaSenilai }: { b: BarisKeranjang; n: BarisNota; onUbah: (x: UbahHarga) => void; onTutup: () => void; tanpaSenilai?: boolean }) {
  const { khusus, aktif } = useRuang();
  const s = satuanBaris(b);
  const toko = n.harga_awal ?? n.harga;
  const kotor = n.senilai ? Number(n.senilai) : kaliRupiah(n.harga, n.ditagih ?? n.jumlah);
  const satuan = n.jumlah === '0' ? 0 : Math.round(Number(n.total) * 1000 / keRibu(n.jumlah));
  return (
    <div className="grid gap-6">
      <p className="rounded-3xl bg-abu px-5 py-4">Harga toko<b className="block text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(Number(toko))} <span className="text-base font-medium text-sekunder">per {s.nama}</span></b></p>
      {!tanpaSenilai && TAKARAN.test(s.nama) && <Isian label="Pembeli mau beli seharga" opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={b.senilai ? rupiah(Number(b.senilai)) : ''} onChange={(e) => onUbah({ senilai: angkaSaja(e.target.value).slice(0, 9) || undefined })} bantu={b.senilai ? `Timbang ${angkaBiasa(n.jumlah)} ${s.nama}.` : `Misalnya Rp10.000. Jumlahnya kami hitung.`} />}
      {!tanpaSenilai && aktif('timbang') && s.nama === 'kg' && <Wadah jumlah={n.jumlah} onUbah={(jumlah) => onUbah({ jumlah, senilai: undefined })} />}
      <IsianPotongan label="Diskon barang ini" dari={kotor} nilai={b.diskon ?? null} onUbah={(d) => onUbah({ diskon: d })} />
      {khusus('harga') && <Isian label="Ganti harga" opsional inputMode="numeric" autoComplete="off" placeholder={rupiah(Number(toko))} value={b.harga ? rupiah(Number(b.harga)) : ''} onChange={(e) => onUbah({ harga: angkaSaja(e.target.value).slice(0, 11) || undefined })} bantu={n.harga_awal ? (Number(n.harga) < Number(n.harga_awal) ? `Dicatat sebagai diskon ${rupiah(Number(n.harga_awal) - Number(n.harga))} per ${s.nama}.` : `Dicatat sebagai tambahan harga ${rupiah(Number(n.harga) - Number(n.harga_awal))} per ${s.nama}.`) : `Harga hasil tawar per ${s.nama}.`} />}
      {n.harga_awal && <Isian label="Kenapa harganya beda?" maxLength={160} autoComplete="off" placeholder="Misalnya: langganan lama" value={b.alasan ?? ''} onChange={(e) => onUbah({ alasan: e.target.value })} salah={b.alasan?.trim() ? undefined : 'Wajib diisi, biar gampang dicek.'} />}
      {b.barang.modal !== undefined && n.jumlah !== '0' && <Untung harga={satuan} modal={n.modal ? Number(n.modal) : null} label={`Untung per ${s.nama}`} />}
      <Button type="button" size="lg" onClick={onTutup}>Pakai, jadi {rupiah(Number(n.total))}</Button>
    </div>
  );
}
function AturNota({ isi, aturan, onUbah, pelanggan, petugas, onTutup, pesanan }: { isi: BarisNota[]; aturan: AturanNota; onUbah: (a: AturanNota) => void; pelanggan: Pelanggan[]; petugas: string[]; onTutup: () => void; pesanan: boolean }) {
  const { bisnis } = useRuang();
  const asal = bisnis.kelompok_harga?.filter((k) => k.asal) ?? [];
  const sebelum = isi.reduce((a, b) => a + Number(b.total) + Number(b.potong_nota ?? 0), 0);
  const kelompok = (p: Pelanggan) => bisnis.kelompok_harga?.find((k) => k.id === p.kelompok)?.nama;
  return (
    <div className="grid gap-6">
      <IsianPotongan label="Diskon semuanya" dari={sebelum} nilai={aturan.diskon} onUbah={(diskon) => onUbah({ ...aturan, diskon })} />
      {pelanggan.length > 0 && !pesanan && <IsianPilih label="Siapa yang beli?" opsional value={aturan.pelanggan} onChange={(e) => onUbah({ ...aturan, pelanggan: e.target.value })}><option value="">Pembeli umum</option>{pelanggan.map((p) => <option key={p.id} value={p.id}>{p.nama}{kelompok(p) ? `, ${kelompok(p)}` : ''}</option>)}</IsianPilih>}
      {asal.length > 0 && <IsianPilih label="Pesannya dari mana?" value={aturan.asal} onChange={(e) => onUbah({ ...aturan, asal: e.target.value })} bantu="Harga aplikasi selalu dipakai, bukan yang termurah."><option value="">Langsung di sini</option>{asal.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</IsianPilih>}
      {(bisnis.biaya?.ongkir || Number(aturan.ongkir) > 0) && <Isian label="Ongkir" opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={Number(aturan.ongkir) ? rupiah(Number(aturan.ongkir)) : ''} onChange={(e) => onUbah({ ...aturan, ongkir: angkaSaja(e.target.value).slice(0, 9) })} />}
      {petugas.length > 0 && !pesanan && <IsianPilih label="Dibawa sales siapa?" opsional value={aturan.sales} onChange={(e) => onUbah({ ...aturan, sales: e.target.value })} bantu="Selisih di atas harga toko dihitung buat sales ini, sesuai aturan di Pengaturan."><option value="">Bukan dari sales</option>{petugas.map((n) => <option key={n}>{n}</option>)}</IsianPilih>}
      <Button type="button" size="lg" onClick={onTutup}>Pakai</Button>
    </div>
  );
}

/** Keranjang yang disimpan dulu, termasuk yang menunggu persetujuan. */
export function DaftarTahanan({ isi, onBuka, onHapus }: { isi: Tahanan[]; onBuka: (t: Tahanan) => void; onHapus: (t: Tahanan) => Promise<void> }) {
  const NADA = { menunggu: ['biasa', 'Nunggu disetujui'], disetujui: ['aman', 'Disetujui'], ditolak: ['penting', 'Ditolak'] } as const;
  if (!isi.length) return <p className="text-lg">Belum ada yang disimpan.</p>;
  return <Daftar>{isi.map((t, n) => (
    <Baris key={t.id} n={n} judul={t.nama} ket={<>{t.ringkas}<br />{kapan(t.waktu)}, {t.oleh}{t.izin?.catatan ? `. ${t.izin.penyetuju}: ${t.izin.catatan}` : ''}</>} kanan={<><b className="tabular-nums">{rupiah(Number(t.total))}</b>{t.izin && <Lencana nada={NADA[t.izin.status][0]}>{NADA[t.izin.status][1]}</Lencana>}</>}
      bawah={<div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => onBuka(t)}>{t.izin?.status === 'disetujui' ? 'Buka dan bayar' : 'Buka lagi'}</Button><TombolYakin teks="Hapus" yakin="Yakin? Tekan lagi" onYakin={() => onHapus(t)} /></div>} />
  ))}</Daftar>;
}
/** Barang yang sudah dihapus dari daftar dilewati dan dikabari, bukan diam-diam hilang. */
export function bukaTahanan(t: Tahanan, barang: Barang[]): { isi: BarisKeranjang[]; aturan: AturanNota } {
  const isi = t.isi.flatMap((x): BarisKeranjang[] => { const b = barang.find((y) => y.id === x.barang_id && !y.arsip); return b?.satuan.some((s) => s.id === x.satuan_id) ? [{ barang: b, satuan: x.satuan_id, jumlah: x.senilai ? '1' : x.jumlah.replace('.', ','), catatan: x.catatan, diskon: x.diskon, harga: x.harga ?? undefined, alasan: x.alasan, senilai: x.senilai ?? undefined }] : []; });
  if (isi.length < t.isi.length) ingatkan('Ada barang yang udah nggak dijual, jadi dilewati');
  return { isi, aturan: { diskon: t.diskon, pelanggan: t.pelanggan_id ?? '', asal: t.asal_harga ?? '', sales: '', app: t.rincian[PESANAN_APP], meja: t.rincian.meja, ongkir: t.ongkir } };
}
