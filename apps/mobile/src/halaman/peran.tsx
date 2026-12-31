import { useState } from 'react';
import { View } from 'react-native';
import { LockIcon, PlusIcon } from 'lucide-react-native';
import type { FiturPaket } from '@bantu/data/langganan';
import { IZIN_KHUSUS, NAMA_HAK, peranAwal, PEMILIK, pilihanHak, rapikanHak } from '@bantu/data/peran';
import { cariModul } from '@bantu/data/peta';
import type { Hak, IzinKhusus, PeranUsaha } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Lencana } from '@/ui/daftar';
import { Formulir, GalatUmum, Isian, IsianPilih, PilihKecil } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Saklar } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, TombolYakin } from '@/komponen/alat';
import { PanelKunciPaket } from '@/komponen/kunci-paket';
import { Inisial } from '@/komponen/foto-barang';
import { ikonModul } from '@/komponen/ikon';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

type Terpakai = PeranUsaha & { dipakai: number };
const KOSONG: Terpakai = { id: '', nama: '', keterangan: '', bawaan: false, hak: { ringkasan: 'sendiri' }, khusus: [], dipakai: 0 };
export function DaftarPeran() {
  const { isi: lebar } = useLayar();
  const { kunciPaket, muatUlang } = useRuang();
  const kunci = kunciPaket('peran_sendiri');
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const { bisnis, modul } = useRuang();
  const dari = useAmbil(`peran|${bisnis.id}`, () => layanan.daftarPeran(bisnis.id));
  const [dibuka, buka] = useState<Terpakai | null>(null);
  const beres = (pesan: string) => { buka(null); dari.ulang(); kabari(pesan); };
  return (
    <Ambil dari={dari}>{({ isi }) => (
      <>
        <T w="sekunder" style={{ paddingHorizontal: 12 }}>Kamu yang nentuin tiap peran bisa buka apa. Pilih satu buat diatur, atau bikin sendiri.</T>
        <Tombol Ikon={kunci ? LockIcon : PlusIcon} gaya={kunci ? 'kedua' : 'utama'} teks="Bikin peran" luar={lebar >= 600 && { alignSelf: 'flex-start' }} onTekan={() => (kunci ? aturNaik(kunci) : buka(KOSONG))} />
        <PanelKunciPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); buka(KOSONG); }} />
        <Daftar>{isi.map((p, n) => {
          const menu = modul.filter((m) => cariModul(m.kunci)!.halaman && p.hak[m.kunci]).length;
          return <Baris key={p.id} n={n} onTekan={p.id === PEMILIK ? undefined : () => buka(p)} depan={<Inisial kotak nama={p.nama} n={p.bawaan ? 0 : 1} />} judul={p.nama} ket={p.id === PEMILIK ? 'Bisa semuanya, nggak bisa dikurangi.' : p.keterangan || `Bisa buka ${menu} menu`} kanan={p.id === PEMILIK ? <Lencana teks="Tetap" /> : <><B>{menu} menu</B><T s={16} w="sekunder">{p.dipakai ? `${p.dipakai} orang` : 'Belum dipakai'}</T></>} />;
        })}</Daftar>
        <Panel buka={!!dibuka} onBuka={() => buka(null)} judul={dibuka?.id ? `Atur ${dibuka.nama}` : 'Bikin peran'}>{dibuka && <AturPeran key={dibuka.id} awal={dibuka} semua={isi} onBeres={beres} />}</Panel>
      </>
    )}</Ambil>
  );
}
function AturPeran({ awal, semua, onBeres }: { awal: Terpakai; semua: Terpakai[]; onBeres: (pesan: string) => void }) {
  const { bisnis, modul } = useRuang();
  const [hak, aturHak] = useState<Record<string, Hak>>(awal.hak);
  const [khusus, aturKhusus] = useState<IzinKhusus[]>(awal.khusus);
  const [batas, aturBatas] = useState(String(awal.batas_diskon ?? 0));
  const [contek, aturContek] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const isi = modul.map((m) => cariModul(m.kunci)!).filter((m) => m.halaman && m.kunci !== 'ringkasan' && m.kunci !== 'fitur');
  const ubah = (kunci: string, h: string) => aturHak((lama) => { const { [kunci]: _, ...sisa } = lama; return rapikanHak(h ? { ...sisa, [kunci]: h as Hak } : sisa); });
  const pakai = (p: PeranUsaha) => { aturHak(p.hak); aturKhusus(p.khusus); aturBatas(String(p.batas_diskon ?? 0)); };
  return (
    <>
      <Formulir tombol="Simpan" kirim={(d) => layanan.simpanPeran(bisnis.id, awal.id || null, { nama: d('nama'), keterangan: d('keterangan'), hak, khusus, batas_diskon: Number(batas || 0) })} onBeres={(p) => onBeres(`Akses ${p.nama} udah disimpan`)}>
        {(salah) => <>
          <Isian label="Nama peran" name="nama" awal={awal.nama} maks={40} contoh="Misalnya: Kasir senior" salah={salah.nama} />
          <Isian label="Tugasnya" opsional name="keterangan" awal={awal.keterangan} maks={120} />
          {!awal.id && <IsianPilih label="Contek dari peran lain" nilai={contek} onUbah={(id) => { aturContek(id); pakai(semua.find((x) => x.id === id) ?? KOSONG); }} opsi={[{ nilai: '', teks: 'Mulai dari kosong' }, ...semua.filter((p) => p.id !== PEMILIK).map((p) => ({ nilai: p.id, teks: p.nama }))]} />}
          <View style={{ gap: 8 }}>
            <Judul s={20}>Uang dan harga</Judul>
            {IZIN_KHUSUS.map((k) => { const mati = k.kunci === 'unduh' && !hak.laporan; return <Saklar key={k.kunci} judul={k.nama} ket={mati ? 'Buka dulu menu Laporan di bawah.' : k.ket} mati={mati} nyala={!mati && khusus.includes(k.kunci)} onUbah={(ya) => aturKhusus((l) => (ya ? [...l, k.kunci] : l.filter((x) => x !== k.kunci)))} />; })}
          </View>
          <Isian label="Diskon paling besar" name="batas_diskon" jenis="angka" maks={3} pilihIsi nilai={batas} onUbah={(t) => aturBatas(angkaSaja(t).slice(0, 3))} bantu={`${Number(batas) ? `Boleh kasih diskon sampai ${batas}%.` : 'Nggak boleh kasih diskon sendiri.'} Lebih dari itu, atau di bawah modal, harus disetujui dulu.`} salah={salah.batas_diskon} />
          <View style={{ gap: 6 }}>
            <Judul s={20}>Menu yang bisa dibuka</Judul>
            <T s={16} w="sekunder">Beranda selalu kebuka. Buka Kasir atau Stok berarti daftar barang ikut kelihatan.</T>
            {isi.map((m, n) => { const I = ikonModul(m.kunci); const h = hak[m.kunci]; return (
              <View key={m.kunci} style={{ minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: n ? 2 : 0, borderColor: W.abu }}>
                <Kotak tengah alas={h ? 'mint' : 'abu'} r={16} style={{ width: 44, height: 44 }}><I size={21} color={h ? W.teks : W.sekunder} strokeWidth={2.2} /></Kotak><B style={{ flex: 1 }}>{m.nama}</B>
                <PilihKecil label={`Akses ${m.nama}`} alas={h ? 'mint' : 'abu'} style={{ width: 148 }} nilai={(h ?? '') as string} onUbah={(x) => ubah(m.kunci, x)} opsi={[{ nilai: '', teks: 'Nggak bisa' }, ...pilihanHak(m.kunci).map((x) => ({ nilai: x as string, teks: NAMA_HAK[x] }))]} />
              </View>); })}
          </View>
          {awal.dipakai > 0 && <Catatan>Perubahannya langsung berlaku buat {awal.dipakai} orang.</Catatan>}
        </>}
      </Formulir>
      <GalatUmum pesan={galat} />
      {awal.bawaan && <Tombol gaya="kedua" teks="Balikin ke akses awal" onTekan={() => { pakai(peranAwal().find((p) => p.id === awal.id)!); kabari('Akses awal dipasang. Simpan kalau udah cocok.'); }} />}
      {awal.id && !awal.bawaan && <TombolYakin teks="Hapus peran ini" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusPeran(bisnis.id, awal.id); if (h.ok) onBeres(`Peran ${awal.nama} dihapus`); else aturGalat(h.galat.pesan); }} />}
    </>
  );
}
