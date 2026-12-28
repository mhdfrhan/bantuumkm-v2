import { useState } from 'react';
import { ARAH_BULAT, bacaPersen, barisBulat, barisTambahan, hargaKerja, hitungTambahan, jumlahTambahan, periksaBiaya, PILIHAN_BULAT, selisihBulat, tambahanForm, TANPA_ATURAN, tulisPersen } from '@bantu/data/biaya-nota';
import type { AturanNota, Kerjaan, Tambahan } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Pilihan, Saklar } from '@/ui/pilihan';
import { IsianUang } from './alat';
import { useRuang } from './ruang';

/** Rincian di bawah harga barangnya. Hilang sendiri kalau nggak ada tambahannya. */
export const DaftarTambahan = ({ isi }: { isi: [string, number][] }) => isi.length > 0 && <Kotak gap={4}>{isi.map(([l, n]) => <Kotak key={l} baris antara gap={12}><T style={{ flex: 1 }}>{l}</T><T angka>{rupiah(n)}</T></Kotak>)}</Kotak>;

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
    {t.pakaiOngkir && <IsianUang label="Ongkir" opsional nilai={t.ongkir} onUbah={t.aturOngkir} salah={salah} />}
    {baris.length > 0 && <Kotak alas="mint" r={24} px={20} py={14} gap={8}><DaftarTambahan isi={[['Harganya', t.harga], ...baris]} /><Kotak baris antara lipat gap={8}><B>Yang ditagih</B><T x s={24} angka accessibilityLiveRegion="polite">{rupiah(t.tagihan)}</T></Kotak></Kotak>}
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
        <Isian label="Biaya layanan, persen" opsional jenis="desimal" maks={5} contoh="0" nilai={layan} onUbah={aturLayan} bantu="Paling banyak 20%. Ini masuk pendapatan usahamu." salah={salah.layanan} />
        <Isian label="Nama pajaknya" maks={30} nilai={a.pajak_nama} onUbah={(pajak_nama) => atur({ ...a, pajak_nama })} salah={salah.pajak_nama} />
        <Isian label="Pajak, persen" opsional jenis="desimal" maks={5} contoh="0" nilai={pajak} onUbah={aturPajak} bantu="Isi cuma kalau usahamu memang wajib mungut. Uangnya titipan, jadi nggak dihitung sebagai hasil jualan." salah={salah.pajak} />
        <Saklar judul="Pakai ongkir" ket="Nominalnya diisi per nota." nyala={a.ongkir} onUbah={(ongkir) => atur({ ...a, ongkir })} />
        <Pilihan label="Bulatkan kalau bayar tunai" kolom={2} opsi={PILIHAN_BULAT} nilai={String(a.bulat) as '0'} onUbah={(n) => atur({ ...a, bulat: Number(n) as 0 })} />
        {a.bulat > 0 && <Pilihan label="Dibulatkan ke mana?" opsi={ARAH_BULAT} nilai={a.terdekat ? 'dekat' : 'turun'} onUbah={(n) => atur({ ...a, terdekat: n === 'dekat' })} />}
        {(tambahan.length > 0 || bulat !== 0) && <Kotak alas="mint" r={24} p={16} gap={8}><B>Contohnya</B><DaftarTambahan isi={[['Harga barang', BELANJA], ...barisTambahan([...tambahan, ...barisBulat(bulat)])]} /><Kotak baris antara gap={12}><B>Dibayar tunai</B><B angka>{rupiah(pas + bulat)}</B></Kotak></Kotak>}
      </>}
    </Formulir>
  );
}
