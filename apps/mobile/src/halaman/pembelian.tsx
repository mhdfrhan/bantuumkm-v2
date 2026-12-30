import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { hariIniTeks, hitungBelanja } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { belanjaAI } from '@bantu/data/isi-ai';
import type { Belanja, IsiAI, Pemasok } from '@bantu/data/tipe';
import { angkaSaja, desimal, formatTanggal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Galat, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana, Rinci } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { rupiah, Samping } from '@/ui/gerak';
import { Formulir, GalatUmum, Isian, IsianTanggal, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { PakaiAI } from '@/komponen/isi-ai';
import { Catatan, IsianSaran, IsianUang, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { samarkan } from '@/komponen/foto-barang';
import { Halaman } from '@/komponen/kerangka';
import { JumlahBaris, PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { useSampah } from '@/komponen/sampah';

type Mode = 'lihat' | 'terima' | 'bayar' | 'balik' | 'retur' | 'batal';
const TAB = [{ nilai: 'belanja', teks: 'Belanja' }, { nilai: 'pemasok', teks: 'Pemasok' }] as const;
const jalan = (b: Belanja) => b.status === 'dipesan' || b.status === 'sebagian';
/** Yang masih bisa dibayar, termasuk uang muka sebelum barangnya datang. */
const belumLunas = (b: Belanja) => { if (!b.bayar || b.status === 'dibatalkan') return 0; const h = hitungBelanja(b); return Number(b.total) - h.balik - h.dibayar; };
const tempo = (b: Belanja) => (b.jatuh_tempo && belumLunas(b) > 0 ? `${b.jatuh_tempo < hariIniTeks() ? 'Lewat tempo' : 'Bayar sebelum'} ${formatTanggal(`${b.jatuh_tempo}T00:00:00`)}` : null);
export default function Pembelian() {
  const { boleh } = useRuang();
  const { isi: lebar } = useLayar();
  const [tab, aturTab] = useState<'belanja' | 'pemasok'>('belanja');
  const [tambah, aturTambah] = useState(false);
  const [putaran, putar] = useState(0);
  const luas = lebar >= 600;
  const sampah = useSampah('Balik ke pemasok', { jenis: ['pemasok'], kosong: 'Pemasok yang kamu hapus nunggu di sini, jadi masih bisa dibalikin.', onBalik: () => putar((n) => n + 1) }, boleh('pembelian') && tab === 'pemasok');
  if (sampah.layar) return sampah.layar;
  return (
    <Halaman>
      <View style={{ flexDirection: luas ? 'row' : 'column', gap: 10, justifyContent: 'space-between' }}><Pilihan tanpaLabel label="Bagian" alas="putih" opsi={TAB} nilai={tab} onUbah={aturTab} style={luas && { width: 300 }} />{boleh('pembelian') && <Tombol Ikon={PlusIcon} teks="Catat belanja" onTekan={() => aturTambah(true)} />}</View>
      {tab === 'belanja' ? <DaftarBelanja key={putaran} /> : <DaftarPemasok key={putaran} />}
      {sampah.tombol}
      <Panel buka={tambah} onBuka={aturTambah} judul="Catat belanja" ket="Stoknya baru nambah waktu barangnya datang."><FormBelanja onBeres={() => { aturTambah(false); aturTab('belanja'); putar((n) => n + 1); kabari('Belanjaannya kecatat'); }} /></Panel>
    </Halaman>
  );
}
function DaftarBelanja() {
  const { cabang, boleh } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil(`belanja|${cabang}`, () => layanan.belanja(cabang));
  const [buka, aturBuka] = useState<{ id: string; mode: Mode } | null>(null);
  const b = dari.data?.isi.find((x) => x.id === buka?.id);
  return <>
    <Ambil dari={dari}>{({ isi }) => {
      if (!isi.length) return <Keadaan gambar="truk" judul="Belum ada belanjaan">Catat yang kamu pesan. Begitu barangnya datang, stoknya nambah sendiri.</Keadaan>;
      const beres = isi.filter((x) => !jalan(x));
      const tagihan = isi.reduce((a, x) => a + Math.max(x.bayar && x.status !== 'dibatalkan' ? hitungBelanja(x).sisa : 0, 0), 0);
      return <>
        {tagihan > 0 && <Kartu alas="krem"><View><T>Belum dibayar ke pemasok</T><Besar nilai={tagihan} /></View></Kartu>}
        {isi.filter(jalan).map((x, n) => { const t = tempo(x); return (
          <Kartu key={x.id} n={n} alas="biru" style={{ overflow: 'hidden' }}>
            <View style={{ position: 'absolute', right: lebar >= 600 ? 20 : 8, top: lebar >= 600 ? 14 : 8 }}><Samping n={3}><Gambar nama="truk" u={lebar >= 600 ? 190 : 100} kecil={lebar < 600} /></Samping></View>
            <View style={{ maxWidth: '64%', gap: 3 }}><T>{x.status === 'sebagian' ? 'Baru datang sebagian' : 'Lagi di jalan'}</T><Judul s={26}>{x.dari}</Judul><T style={{ paddingTop: 4 }}>{x.ringkas}</T><B angka>{rupiah(Number(x.total))}</B>{t && <T>{t}</T>}</View>
            <Kotak baris lipat gap={8}>{boleh('pembelian') && <Tombol teks={x.status === 'sebagian' ? 'Sisanya datang' : 'Udah datang'} onTekan={() => aturBuka({ id: x.id, mode: 'terima' })} />}<Tombol gaya="putih" teks="Rinciannya" onTekan={() => aturBuka({ id: x.id, mode: 'lihat' })} /></Kotak>
          </Kartu>); })}
        {beres.length > 0 && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 12, paddingTop: 4 }}>Yang udah datang</Judul><Daftar>{beres.map((x, n) => { const kurang = belumLunas(x); return <Baris key={x.id} n={n} onTekan={() => aturBuka({ id: x.id, mode: 'lihat' })} judul={x.dari} ket={`${x.ringkas}\n${tempo(x) ?? kapan(x.waktu)}`} kanan={<><B angka>{rupiah(Number(x.total))}</B><Lencana nada={x.status === 'dibatalkan' ? 'biasa' : kurang ? 'tunggu' : 'aman'} teks={x.status === 'dibatalkan' ? 'Dibatalin' : kurang > 0 ? `Kurang ${rupiah(kurang)}` : kurang ? `Uangmu ${rupiah(-kurang)}` : 'Lunas'} /></>} />; })}</Daftar></View>}
      </>;
    }}</Ambil>
    <Panel buka={!!b} onBuka={() => aturBuka(null)} judul={b?.dari ?? ''} ket={b ? kapan(b.waktu) : undefined}>{b && <Rincian key={`${b.id}|${buka!.mode}`} b={b} mode={buka!.mode} onMode={(mode) => aturBuka({ id: b.id, mode })} onBeres={(pesan, tutup) => { kabari(pesan); dari.ulang(); aturBuka(tutup ? null : { id: b.id, mode: 'lihat' }); }} />}</Panel>
  </>;
}
function Rincian({ b, mode, onMode, onBeres }: { b: Belanja; mode: Mode; onMode: (m: Mode) => void; onBeres: (pesan: string, tutup?: boolean) => void }) {
  const { cabang, boleh, aktif } = useRuang();
  const pakaiTanggal = mode === 'terima' && aktif('kedaluwarsa');
  const [batch, aturBatch] = useState(() => b.baris.map(() => ({ kode: '', kedaluwarsa: '' })));
  const isiBatch = (n: number, isi: Partial<{ kode: string; kedaluwarsa: string }>) => aturBatch(batch.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  const [cara, aturCara] = useState<CaraUang>('transfer');
  const h = hitungBelanja(b);
  const kurang = belumLunas(b);
  const sisa = b.baris.map((x) => (mode === 'retur' ? keRibu(x.datang ?? '0') - keRibu(x.balik ?? '0') : keRibu(x.jumlah) - keRibu(x.datang ?? '0')));
  const [jumlah, aturJumlah] = useState(() => sisa.map((n) => (mode === 'retur' ? '0' : dariRibu(n).replace('.', ','))));
  const isian = (salah?: string, tiap: Record<string, string> = {}) => b.baris.length > 0 && <JumlahBaris judul={mode === 'retur' ? 'Yang dibalikin' : 'Yang datang'} kata={mode === 'retur' ? 'Ada' : 'Ditunggu'} barang={b.baris} sisa={sisa} nilai={jumlah} onUbah={aturJumlah} salah={salah}
    bawah={(n) => <>{pakaiTanggal && sisa[n]! > 0 && <><IsianTanggal opsional label="Kedaluwarsa" nilai={batch[n]!.kedaluwarsa} onUbah={(t) => isiBatch(n, { kedaluwarsa: t })} /><Ketikan label={`Nomor batch ${b.baris[n]!.nama}`} contoh="Nomor batch, boleh kosong" jenis="teks" rata="left" maks={40} nilai={batch[n]!.kode} onUbah={(t) => isiBatch(n, { kode: t })} /></>}<Galat>{tiap[`batch.${n}`]}</Galat></>} />;
  const angka = () => jumlah.map((x) => desimal(x) || '0');
  if (mode === 'terima') return <Formulir tombol="Masukin ke stok" kirim={() => layanan.terimaBelanja(cabang, b.id, b.baris.length ? angka() : undefined, pakaiTanggal ? batch.map((x) => ({ kode: x.kode, kedaluwarsa: x.kedaluwarsa || null })) : undefined)} onBeres={(x) => onBeres(!x.baris.length ? 'Udah datang. Stoknya hitung manual, ya' : x.status === 'sebagian' ? 'Stoknya nambah. Sisanya masih ditunggu' : 'Semuanya udah datang, stoknya nambah')}>{(salah) => <>{!b.baris.length && <T>{b.ringkas}. Catatan ini nggak punya rincian barang, jadi stoknya dihitung manual.</T>}{isian(salah.jumlah, salah)}</>}</Formulir>;
  if (mode === 'bayar') return <Formulir tombol="Udah dibayar" kirim={(d) => layanan.bayarBelanja(cabang, b.id, angkaSaja(d('jumlah')), cara)} onBeres={(x) => onBeres(belumLunas(x) ? `Kecatat. Kurang ${rupiah(belumLunas(x))}` : 'Udah lunas')}>{(salah) => <><IsianUang label="Berapa yang dibayar?" name="jumlah" awal={String(kurang)} pilihIsi bantu={`Sisanya ${rupiah(kurang)}. Boleh dicicil.`} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} />{cara === 'tunai' && <T s={16} w="sekunder">Diambil dari uang di laci. Nggak perlu dicatat lagi di Pengeluaran.</T>}</>}</Formulir>;
  if (mode === 'balik') return <Formulir tombol="Uangnya udah balik" kirim={(d) => layanan.uangBalikPemasok(cabang, b.id, angkaSaja(d('jumlah')), cara)} onBeres={() => onBeres('Uang baliknya kecatat')}>{(salah) => <><IsianUang label="Berapa yang balik?" name="jumlah" awal={String(-kurang)} pilihIsi bantu={`Uangmu di ${b.dari} masih ${rupiah(-kurang)}.`} salah={salah.jumlah} /><PilihCara label="Baliknya lewat apa?" nilai={cara} onUbah={aturCara} /></>}</Formulir>;
  if (mode === 'retur') return <Formulir tombol="Balikin ke pemasok" kirim={(d) => layanan.returBelanja(cabang, b.id, { jumlah: angka(), alasan: d('alasan') })} onBeres={(x) => { const lebih = -hitungBelanja(x).sisa; onBeres(lebih > 0 ? `Dibalikin. Pemasok masih pegang uangmu ${rupiah(lebih)}` : 'Dibalikin, tagihannya ikut turun'); }}>{(salah) => <>{isian(salah.jumlah)}<Isian label="Kenapa dibalikin?" name="alasan" maks={200} contoh="Misalnya: kemasannya rusak" salah={salah.alasan} /></>}</Formulir>;
  if (mode === 'batal') { const balik = h.dibayar - (h.datang - h.balik); return <Formulir tombol={b.status === 'sebagian' ? 'Batalin sisanya' : 'Batalin belanjaan'} kirim={() => layanan.batalkanBelanja(cabang, b.id, balik > 0 ? cara : undefined)} onBeres={() => onBeres('Udah dibatalin', true)}>{(salah) => <><T>{b.status === 'sebagian' ? 'Yang udah datang tetap tercatat. Cuma sisanya yang batal.' : 'Belum ada yang datang, jadi stoknya nggak berubah.'}</T>{balik > 0 && <><PilihCara label={`Uang ${rupiah(balik)} balik lewat apa?`} nilai={cara} onUbah={aturCara} /><Galat>{salah.uang_kembali}</Galat></>}</>}</Formulir>; }
  const bisaRetur = !!b.bayar && ['diterima', 'sebagian'].includes(b.status) && b.baris.some((x) => keRibu(x.datang ?? '0') > keRibu(x.balik ?? '0'));
  return <>
    <View style={{ gap: 8 }}>{b.baris.length ? b.baris.map((x, n) => <Kotak key={n} alas="abu" r={22} px={18} py={13}><Kotak baris antara gap={14}><B style={{ flex: 1 }}>{x.nama}</B><B angka>{rupiah(Number(x.total))}</B></Kotak><T s={16} w="sekunder">{angkaBiasa(x.jumlah)} {x.satuan}{b.status === 'sebagian' && `, datang ${angkaBiasa(x.datang ?? '0')}`}{x.balik && x.balik !== '0' ? `, dibalikin ${angkaBiasa(x.balik)}` : ''}</T></Kotak>) : <T>{b.ringkas}</T>}</View>
    <View style={{ gap: 8 }}><Rinci isi={[['Total pesanan', rupiah(Number(b.total))], ...(h.balik ? [['Dibalikin', rupiah(-h.balik)] as const] : []), ['Udah dibayar', rupiah(b.bayar ? h.dibayar : Number(b.total))]]} />{b.status !== 'dibatalkan' && <Kotak baris antara gap={14} alas="krem" r={22} px={18} py={14}><Kotak isi><T>{kurang < 0 ? 'Kelebihan bayar' : 'Belum dibayar'}</T>{tempo(b) && <T s={16}>{tempo(b)}</T>}</Kotak><T x s={24} angka>{rupiah(Math.abs(kurang))}</T></Kotak>}</View>
    {!!b.bayar?.length && <View><B>Pembayarannya</B><Rinci isi={b.bayar.map((x) => [`${kapan(x.waktu)}, ${x.cara === 'qris' ? 'QRIS' : x.cara}`, rupiah(Number(x.jumlah)), x.oleh] as const)} /></View>}
    {!!b.retur?.length && <View><B>Yang dibalikin</B><Rinci isi={b.retur.map((x) => [x.ringkas, rupiah(Number(x.nilai)), `${x.alasan}, ${kapan(x.waktu)}`] as const)} /></View>}
    {boleh('pembelian') && <View style={{ gap: 8 }}>
      {jalan(b) && <Tombol u="besar" teks="Barangnya datang" onTekan={() => onMode('terima')} />}
      {kurang > 0 && boleh('pengeluaran') && <Tombol u={jalan(b) ? 'sedang' : 'besar'} gaya={jalan(b) ? 'kedua' : 'utama'} teks="Bayar" onTekan={() => onMode('bayar')} />}
      {kurang < 0 && boleh('pengeluaran') && <Tombol u="besar" teks="Uangnya udah balik" onTekan={() => onMode('balik')} />}
      {bisaRetur && <Tombol gaya="kedua" teks="Balikin ke pemasok" onTekan={() => onMode('retur')} />}
      {jalan(b) && <Tombol gaya="polos" teks={b.status === 'sebagian' ? 'Sisanya nggak jadi' : 'Batalin belanjaan'} onTekan={() => onMode('batal')} />}
    </View>}
  </>;
}
function DaftarPemasok() {
  const luas = useLayar().isi >= 600;
  const { bisnis, boleh } = useRuang();
  const dari = useAmbil(`pemasok|${bisnis.id}`, () => layanan.pemasok(bisnis.id));
  const [buka, aturBuka] = useState<Pemasok | 'baru' | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const awal = buka === 'baru' ? null : buka;
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); kabari(pesan); };
  const tekan = (p: Pemasok | 'baru') => { aturGalat(null); aturBuka(p); };
  return <>
    <Ambil dari={dari}>{({ isi }) => !isi.length ? <Keadaan gambar="truk" judul="Belum ada pemasok" tindakan={boleh('pembelian') ? <Tombol teks="Tambah pemasok" onTekan={() => tekan('baru')} /> : undefined}>Pemasok juga kesimpan sendiri tiap kamu catat belanja.</Keadaan>
      : <><Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.nama} ket={`${samarkan(p.nomor_wa)}${p.catatan ? `, ${p.catatan}` : ''}`} kanan={Number(p.tagihan) > 0 ? <><B angka>{rupiah(Number(p.tagihan))}</B><Lencana nada="tunggu" teks="Belum dibayar" /></> : <Lencana nada="aman" teks="Nggak ada tagihan" />} onTekan={boleh('pembelian') ? () => tekan(p) : undefined} />)}</Daftar>{boleh('pembelian') && <Tombol gaya="putih" Ikon={PlusIcon} teks="Tambah pemasok" luar={luas && { alignSelf: 'flex-start' }} onTekan={() => tekan('baru')} />}</>}</Ambil>
    <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul={awal?.nama ?? 'Pemasok baru'}>{buka && <>
      <Formulir tombol="Simpan" kirim={(d) => layanan.simpanPemasok(bisnis.id, awal?.id ?? null, { nama: d('nama'), nomor_wa: d('nomor_wa') || null, catatan: d('catatan') })} onBeres={(p) => beres(`${p.nama} disimpan`)}>{(salah) => <><Isian label="Namanya" name="nama" maks={80} awal={awal?.nama} salah={salah.nama} /><Isian label="Nomor WA" opsional name="nomor_wa" jenis="tel" awal={awal?.nomor_wa ?? ''} salah={salah.nomor_wa} /><Isian label="Catatan" opsional name="catatan" maks={200} contoh="Misalnya: kirim tiap Selasa" awal={awal?.catatan} /></>}</Formulir>
      {awal && <TombolYakin teks="Hapus pemasok" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusPemasok(bisnis.id, awal.id); if (h.ok) beres(`${awal.nama} dihapus`); else aturGalat(h.galat.pesan); }} />}<GalatUmum pesan={galat} />
    </>}</Panel>
  </>;
}
function FormBelanja({ onBeres }: { onBeres: () => void }) {
  const { cabang, bisnis } = useRuang();
  const [isi, aturIsi] = useState<Pilih[]>([]);
  const { data } = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`pemasok|${bisnis.id}`, () => layanan.pemasok(bisnis.id));
  const total = isi.reduce((a, x) => a + Number(x.total || 0), 0);
  const [dari, aturDari] = useState({ nama: '', kali: 0 });
  const [belum, aturBelum] = useState<string[]>([]);
  const barang = (data?.isi ?? []).filter((b) => b.jenis !== 'jasa' && b.jenis !== 'paket' && !b.arsip);
  function dariAI(h: IsiAI) {
    const { masuk, lewat } = belanjaAI(h, barang);
    if (h.pemasok) aturDari({ nama: h.pemasok, kali: dari.kali + 1 });
    aturIsi(masuk); aturBelum(lewat);
  }
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.tambahBelanja(cabang, { dari: d('dari'), jatuh_tempo: d('jatuh_tempo') || null, baris: isi.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah), total: x.total })) })} onBeres={onBeres}>
      {(salah) => <>
        <PakaiAI form="belanja" onHasil={dariAI} />
        {belum.length > 0 && <Catatan><B>Perlu kamu cek:</B> {belum.join(', ')}.</Catatan>}
        <IsianSaran key={dari.kali} awal={dari.nama} label="Belanja di mana?" name="dari" maks={80} contoh="Misalnya: Grosir Makmur" salah={salah.dari} saran={kenal.data?.isi.map((p) => p.nama) ?? []} />
        <PilihBanyak belanja label="Beli apa aja?" bantu="Tulis jumlah dan total harganya. Modalnya kami hitung." barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} />
        {total > 0 && <Kotak baris antara alas="krem" r={22} px={18} py={14}><T>Total</T><T x s={24} angka>{rupiah(total)}</T></Kotak>}
        <IsianTanggal label="Harus dibayar sebelum" opsional name="jatuh_tempo" bantu="Isi kalau bayarnya belakangan. Pembayarannya dicatat dari rincian belanja." salah={salah.jatuh_tempo} />
      </>}
    </Formulir>
  );
}
