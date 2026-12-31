import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { idBaru } from '@bantu/data/hitung';
import { PEMILIK } from '@bantu/data/peran';
import type { Cabang, Perangkat } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, Petak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Angka, Lompat, Naik } from '@/ui/gerak';
import { Formulir, GalatUmum, Isian, IsianJam, IsianPilih, Ketikan, PilihKecil } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Saklar } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { Duduk, TombolYakin } from '@/komponen/alat';
import { Halaman } from '@/komponen/kerangka';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { useSampah } from '@/komponen/sampah';
import { temaPola } from '@/komponen/tema';

const ALAS: Warna[] = ['mint', 'krem', 'biru', 'peach'];
export default function DaftarCabang() {
  const { bisnis, peran, cabangId, aturCabang, muatUlang } = useRuang();
  const { isi: lebar } = useLayar();
  const [tambah, aturTambah] = useState(false);
  const [ubah, aturUbah] = useState<Cabang | null>(null);
  const [alat, aturAlat] = useState<Cabang | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const pemilik = peran === PEMILIK;
  const beres = async (pesan: string) => { aturTambah(false); aturUbah(null); aturAlat(null); await muatUlang(); kabari(pesan); };
  async function istirahat(c: Cabang) {
    const h = await layanan.istirahatkanCabang(bisnis.id, c.id, !c.istirahat);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    if (cabangId === c.id) aturCabang(null);
    await beres(c.istirahat ? `${c.nama} buka lagi` : `${c.nama} diistirahatin`);
  }
  const sampah = useSampah('Balik ke cabang', { jenis: ['cabang'], kosong: 'Cabang yang kamu hapus nunggu di sini, jadi masih bisa dibalikin.', onBalik: () => void muatUlang() }, pemilik);
  if (sampah.layar) return sampah.layar;
  return (
    <Halaman>
      {pemilik && <Tombol Ikon={PlusIcon} teks="Tambah cabang" luar={lebar >= 600 && { alignSelf: 'flex-start' }} onTekan={() => aturTambah(true)} />}
      <Petak kolom={lebar >= 640 ? 2 : 1} gap={14}>{bisnis.cabang.map((c, n) => <KartuCabang key={c.id} c={c} n={n} onUbah={pemilik ? () => { aturGalat(null); aturUbah(c); } : undefined} onAlat={pemilik ? () => aturAlat(c) : undefined} />)}</Petak>
      {sampah.tombol}
      <Panel buka={tambah} onBuka={aturTambah} judul="Cabang baru">
        <Formulir tombol="Tambah cabang" kirim={(d) => layanan.tambahCabang(bisnis.id, { nama: d('nama'), salin: d('salin') || null })} onBeres={(c) => void beres(`${c.nama} udah ditambah`)}>
          {(salah) => <><Isian label="Nama cabangnya" name="nama" maks={60} contoh="Misalnya: Pasar Baru" salah={salah.nama} /><IsianPilih label="Isi awalnya" name="salin" awal={bisnis.cabang[0]!.id} bantu="Yang disalin cuma daftar jualan dan harganya. Stoknya mulai dari nol." opsi={[...bisnis.cabang.map((c) => ({ nilai: c.id, teks: `Salin dari ${c.nama}` })), { nilai: '', teks: 'Mulai kosong' }]} /></>}
        </Formulir>
      </Panel>
      <Panel buka={!!ubah} onBuka={() => aturUbah(null)} judul={ubah?.nama ?? ''}>
        {ubah && <>
          <Formulir tombol="Simpan" kirim={(d) => layanan.ubahCabang(bisnis.id, ubah.id, d('nama'))} onBeres={(c) => void beres(`Namanya jadi ${c.nama}`)}>{(salah) => <Isian label="Nama cabangnya" name="nama" maks={60} awal={ubah.nama} salah={salah.nama} />}</Formulir>
          {bisnis.cabang.length > 1 && <Kotak alas="abu" r={24} p={18} gap={12}><View><B>{ubah.istirahat ? 'Cabangnya lagi istirahat' : 'Lagi nggak dipakai?'}</B><T s={16} w="sekunder">{ubah.istirahat ? 'Catatannya masih ada. Buka lagi kalau mau dipakai nyatet.' : 'Istirahatin aja. Catatannya tetap ada, dan nggak ngabisin jatah paketmu.'}</T></View><Tombol gaya="putih" teks={ubah.istirahat ? 'Buka lagi' : 'Istirahatin'} luar={{ alignSelf: 'flex-start' }} onTekan={() => void istirahat(ubah)} /></Kotak>}
          {bisnis.cabang.length > 1 && <TombolYakin teks="Hapus cabang" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusCabang(bisnis.id, ubah.id); if (!h.ok) { aturGalat(h.galat.pesan); return; } if (cabangId === ubah.id) aturCabang(null); await beres(`${ubah.nama} dihapus`); }} />}
          <GalatUmum pesan={galat} />
        </>}
      </Panel>
      <Panel buka={!!alat} onBuka={() => aturAlat(null)} judul={alat ? `Jam dan perangkat ${alat.nama}` : ''}>{alat && <FormAlat c={alat} onBeres={(c) => void beres(`${c.nama} udah disimpan`)} />}</Panel>
    </Halaman>
  );
}
const ZONA = [{ nilai: 'Asia/Jakarta', teks: 'WIB' }, { nilai: 'Asia/Makassar', teks: 'WITA' }, { nilai: 'Asia/Jayapura', teks: 'WIT' }];
function FormAlat({ c, onBeres }: { c: Cabang; onBeres: (c: Cabang) => void }) {
  const { bisnis } = useRuang();
  const [buka, aturBuka] = useState(!!c.jam);
  const [jam, aturJam] = useState({ buka: c.jam?.buka ?? '08:00', tutup: c.jam?.tutup ?? '21:00' });
  const [alat, aturAlat] = useState<Perangkat[]>(c.perangkat ?? []);
  const ubah = (n: number, isi: Partial<Perangkat>) => aturAlat(alat.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.aturCabang(bisnis.id, c.id, { zona_waktu: d('zona_waktu'), jam: buka ? jam : null, perangkat: alat })} onBeres={onBeres}>
      {(salah) => <>
        <IsianPilih label="Zona waktunya" name="zona_waktu" awal={c.zona_waktu} opsi={ZONA} salah={salah.zona_waktu} />
        <Saklar judul="Punya jam buka tetap" ket="Kalau dimatiin, dianggap buka terus." nyala={buka} onUbah={aturBuka} />
        {buka && <><Duduk><IsianJam label="Buka" nilai={jam.buka} onUbah={(x) => aturJam({ ...jam, buka: x })} /><IsianJam label="Tutup" nilai={jam.tutup} onUbah={(x) => aturJam({ ...jam, tutup: x })} /></Duduk><Galat>{salah.jam}</Galat></>}
        <View style={{ gap: 8 }}><B>Perangkat kasir</B><T s={16} w="sekunder">Daftar HP atau tablet yang dipakai jualan di cabang ini. Printer buat HP yang lagi kamu pegang diatur di menu HP ini.</T>
          {alat.map((p, n) => <Kotak key={p.id} alas="abu" r={24} p={12} gap={8}><Kotak baris gap={8}><Ketikan label={`Nama perangkat ${n + 1}`} contoh="Tablet kasir" jenis="teks" rata="left" maks={40} nilai={p.nama} onUbah={(t) => ubah(n, { nama: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus perangkat ${n + 1}`} alas="putih" u={48} onTekan={() => aturAlat(alat.filter((_, i) => i !== n))} /></Kotak><PilihKecil label={`Printer perangkat ${n + 1}`} nilai={(p.printer ?? '') as string} onUbah={(x) => ubah(n, { printer: (x || null) as Perangkat['printer'] })} opsi={[{ nilai: '', teks: 'Tanpa printer' }, { nilai: '58', teks: 'Printer kertas 58 mm' }, { nilai: '80', teks: 'Printer kertas 80 mm' }]} /></Kotak>)}
          <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah perangkat" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturAlat([...alat, { id: idBaru(), nama: '', printer: null, dicatat: new Date().toISOString() }])} /><Galat>{salah.perangkat}</Galat></View>
      </>}
    </Formulir>
  );
}
function KartuCabang({ c, n, onUbah, onAlat }: { c: Cabang; n: number; onUbah?: () => void; onAlat?: () => void }) {
  const { bisnis } = useRuang();
  const { data, galat } = useAmbil(`cabang|${c.id}`, () => layanan.ringkasan(bisnis.id, c.id, 'minggu'));
  const masuk = data?.angka.find((a) => a.kunci === 'masuk');
  const ket = [c.istirahat && 'Lagi istirahat', c.jam && `Buka ${c.jam.buka.replace(':', '.')} sampai ${c.jam.tutup.replace(':', '.')}`, c.perangkat?.length && `${c.perangkat.length} perangkat`].filter(Boolean).join(', ');
  return (
    <Naik n={n} style={{ flex: 1 }}><View style={{ flex: 1, backgroundColor: W[ALAS[n % 4]!], borderRadius: 28, padding: 20, gap: 16, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: 6, top: 4 }}><Lompat n={n + 2}><Gambar nama={temaPola(bisnis.pola, bisnis.subkategori).gambar} u={112} kecil /></Lompat></View>
      <View style={{ maxWidth: '64%', minHeight: 62 }}><Judul s={26}>{c.nama}</Judul>{!!ket && <T s={16}>{ket}</T>}</View>
      <View style={{ marginTop: 'auto' }}>{galat ? <T>Uang masuknya cuma kelihatan buat yang tugas di sini.</T> : <><T>Masuk 7 hari ini</T><T x s={28} angka><Angka nilai={Number(masuk?.nilai ?? 0)} /></T></>}</View>
      {(onUbah ?? onAlat) && <Kotak baris lipat gap={8}>{onUbah && <Tombol gaya="putih" u="kecil" teks="Ubah" label={`Ubah ${c.nama}`} onTekan={onUbah} />}{onAlat && <Tombol gaya="putih" u="kecil" teks="Jam dan perangkat" label={`Jam dan perangkat ${c.nama}`} onTekan={onAlat} />}</Kotak>}
    </View></Naik>
  );
}
