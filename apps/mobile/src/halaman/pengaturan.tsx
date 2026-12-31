import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { PlusIcon, Trash2Icon } from 'lucide-react-native';
import { idBaru } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import { PAPAN_DOKUMEN } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { cariModul, cariSub, semuaSub } from '@bantu/data/peta';
import type { KelompokHarga } from '@bantu/data/tipe';
import { antrean, contoh, layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Kartu, Lencana, Memuat, Rinci } from '@/ui/daftar';
import { Lompat } from '@/ui/gerak';
import { Cari, Formulir, GalatUmum, Isian, Ketikan, PilihKecil } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { Catatan, TombolYakin } from '@/komponen/alat';
import { Akunku } from '@/komponen/akunku';
import { AturNota } from '@/komponen/atur-nota';
import { AturJeda, AturRamai, AturWadah } from '@/komponen/atur-jadwal';
import { AturAlur } from '@/komponen/pilih-alur';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { AturBooking, useBisaBooking } from '@/komponen/booking';
import { AturDokumen } from '@/komponen/dokumen';
import { AturBiaya } from '@/komponen/biaya';
import { AturPoin } from '@/komponen/poin';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { kabarPaket } from '@/lib/paket';

const CARA_SALES = [{ nilai: 'usaha', teks: 'Usaha' }, { nilai: 'bagi', teks: 'Dibagi' }, { nilai: 'sales', teks: 'Sales' }] as const;
/** Kelompok harga dan aturan tambahan harga dari sales, disimpan sekaligus. */
function AturHarga() {
  const { bisnis, muatUlang } = useRuang();
  const [kelompok, aturKelompok] = useState<KelompokHarga[]>(bisnis.kelompok_harga ?? []);
  const [cara, aturCara] = useState(bisnis.sales?.cara ?? 'usaha');
  const ubah = (n: number, isi: Partial<KelompokHarga>) => aturKelompok(kelompok.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  const hilang = (bisnis.kelompok_harga ?? []).filter((k) => !kelompok.some((x) => x.id === k.id));
  return (
    <Kartu n={2} judul="Harga khusus"><T w="sekunder">Bikin kelompoknya di sini, harganya diisi di tiap barang.</T>
      <Formulir tombol="Simpan harga khusus" kirim={(d) => layanan.aturHarga(bisnis.id, { kelompok, sales: { cara, persen: cara === 'bagi' ? Number(d('persen') || 'x') : bisnis.sales?.persen ?? 50 } })} onBeres={async (b) => { aturKelompok(b.kelompok_harga ?? []); await muatUlang(); kabari('Harga khususnya disimpan'); }}>
        {(salah) => <>
          <View style={{ gap: 8 }}><B>Kelompok harga</B>
            {kelompok.map((k, n) => <Kotak key={k.id} alas="abu" r={24} p={12} gap={8}><Kotak baris gap={8}><Ketikan label={`Nama kelompok ${n + 1}`} contoh="Langganan" jenis="teks" rata="left" maks={30} nilai={k.nama} onUbah={(t) => ubah(n, { nama: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus kelompok ${n + 1}`} alas="putih" u={48} onTekan={() => aturKelompok(kelompok.filter((_, i) => i !== n))} /></Kotak><PilihKecil label={`Dipakai buat, kelompok ${n + 1}`} nilai={k.asal ? 'aplikasi' : 'orang'} onUbah={(x) => ubah(n, { asal: x === 'aplikasi' })} opsi={[{ nilai: 'orang', teks: 'Buat pelanggan tertentu' }, { nilai: 'aplikasi', teks: 'Buat aplikasi pesan antar' }]} /></Kotak>)}
            <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah kelompok" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturKelompok([...kelompok, { id: idBaru(), nama: '', asal: false }])} />
            {hilang.length > 0 && <Catatan alas="peach">Harga {hilang.map((k) => k.nama).join(', ')} di semua barang ikut dilepas waktu disimpan.</Catatan>}<Galat>{salah.kelompok}</Galat></View>
          <Pilihan label="Kalau sales jual lebih mahal, selisihnya buat siapa?" opsi={CARA_SALES} nilai={cara} onUbah={aturCara} />
          {cara === 'bagi' && <Isian label="Bagian sales" name="persen" jenis="angka" maks={3} awal={String(bisnis.sales?.persen ?? 50)} bantu="Dalam persen. Sisanya buat usaha." salah={salah.persen} />}
          {cara !== 'usaha' && <T s={16} w="sekunder">Haknya baru jadi milik sales setelah pembelinya bayar. Aturan baru cuma berlaku buat nota berikutnya.</T>}
        </>}
      </Formulir>
    </Kartu>
  );
}
export default function Pengaturan() {
  const { sesi, bisnis, peran, modul, aktif, kunciPaket, muatUlang } = useRuang();
  const router = useRouter();
  const { isi: antre } = antrean.usePakai();
  const [ubah, aturUbah] = useState(false);
  const [biaya, aturBiaya] = useState(false), [nota, aturNota] = useState(false);
  const [jenis, aturJenis] = useState(false);
  const [dariContoh] = useState(() => !!contoh?.dibuka());
  const pemilik = peran === PEMILIK;
  const jadwal = modul.some((m) => m.kunci === 'jadwal');
  const bisaBooking = useBisaBooking();
  const { pengguna, langganan } = sesi;
  const kata = kabarPaket(langganan);
  /* Nota yang belum terkirim ikut hilang kalau datanya dihapus, jadi harus dikirim dulu. */
  const tertahan = () => { if (antre.length) ingatkan(`Masih ada ${antre.length} nota yang belum terkirim. Kirim dulu, ya.`); return antre.length > 0; };
  const profil: [string, string][] = [['Nama usaha', bisnis.nama], ['Jenis usaha', cariSub(bisnis.subkategori)?.nama ?? ''], ['Masuk sebagai', `${pengguna.nama}, ${sesi.penugasan[0]!.jabatan}`], ['Alamat di nota', bisnis.nota.alamat || 'Belum diisi'], ['Ucapan di nota', bisnis.nota.penutup || 'Belum diisi'], ['Nomor WA', pengguna.nomor_wa]];
  return (
    <Halaman>
      <DuaKolom
        kiri={<>
          {/* Karyawan tidak perlu tahu urusan paket. */}
          {pemilik && <Kartu alas={kata.nada === 'penting' ? 'peach' : 'krem'}><View><T>Paket {langganan.paket}</T><T x s={34}>{kata.judul}</T><T style={{ paddingTop: 4 }}>{kata.ket}</T></View><Kotak baris lipat gap={8}><Tombol gaya="putih" teks="Paket dan tagihan" onTekan={() => router.replace('/paket' as never)} /><Tombol gaya="putih" teks="Fitur tambahan" onTekan={() => router.replace('/tambahan' as never)} /></Kotak></Kartu>}
          <Kartu n={1} judul="Profil usaha"><Rinci isi={profil} />{pemilik && <Kotak baris lipat gap={8}><Tombol gaya="kedua" teks="Ganti nama usaha" onTekan={() => aturUbah(true)} /><Tombol gaya="kedua" teks="Atur nota" onTekan={() => aturNota(true)} /><Tombol gaya="kedua" teks="Biaya di nota" onTekan={() => aturBiaya(true)} /><Tombol gaya="kedua" teks="Ganti jenis usaha" onTekan={() => aturJenis(true)} /></Kotak>}</Kartu>
          {pemilik && <AturAlur />}
          {pemilik && <AturHarga />}
          {pemilik && kunciPaket('dokumen') === null && PAPAN_DOKUMEN.some((m) => aktif(m)) && <AturDokumen />}
          {pemilik && bisaBooking && kunciPaket('booking') === null && <AturBooking />}
          {pemilik && aktif('poin') && <AturPoin />}
          {pemilik && jadwal && <AturJeda />}
          {pemilik && jadwal && !khas(bisnis.subkategori).kelas && <AturRamai />}
          {pemilik && (khas(bisnis.subkategori).wadah.length > 0 || !!bisnis.wadah?.length) && <AturWadah />}
        </>}
        kanan={<>
          <Kartu n={1} judul="Keamanan akun"><Akunku /></Kartu>
          <Kartu n={2} judul="Menu yang aktif"><T w="sekunder">Disusun dari jenis usahamu.</T><Kotak baris lipat gap={8}>{modul.filter((m) => cariModul(m.kunci)!.halaman).map((m, n) => <Lompat key={m.kunci} n={n}><Kotak alas="mint" r={12} px={13} py={7}><B s={16}>{cariModul(m.kunci)!.nama}</B></Kotak></Lompat>)}</Kotak>{pemilik && <Tombol gaya="kedua" teks="Atur fitur" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.replace('/fitur' as never)} />}</Kartu>
          {/* Alat uji coba. Dihapus sebelum rilis, lihat docs/project/SEBELUM_RILIS.md. */}
          {!!contoh && <Kartu n={3} judul="Data di HP ini"><T w="sekunder">Selama masa uji coba, semua yang kamu catat cuma tersimpan di HP ini. Orang lain nggak bisa lihat, dan datanya hilang kalau aplikasinya dihapus.</T>
            {dariContoh && <TombolYakin teks="Balikin data contoh" yakin="Yakin? Perubahanmu di sini hilang" onYakin={async () => { if (tertahan()) return; if (contoh?.ulangi()) { await muatUlang(); router.replace('/ringkasan' as never); kabari('Data contohnya udah balik'); } else kabari('Belum bisa dibalikin. Coba lagi, ya.'); }} />}
            <TombolYakin teks="Hapus semua data" yakin="Yakin? Semua usaha di HP ini hilang" onYakin={async () => { if (tertahan()) return; contoh?.hapusSemua(); router.replace('/masuk'); }} />
          </Kartu>}
        </>} />
      <Panel buka={ubah} onBuka={aturUbah} judul="Ganti nama usaha">
        <Formulir tombol="Simpan" kirim={(d) => layanan.ubahBisnis(bisnis.id, { nama: d('nama'), nota: { alamat: bisnis.nota.alamat, telepon: bisnis.nota.telepon, penutup: bisnis.nota.penutup } })} onBeres={async () => { aturUbah(false); await muatUlang(); kabari('Udah disimpan'); }}>
          {(salah) => <><Isian label="Nama usaha" name="nama" maks={80} awal={bisnis.nama} salah={salah.nama} /></>}
        </Formulir>
      </Panel>
      <Panel buka={nota} onBuka={aturNota} judul="Atur nota" ket="Kepakai di nota cetak dan nota digital.">{nota && <AturNota onBeres={async () => { aturNota(false); await muatUlang(); }} />}</Panel>
      <Panel buka={biaya} onBuka={aturBiaya} judul="Biaya di nota" ket="Berlaku buat nota berikutnya. Semuanya boleh dikosongin.">{biaya && <AturBiaya onBeres={async () => { aturBiaya(false); await muatUlang(); }} />}</Panel>
      <Panel buka={jenis} onBuka={aturJenis} judul="Ganti jenis usaha" ket="Catatan lamamu nggak ada yang hilang.">{jenis && <GantiJenis onBeres={async (nama) => { aturJenis(false); await muatUlang(); kabari(`Menunya udah ngikutin ${nama}`); }} />}</Panel>
    </Halaman>
  );
}
/** Lihat dulu yang berubah, baru pindah. */
function GantiJenis({ onBeres }: { onBeres: (nama: string) => Promise<void> }) {
  const { bisnis } = useRuang();
  const router = useRouter();
  const [cari, aturCari] = useState('');
  const [pilih, aturPilih] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const { data: d } = useAmbil(`jenis|${pilih}`, () => layanan.pratinjauJenis(bisnis.id, pilih ?? bisnis.subkategori!));
  const kata = cari.trim().toLowerCase();
  const daftar = semuaSub.filter((s) => s.kunci !== bisnis.subkategori && (kata ? [s.nama, ...s.kata_kunci].some((x) => x.toLowerCase().includes(kata)) : s.pola === bisnis.pola)).slice(0, 12);
  const bantuan = () => router.replace('/bantuan' as never);
  if (!pilih) return <>
    <View style={{ gap: 8 }}><B>Usahamu sekarang apa?</B><Cari alas="abu" nilai={cari} onUbah={aturCari} teks="Misalnya: ayam geprek" style={{ flexBasis: 'auto', flexGrow: 0 }} /></View>
    <View>{daftar.map((s, n) => <Baris key={s.kunci} n={n} judul={s.nama} ket={s.kata_kunci.slice(0, 3).join(', ')} onTekan={() => aturPilih(s.kunci)} />)}</View>
    {!daftar.length && <View style={{ gap: 12 }}><T>Belum ketemu. Coba kata lain, atau tanya tim kami.</T><Tombol gaya="kedua" teks="Tanya tim kami" onTekan={bantuan} /></View>}
  </>;
  const nama = cariSub(pilih)!.nama;
  const ganti = async () => { aturSibuk(true); aturGalat(null); const h = await layanan.gantiJenis(bisnis.id, pilih); aturSibuk(false); if (h.ok) await onBeres(nama); else aturGalat(h.galat.pesan); };
  const kelompok = d ? ([['Menu baru', d.masuk, 'mint'], ['Nggak muncul lagi', d.hilang, 'krem'], ['Fitur tambahan yang nggak kepakai', d.berhenti, 'peach']] as const).filter(([, x]) => x.length) : [];
  return <>
    <T x s={28}>{nama}</T>
    {!d ? <Memuat /> : d.halangan ? <><Catatan alas="peach">{d.halangan}</Catatan>{d.bantuan && <Tombol u="besar" teks="Minta dibantu tim" onTekan={bantuan} />}</> : <>
      {kelompok.map(([t, x, w]) => <View key={t} style={{ gap: 8 }}><B>{t}</B><Kotak baris lipat gap={8}>{x.map((m) => <Kotak key={m} alas={w} r={12} px={13} py={7}><B s={16}>{cariModul(m)?.nama ?? m}</B></Kotak>)}</Kotak></View>)}
      {!d.masuk.length && !d.hilang.length && <T>Menunya sama aja, cuma pilihan awalnya yang ngikutin.</T>}
      <GalatUmum pesan={galat} />
      <Tombol u="besar" mati={sibuk} teks={sibuk ? 'Lagi disusun' : 'Ganti sekarang'} onTekan={() => void ganti()} />
    </>}
    <Tombol gaya="polos" teks="Pilih yang lain" onTekan={() => aturPilih(null)} />
  </>;
}
