'use client';
import { useState } from 'react';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { ARAH_BULAT, bacaPersen, barisBulat, barisTambahan, hargaKerja, hitungTambahan, jumlahTambahan, periksaBiaya, PILIHAN_BULAT, selisihBulat, tambahanForm, TANPA_ATURAN, tulisPersen } from '@bantu/data/biaya-nota';
import type { AturanNota, Kerjaan, Tambahan } from '@bantu/data/tipe';
import { angkaSaja, Formulir } from './alat';
import { layanan } from './layanan';
import { useRuang } from './ruang';

/** Rincian di bawah harga barangnya. Hilang sendiri kalau nggak ada tambahannya. */
export const DaftarTambahan = ({ isi, className }: { isi: [string, number][]; className?: string }) => isi.length > 0 && <dl className={cn('grid gap-1', className)}>{isi.map(([l, n]) => <div key={l} className="flex justify-between gap-4"><dt>{l}</dt><dd className="tabular-nums">{rupiah(n)}</dd></div>)}</dl>;

export type Tagihan = { ongkir: string; aturOngkir: (n: string) => void; pakaiOngkir: boolean; harga: number; tambahan: Tambahan[]; tagihan: number; kirim: { ongkir?: string } };
/** Yang bakal ditagih dari satu kerjaan. `harga` itu harga kesepakatannya, sebelum ongkir, layanan, dan pajak. */
export function useTagihan(modul: string, harga: number, awal?: Kerjaan, tanpaOngkir?: boolean): Tagihan {
  const { bisnis } = useRuang();
  const lama = jumlahTambahan(awal?.tambahan, 'ongkir');
  const [ongkir, aturOngkir] = useState(lama ? String(lama) : '');
  const pakaiOngkir = !tanpaOngkir && modul !== 'produksi' && (!!bisnis.biaya?.ongkir || lama > 0);
  const tambahan = tambahanForm(bisnis.biaya, modul, awal, harga, pakaiOngkir ? Number(ongkir || 0) : 0);
  return { ongkir, aturOngkir, pakaiOngkir, harga, tambahan, tagihan: harga + jumlahTambahan(tambahan), kirim: pakaiOngkir ? { ongkir } : {} };
}
export function BiayaKerja({ t, salah }: { t: Tagihan; salah?: string }) {
  const baris = barisTambahan(t.tambahan);
  return <>
    {t.pakaiOngkir && <Isian label="Ongkir" opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={Number(t.ongkir) ? rupiah(Number(t.ongkir)) : ''} onChange={(e) => t.aturOngkir(angkaSaja(e.target.value).slice(0, 9))} salah={salah} />}
    {baris.length > 0 && <div className="rounded-3xl bg-mint px-6 py-4"><DaftarTambahan isi={[['Harganya', t.harga], ...baris]} /><p className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-white pt-2">Yang ditagih<b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums" aria-live="polite">{rupiah(t.tagihan)}</b></p></div>}
  </>;
}
/** Total sesudah diskonnya diganti. Persen dan ongkirnya tetap yang udah tercatat. */
export const tagihanBaru = (k: Kerjaan, harga: number) => harga + jumlahTambahan(tambahanForm(undefined, k.modul, k, harga, jumlahTambahan(k.tambahan, 'ongkir')));
export { hargaKerja };

const BELANJA = 47_350, ANTAR = 10_000;
/** Berlaku buat nota berikutnya. Yang udah kecatat nggak ikut berubah. */
export function AturBiaya({ onBeres }: { onBeres: () => Promise<void> }) {
  const { bisnis } = useRuang();
  const lama = bisnis.biaya ?? TANPA_ATURAN;
  const [a, atur] = useState(lama);
  const [layan, aturLayan] = useState(lama.layanan ? tulisPersen(lama.layanan).slice(0, -1) : '');
  const [pajak, aturPajak] = useState(lama.pajak ? tulisPersen(lama.pajak).slice(0, -1) : '');
  const isi: AturanNota = { ...a, pajak_nama: a.pajak_nama.trim(), layanan: bacaPersen(layan, 20) ?? NaN, pajak: bacaPersen(pajak, 15) ?? NaN };
  const galat = periksaBiaya(isi);
  const tambahan = Object.keys(galat).length ? [] : hitungTambahan(BELANJA, isi, isi.ongkir ? ANTAR : 0);
  const pas = BELANJA + jumlahTambahan(tambahan), bulat = selisihBulat(pas, isi);
  return (
    <Formulir tombol="Simpan" onBeres={async () => { await onBeres(); kabari('Biaya di notanya disimpan'); }} kirim={async () => (Object.keys(galat).length ? { ok: false, galat: { kode: 'isian_salah', pesan: 'Cek lagi isiannya.', request_id: '', isian: galat } } : layanan.aturBiaya(bisnis.id, isi))}>
      {(salah) => <>
        <Isian label="Biaya layanan, persen" opsional inputMode="decimal" autoComplete="off" maxLength={5} placeholder="0" value={layan} onChange={(e) => aturLayan(e.target.value)} bantu="Paling banyak 20%. Ini masuk pendapatan usahamu." salah={salah.layanan} />
        <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2"><Isian label="Nama pajaknya" autoComplete="off" maxLength={30} value={a.pajak_nama} onChange={(e) => atur({ ...a, pajak_nama: e.target.value })} salah={salah.pajak_nama} /><Isian label="Pajak, persen" opsional inputMode="decimal" autoComplete="off" maxLength={5} placeholder="0" value={pajak} onChange={(e) => aturPajak(e.target.value)} salah={salah.pajak} /></div>
        <p className="rounded-2xl bg-krem px-5 py-4">Isi pajak cuma kalau usahamu memang wajib mungut. Uangnya titipan, jadi nggak dihitung sebagai hasil jualan.</p>
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Pakai ongkir</b><span className="text-base text-sekunder">Nominalnya diisi per nota.</span></span><Switch checked={a.ongkir} onCheckedChange={(ongkir) => atur({ ...a, ongkir })} /></label>
        <Pilihan nama="bulat" label="Bulatkan kalau bayar tunai" opsi={PILIHAN_BULAT} nilai={String(a.bulat) as '0'} onUbah={(n) => atur({ ...a, bulat: Number(n) as 0 })} className="grid-cols-2 sm:grid-cols-4" />
        {a.bulat > 0 && <Pilihan nama="arah" label="Dibulatkan ke mana?" opsi={ARAH_BULAT} nilai={a.terdekat ? 'dekat' : 'turun'} onUbah={(n) => atur({ ...a, terdekat: n === 'dekat' })} className="grid-cols-2" />}
        {(tambahan.length > 0 || bulat !== 0) && <div role="status" className="rounded-3xl bg-mint p-5"><p className="pb-2 font-bold">Contohnya</p><DaftarTambahan isi={[['Harga barang', BELANJA], ...barisTambahan([...tambahan, ...barisBulat(bulat)])]} /><p className="mt-2 flex justify-between gap-4 border-t-2 border-white pt-2"><b>Dibayar tunai</b><b className="tabular-nums">{rupiah(pas + bulat)}</b></p></div>}
      </>}
    </Formulir>
  );
}
