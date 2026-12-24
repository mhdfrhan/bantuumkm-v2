import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { daftarWadah } from '@bantu/data/khas';
import type { JamRamai } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianJam, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Pilihan } from '@/ui/pilihan';
import { Duduk } from './alat';
import { PilihHari } from './hari';
import { useRuang } from './ruang';

const JENIS = [{ nilai: 'rupiah', teks: 'Rupiah' }, { nilai: 'persen', teks: 'Persen' }] as const;
/** Jeda beres-beres sebelum janji berikutnya. */
export function AturJeda() {
  const { bisnis, muatUlang } = useRuang();
  return <Kartu n={2} judul="Jeda antar janji"><T w="sekunder">Waktu buat beres-beres sebelum yang berikutnya.</T><Formulir tombol="Simpan jeda" kirim={(d) => layanan.aturJeda(bisnis.id, Number(d('jeda') || 'x'))} onBeres={async () => { await muatUlang(); kabari('Jedanya disimpan'); }}>{(salah) => <Isian label="Berapa menit?" name="jeda" jenis="angka" maks={3} awal={String(bisnis.jeda ?? 0)} salah={salah.jeda} />}</Formulir></Kartu>;
}
/** Harga yang nambah sendiri di jam sibuk, misalnya lapangan malam hari. */
export function AturRamai() {
  const { bisnis, muatUlang } = useRuang();
  const [isi, aturIsi] = useState<JamRamai[]>(bisnis.jam_ramai ?? []);
  const ubah = (n: number, baru: Partial<JamRamai>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  return (
    <Kartu n={2} judul="Tarif jam ramai"><T w="sekunder">Harganya nambah sendiri di jam ini.</T>
      <Formulir tombol="Simpan jam ramai" kirim={() => layanan.aturJamRamai(bisnis.id, isi)} onBeres={async () => { await muatUlang(); kabari('Jam ramainya disimpan'); }}>{(salah) => <>
        {isi.map((x, n) => <Kotak key={n} alas="abu" r={24} p={14} gap={14}>
          <PilihHari alas="putih" label="Hari apa aja?" nilai={x.hari} onUbah={(hari) => ubah(n, { hari })} />
          <Duduk><IsianJam label="Dari" nilai={x.mulai} onUbah={(mulai) => ubah(n, { mulai })} /><IsianJam label="Sampai" nilai={x.selesai} onUbah={(selesai) => ubah(n, { selesai })} /></Duduk>
          <Pilihan alas="putih" label="Nambahnya pakai apa?" opsi={JENIS} nilai={x.jenis} onUbah={(jenis) => ubah(n, { jenis, nilai: '' })} />
          <Kotak baris gap={8}><View style={{ flex: 1 }}><Ketikan label={x.jenis === 'persen' ? 'Tambahan, persen' : 'Tambahan, rupiah'} jenis="angka" rata="left" contoh={x.jenis === 'persen' ? '20' : 'Rp0'} maks={16} nilai={x.nilai && x.jenis === 'rupiah' ? rupiah(Number(x.nilai)) : x.nilai} onUbah={(t) => ubah(n, { nilai: angkaSaja(t).slice(0, 9) })} style={{ paddingHorizontal: 15 }} /></View>{x.jenis === 'persen' && <T>%</T>}<TombolIkon Ikon={Trash2Icon} alas="putih" u={48} label={`Hapus jam ramai ${n + 1}`} onTekan={() => aturIsi(isi.filter((_, i) => i !== n))} /></Kotak>
          <Galat>{salah[`ramai.${n}`]}</Galat>
        </Kotak>)}
        <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah jam ramai" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturIsi([...isi, { hari: [1, 2, 3, 4, 5], mulai: '17:00', selesai: '22:00', jenis: 'rupiah', nilai: '' }])} /><Galat>{salah.ramai}</Galat>
      </>}</Formulir>
    </Kartu>
  );
}
export function AturWadah() {
  const { bisnis, muatUlang } = useRuang();
  const [isi, aturIsi] = useState(() => daftarWadah(bisnis));
  const ubah = (n: number, baru: Partial<{ nama: string; jaminan: string }>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  return (
    <Kartu n={2} judul="Galon, krat, dan wadah lain"><T w="sekunder">Yang dibawa pelanggan dan harus balik. Jaminannya buat satu buah.</T>
      <Formulir tombol="Simpan wadah" kirim={() => layanan.aturWadah(bisnis.id, isi)} onBeres={async () => { await muatUlang(); kabari('Wadahnya disimpan'); }}>{(salah) => <View style={{ gap: 10 }}>
        {isi.map((x, n) => <Kotak key={n} baris alas="abu" r={24} p={10} gap={8}><View style={{ flex: 1.2 }}><Ketikan label={`Nama wadah ${n + 1}`} jenis="teks" rata="left" contoh="Galon" maks={30} nilai={x.nama} onUbah={(nama) => ubah(n, { nama })} /></View><View style={{ flex: 1 }}><Ketikan label={`Jaminan wadah ${n + 1}`} jenis="angka" rata="left" contoh="Rp0" maks={16} nilai={Number(x.jaminan) ? rupiah(Number(x.jaminan)) : ''} onUbah={(t) => ubah(n, { jaminan: angkaSaja(t).slice(0, 9) })} /></View><TombolIkon Ikon={Trash2Icon} alas="putih" u={48} label={`Hapus wadah ${n + 1}`} onTekan={() => aturIsi(isi.filter((_, i) => i !== n))} /></Kotak>)}
        <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah wadah" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturIsi([...isi, { nama: '', jaminan: '0' }])} /><Galat>{salah.wadah}</Galat>
      </View>}</Formulir>
    </Kartu>
  );
}
