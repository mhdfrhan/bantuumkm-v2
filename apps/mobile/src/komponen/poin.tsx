import { useState } from 'react';
import { kataPoin, periksaPoin, persenHadiah, POIN_AWAL, poinDapat, sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { AturanPoin, Pelanggan } from '@bantu/data/tipe';
import { angkaSaja, formatPanjang, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Lipat } from './lipat';
import { Ambil, useAmbil, useRuang } from './ruang';

const LIHAT = 30;
export function PoinPelanggan({ p }: { p: Pelanggan }) {
  const { bisnis } = useRuang();
  const n = sisaPoin(p);
  const dari = useAmbil(`poin|${p.id}|${n}`, () => layanan.riwayatPoin(bisnis.id, p.id));
  return (
    <Kotak alas="krem" r={24} p={16} gap={8}><Judul s={18}>Poinnya</Judul><T x s={28}>{tulisPoin(n)}</T>
      <T>{n < 0 ? 'Poinnya telanjur dipakai, terus belanjaannya dibalikin. Kepotong sendiri dari poin berikutnya.' : n ? `Buat potong ${rupiah(n * (bisnis.poin ?? POIN_AWAL).nilai)}.${p.poin_sampai ? ` Berlaku sampai ${formatPanjang(p.poin_sampai)}.` : ''}` : 'Dapat sendiri tiap belanja di kasir pakai namanya.'}</T>
      <Ambil dari={dari}>{({ isi }) => isi.length > 0 && <Kotak alas="putih" r={24}><Lipat judul="Catatannya" ket={`${isi.length} kali`}>{isi.slice(0, LIHAT).map((x) => <Kotak key={x.id} baris antara gap={12}><Kotak isi><T>{kataPoin(x)}</T><T s={16} w="sekunder">{kapan(x.waktu)}</T></Kotak><B angka>{x.poin > 0 ? '+' : ''}{tulisPoin(x.poin)}</B></Kotak>)}</Lipat></Kotak>}</Ambil>
    </Kotak>
  );
}
/** Ditulis ulang pakai angka biasa, biar pemilik langsung lihat modalnya. */
const Contoh = ({ a }: { a: AturanPoin }) => {
  const persen = persenHadiah(a);
  return Object.keys(periksaPoin(a)).length ? null : <Kotak alas={persen > 10 ? 'krem' : 'mint'} r={24} p={16}><T>Belanja Rp100.000 dapat <B>{tulisPoin(poinDapat(100_000, a))}</B>, nilainya <B>{rupiah(poinDapat(100_000, a) * a.nilai)}</B>. {persen > 10 ? `Itu ${String(persen).replace('.', ',')}% dari belanja. Pastiin untungmu masih cukup.` : 'Itu modal yang kamu keluarin.'}</T></Kotak>;
};
export function AturPoin() {
  const { bisnis, muatUlang } = useRuang();
  const [a, atur] = useState(bisnis.poin ?? POIN_AWAL);
  const dipegang = useAmbil(`poin-dipegang|${JSON.stringify(bisnis.poin)}`, () => layanan.poinDipegang(bisnis.id));
  const ketik = (k: keyof AturanPoin) => ({ jenis: 'angka' as const, nilai: Number.isNaN(a[k]) ? '' : k === 'belanja' || k === 'nilai' ? rupiah(a[k]) : a[k].toLocaleString('id-ID'), onUbah: (t: string) => { const n = angkaSaja(t).slice(0, 8); atur({ ...a, [k]: n ? Number(n) : NaN }); } });
  return (
    <Kartu n={2} judul="Poin pelanggan"><T w="sekunder">Dihitung dari nota kasir yang udah lunas dan ada nama pelanggannya. Aturan baru cuma berlaku buat nota berikutnya.</T>
      <Ambil dari={dipegang}>{(x) => x.poin > 0 && <Kotak alas="abu" r={24} p={16}><T>Pelanggan masih megang <B>{tulisPoin(x.poin)}</B>, nilainya <B>{rupiah(Number(x.nilai))}</B>.</T></Kotak>}</Ambil>
      <Formulir tombol="Simpan aturan poin" kirim={() => layanan.aturPoin(bisnis.id, a)} onBeres={async () => { await muatUlang(); kabari('Aturan poinnya disimpan'); }}>{(salah) => <>
        <Isian label="Tiap belanja" {...ketik('belanja')} salah={salah.belanja} />
        <Isian label="Dapat berapa poin?" {...ketik('poin')} salah={salah.poin} />
        <Isian label="1 poin nilainya berapa?" {...ketik('nilai')} bantu="Buat potongan di kasir. Nggak bisa diturunin selama masih ada yang punya poin." salah={salah.nilai} />
        <Contoh a={a} />
        <Isian label="Paling sedikit dipakai berapa poin?" {...ketik('minimal')} salah={salah.minimal} />
        <Isian label="Hangus kalau nggak belanja berapa bulan?" {...ketik('bulan')} bantu="Isi 0 kalau nggak pernah hangus. Tiap belanja, waktunya mundur lagi." salah={salah.bulan} />
      </>}</Formulir>
    </Kartu>
  );
}
