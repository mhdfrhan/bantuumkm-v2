import { useState } from 'react';
import { View } from 'react-native';
import { MinusIcon, PlusIcon } from 'lucide-react-native';
import { daftarWadah } from '@bantu/data/khas';
import { bagianJaminan } from '@bantu/data/sebagian';
import type { Pelanggan } from '@bantu/data/tipe';
import { angkaSaja, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { Formulir, IsianPilih, Ketikan } from '@/ui/isian';
import { Pilihan } from '@/ui/pilihan';
import { Catatan, IsianUang, PilihCara, type CaraUang } from './alat';
import { Lipat } from './lipat';
import { Ambil, useAmbil, useRuang } from './ruang';

export const tulisWadah = (p: Pick<Pelanggan, 'wadah'>) => (p.wadah ?? []).map((w) => `${w.sisa} ${w.nama.toLowerCase()}`).join(', ');
/** Angka bulat dengan tombol kurang dan tambah. */
export const Hitungan = ({ label, nilai, onUbah, maks = 9999 }: { label: string; nilai: number; onUbah: (n: number) => void; maks?: number }) => (
  <Kotak baris gap={6} alas="abu" r={22} p={10} style={{ paddingLeft: 17 }}><B style={{ flex: 1 }}>{label}</B><TombolIkon Ikon={MinusIcon} alas="putih" label={`Kurangi ${label.toLowerCase()}`} mati={!nilai} onTekan={() => onUbah(nilai - 1)} /><View style={{ width: 62 }}><Ketikan label={label} jenis="angka" alas="abu" maks={4} nilai={String(nilai)} onUbah={(t) => onUbah(Math.min(Number(angkaSaja(t)), maks))} /></View><TombolIkon Ikon={PlusIcon} alas="putih" label={`Tambah ${label.toLowerCase()}`} mati={nilai >= maks} onTekan={() => onUbah(nilai + 1)} /></Kotak>
);
/** Tukar, pinjam, atau balikin wadah. Uang jaminannya dipisah dari jualan. */
export function FormWadah({ pelanggan, awal, onBeres }: { pelanggan: Pelanggan[]; awal?: { pelanggan_id?: string | null; tukar?: number }; onBeres: (p: Pelanggan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const jenis = daftarWadah(bisnis);
  const [nama, aturNama] = useState(jenis[0]?.nama ?? '');
  const [siapa, aturSiapa] = useState(awal?.pelanggan_id ?? '');
  const [keluar, aturKeluar] = useState(awal?.tukar ?? 0);
  const [kembali, aturKembali] = useState(awal?.tukar ?? 0);
  const [hilang, aturHilang] = useState(0);
  const [diisi, aturJaminan] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const w = pelanggan.find((x) => x.id === siapa)?.wadah?.find((x) => x.nama === nama);
  const pergi = Math.max(keluar - kembali, 0);
  const pulang = Math.max(kembali - keluar, 0);
  const jaminan = diisi ?? String(pergi * Number(jenis.find((x) => x.nama === nama)?.jaminan ?? 0));
  const balik = bagianJaminan(w, pulang);
  const pakaiUang = (pergi > 0 && Number(jaminan) > 0) || balik > 0 || (hilang > 0 && (w?.jaminan ?? 0) > 0);
  const kecil = nama.toLowerCase();
  return (
    <Formulir tombol="Catat" onBeres={onBeres} kirim={() => layanan.catatWadah(cabang, { pelanggan_id: siapa, nama, keluar, kembali, hilang, jaminan: pergi && boleh('kas') ? jaminan || '0' : '0', cara })}>
      {(salah) => <>
        {!awal?.pelanggan_id && <IsianPilih label="Siapa yang bawa?" nilai={siapa} onUbah={aturSiapa} opsi={pelanggan.map((x) => ({ nilai: x.id, teks: x.nama, ket: x.wadah?.length ? `Bawa ${tulisWadah(x)}` : undefined }))} />}
        {jenis.length > 1 && <Pilihan label="Wadah apa?" opsi={jenis.map((x) => ({ nilai: x.nama, teks: x.nama }))} nilai={nama} onUbah={(n) => { aturNama(n); aturJaminan(null); }} />}
        {!!siapa && <Catatan>{w ? <>Sekarang bawa <B>{w.sisa} {kecil}</B>{w.jaminan > 0 && <>, jaminannya <B>{rupiah(w.jaminan)}</B></>}</> : `Belum bawa ${kecil} dari sini.`}</Catatan>}
        <View style={{ gap: 8 }}><Hitungan label="Dibawa pulang" nilai={keluar} onUbah={aturKeluar} /><Hitungan label="Kosong yang balik" nilai={kembali} onUbah={aturKembali} />{(w || hilang > 0) && <Hitungan label="Hilang atau pecah" nilai={hilang} onUbah={aturHilang} />}<Galat>{salah.jumlah ?? salah.nama ?? salah.pelanggan_id}</Galat></View>
        <Catatan alas="mint">{!pergi && !pulang ? (keluar ? 'Cuma tukar, jadi nggak ada jaminan.' : 'Isi yang keluar atau yang balik.') : pergi ? <>Nambah <B>{pergi} {kecil}</B> yang dititip.</> : <>Titipannya berkurang <B>{pulang} {kecil}</B>.{balik > 0 && <> Balikin jaminan <B>{rupiah(balik)}</B>.</>}</>}</Catatan>
        {pergi > 0 && boleh('kas') ? <IsianUang label="Jaminan yang diterima" opsional nilai={Number(jaminan) ? jaminan : ''} onUbah={aturJaminan} bantu="Ini titipan, jadi nggak dihitung jualan." salah={salah.jaminan} /> : <Galat>{salah.jaminan}</Galat>}
        {pakaiUang && boleh('kas') && <PilihCara label="Jaminannya lewat apa?" nilai={cara} onUbah={aturCara} />}
        {hilang > 0 && (w?.jaminan ?? 0) > 0 && <T s={16} w="sekunder">Yang hilang diganti dari jaminannya, dan itu baru dihitung uang masuk.</T>}
      </>}
    </Formulir>
  );
}
/** Wadah yang masih dibawa satu pelanggan, lengkap dengan catatannya. */
export function WadahPelanggan({ p, onCatat }: { p: Pelanggan; onCatat?: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`wadah|${p.id}|${JSON.stringify(p.wadah)}`, () => layanan.riwayatWadah(bisnis.id, p.id));
  return (
    <Kotak alas="biru" r={24} p={16} gap={12}><Judul s={18}>Wadah yang dibawa</Judul>
      {p.wadah?.length ? p.wadah.map((w) => <Kotak key={w.nama} baris antara gap={12} alas="putih" r={18} px={16} py={10}><T><T x s={22}>{w.sisa}</T> {w.nama.toLowerCase()}</T><T s={16} rata="right" style={{ flexShrink: 1 }}>{w.jaminan > 0 ? `Jaminan ${rupiah(w.jaminan)}` : 'Tanpa jaminan'}</T></Kotak>) : <T>Nggak ada, semuanya udah balik.</T>}
      {onCatat && <Tombol gaya="putih" teks="Catat keluar atau balik" onTekan={onCatat} />}
      <Ambil dari={dari}>{({ isi }) => isi.length > 0 && <Kotak alas="putih" r={24}><Lipat judul="Catatannya" ket={`${isi.length} kali`}>{isi.slice(0, 30).map((x) => <Kotak key={x.id} baris antara gap={12}><Kotak isi><T>{[x.keluar && `Bawa ${x.keluar}`, x.kembali && `balik ${x.kembali}`, x.hilang && `hilang ${x.hilang}`].filter(Boolean).join(', ')} {x.nama.toLowerCase()}</T><T s={16} w="sekunder">{kapan(x.waktu)}, {x.oleh}</T></Kotak>{Number(x.jaminan) !== 0 && <B angka>{Number(x.jaminan) < 0 ? '-' : '+'}{rupiah(Math.abs(Number(x.jaminan)))}</B>}</Kotak>)}</Lipat></Kotak>}</Ambil>
    </Kotak>
  );
}
