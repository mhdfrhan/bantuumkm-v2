import { useState } from 'react';
import { View } from 'react-native';
import { DeleteIcon } from 'lucide-react-native';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import type { Barang } from '@bantu/data/tipe';
import { desimal } from '@/lib/format';
import { bolehPecah, hitungKeranjang, jumlahSah, NOTA_POLOS, type AturanNota, type BarisKeranjang } from '@/lib/keranjang';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { getar } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { useRuang } from './ruang';

/** Tombol angka besar untuk satu tangan. `koma` null berarti tidak boleh pecahan. */
export function PapanAngka({ onTekan, onHapus, kiri }: { onTekan: (n: string) => void; onHapus: () => void; kiri: string | null }) {
  const { tinggi } = useLayar();
  const t = tinggi < 780 ? 46 : 56;
  const tuts = (n: string) => <View key={n} style={{ width: '33.33%', padding: 4 }}><Tekan skala={0.93} label={n === ',' ? 'Koma' : n} onTekan={() => { getar(); onTekan(n); }} style={{ height: t, borderRadius: 18, backgroundColor: W.abu, alignItems: 'center', justifyContent: 'center' }}><T x s={24}>{n}</T></Tekan></View>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(tuts)}
      {kiri ? tuts(kiri) : <View style={{ width: '33.33%' }} />}
      {tuts('0')}
      <View style={{ width: '33.33%', padding: 4 }}><Tekan skala={0.93} label="Hapus satu angka" onTekan={() => { getar(); onHapus(); }} style={{ height: t, borderRadius: 18, backgroundColor: W.krem, alignItems: 'center', justifyContent: 'center' }}><DeleteIcon size={24} color={W.teks} /></Tekan></View>
    </View>
  );
}

type Mode = { nilai: string; teks: string };
const GRAM = 'gram';
const UANG = 'uang';
export type HasilJumlah = Pick<BarisKeranjang, 'satuan' | 'jumlah' | 'senilai'>;
/**
 * Menimbang atau mengetik jumlah. Barang kiloan bisa diketik dalam gram, dalam kilo, atau seharga uangnya.
 * `awal` diisi kalau mengubah barang yang sudah ada di keranjang.
 */
