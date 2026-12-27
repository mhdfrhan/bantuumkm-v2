import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { hariIniTeks } from '@bantu/data/harga';
import type { BiayaRutin, Pengeluaran } from '@bantu/data/tipe';
import { sehari } from '@bantu/data/waktu';
import { angkaSaja, formatTanggal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { Batang, rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih, IsianTanggal } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { useLayar } from '@/ui/warna';
import { IsianUang, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { useSampah } from '@/komponen/sampah';

const KELOMPOK = ['Bahan', 'Perlengkapan', 'Transport', 'Listrik dan air', 'Sewa tempat', 'Gaji', 'Lainnya'].map((k) => ({ nilai: k, teks: k }));
const NAMA_CARA = { tunai: 'tunai', qris: 'QRIS', transfer: 'transfer', nanti: 'belum dibayar' } as const;
function Rutin({ isi, boleh, onTambah, onUbah, onBayar }: { isi: BiayaRutin[]; boleh: boolean; onTambah: () => void; onUbah: (r: BiayaRutin) => void; onBayar: (r: BiayaRutin) => void }) {
  const { isi: lebar } = useLayar();
  if (!isi.length && !boleh) return null;
  const kini = hariIniTeks();
  return (
    <Kartu alas="krem" judul="Biaya rutin" kanan={boleh && <Tombol gaya="putih" u="kecil" Ikon={PlusIcon} teks="Tambah" onTekan={onTambah} />}>
      {isi.length ? <Petak kolom={lebar >= 820 ? 2 : 1} gap={8}>{[...isi].sort((a, b) => a.berikutnya.localeCompare(b.berikutnya)).map((r) => (
        <Kotak key={r.id} alas="putih" r={22} p={16} gap={12}><View><B>{r.untuk}</B><T s={16} w="sekunder">{rupiah(Number(r.jumlah))} tiap {r.tiap}</T><T s={16} b={r.berikutnya <= kini} w={r.berikutnya <= kini ? 'bahaya' : 'sekunder'}>{r.berikutnya < kini ? 'Lewat dari' : r.berikutnya === kini ? 'Hari ini,' : 'Berikutnya'} {formatTanggal(`${r.berikutnya}T00:00:00`)}</T></View>
          {boleh && <Kotak baris gap={8}><Tombol penuh u="kecil" gaya="kedua" teks="Ubah" label={`Ubah ${r.untuk}`} onTekan={() => onUbah(r)} /><Tombol penuh u="kecil" teks="Bayar" label={`Bayar ${r.untuk}`} onTekan={() => onBayar(r)} /></Kotak>}</Kotak>))}</Petak>
        : <T>Sewa tempat, listrik, internet, gaji. Catat sekali, nanti kami ingatkan.</T>}
    </Kartu>
  );
}
function FormRutin({ awal, onBeres }: { awal: BiayaRutin | null; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  return (
    <>
      <Formulir tombol="Simpan" onBeres={() => onBeres('Biaya rutinnya disimpan')} kirim={(d) => layanan.simpanRutin(cabang, awal?.id ?? null, { untuk: d('untuk'), kelompok: d('kelompok'), jumlah: angkaSaja(d('jumlah')), tiap: d('tiap') as BiayaRutin['tiap'], berikutnya: d('berikutnya') })}>
        {(salah) => <>
          <Isian label="Buat apa?" name="untuk" maks={100} contoh="Misalnya: sewa ruko" awal={awal?.untuk} salah={salah.untuk} />
          <IsianUang label="Berapa?" name="jumlah" awal={awal?.jumlah} salah={salah.jumlah} />
          <IsianPilih label="Kelompoknya" name="kelompok" awal={awal?.kelompok ?? 'Sewa tempat'} opsi={KELOMPOK} />
          <IsianPilih label="Tiap" name="tiap" awal={awal?.tiap ?? 'bulan'} opsi={[{ nilai: 'bulan', teks: 'Bulan' }, { nilai: 'minggu', teks: 'Minggu' }]} />
          <IsianTanggal label="Bayar berikutnya" name="berikutnya" awal={awal?.berikutnya ?? hariIniTeks()} salah={salah.berikutnya} />
        </>}
      </Formulir>
      {awal && <TombolYakin teks="Hapus biaya rutin" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusRutin(cabang, awal.id); if (h.ok) onBeres(`${awal.untuk} dihapus`); else ingatkan(h.galat.pesan); }} />}
    </>
  );
}
export default function CatatanPengeluaran() {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`keluar|${cabang}`, () => layanan.pengeluaran(cabang));
  const tetap = useAmbil(`rutin|${cabang}`, () => layanan.biayaRutin(cabang));
  const [tambah, aturTambah] = useState(false);
  const [batal, aturBatal] = useState<Pengeluaran | null>(null);
  const [rutin, aturRutin] = useState<BiayaRutin | 'baru' | null>(null);
  const [bayar, aturBayar] = useState<BiayaRutin | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const ulang = () => { dari.ulang(); tetap.ulang(); };
  const tombol = boleh('pengeluaran') ? <Tombol u="besar" Ikon={PlusIcon} teks="Catat uang keluar" onTekan={() => aturTambah(true)} /> : undefined;
  const sampah = useSampah('Balik ke pengeluaran', { jenis: ['rutin'], kosong: 'Biaya rutin yang kamu hapus nunggu di sini. Uang keluar yang udah dicatat nggak bisa dihapus, cuma bisa dibatalin.', onBalik: ulang }, boleh('pengeluaran'));
  if (sampah.layar) return sampah.layar;
  return (
    <Halaman>
      <Ambil dari={dari}>{({ isi }) => {
        const rutinnya = <Rutin isi={tetap.data?.isi ?? []} boleh={boleh('pengeluaran')} onTambah={() => aturRutin('baru')} onUbah={aturRutin} onBayar={(r) => { aturCara('tunai'); aturBayar(r); }} />;
        if (!isi.length) return <><Keadaan gambar="koin" judul="Belum ada uang keluar" tindakan={tombol}>Parkir, plastik, token listrik, catat aja semua.</Keadaan>{rutinnya}</>;
        const hariIni = isi.filter((p) => !p.dibatalkan && sehari(p.waktu));
        const per = [...new Set(hariIni.map((p) => p.kelompok))].map((k) => ({ k, n: hariIni.reduce((a, p) => a + (p.kelompok === k ? Number(p.jumlah) : 0), 0) })).sort((a, b) => b.n - a.n);
        return <>
          <DuaKolom kiri={<Kartu alas="peach"><View><T>Uang keluar hari ini</T><Besar nilai={hariIni.reduce((a, p) => a + Number(p.jumlah), 0)} s={50} /></View>{tombol}</Kartu>}
            kanan={per.length > 0 && <Kartu n={1} judul="Paling banyak buat apa?"><View style={{ gap: 16 }}>{per.map((p, n) => <View key={p.k} style={{ gap: 8 }}><Kotak baris antara gap={12}><T style={{ flex: 1 }}>{p.k}</T><B angka>{rupiah(p.n)}</B></Kotak><Batang bagian={p.n / per[0]!.n} n={n} /></View>)}</View></Kartu>} />
          {rutinnya}
          <Judul s={20} style={{ paddingHorizontal: 12, paddingTop: 4 }}>Catatannya</Judul>
          <Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.untuk} ket={`${p.kelompok}, ${NAMA_CARA[p.cara ?? 'tunai']}, ${kapan(p.waktu)}, ${p.oleh}`} kanan={<><B s={18} angka w={p.dibatalkan ? 'sekunder' : 'teks'} style={p.dibatalkan && { textDecorationLine: 'line-through' }}>{rupiah(Number(p.jumlah))}</B>{p.dibatalkan && <Lencana teks="Dibatalin" />}</>} onTekan={boleh('pengeluaran') && !p.dibatalkan ? () => aturBatal(p) : undefined} />)}</Daftar>
        </>;
      }}</Ambil>
      <Panel buka={tambah} onBuka={aturTambah} judul="Catat uang keluar">
        <Formulir tombol="Simpan" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: d('untuk'), kelompok: d('kelompok'), jumlah: angkaSaja(d('jumlah')), cara })} onBeres={(p) => { aturTambah(false); ulang(); kabari(`${rupiah(Number(p.jumlah))} kecatat`); }}>
          {(salah) => <><Isian label="Buat apa?" name="untuk" maks={100} contoh="Misalnya: plastik" salah={salah.untuk} /><IsianUang label="Berapa?" name="jumlah" salah={salah.jumlah} /><IsianPilih label="Kelompoknya" name="kelompok" opsi={KELOMPOK} /><PilihCara nilai={cara} onUbah={aturCara} />{cara === 'tunai' && <T s={16} w="sekunder">Diambil dari uang di laci.</T>}</>}
        </Formulir>
      </Panel>
      <Panel buka={!!rutin} onBuka={() => aturRutin(null)} judul={rutin === 'baru' ? 'Biaya rutin baru' : 'Ubah biaya rutin'} ket="Uangnya baru tercatat keluar setelah kamu bayar.">{rutin && <FormRutin awal={rutin === 'baru' ? null : rutin} onBeres={(pesan) => { aturRutin(null); tetap.ulang(); kabari(pesan); }} />}</Panel>
      {sampah.tombol}
      <Panel buka={!!bayar} onBuka={() => aturBayar(null)} judul={bayar?.untuk ?? ''} ket="Jumlahnya boleh diubah kalau bulan ini beda.">
        {bayar && <Formulir tombol="Udah dibayar" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: bayar.untuk, kelompok: bayar.kelompok, jumlah: angkaSaja(d('jumlah')), cara, rutin_id: bayar.id })} onBeres={() => { aturBayar(null); ulang(); kabari(`${bayar.untuk} udah dibayar`); }}>{(salah) => <><IsianUang label="Berapa?" name="jumlah" awal={bayar.jumlah} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}</Formulir>}
      </Panel>
      <Panel buka={!!batal} onBuka={() => aturBatal(null)} judul={batal?.untuk ?? ''} ket={batal ? `${rupiah(Number(batal.jumlah))}, ${batal.kelompok}, dicatat ${batal.oleh}` : undefined}>
        {batal && <Formulir tombol="Batalin catatan ini" kirim={(d) => layanan.batalkanPengeluaran(cabang, batal.id, d('alasan'))} onBeres={() => { aturBatal(null); dari.ulang(); kabari('Catatannya dibatalin'); }}>{(salah) => <Isian label="Salah catat? Tulis alasannya" name="alasan" maks={200} bantu="Catatannya nggak hilang, cuma nggak ikut dihitung." salah={salah.alasan} />}</Formulir>}
      </Panel>
    </Halaman>
  );
}
