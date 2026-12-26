import { useState } from 'react';
import { View } from 'react-native';
import { TabletIcon } from 'lucide-react-native';
import { ALAMAT } from '@bantu/data/pengaturan';
import { PEMILIK } from '@bantu/data/peran';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T } from '@/ui/dasar';
import { Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { TombolYakin } from './alat';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

/** Cuma pemilik yang bisa masang dan nyabut layar dapur. Tabletnya sendiri membuka alamat web, tanpa akun. */
export function AturLayar() {
  const { peran } = useRuang();
  const [buka, aturBuka] = useState(false);
  if (peran !== PEMILIK) return null;
  return <View style={{ marginBottom: 14 }}>
    <TombolFitur kunci="layar_dapur" teks="Layar dapur" Ikon={TabletIcon} onBuka={() => aturBuka(true)} />
    <Panel buka={buka} onBuka={aturBuka} judul="Layar dapur" ket="Tablet di dapur cuma bisa lihat dan nandain pesanan. Harga dan menu lain nggak kebuka.">{buka && <DaftarLayar />}</Panel>
  </View>;
}
function DaftarLayar() {
  const { cabang } = useRuang();
  const dari = useAmbil(`layar|${cabang}`, () => layanan.layarDapur(cabang));
  const [putaran, putar] = useState(0);
  const cabut = async (id: string) => { const h = await layanan.cabutLayar(cabang, id); if (h.ok) { dari.ulang(); kabari('Layarnya dicabut'); } else ingatkan(h.galat.pesan); };
  return <>
    <Kotak alas="krem" r={24} p={18} gap={6}><T>1. Di tablet dapur, buka <B>{ALAMAT.dashboard.replace(/^https?:\/\//, '')}/layar</B></T><T>2. Masukin 6 angka yang tampil di sana ke sini.</T></Kotak>
    <Formulir key={putaran} tombol="Pasang" kirim={(d) => layanan.pasangLayar(cabang, { kode: d('kode'), nama: d('nama') })} onBeres={(l) => { putar(putaran + 1); dari.ulang(); kabari(`${l.nama} udah kepasang`); }}>
      {(salah) => <><Isian label="6 angka di tablet" name="kode" jenis="angka" maks={8} salah={salah.kode} /><Isian label="Nama layarnya" name="nama" maks={40} contoh="Misalnya: Dapur depan" salah={salah.nama} /></>}
    </Formulir>
    <Ambil dari={dari}>{(isi) => (isi.length ? <View style={{ gap: 8 }}><B>Yang udah kepasang</B>{isi.map((l) => <Kotak key={l.id} alas="abu" r={24} p={16} gap={10}><View><B>{l.nama}</B><T s={16} w="sekunder">{l.terlihat ? `Terakhir nyambung ${kapan(l.terlihat)}` : 'Belum pernah nyambung'}</T></View><TombolYakin teks="Cabut" yakin="Yakin? Layarnya langsung berhenti" onYakin={() => cabut(l.id)} /></Kotak>)}</View> : null)}</Ambil>
  </>;
}