export function PanelJumlah({ barang, awal, aturan = NOTA_POLOS, kelompok, dipakai = [], onBuka, onSimpan }: { barang: Barang | null; awal?: BarisKeranjang; aturan?: AturanNota; kelompok?: string | null; /** Satuan lain dari barang ini yang sudah ada di keranjang. */ dipakai?: string[]; onBuka: (b: boolean) => void; onSimpan: (h: HasilJumlah) => void }) {
  const [tampil, aturTampil] = useState<Barang | null>(barang);
  if (barang && barang !== tampil) aturTampil(barang);
  const b = barang ?? tampil;
  return <>{b && <Isi key={`${b.id}${awal?.satuan}`} buka={!!barang} barang={b} {...{ awal, aturan, kelompok, dipakai, onBuka, onSimpan }} />}</>;
}
function Isi({ buka, barang, awal, aturan, kelompok, dipakai, onBuka, onSimpan }: { buka: boolean; barang: Barang; awal?: BarisKeranjang; aturan: AturanNota; kelompok?: string | null; dipakai: string[]; onBuka: (b: boolean) => void; onSimpan: (h: HasilJumlah) => void }) {
  const { aktif } = useRuang();
  const { pendek } = useLayar();
  const satuan = barang.satuan.filter((s) => !dipakai.includes(s.id));
  const kilo = satuan.find((s) => /^(kg|kilo)$/i.test(s.nama));
  const mode: Mode[] = [...(kilo ? [{ nilai: GRAM, teks: 'Gram' }] : []), ...satuan.map((s) => ({ nilai: s.id, teks: s.nama[0]!.toUpperCase() + s.nama.slice(1) })), ...(satuan.some((s) => bolehPecah(s.nama)) ? [{ nilai: UANG, teks: 'Seharga' }] : [])];
  const [kini, aturKini] = useState(awal?.senilai ? UANG : awal?.satuan ?? (kilo && aktif('timbang') ? GRAM : satuan[0]!.id));
  const [ketik, aturKetik] = useState(awal ? awal.senilai ?? awal.jumlah : '');
  /* Ketikan pertama menimpa angka lama, supaya tidak perlu dihapus dulu. */
  const [baru, aturBaru] = useState(true);
  const s = kini === GRAM ? kilo! : kini === UANG ? (awal && satuan.some((x) => x.id === awal.satuan && bolehPecah(x.nama)) ? satuan.find((x) => x.id === awal.satuan)! : satuan.find((x) => bolehPecah(x.nama))!) : satuan.find((x) => x.id === kini)!;
  const jumlah = kini === GRAM ? (ketik ? dariRibu(Number(ketik)).replace('.', ',') : '') : kini === UANG ? '1' : ketik;
  const senilai = kini === UANG ? ketik || undefined : undefined;
  const baris: BarisKeranjang = { barang, ...(awal?.satuan === s.id && { diskon: awal.diskon, harga: awal.harga, alasan: awal.alasan }), satuan: s.id, jumlah, senilai };
  const sah = kini === UANG ? Number(ketik) > 0 : jumlahSah(jumlah);
  const h = hitungKeranjang([baris], { ...aturan, diskon: null }, { bertingkat: aktif('harga_bertingkat'), kelompok }).baris[0]!;
  const pecah = kini !== GRAM && kini !== UANG && bolehPecah(s.nama);
  const total = sah ? Number(h.total) : 0;
  const tekan = (n: string) => {
    const lama = baru ? '' : ketik;
    aturBaru(false);
    if (n === ',') { if (!lama.includes(',')) aturKetik(`${lama || '0'},`); return; }
    const isi = `${lama === '0' ? '' : lama}${n}`;
    const [bulat = '', koma = ''] = isi.split(',');
    if (bulat.length > (kini === UANG ? 9 : 6) || koma.length > 3) return;
    aturKetik(isi);
  };
  const cepat: [string, string][] = kini === GRAM ? [['250', 'Seperempat'], ['500', 'Setengah'], ['1000', 'Sekilo']] : kini === UANG ? [['5000', 'Rp5.000'], ['10000', 'Rp10.000'], ['20000', 'Rp20.000']] : pecah ? [['0,5', 'Setengah'], ['1', '1'], ['2', '2']] : [['1', '1'], ['5', '5'], ['10', '10']];
  const rumus = kini === GRAM && sah ? `${angkaBiasa(ketik)} g x ${rupiah(Number(h.harga))}/kg` : kini === UANG && sah ? `Dapat ${angkaBiasa(h.jumlah)} ${s.nama}, ${rupiah(Number(h.harga))}/${s.nama}` : `${rupiah(Number(h.harga))} per ${s.nama}`;
  const stok = barang.stok !== null && sah && keRibu(desimal(h.jumlah)) * Number(s.faktor) > keRibu(barang.stok);
  return (
    <Panel buka={buka} onBuka={onBuka} judul={barang.nama} kaki={<Tombol u="besar" mati={!sah} teks={`${awal ? 'Pakai' : 'Masukin'}${sah ? `, ${rupiah(total)}` : ''}`} onTekan={() => { getar('beres'); onSimpan({ satuan: s.id, jumlah, senilai }); }} />}>
      <View style={{ gap: pendek ? 10 : 14 }}>
        {mode.length > 1 && <Keping label="Ketik dalam" opsi={mode} nilai={kini} alas="abu" nyala="hijau" onUbah={(m) => { aturKini(m); aturKetik(''); aturBaru(true); }} />}
        <Kotak alas="mint" r={24} px={20} py={pendek ? 8 : 14}>
          <Kotak baris gap={8} style={{ alignItems: 'baseline' }}><T x s={pendek ? 32 : 46} angka w={ketik ? 'teks' : 'sekunder'} accessibilityLiveRegion="polite">{kini === UANG ? rupiah(Number(ketik || 0)) : kini === GRAM ? angkaBiasa(ketik || '0') : ketik || '0'}</T>{kini !== UANG && <T s={20}>{kini === GRAM ? 'gram' : s.nama}</T>}</Kotak>
          <T>{rumus}</T>
          {stok && <B s={16} w="bahaya">Stoknya tinggal {angkaBiasa(barang.stok!)} {barang.satuan_dasar}.</B>}
        </Kotak>
        <Kotak baris gap={8}>{cepat.map(([n, t]) => <View key={n} style={{ flex: 1 }}><Tekan onTekan={() => { getar(); aturKetik(n); aturBaru(true); }} keadaan={{ selected: ketik === n }} style={{ minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: ketik === n ? W.mint : W.abu }}><B s={16} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t}</B></Tekan></View>)}</Kotak>
        <PapanAngka kiri={pecah ? ',' : kini === UANG ? '000' : null} onTekan={(n) => { if (n === '000') { if (ketik && !baru && ketik.length < 7) aturKetik(`${ketik}000`); } else tekan(n); }} onHapus={() => { aturKetik(baru ? '' : ketik.slice(0, -1)); aturBaru(false); }} />
      </View>
    </Panel>
  );
}
