import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Hasil } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { Kotak, T, Tekan, Tombol, type GayaTombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, type Jenis } from '@/ui/isian';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';

/** Tindakan yang susah dibalikin selalu minta ditekan dua kali. */
export function TombolYakin({ teks, yakin, onYakin, u, gaya = 'kedua' }: { teks: string; yakin: string; onYakin: () => Promise<unknown> | void; u?: 'kecil' | 'sedang' | 'besar'; gaya?: GayaTombol }) {
  const [tanya, aturTanya] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  useEffect(() => { if (!tanya || sibuk) return; const t = setTimeout(() => aturTanya(false), 4000); return () => clearTimeout(t); }, [tanya, sibuk]);
  return <Tombol u={u} gaya={gaya} mati={sibuk} teks={tanya ? yakin : teks} style={tanya && { backgroundColor: '#ffe2d8' }} onTekan={async () => { if (!tanya) { aturTanya(true); return; } aturSibuk(true); await onYakin(); aturSibuk(false); aturTanya(false); }} />;
}
/** Kolom rupiah yang langsung diberi titik saat diketik. Nilai yang dikirim cuma angkanya. */
export function IsianUang({ awal = '', nilai, onUbah, ...sisa }: Omit<Parameters<typeof Isian>[0], 'jenis'> & { jenis?: Jenis }) {
  const [dalam, atur] = useState(angkaSaja(awal));
  const isi = nilai ?? dalam;
  return <Isian contoh="Rp0" {...sisa} jenis="angka" nilai={isi ? rupiah(Number(isi)) : ''} onUbah={(t) => { const n = angkaSaja(t).slice(0, 11); atur(n); onUbah?.(n); }} />;
}
const CARA_UANG = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }] as const;
export type CaraUang = (typeof CARA_UANG)[number]['nilai'];
export const PilihCara = ({ nilai, onUbah, label = 'Bayar pakai apa?' }: { nilai: CaraUang; onUbah: (c: CaraUang) => void; label?: string }) => <Pilihan label={label} opsi={CARA_UANG} nilai={nilai} onUbah={onUbah} />;
export function TerimaBayaran<X>({ sisa, muka, kirim, onBeres }: { sisa: number; /** Cukup uang mukanya dulu. */ muka?: boolean; kirim: (jumlah: string, cara: CaraUang) => Promise<Hasil<X>>; onBeres: (d: X) => void }) {
  const [cara, aturCara] = useState<CaraUang>('tunai');
  return <Formulir<X> tombol="Uangnya udah diterima" kirim={(d) => kirim(angkaSaja(d('jumlah')), cara)} onBeres={onBeres}>{(salah) => <><IsianUang label={muka ? 'Uang mukanya berapa?' : 'Berapa yang dibayar?'} name="jumlah" awal={muka ? '' : String(sisa)} pilihIsi bantu={muka ? `Biayanya ${rupiah(sisa)}. Langsung lunas juga boleh.` : `Sisa tagihannya ${rupiah(sisa)}. Boleh dibayar sebagian.`} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}</Formulir>;
}
/** Kolom ketik dengan usulan dari yang sudah pernah dicatat, supaya tidak perlu mengetik ulang. */
export function IsianSaran({ saran, awal = '', onUbah, ...sisa }: Omit<Parameters<typeof Isian>[0], 'nilai'> & { saran: string[] }) {
  const [isi, aturIsi] = useState(awal);
  const atur = (t: string) => { aturIsi(t); onUbah?.(t); };
  const k = isi.trim().toLowerCase();
  const tampil = saran.filter((x) => x.toLowerCase().includes(k) && x.toLowerCase() !== k).slice(0, 4);
  return <View style={{ gap: 9 }}><Isian {...sisa} nilai={isi} onUbah={atur} />{tampil.length > 0 && <Kotak baris lipat gap={8}>{tampil.map((x) => <Tekan key={x} onTekan={() => atur(x)} style={{ minHeight: 44, borderRadius: 14, backgroundColor: W.abu, paddingHorizontal: 15, justifyContent: 'center' }}><T s={16} b>{x}</T></Tekan>)}</Kotak>}</View>;
}
/** Dua kolom isian berdampingan. */
export const Duduk = ({ children }: { children: [React.ReactNode, React.ReactNode] }) => <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}><View style={{ flex: 1, minWidth: 0 }}>{children[0]}</View><View style={{ flex: 1, minWidth: 0 }}>{children[1]}</View></View>;
export const Catatan = ({ children, alas = 'krem' }: { children: React.ReactNode; alas?: 'krem' | 'mint' | 'peach' | 'abu' }) => <Kotak alas={alas} r={16} px={18} py={13}><T>{children}</T></Kotak>;
