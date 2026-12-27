import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, Share2Icon } from 'lucide-react-native';
import { ALAMAT } from '@bantu/data/pengaturan';
import { bolehMemberi, PEMILIK } from '@bantu/data/peran';
import type { JamKerja, Karyawan, PeranUsaha } from '@bantu/data/tipe';
import { formatPanjang, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Lompat } from '@/ui/gerak';
import { Gaji } from '@/komponen/gaji';
import { AjakanAbsensi } from '@/komponen/kartu-absen';
import { bagikan } from '@/komponen/struk-nota';
import { Formulir, GalatUmum, Isian, IsianJam, IsianPilih } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { useLayar, W } from '@/ui/warna';
import { Panel } from '@/ui/panel';
import { Pilihan, Saklar } from '@/ui/pilihan';
import { Duduk, TombolYakin } from '@/komponen/alat';
import { Inisial } from '@/komponen/foto-barang';
import { namaHari, PilihHari } from '@/komponen/hari';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { DaftarSampah } from '@/komponen/sampah';
import { DaftarPeran } from './peran';

const TAB = [{ nilai: 'orang', teks: 'Orang' }, { nilai: 'gaji', teks: 'Gaji' }, { nilai: 'peran', teks: 'Akses' }, { nilai: 'jejak', teks: 'Aktivitas' }, { nilai: 'sampah', teks: 'Sampah' }] as const;
const tulisJam = (j: JamKerja) => `${namaHari(j.hari)}, ${j.mulai.replace(':', '.')} sampai ${j.selesai.replace(':', '.')}`;
export default function HalamanKaryawan() {
  const { peran, boleh } = useRuang();
  const { isi: lebar } = useLayar();
  const pemilik = peran === PEMILIK;
  const bagian = pemilik ? TAB : TAB.filter((t) => t.nilai === 'orang' || t.nilai === 'sampah');
  const [tab, aturTab] = useState<(typeof TAB)[number]['nilai']>('orang');
  return (
    <Halaman>
      {(pemilik || boleh('karyawan')) && <Pilihan tanpaLabel label="Bagian" alas="putih" opsi={bagian} kolom={!pemilik ? 2 : lebar < 480 ? 2 : lebar < 620 ? 3 : 5} nilai={tab} onUbah={aturTab} style={{ maxWidth: 640, width: '100%' }} />}
      {tab === 'orang' && pemilik && <AjakanAbsensi />}
      {tab === 'orang' ? <DaftarOrang /> : tab === 'gaji' ? <Gaji /> : tab === 'peran' ? <DaftarPeran /> : tab === 'sampah' ? <DaftarSampah jenis={['karyawan', 'peran']} kosong="Karyawan dan peran yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." /> : <Jejak />}
    </Halaman>
  );
}
/** Catatan perubahan penting. Tidak bisa diubah atau dihapus dari layar mana pun. */
function Jejak() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`aktivitas|${bisnis.id}`, () => layanan.aktivitas(bisnis.id));
  return <Ambil dari={dari}>{({ isi }) => (isi.length ? <Daftar>{isi.slice(0, 100).map((a, n) => <Baris key={a.id} n={Math.min(n, 12)} judul={a.teks} ket={`${a.oleh}, ${kapan(a.waktu)}`} />)}</Daftar> : <Keadaan gambar="label" judul="Belum ada yang berubah">Ganti harga, ubah stok, ambil uang laci, dan ganti akses bakal kecatat di sini.</Keadaan>)}</Ambil>;
}
function DaftarOrang() {
  const { bisnis, pola, peran: idku, boleh } = useRuang();
  const dari = useAmbil(`karyawan|${bisnis.id}`, async () => {
    const [orang, peran] = await Promise.all([layanan.karyawan(bisnis.id), layanan.daftarPeran(bisnis.id)]);
    if (!orang.ok) return orang;
    return peran.ok ? { ok: true as const, data: { orang: orang.data.isi, peran: peran.data.isi } } : peran;
  });
  const [tambah, aturTambah] = useState(false);
  const [dipilih, pilih] = useState<Karyawan | null>(null);
  const bisaUbah = boleh('karyawan');
  return (
    <Ambil dari={dari}>{({ orang, peran }) => {
      const aku = peran.find((p) => p.id === idku)!;
      const bisaDiberi = peran.filter((p) => bolehMemberi(aku, p));
      /* Jabatan bawaan jenis usaha ini, lalu peran buatan pemilik. */
      const kerja = [...pola.jabatan.map((j) => ({ nama: j.nama, peran: j.peran as string })), ...peran.filter((p) => !p.bawaan).map((p) => ({ nama: p.nama, peran: p.id }))].filter((k) => bisaDiberi.some((p) => p.id === k.peran));
      const bisaTambah = bisaUbah && kerja.length > 0;
      return (
        <>
          {!orang.length
            ? <Keadaan gambar="toko" judul="Masih kamu sendiri nih" tindakan={bisaTambah ? <Tombol teks="Tambah karyawan" onTekan={() => aturTambah(true)} /> : undefined}>Ajak karyawanmu, terus pilih mereka boleh ngapain.</Keadaan>
            : <>
              <Kotak baris antara gap={12} style={{ paddingLeft: 12, minHeight: 50 }}><T s={18}>{orang.length} orang</T>{bisaTambah && <Tombol Ikon={PlusIcon} teks="Tambah" onTekan={() => aturTambah(true)} />}</Kotak>
              <Daftar>{orang.map((k, n) => <Baris key={k.id} n={n} onTekan={bisaUbah && bisaDiberi.some((p) => p.id === k.peran) ? () => pilih(k) : undefined} depan={<Inisial nama={k.nama} n={n} />} judul={k.nama} ket={`${k.jabatan}, ${k.cabang}${k.jam ? `\n${tulisJam(k.jam)}` : ''}`} kanan={k.aktif && k.gabung === null ? <Lencana nada="tunggu" teks="Belum gabung" /> : <Lencana nada={k.aktif ? 'aman' : 'biasa'} teks={k.aktif ? 'Aktif' : 'Nggak aktif'} />} />)}</Daftar>
            </>}
          <Panel buka={tambah} onBuka={aturTambah} judul="Tambah karyawan"><TambahOrang kerja={kerja} peran={peran} onBeres={(k) => { aturTambah(false); dari.ulang(); pilih(k); kabari(`${k.nama} udah ditambah`); }} /></Panel>
          <Panel buka={!!dipilih} onBuka={() => pilih(null)} judul={dipilih?.nama ?? ''} ket={dipilih ? `${dipilih.jabatan}, ${dipilih.cabang}` : undefined}>{dipilih?.aktif && dipilih.gabung === null && <KirimUndangan key={`u${dipilih.id}`} k={orang.find((x) => x.id === dipilih.id) ?? dipilih} onUbah={dari.ulang} />}{dipilih && <UbahOrang key={dipilih.id} k={dipilih} bisaDiberi={bisaDiberi} onBeres={(pesan) => { pilih(null); dari.ulang(); kabari(pesan); }} />}</Panel>
        </>
      );
    }}</Ambil>
  );
}
/** Kodenya cuma bisa dipakai sekali. Bikin yang baru otomatis matiin yang lama. */
function KirimUndangan({ k, onUbah }: { k: Karyawan; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [undangan, aturUndangan] = useState(k.undangan ?? null);
  const [sibuk, aturSibuk] = useState(false);
  const [lewat] = useState(() => !!k.undangan && Date.now() > +new Date(k.undangan.sampai));
  const hidup = undangan && !(lewat && undangan === k.undangan) ? undangan : null;
  const bikin = async () => { aturSibuk(true); const h = await layanan.undang(bisnis.id, k.id); aturSibuk(false); if (h.ok) { aturUndangan(h.data); onUbah(); } else ingatkan(h.galat.pesan); };
  return (
    <Kotak alas="krem" r={24} p={18} gap={14}>
      <View><B s={18}>{hidup ? 'Undangannya siap' : lewat ? 'Undangannya udah lewat' : 'Ajak dia masuk'}</B><T>{hidup ? `Berlaku sampai ${formatPanjang(hidup.sampai)} dan cuma bisa dipakai sekali.` : 'Dia bikin kata sandinya sendiri lewat undangan ini.'}</T></View>
      {hidup && <Kotak tengah alas="putih" r={18} py={12}><T x s={26} selectable>{hidup.kode}</T></Kotak>}
      {hidup ? <Kotak baris lipat gap={8}><Tombol Ikon={Share2Icon} teks="Kirim undangan" onTekan={() => void bagikan('Undangan kerja', `Halo ${k.nama}, kamu diajak gabung ke ${bisnis.nama}. Buka ${ALAMAT.dashboard}/undangan#${hidup.kode} terus bikin kata sandimu. Kodenya ${hidup.kode}.`)} /><Tombol gaya="polos" mati={sibuk} teks="Bikin baru" onTekan={() => void bikin()} /></Kotak>
        : <Tombol mati={sibuk} teks={sibuk ? 'Sebentar' : 'Bikin undangan'} luar={{ alignSelf: 'flex-start' }} onTekan={() => void bikin()} />}
    </Kotak>
  );
}
function UbahOrang({ k, bisaDiberi, onBeres }: { k: Karyawan; bisaDiberi: PeranUsaha[]; onBeres: (pesan: string) => void }) {
  const { bisnis } = useRuang();
  const [aktif, aturAktif] = useState(k.aktif);
  const [jam, aturJam] = useState<JamKerja | null>(k.jam ?? null);
  const [galat, aturGalat] = useState<string | null>(null);
  return (
    <>
      <Formulir<Karyawan> tombol="Simpan" onBeres={(b) => onBeres(`${b.nama} udah diubah`)} kirim={async (d) => {
        const h = await layanan.ubahKaryawan(bisnis.id, k.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), cabang_id: d('cabang'), aktif, jam });
        return h.ok && d('peran') !== k.peran ? layanan.gantiPeranKaryawan(bisnis.id, k.id, d('peran')) : h;
      }}>
        {(salah) => <>
          <Isian label="Namanya" name="nama" maks={80} awal={k.nama} salah={salah.nama} />
          <Isian label="Nomor WA" name="nomor_wa" jenis="tel" awal={k.nomor_wa ?? ''} salah={salah.nomor_wa} />
          <IsianPilih label="Perannya" name="peran" awal={k.peran} bantu="Aksesnya langsung ikut berubah." opsi={bisaDiberi.map((p) => ({ nilai: p.id, teks: p.nama, ket: p.keterangan }))} />
          <IsianPilih label="Di cabang" name="cabang" awal={bisnis.cabang.find((c) => c.nama === k.cabang)?.id ?? bisnis.cabang[0]!.id} opsi={bisnis.cabang.map((c) => ({ nilai: c.id, teks: c.nama }))} />
          <Saklar judul="Masih kerja di sini" ket="Kalau dimatiin, dia nggak bisa masuk lagi." nyala={aktif} onUbah={aturAktif} />
          <Saklar judul="Punya jam kerja tetap" ket="Kalau dimatiin, dia dianggap bisa kapan aja." nyala={!!jam} onUbah={(v) => aturJam(v ? k.jam ?? { hari: [1, 2, 3, 4, 5, 6], mulai: '08:00', selesai: '17:00' } : null)} />
          {jam && <><PilihHari label="Hari kerja" nilai={jam.hari} onUbah={(hari) => aturJam({ ...jam, hari })} /><Duduk><IsianJam label="Mulai" nilai={jam.mulai} onUbah={(mulai) => aturJam({ ...jam, mulai })} /><IsianJam label="Selesai" nilai={jam.selesai} onUbah={(selesai) => aturJam({ ...jam, selesai })} /></Duduk><Galat>{salah.jam}</Galat></>}
        </>}
      </Formulir>
      <TombolYakin teks="Hapus karyawan" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKaryawan(bisnis.id, k.id); if (h.ok) onBeres(`${k.nama} dihapus`); else aturGalat(h.galat.pesan); }} />
      <GalatUmum pesan={galat} />
    </>
  );
}
function TambahOrang({ kerja, peran, onBeres }: { kerja: { nama: string; peran: string }[]; peran: PeranUsaha[]; onBeres: (k: Karyawan) => void }) {
  const { bisnis } = useRuang();
  const [urutan, aturUrutan] = useState('0');
  const k = kerja[Number(urutan)];
  const p = peran.find((x) => x.id === k?.peran);
  if (!k || !p) return null;
  return (
    <Formulir tombol="Tambah" kirim={(d) => layanan.tambahKaryawan(bisnis.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), jabatan: k.nama, peran: k.peran, cabang_id: d('cabang') })} onBeres={onBeres}>
      {(salah) => <>
        <Isian label="Namanya" name="nama" maks={80} salah={salah.nama} />
        <Isian label="Nomor WA" name="nomor_wa" jenis="tel" salah={salah.nomor_wa} />
        <IsianPilih label="Kerja sebagai" nilai={urutan} onUbah={aturUrutan} opsi={kerja.map((x, n) => ({ nilai: String(n), teks: x.nama }))} />
        <Lompat key={p.id}><Kotak alas="mint" r={20} px={18} py={14}><B>Aksesnya: {p.nama}</B><T>{p.keterangan}</T></Kotak></Lompat>
        <IsianPilih label="Di cabang" name="cabang" awal={bisnis.cabang[0]!.id} opsi={bisnis.cabang.map((c) => ({ nilai: c.id, teks: c.nama }))} />
        <T s={16} w="sekunder">Habis ini kamu dapat undangan buat dikirim ke dia.</T>
      </>}
    </Formulir>
  );
}
