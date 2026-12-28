import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon, PlusIcon } from 'lucide-react-native';
import { alurCabang } from '@bantu/data/alur';
import { hariIni } from '@bantu/data/batch';
import { JATAH, jatahKelas, pesertaKelas, sesiBerikut } from '@bantu/data/kelas';
import type { Kelas, Kerjaan } from '@bantu/data/tipe';
import { sehari, hariMinggu } from '@bantu/data/waktu';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Keadaan, Lencana } from '@/ui/daftar';
import { Batang, Naik, rupiah } from '@/ui/gerak';
import { Formulir, GalatUmum, Isian, IsianJam, IsianPilih, IsianTanggal } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { useLayar, W } from '@/ui/warna';
import { Duduk, IsianSaran, IsianUang, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { namaHari, PilihHari } from '@/komponen/hari';
import { useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { sisaBayar, type Kerja } from './dasar';

const jam = (t: string) => t.replace(':', '.');
type Buka = { mode: 'absen' | 'daftar' | 'atur'; id: string | null };

/* Kelas: kursinya kelihatan, jadi langsung ketahuan masih bisa nerima murid atau nggak. */
export function DaftarKelas({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, cabang, hak, muatUlang } = useRuang();
  const { isi: lebar } = useLayar();
  const [buka, aturBuka] = useState<Buka | null>(null);
  const kelas = (bisnis.kelas ?? []).filter((k) => k.cabang_id === cabang);
  const x = kelas.find((k) => k.id === buka?.id);
  const bisaKelola = hak('jadwal') === 'kelola';
  const selesai = async (pesan: string) => { aturBuka(null); await muatUlang(); kabari(pesan); };
  const tambah = <Tombol Ikon={PlusIcon} teks="Bikin kelas" onTekan={() => aturBuka({ mode: 'atur', id: null })} />;
  return (
    <>
      {!kelas.length ? <Keadaan gambar="label" judul="Belum ada kelas" tindakan={bisaKelola && tambah}>Tentuin hari, jam, dan jumlah kursinya. Muridnya tinggal didaftarin.</Keadaan> : <>
        {bisaKelola && tambah}
        <Petak kolom={lebar >= 1080 ? 3 : lebar >= 640 ? 2 : 1} gap={12}>{kelas.map((k, n) => {
          const murid = pesertaKelas(isi, k.id).length;
          const kosong = k.kapasitas - murid;
          const berikut = sesiBerikut(k);
          const kini = !!berikut && sehari(berikut.mulai);
          return (
            <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={28} p={20} gap={14} style={{ flex: 1, justifyContent: 'space-between' }}>
              <View style={{ gap: 3 }}><Kotak baris antara gap={10} style={{ alignItems: 'flex-start' }}><Judul style={{ flex: 1 }}>{k.nama}</Judul><Lencana nada={kosong <= 0 ? 'penting' : kosong <= 2 ? 'tunggu' : 'aman'} teks={kosong > 0 ? `${kosong} kursi lagi` : 'Penuh'} /></Kotak><T>{namaHari(k.hari)}, {jam(k.mulai)} sampai {jam(k.selesai)}</T>{!!k.pengajar && <T s={16} w="sekunder">Sama {k.pengajar}</T>}</View>
              <View accessibilityLabel={`${murid} dari ${k.kapasitas} kursi terisi`} style={{ gap: 9 }}>{k.kapasitas <= 30 ? <Kotak baris lipat gap={5}>{Array.from({ length: k.kapasitas }, (_, i) => <View key={i} style={{ width: 22, height: 22, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, backgroundColor: i < murid ? W.hijau : W.garis }} />)}</Kotak> : <Batang t={22} bagian={murid / k.kapasitas} />}<T s={16}><B>{murid} dari {k.kapasitas}</B> kursi terisi</T></View>
              <View style={{ gap: 8 }}>{murid > 0 && kerja.bisaGerak && <Tombol u="besar" gaya={kini ? 'utama' : 'kedua'} teks={kini ? 'Absen hari ini' : 'Murid dan absen'} onTekan={() => aturBuka({ mode: 'absen', id: k.id })} />}
                <Kotak baris gap={8}>{kerja.bisaAtur && <Tombol penuh gaya={murid ? 'abu' : 'utama'} mati={kosong <= 0} teks="Tambah murid" onTekan={() => aturBuka({ mode: 'daftar', id: k.id })} style={{ paddingHorizontal: 10 }} />}{bisaKelola && <Tombol penuh gaya="abu" teks="Atur" onTekan={() => aturBuka({ mode: 'atur', id: k.id })} />}</Kotak></View>
            </Kotak></Naik>
          );
        })}</Petak></>}
      <Panel buka={buka?.mode === 'absen' && !!x} onBuka={() => aturBuka(null)} judul={x?.nama ?? ''} ket={x ? `${namaHari(x.hari)}, ${jam(x.mulai)}` : undefined}>{x && <Absen kelas={x} isi={isi} kerja={kerja} />}</Panel>
      <Panel buka={buka?.mode === 'daftar' && !!x} onBuka={() => aturBuka(null)} judul="Murid baru" ket={x ? `Masuk ke ${x.nama}` : undefined}>{x && <Daftarkan kelas={x} onBeres={(k) => { aturBuka(null); kerja.taruh(k); void kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} dapat kursi di ${x.nama}`); }} />}</Panel>
      <Panel buka={buka?.mode === 'atur'} onBuka={() => aturBuka(null)} judul={x ? `Atur ${x.nama}` : 'Kelas baru'}>{buka?.mode === 'atur' && <AturKelas key={x?.id} awal={x} onBeres={(k) => { void selesai(`${k.nama} udah disimpan`); kerja.dari.ulang(); }} onHapus={() => void selesai('Kelasnya dihapus')} />}</Panel>
    </>
  );
}
/** Satu ketukan satu pertemuan. Kalau salah tekan, tekan lagi buat batalin. */
function Absen({ kelas, isi, kerja }: { kelas: Kelas; isi: Kerjaan[]; kerja: Kerja }) {
  const [tanggal, aturTanggal] = useState(hariIni());
  /* Yang pertemuan terakhirnya baru diabsen tetap kelihatan, supaya masih bisa dibatalkan. */
  const murid = isi.filter((k) => k.kelas_id === kelas.id && !k.dibatalkan && (k.tahap !== 'Selesai' || k.hadir?.includes(tanggal))).sort((a, b) => (a.pelanggan ?? '').localeCompare(b.pelanggan ?? ''));
  const datang = murid.filter((k) => k.hadir?.includes(tanggal)).length;
  const cocok = kelas.hari.includes(hariMinggu(tanggal));
  return (
    <View style={{ gap: 14 }}>
      <IsianTanggal label="Tanggal pertemuan" nilai={tanggal} onUbah={(t) => { if (t > hariIni()) { ingatkan('Absennya diisi pas harinya, ya.'); return; } aturTanggal(t || hariIni()); }} bantu={cocok ? undefined : `Kelas ini biasanya ${namaHari(kelas.hari)}.`} />
      <Kotak alas="mint" r={24} px={20} py={14}><T s={16}>Yang datang {formatPanjang(`${tanggal}T12:00:00`)}</T><T x s={30} angka>{datang} dari {murid.length}</T></Kotak>
      <View style={{ gap: 8 }}>{murid.map((k) => {
        const ada = !!k.hadir?.includes(tanggal);
        const sisa = jatahKelas(k) - (k.hadir?.length ?? 0);
        return (
          <Kotak key={k.id} baris gap={10} alas={ada ? 'mint' : 'abu'} r={22} p={9} style={{ paddingLeft: 16 }}>
            <Tekan skala={0.98} label={`Buka ${k.pelanggan}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} luar={{ flex: 1, minWidth: 0 }} style={{ minHeight: 44, justifyContent: 'center' }}><B numberOfLines={1}>{k.pelanggan}</B><T s={16} b={sisa <= 1} w={sisa <= 1 ? 'teks' : 'sekunder'}>{sisa > 0 ? `Sisa ${sisa} pertemuan` : 'Paketnya habis'}{sisaBayar(k) > 0 && `, kurang ${rupiah(sisaBayar(k))}`}</T></Tekan>
            <Tombol gaya={ada ? 'utama' : 'putih'} Ikon={ada ? CheckIcon : undefined} mati={kerja.sibuk === k.id} teks="Hadir" label={`${k.pelanggan} hadir`} onTekan={() => void kerja.jalankan(k, () => layanan.absen(kerja.cabang, k.id, tanggal, ada), ada ? `Absen ${k.pelanggan} dibatalin` : undefined, 'Selesai')} />
          </Kotak>
        );
      })}</View>
    </View>
  );
}
function Daftarkan({ kelas, onBeres }: { kelas: Kelas; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const paket = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  const [pilih, aturPilih] = useState('');
  const [nama, aturNama] = useState('');
  const [muka, aturMuka] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const b = paket.find((x) => x.id === pilih);
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === nama.trim().toLowerCase())?.kelompok;
  const { total } = useHitungPilih(b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1', total: '' }] : [], paket, null, kelompok);
  const tagih = useTagihan('jadwal', total, undefined, true);
  /* Kursinya dikunci setelah lunas, jadi uangnya langsung diisi penuh. Tetap bisa diganti. */
  const diawal = alurCabang(bisnis, cabang).some((a) => a.kelas && a.lunas);
  const uangnya = boleh('kas') && total > 0 ? muka ?? (diawal ? String(tagih.tagihan) : '') : '';
  /* Nama paket seperti "8 pertemuan" langsung mengisi jatahnya. */
  const tebak = /(\d+)\s*(x|kali|pertemuan|sesi)/i.exec(b?.nama ?? '')?.[1];
  return (
    <Formulir tombol="Daftarin" onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'jadwal', { judul: '', pelanggan: d('pelanggan'), total: '', dibayar: uangnya || '0', cara_bayar: cara, kelas_id: kelas.id, barang: b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }] : [], rincian: { [JATAH]: d('jatah') } })}>
      {(salah) => <>
        <GalatUmum pesan={salah.kelas_id ?? null} />
        <IsianSaran label="Nama muridnya" name="pelanggan" maks={80} saran={kenal.data?.isi.map((p) => p.nama) ?? []} onUbah={aturNama} salah={salah.pelanggan} />
        <IsianPilih label="Ambil paket apa?" nilai={pilih} onUbah={aturPilih} salah={salah.barang} bantu={katalog.data && !paket.length ? 'Isi dulu paketnya di menu Barang dan layanan.' : undefined} opsi={[{ nilai: '', teks: 'Pilih paket' }, ...paket.map((x) => ({ nilai: x.id, teks: x.nama, ket: rupiah(Number(x.satuan[0]!.harga)) }))]} />
        <Isian key={pilih} label="Berapa pertemuan?" name="jatah" jenis="angka" maks={3} awal={tebak ?? '8'} bantu="Berkurang satu tiap kali muridnya hadir." salah={salah[`rincian.${JATAH}`]} />
        {total > 0 && <Kotak baris antara lipat alas="mint" r={24} px={20} py={14} gap={8}><T>Biayanya</T><T x s={28} angka>{rupiah(total)}</T></Kotak>}
        <BiayaKerja t={tagih} />
        {boleh('kas') && total > 0 && <><IsianUang label="Dibayar sekarang" opsional nilai={uangnya} onUbah={aturMuka} bantu={diawal ? 'Kursinya dikunci setelah lunas.' : 'Harus lunas sebelum pertemuan terakhir.'} salah={salah.dibayar} />{!!Number(uangnya) && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
      </>}
    </Formulir>
  );
}
function AturKelas({ awal, onBeres, onHapus }: { awal?: Kelas; onBeres: (k: Kelas) => void; onHapus: () => void }) {
  const { cabang } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [hari, aturHari] = useState<number[]>(awal?.hari ?? []);
  const [guru, aturGuru] = useState(awal?.pengajar ?? '');
  const [mulai, aturMulai] = useState(awal?.mulai ?? '16:00');
  const [selesai, aturSelesai] = useState(awal?.selesai ?? '17:30');
  return (
    <>
      <Formulir tombol="Simpan kelas" onBeres={onBeres} kirim={(d) => layanan.simpanKelas(cabang, awal?.id ?? null, { nama: d('nama'), kapasitas: Number(d('kapasitas') || 'x'), pengajar: guru || null, hari, mulai, selesai })}>
        {(salah) => <>
          <Isian label="Nama kelasnya" name="nama" maks={60} contoh="Matematika SMP" awal={awal?.nama} salah={salah.nama} />
          <Isian label="Berapa kursi?" name="kapasitas" jenis="angka" maks={4} contoh="12" awal={awal ? String(awal.kapasitas) : ''} salah={salah.kapasitas} />
          <PilihHari label="Hari apa aja?" nilai={hari} onUbah={aturHari} salah={salah.hari} />
          <View style={{ gap: 6 }}><Duduk><IsianJam label="Mulai" nilai={mulai} onUbah={aturMulai} /><IsianJam label="Selesai" nilai={selesai} onUbah={aturSelesai} /></Duduk><Galat>{salah.jam}</Galat></View>
          <IsianPilih label="Siapa yang ngajar?" opsional nilai={guru} onUbah={aturGuru} salah={salah.pengajar} bantu={orang.data && !orang.data.length ? 'Tambah pengajarnya di menu Karyawan.' : undefined} opsi={[{ nilai: '', teks: 'Belum ditentuin' }, ...[...new Set([...(orang.data ?? []), ...(awal?.pengajar ? [awal.pengajar] : [])])].map((n) => ({ nilai: n, teks: n }))]} />
        </>}
      </Formulir>
      {awal && <TombolYakin gaya="abu" teks="Hapus kelas" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKelas(cabang, awal.id); if (h.ok) onHapus(); else ingatkan(h.galat.pesan); }} />}
    </>
  );
}
