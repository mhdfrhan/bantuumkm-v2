import { useState } from 'react';
import { View } from 'react-native';
import { bagianUntung, naikDariModal, nilaiPotongan } from '@bantu/data/harga';
import type { Potongan } from '@bantu/data/tipe';
import { angkaSaja, desimal } from '@/lib/format';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { W } from '@/ui/warna';
import { rapiModal, uangModal } from '@bantu/data/hitung';

export const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n / 10)}%`;
/** Isian diskon: rupiah atau persen, lengkap dengan hasilnya. */
export function IsianPotongan({ label, dari, nilai, onUbah, salah, cepat = ['5', '10', '20'] }: { label: string; dari: number; nilai: Potongan | null; onUbah: (p: Potongan | null) => void; salah?: string; cepat?: string[] }) {
  const p = nilai ?? { jenis: 'rupiah' as const, nilai: '' };
  const potong = nilaiPotongan({ ...p, nilai: desimal(p.nilai) }, dari);
  const keping = (teks: string, nyala: boolean, tekan: () => void, polos = false) => <Tekan key={teks} keadaan={{ selected: nyala }} onTekan={tekan} style={{ minHeight: 44, borderRadius: 14, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: polos ? W.kosong : nyala ? W.mint : W.abu }}><B style={polos && { textDecorationLine: 'underline' }}>{teks}</B></Tekan>;
  const ket = salah ?? (potong === null ? 'Diskonnya kelewat besar.' : potong > 0 ? `Dipotong ${rupiah(potong)}, jadi ${rupiah(dari - potong)}` : '');
  return (
    <View style={{ gap: 9 }}>
      <Kotak baris gap={8} style={{ alignItems: 'flex-end' }}>
        <Isian style={{ flex: 1, minWidth: 0 }} label={label} jenis="desimal" contoh={p.jenis === 'rupiah' ? 'Rp0' : '0%'} nilai={p.jenis === 'rupiah' ? (p.nilai ? rupiah(Number(p.nilai)) : '') : p.nilai} onUbah={(t) => { const n = p.jenis === 'rupiah' ? angkaSaja(t).slice(0, 11) : t.replace(/[^\d.,]/g, '').slice(0, 6); onUbah({ jenis: p.jenis, nilai: n }); }} />
        <View accessibilityLabel={`${label} dalam`} style={{ height: 58, flexDirection: 'row', gap: 4, borderRadius: 20, backgroundColor: W.abu, padding: 4 }}>{(['rupiah', 'persen'] as const).map((j) => <Tekan key={j} label={j} keadaan={{ selected: p.jenis === j }} onTekan={() => onUbah({ jenis: j, nilai: '' })} style={{ width: 48, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: p.jenis === j ? W.hijau : W.kosong }}><T x w={p.jenis === j ? 'putih' : 'teks'}>{j === 'rupiah' ? 'Rp' : '%'}</T></Tekan>)}</View>
      </Kotak>
      <Kotak baris lipat gap={8}>{cepat.map((n) => keping(`${n}%`, p.jenis === 'persen' && p.nilai === n, () => onUbah({ jenis: 'persen', nilai: n })))}{!!p.nilai && keping('Hapus diskon', false, () => onUbah(null), true)}</Kotak>
      {!!ket && <T s={16} b={potong === null || !!salah} w={potong === null || salah ? 'bahaya' : 'sekunder'}>{ket}</T>}
    </View>
  );
}
/** Dua angka yang sering tertukar, selalu ditulis berdampingan. */
export function Untung({ harga, modal, label = 'Untung per satuan' }: { harga: number; modal: number | null; label?: string }) {
  if (!modal) return <Kotak alas="krem" r={16} px={16} py={12}><T s={16}>Modal belum diisi, jadi untungnya belum bisa dihitung.</T></Kotak>;
  const untung = rapiModal(harga - modal);
  return <Kotak baris alas={untung < 0 ? 'peach' : 'mint'} r={16} px={14} py={12} gap={10} style={{ alignItems: 'stretch' }}>{([[label, uangModal(untung)], ['Naik dari modal', persen(naikDariModal(harga, modal))], ['Bagian untung', harga > 0 ? persen(bagianUntung(harga, modal)) : '0%']] as const).map(([l, n]) => <View key={l} style={{ flex: 1, minWidth: 0, justifyContent: 'space-between', gap: 4 }}><T s={15}>{l}</T><T x s={18} angka>{n}</T></View>)}</Kotak>;
}
/** Diskon lewat batas: tulis alasannya, lalu atasan yang memutuskan. */
export function MintaIzin({ onKirim, tombol = 'Minta persetujuan' }: { onKirim: (alasan: string) => Promise<string | null>; tombol?: string }) {
  const [alasan, atur] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  const kirim = async () => { if (!alasan.trim()) { aturSalah('Tulis alasannya dulu.'); return; } aturSibuk(true); const g = await onKirim(alasan); aturSibuk(false); if (g) aturSalah(g); else kabari('Udah dikirim. Tinggal nunggu dicek'); };
  return <View style={{ gap: 18 }}><Isian label="Alasannya apa?" nilai={alasan} maks={200} contoh="Misalnya: pelanggan lama, beli banyak" onUbah={(t) => { atur(t); aturSalah(undefined); }} salah={salah} /><Tombol u="besar" mati={sibuk} teks={sibuk ? 'Lagi dikirim' : tombol} onTekan={kirim} /></View>;
}
