import { useState } from 'react';
import { View } from 'react-native';
import { ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon } from 'lucide-react-native';
import { cariAlur, kolomAlur, tertahan } from '@bantu/data/alur';
import { angkaBiasa, jumlahBenar, keRibu } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import { lagiDirawat, sisaDiLuar, sisaTerpakai, tulisSisa } from '@bantu/data/sebagian';
import type { Barang, Kerjaan } from '@bantu/data/tipe';
import { awalHari, tanggalKe } from '@bantu/data/waktu';
import { formatHari, angkaSaja, desimal, formatTanggal, kapan, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { useRouter } from 'expo-router';
import { B, Galat, Judul, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Pilihan } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { IsianWaktu } from '@/ui/waktu';
import { Catatan, IsianSaran, IsianUang, PilihCara, type CaraUang } from '@/komponen/alat';
import { bacaKhas, IsianKhas } from '@/komponen/kerjaan';
import { Cara, CaraIni, useCara } from '@/komponen/pilih-alur';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { JumlahBaris, teksJumlah, useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { JAM, JudulBagian, lama, PanelKerja, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

const HARI = 24 * JAM;
const DI_LUAR = ['Dipakai', 'Dikembalikan'];
const banyakUnit = (b: Barang) => Math.max(Math.round(keRibu(b.stok ?? '1') / 1000), 0);
/** Yang telat balik atau masih dirawat dianggap keluar sampai sekarang. */
const sampai = (k: Kerjaan, kini: number) => ([...DI_LUAR, 'Periksa'].includes(k.tahap) ? Math.max(+new Date(k.tenggat!), kini + 1) : +new Date(k.tenggat!));
/** Yang diambil lebih awal dari janjinya sudah dihitung keluar sejak sekarang. */
const sejak = (k: Kerjaan, kini: number) => ([...DI_LUAR, 'Periksa'].includes(k.tahap) ? Math.min(+new Date(k.mulai!), kini) : +new Date(k.mulai!));
const beririsan = (k: Kerjaan, a: number, z: number, kini: number) => sejak(k, kini) < z && sampai(k, kini) > a;
const butuhUnit = (k: Kerjaan, b: Barang) => { const pakai = sisaTerpakai(k); return Math.round(k.barang.reduce((a, x, i) => a + (x.barang_id === b.id ? (pakai[i]! * keRibu(x.faktor ?? '1')) / 1000 : 0), 0) / 1000); };
/** Sisa unit di satu rentang waktu. Caranya sama dengan yang dipakai waktu pesanannya disimpan. */
const sisaUnit = (b: Barang, sewa: Kerjaan[], a: number, z: number, kini: number) => Math.max(banyakUnit(b) - sewa.reduce((n, k) => n + (beririsan(k, a, z, kini) ? butuhUnit(k, b) : 0), 0), 0);
const isinya = (k: Kerjaan) => k.barang.map((b) => (keRibu(b.jumlah) > 1000 ? `${angkaBiasa(b.jumlah)} ${b.nama}` : b.nama)).join(', ') || k.judul;

export function Sewa({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('sewa');
  const { cabang } = useRuang();
  const barang = useAmbil(`unit|${cabang}`, () => layanan.barang(cabang, ''));
  const unit = (barang.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => bagian === 'keluar' ? <Keluar isi={isi} kerja={kerja} /> : bagian === 'kembali' ? <Kembali isi={isi} kerja={kerja} onBerubah={barang.ulang} /> : barang.data || barang.galat ? <KalenderSewa isi={isi} unit={unit} kerja={kerja} /> : null}</Ambil>
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}

/* Seminggu ke depan. Angkanya sisa unit di hari itu, jadi punya puluhan unit pun tetap satu baris. */
type Dibuka = { b: Barang; h: number };
function KalenderSewa({ isi, unit, kerja }: { isi: Kerjaan[]; unit: Barang[]; kerja: Kerja }) {
  const { boleh } = useRuang(), router = useRouter();
  const kini = useKini();
  const lebar = useLayar().isi;
  const [geser, aturGeser] = useState(0);
  const [cari, aturCari] = useState('');
  const [baru, aturBaru] = useState<{ barang: Barang | null; mulai: number } | null>(null);
  const [buka, aturBuka] = useState<Dibuka | null>(null);
  const [serah, aturSerah] = useState<Kerjaan | null>(null);
  const luas = lebar >= 700;
  const hariIni = awalHari(kini);
  const hari = Array.from({ length: 7 }, (_, n) => awalHari(kini, geser + n));
  const [awal, akhir] = [hari[0]!, awalHari(hari[6]!, 1)];
  const sewa = kerja.aktif(isi).filter((k) => k.mulai && k.tenggat).sort((a, b) => a.mulai!.localeCompare(b.mulai!));
  const beres = isi.filter((k) => !k.dibatalkan && k.tahap === 'Tutup');
  const tampil = unit.filter((b) => b.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const hariUntuk = (h: number) => [Math.max(h, kini), awalHari(h, 1)] as const;
  /** Tiap sewa ditaruh di baris pertama yang kosong pada waktunya. */
  const jalur = (b: Barang) => {
    const baris: { k: Kerjaan; a: number; z: number }[][] = Array.from({ length: banyakUnit(b) }, () => []);
    for (const k of sewa) {
      const [a, z] = [+new Date(k.mulai!), sampai(k, kini)];
      let sisa = butuhUnit(k, b);
      for (const r of baris) if (sisa && !r.some((x) => x.a < z && x.z > a)) { r.push({ k, a, z }); sisa -= 1; }
    }
    return baris;
  };
  const mulaiSewa = (b: Barang | null, h: number) => aturBaru({ barang: b, mulai: Math.max(h + 9 * JAM, Math.ceil(kini / JAM) * JAM) });
  if (!unit.length) return <Keadaan gambar="kamera" judul="Belum ada barang sewaan" tindakan={boleh('katalog') && <Tombol teks="Isi barangnya" onTekan={() => router.replace('/katalog' as never)} />}>Isi dulu barang dan jumlah unitnya di menu Barang dan layanan.</Keadaan>;
  const kepala = <Kotak baris style={{ paddingLeft: luas ? 196 : 0 }}>{hari.map((h) => <View key={h} style={{ flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12, backgroundColor: h === hariIni ? W.mint : W.kosong }}><T s={14} w={h === hariIni ? 'teks' : 'sekunder'}>{formatHari(h)}</T><B s={18}>{tanggalKe(h)}</B></View>)}</Kotak>;
  const dibuka = buka && { sisa: sisaUnit(buka.b, sewa, ...hariUntuk(buka.h), kini), siapa: sewa.filter((k) => beririsan(k, ...hariUntuk(buka.h), kini) && butuhUnit(k, buka.b) > 0) };
  return (
    <>
      {kerja.bisaAtur && !luas && <Tombol u="besar" Ikon={PlusIcon} teks="Sewa baru" onTekan={() => mulaiSewa(null, hariIni)} />}
      <Kotak baris antara gap={10}>
        <Kotak baris gap={8}><TombolIkon Ikon={ChevronLeftIcon} alas="putih" label="Minggu sebelumnya" mati={geser <= 0} onTekan={() => aturGeser(Math.max(geser - 7, 0))} /><TombolIkon Ikon={ChevronRightIcon} alas="putih" label="Minggu berikutnya" onTekan={() => aturGeser(geser + 7)} /></Kotak>
        <B style={{ flex: 1 }}>{formatTanggal(new Date(awal).toISOString())} sampai {formatTanggal(new Date(hari[6]!).toISOString())}</B>
        {kerja.bisaAtur && luas && <Tombol Ikon={PlusIcon} teks="Sewa baru" onTekan={() => mulaiSewa(null, hariIni)} />}
      </Kotak>
      {unit.length > 6 && <Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari barang" /></Kotak>}
      <Kotak alas="putih" r={28} p={luas ? 18 : 12} gap={14}>
        {kepala}
        {tampil.map((b) => {
          const n = banyakUnit(b);
          const ada = sisaUnit(b, sewa, kini, kini + 1, kini);
          const nama = <View style={luas ? { width: 188, paddingRight: 10 } : { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingHorizontal: 4 }}><B style={{ flexShrink: 1 }}>{b.nama}</B><T s={16} b={!ada} w={ada ? 'sekunder' : 'bahaya'}>{ada ? `${ada} dari ${n} ada` : 'Keluar semua'}</T></View>;
          const sel = <Kotak baris gap={4} style={{ flex: luas ? 1 : undefined }}>{hari.map((h) => { const s = sisaUnit(b, sewa, ...hariUntuk(h), kini); return <Tekan key={h} skala={0.93} label={`${b.nama}, ${formatHari(h)} ${tanggalKe(h)}, ${s ? `sisa ${s}` : 'habis'}`} onTekan={() => aturBuka({ b, h })} luar={{ flex: 1 }} style={{ height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: !s ? W.peach : s < n ? W.krem : W.mint }}><B s={18}>{s}</B></Tekan>; })}</Kotak>;
          return (
            <View key={b.id} style={{ gap: 7, borderTopWidth: 2, borderColor: W.abu, paddingTop: 12 }}>
              {luas ? <Kotak baris gap={8}>{nama}{sel}</Kotak> : <>{nama}{sel}</>}
              {luas && n <= 6 && jalur(b).map((r, i) => r.some((x) => x.z > awal && x.a < akhir) && <View key={i} style={{ height: 46, marginLeft: 196 }}>{r.filter((x) => x.z > awal && x.a < akhir).map(({ k, a, z }) => {
                const kiri = Math.max((a - awal) / (akhir - awal), 0);
                const kanan = Math.min((z - awal) / (akhir - awal), 1);
                const pakai = k.tahap === 'Dipakai';
                const telat = pakai && +new Date(k.tenggat!) < kini;
                return <View key={k.id} style={{ position: 'absolute', top: 0, bottom: 0, left: `${kiri * 100}%`, width: `${Math.max(kanan - kiri, 0.06) * 100}%`, paddingRight: 3 }}><Tekan skala={0.98} label={`${k.pelanggan}, balik ${kapanKecil(k.tenggat!)}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ height: 44, borderRadius: 13, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: telat ? W.bata : pakai ? W.hijau : k.tahap === 'Periksa' ? W.krem : W.terang }}><B s={15} w={pakai && !telat ? 'putih' : 'teks'} numberOfLines={1}>{k.pelanggan}</B></Tekan></View>;
              })}</View>)}
            </View>
          );
        })}
        {!tampil.length && <Sepi>Nggak ketemu. Coba kata lain.</Sepi>}
      </Kotak>
      <Kotak baris lipat gap={14} px={4}>{([['mint', 'Masih kosong semua'], ['krem', 'Tinggal sebagian'], ['peach', 'Habis']] as [Warna, string][]).map(([w, t]) => <Kotak key={t} baris gap={7}><View style={{ width: 16, height: 16, borderRadius: 5, backgroundColor: W[w], borderWidth: 1, borderColor: W.garis }} /><T s={16}>{t}</T></Kotak>)}</Kotak>
      {beres.length > 0 && <Lipat judul="Udah balik" ket={`${beres.length} sewa`}><Daftar>{beres.slice(0, 30).map((k) => <Baris key={k.id} judul={k.pelanggan ?? k.nomor} ket={isinya(k)} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></Lipat>}
      <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul={buka?.b.nama ?? ''} ket={buka ? `${buka.h === hariIni ? 'Hari ini' : formatTanggal(new Date(buka.h).toISOString())}, ${dibuka!.sisa ? `masih ada ${dibuka!.sisa}` : 'habis'}` : undefined} kaki={buka && dibuka!.sisa > 0 && kerja.bisaAtur ? <Tombol u="besar" teks="Sewain" onTekan={() => { const { b, h } = buka; aturBuka(null); mulaiSewa(b, h); }} /> : undefined}>
        {dibuka?.siapa.length ? <Daftar style={{ padding: 0 }}>{dibuka.siapa.map((k) => <Baris key={k.id} judul={k.pelanggan ?? k.nomor} ket={k.tahap === 'Periksa' ? 'Lagi dirawat' : `Balik ${kapanKecil(k.tenggat!)}`} kanan={<B>{butuhUnit(k, buka!.b)} unit</B>} onTekan={() => { aturBuka(null); kerja.aturBuka({ id: k.id, mode: 'lihat' }); }} />)}</Daftar> : <T w="sekunder">Belum ada yang sewa di hari ini.</T>}
      </Panel>
      <Panel buka={!!baru} onBuka={() => aturBaru(null)} judul="Sewa baru">{baru && <SewaBaru unit={unit} sewa={sewa} awal={baru} onBeres={(k) => { aturBaru(null); kerja.taruh(k); if (k.alur === 'S2' && kerja.bisaGerak) mulaiSerah(k, kerja, aturSerah); else void kerja.majukan(k, 'Reservasi', `${k.pelanggan} udah kepesan`); }} />}</Panel>
      <PanelSerah serah={serah} onTutup={() => aturSerah(null)} kerja={kerja} />
    </>
  );
}
/** Yang belum memenuhi syarat bayarnya diterima dulu uangnya, baru barangnya keluar. */
function mulaiSerah(k: Kerjaan, kerja: Kerja, buka: (k: Kerjaan) => void) {
  const t = tertahan('rental', k, 'Dipakai');
  if (!t) buka(k);
  else if (t.kode === 'belum_harga' || !kerja.bisaTerimaUang) ingatkan(t.pesan);
  else kerja.aturBuka({ id: k.id, mode: 'bayar', muka: t.kode === 'belum_muka' });
}
const PanelSerah = ({ serah, onTutup, kerja }: { serah: Kerjaan | null; onTutup: () => void; kerja: Kerja }) => <Panel buka={!!serah} onBuka={onTutup} judul={`Serahin ke ${serah?.pelanggan ?? ''}`} ket={serah ? `Balik ${kapanKecil(serah.tenggat!)}` : undefined}>{serah && <FormSerah k={serah} onBeres={(h) => { onTutup(); kerja.taruh(h); kabari(`Barangnya udah dibawa ${h.pelanggan}`); }} />}</Panel>;
function SewaBaru({ unit, sewa, awal, onBeres }: { unit: Barang[]; sewa: Kerjaan[]; awal: { barang: Barang | null; mulai: number }; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const kini = useKini();
  const [pilih, aturPilih] = useState<Record<string, number>>(awal.barang ? { [awal.barang.id]: 1 } : {});
  const [hari, aturHari] = useState('1'), [lain, aturLain] = useState('');
  const [jam, aturMulai] = useState(new Date(awal.mulai).toISOString());
  const pilihan = useCara('sewa');
  const alur = pilihan.cara;
  /* Yang langsung dibawa mulainya sekarang, dan uangnya udah keisi penuh. */
  const langsung = alur?.kunci === 'S2';
  const mulai = langsung ? new Date(kini).toISOString() : jam;
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [cari, aturCari] = useState('');
  const [muka, aturMuka] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [punya, aturPunya] = useState('');
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const berapa = Math.min(Math.max(Number(hari) || 1, 1), 90);
  const tenggat = mulai ? +new Date(mulai) + berapa * HARI : 0;
  const isi = unit.filter((b) => pilih[b.id]);
  const hitung = useHitungPilih(isi.map((b) => ({ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(pilih[b.id]), total: '' })), unit, null, kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok);
  const total = isi.reduce((a, b, n) => a + Number(hitung.baris[n]?.total ?? 0) * (b.satuan_dasar === 'jam' ? berapa * 24 : berapa), 0);
  const tagih = useTagihan('sewa', total);
  const uangnya = boleh('kas') && total > 0 ? muka ?? (langsung ? String(tagih.tagihan) : '') : '';
  const kolom = [...khas(bisnis.subkategori).isian, ...(alur?.isian ?? [])];
  const kata = cari.trim().toLowerCase();
  const cocok = unit.filter((b) => pilih[b.id] || b.nama.toLowerCase().includes(kata));
  const tampil = [...cocok.filter((b) => pilih[b.id]), ...cocok.filter((b) => !pilih[b.id])].slice(0, Math.max(isi.length, 8));
  const ubah = (b: Barang, n: number) => aturPilih((p) => ({ ...p, [b.id]: Math.max(n, 0) }));
  return (
    <Formulir tombol={langsung ? 'Lanjut serahin barangnya' : total ? `Pesan, ${rupiah(tagih.tagihan)}` : 'Pesan'} onBeres={onBeres} kirim={(d) => { const m = langsung ? new Date().toISOString() : mulai; return layanan.tambahKerjaan(cabang, 'sewa', { ...(pilihan.opsi.length > 1 && { alur: alur!.kunci }), petugas: d('petugas') || null, judul: '', pelanggan: d('pelanggan'), total: String(total), ...tagih.kirim, dibayar: uangnya || '0', cara_bayar: cara, mulai: m || null, tenggat: m ? new Date(+new Date(m) + berapa * HARI).toISOString() : null, barang: isi.map((b) => ({ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: String(pilih[b.id]) })), rincian: { tarif_jam: `${berapa} hari`, jaminan: angkaSaja(d('jaminan')), kirim: d('kirim'), ...bacaKhas(kolom, d) } }); }}>
      {(salah) => <>
        <CaraIni {...pilihan} />
        {!langsung && <IsianWaktu label={alur?.kunci === 'S3' ? 'Diantar kapan?' : alur?.sopir ? 'Dijemput kapan?' : 'Diambil kapan?'} nilai={jam} onUbah={aturMulai} salah={salah.mulai} />}
        <View style={{ gap: 9 }}><B>Berapa hari?</B><Kotak baris gap={6}>{['1', '2', '3', '7'].map((n) => { const ya = hari === n && !lain; return <Tekan key={n} keadaan={{ selected: ya }} label={`${n} hari`} onTekan={() => { aturHari(n); aturLain(''); }} luar={{ flex: 1 }} style={{ minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? W.hijau : W.abu }}><B w={ya ? 'putih' : 'teks'}>{n}</B></Tekan>; })}<Ketikan label="Lama sewa, hari" jenis="angka" alas="abu" maks={2} contoh="Lain" nilai={lain} onUbah={(t) => { aturLain(angkaSaja(t)); aturHari(angkaSaja(t) || '1'); }} style={{ width: 70, height: 50 }} /></Kotak>{!!tenggat && <T s={16} w="sekunder">Balik {kapanKecil(new Date(tenggat).toISOString())}</T>}<Galat>{salah.tenggat}</Galat></View>
        <View style={{ gap: 8 }}><B>Mau sewa apa?</B>
          {unit.length > 8 && <Kotak baris><Cari alas="abu" nilai={cari} onUbah={aturCari} teks="Cari barang" /></Kotak>}
          {tampil.map((b) => { const n = pilih[b.id] ?? 0; const sisa = tenggat ? sisaUnit(b, sewa, +new Date(mulai), tenggat, kini) : banyakUnit(b); return (
            <Kotak key={b.id} baris gap={6} alas={n ? 'mint' : 'abu'} r={22} p={8} style={{ paddingLeft: 16 }}>
              <Kotak isi><B>{b.nama}</B><T s={16} b={n > sisa} w={n > sisa ? 'bahaya' : 'sekunder'}>{sisa ? `${rupiah(Number(b.satuan[0]!.harga))}, ada ${sisa}` : 'Habis di tanggal ini'}</T></Kotak>
              {n > 0 && <><TombolIkon Ikon={MinusIcon} alas="putih" label={`Kurangi ${b.nama}`} onTekan={() => ubah(b, n - 1)} /><T x s={20} rata="center" style={{ minWidth: 26 }}>{n}</T></>}
              <TombolIkon Ikon={PlusIcon} alas="putih" label={`Tambah ${b.nama}`} mati={n >= sisa} onTekan={() => ubah(b, n + 1)} />
            </Kotak>
          ); })}
          {cocok.length > tampil.length && <T s={16} w="sekunder" rata="center">{cocok.length - tampil.length} lagi. Ketik namanya buat nyari.</T>}
          <Galat>{salah.barang}</Galat>
        </View>
        <IsianSaran label="Siapa yang sewa?" name="pelanggan" maks={80} saran={kenal.data?.isi.map((p) => p.nama) ?? []} onUbah={aturPunya} salah={salah.pelanggan} />
        {alur?.sopir && <IsianPilih label="Sopirnya siapa?" name="petugas" awal="" salah={salah.petugas} opsi={[{ nilai: '', teks: 'Pilih sopir' }, ...(orang.data ?? []).map((n) => ({ nilai: n, teks: n }))]} />}
        {aktif('jaminan') && !alur?.sopir && !langsung && <IsianUang label="Jaminannya nanti" opsional name="jaminan" bantu="Diterima waktu barangnya keluar." />}
        {aktif('kirim') && kolomAlur(bisnis, cabang, alur, 'kirim') && <Isian label="Alamat antar" opsional={!alur?.wajib?.kirim} name="kirim" maks={160} salah={salah['rincian.kirim']} />}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} wajib={!!alur?.wajib?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} />)}
        <BiayaKerja t={tagih} salah={salah.ongkir} />
        {boleh('kas') && total > 0 && <><IsianUang label="Dibayar sekarang" opsional nilai={uangnya} onUbah={aturMuka} bantu={alur && `Di cara ini ${alur.muka ? 'uang mukanya diterima sebelum barangnya keluar' : 'harus lunas sebelum barangnya dibawa'}.`} salah={salah.dibayar} />{!!Number(uangnya) && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
        <Galat>{salah.total}</Galat>
      </>}
    </Formulir>
  );
}

/* Keluar: yang harus diserahkan, lalu yang sedang di tangan penyewa. */
function Keluar({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const kini = useKini();
  const luas = useLayar().isi >= 900;
  const [serah, aturSerah] = useState<Kerjaan | null>(null);
  const jalan = kerja.aktif(isi);
  const siap = jalan.filter((k) => ['Cek ketersediaan', 'Reservasi', 'Serah keluar'].includes(k.tahap)).sort((a, b) => (a.mulai ?? '').localeCompare(b.mulai ?? ''));
  const luar = jalan.filter((k) => k.tahap === 'Dipakai').sort((a, b) => a.tenggat!.localeCompare(b.tenggat!));
  const pegang = jalan.reduce((a, k) => a + (k.titipan && k.titipan.kembali === null ? Number(k.titipan.jumlah) : 0), 0);
  return (
    <View style={luas ? { flexDirection: 'row', gap: 18, alignItems: 'flex-start' } : { gap: 18 }}>
      <View style={{ flex: luas ? 1.3 : undefined, gap: 10 }}><JudulBagian jumlah={siap.length}>Mau diambil</JudulBagian>
        {siap.length ? siap.map((k, n) => { const hariIni = +new Date(k.mulai!) < awalHari(kini, 1); return (
          <Naik key={k.id} n={Math.min(n, 6)}><Kotak alas="putih" r={26} p={16} gap={14}>
            <Tekan skala={0.98} label={`Buka ${k.pelanggan}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 3 }}>
              <Kotak baris antara gap={10}><B s={19} style={{ flexShrink: 1 }}>{k.pelanggan}</B><Lencana nada={hariIni ? 'aman' : 'biasa'} teks={kapan(k.mulai!)} /></Kotak><T w="sekunder" numberOfLines={2}>{isinya(k)}</T><Cara k={k} />{!!(k.rincian['khas.acara'] ?? k.rincian['khas.tujuan']) && <T s={16}>{[k.rincian['khas.acara'] ?? k.rincian['khas.tujuan'], cariAlur(k.alur)?.sopir && `sopirnya ${k.petugas}`].filter(Boolean).join(', ')}</T>}{sisaBayar(k) > 0 && <B style={{ paddingTop: 2 }}>Kurang {rupiah(sisaBayar(k))}</B>}
            </Tekan>
            {kerja.bisaGerak && <Tombol gaya={hariIni ? 'utama' : 'kedua'} teks="Serahin" mati={kerja.sibuk === k.id} onTekan={() => mulaiSerah(k, kerja, aturSerah)} />}
          </Kotak></Naik>
        ); }) : <Sepi>Belum ada yang mau diambil.</Sepi>}
      </View>
      <View style={{ flex: luas ? 1 : undefined, gap: 10 }}><JudulBagian jumlah={luar.length}>Lagi di luar</JudulBagian>
        {pegang > 0 && <Kotak alas="krem" r={24} px={20} py={14}><T s={16}>Uang jaminan yang kamu pegang</T><T x s={28} angka>{rupiah(pegang)}</T></Kotak>}
        {luar.length ? <Daftar>{luar.map((k, n) => { const telat = +new Date(k.tenggat!) < kini; return <Baris key={k.id} n={Math.min(n, 8)} judul={k.pelanggan ?? k.nomor} ket={tulisSisa(k, sisaDiLuar(k)) || k.judul} kanan={<Lencana nada={telat ? 'penting' : 'aman'} teks={telat ? `Telat ${lama(kini - +new Date(k.tenggat!))}` : `${lama(+new Date(k.tenggat!) - kini)} lagi`} />} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} />; })}</Daftar> : <Sepi>Semua barang ada di tempatmu.</Sepi>}
      </View>
      <PanelSerah serah={serah} onTutup={() => aturSerah(null)} kerja={kerja} />
    </View>
  );
}
const Cek = ({ nilai, isi, onUbah, judul }: { nilai: string[]; isi: string[]; onUbah: (n: string[]) => void; judul: string }) => (isi.length ? <View style={{ gap: 8 }}><B>{judul}</B>{isi.map((c) => <Centang key={c} judul={c} nyala={nilai.includes(c)} onUbah={(ya) => onUbah(ya ? [...nilai, c] : nilai.filter((x) => x !== c))} />)}</View> : null);
function FormSerah({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const [centang, aturCentang] = useState<string[]>([]);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const pakaiJaminan = aktif('jaminan') && boleh('kas') && !cariAlur(k.alur)?.sopir;
  return (
    <Formulir tombol="Barangnya udah dibawa" onBeres={onBeres} kirim={(d) => layanan.serahkanSewa(cabang, k.id, { jaminan: angkaSaja(d('jaminan')) || '0', cara, kondisi: d('kondisi'), centang })}>
      {(salah) => <>
        <Cek judul="Cek bareng penyewanya" isi={khas(bisnis.subkategori).cek} nilai={centang} onUbah={aturCentang} />
        {aktif('cek_kondisi') && <Isian label="Kondisinya waktu keluar" opsional name="kondisi" maks={160} contoh="Misalnya: mulus, baterai 2" awal={k.rincian.cek_kondisi} />}
        {pakaiJaminan && <><IsianUang label="Jaminan yang diterima" opsional name="jaminan" awal={k.rincian.jaminan} bantu="Ini titipan, jadi nggak dihitung uang masuk." salah={salah.jaminan} /><PilihCara label="Jaminannya pakai apa?" nilai={cara} onUbah={aturCara} /></>}
        {sisaBayar(k) > 0 && <Catatan>Sewanya masih kurang <B>{rupiah(sisaBayar(k))}</B>. Harus lunas sebelum barangnya balik.</Catatan>}
      </>}
    </Formulir>
  );
}

/* Kembali: yang paling telat paling atas, lalu barang yang masih dirawat. */
function Kembali({ isi, kerja, onBerubah }: { isi: Kerjaan[]; kerja: Kerja; onBerubah: () => void }) {
  const kini = useKini();
  const { isi: lebar } = useLayar();
  const [terima, aturTerima] = useState<Kerjaan | null>(null);
  const jalan = kerja.aktif(isi);
  const luar = jalan.filter((k) => DI_LUAR.includes(k.tahap)).sort((a, b) => a.tenggat!.localeCompare(b.tenggat!));
  const rawat = jalan.filter((k) => k.tahap === 'Periksa' || lagiDirawat(k).some((n) => n > 0));
  return (
    <>
      <JudulBagian jumlah={luar.length}>Harus balik</JudulBagian>
      {luar.length ? <Petak kolom={Math.max(1, Math.floor(lebar / 310))} gap={12}>{luar.map((k, n) => { const beda = kini - +new Date(k.tenggat!); const telat = beda > 0; return (
        <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={10} gap={12} style={{ flex: 1, justifyContent: 'space-between' }}>
          <Tekan skala={0.98} label={`Buka ${k.pelanggan}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 10 }}>
            <Kotak baris antara gap={10} alas={telat ? 'peach' : beda > -HARI ? 'krem' : 'mint'} r={18} px={14} py={9}><T>{telat ? 'Telat' : 'Balik'}</T><T x s={20}>{telat ? lama(beda) : `${lama(-beda)} lagi`}</T></Kotak>
            <View style={{ paddingHorizontal: 8, gap: 2 }}><B s={19}>{k.pelanggan}</B><T w="sekunder" numberOfLines={2}>{tulisSisa(k, sisaDiLuar(k)) || k.judul}</T>{k.titipan && k.titipan.kembali === null && <T s={16}>Jaminan <B>{rupiah(Number(k.titipan.jumlah))}</B></T>}</View>
          </Tekan>
          {kerja.bisaGerak && <Tombol teks={k.kembali?.length ? 'Terima sisanya' : 'Terima barangnya'} mati={kerja.sibuk === k.id} onTekan={() => aturTerima(k)} />}
        </Kotak></Naik>
      ); })}</Petak> : <Sepi>Nggak ada barang di luar.</Sepi>}
      {rawat.length > 0 && <><JudulBagian jumlah={rawat.length}>Lagi dirawat</JudulBagian>{rawat.map((k) => <Kotak key={k.id} baris lipat gap={12} alas="krem" r={24} p={14} style={{ paddingLeft: 18 }}><View style={{ flexGrow: 1, flexBasis: 170 }}><B s={18}>{tulisSisa(k, lagiDirawat(k)) || k.judul}</B><T s={16}>Habis dipakai {k.pelanggan}</T></View>{kerja.bisaGerak && <Tombol gaya="putih" mati={kerja.sibuk === k.id} teks="Udah siap lagi" onTekan={() => void kerja.jalankan(k, () => layanan.siapSewa(kerja.cabang, k.id), 'Udah siap disewain lagi')} />}</Kotak>)}</>}
      <Panel buka={!!terima} onBuka={() => aturTerima(null)} judul={`Balik dari ${terima?.pelanggan ?? ''}`} ket={terima ? `Harusnya ${kapanKecil(terima.tenggat!)}` : undefined}>{terima && <FormTerima k={terima} onBeres={(h) => { aturTerima(null); kerja.taruh(h); onBerubah(); kabari(h.tahap === 'Tutup' ? 'Udah balik dan siap disewain lagi' : h.tahap === 'Periksa' ? 'Udah balik, dirawat dulu' : `Kecatat. ${tulisSisa(h, sisaDiLuar(h))} masih di luar`); }} onBayar={() => { const { id } = terima; aturTerima(null); kerja.aturBuka({ id, mode: 'bayar' }); }} />}</Panel>
    </>
  );
}
function FormTerima({ k, onBeres, onBayar }: { k: Kerjaan; onBeres: (k: Kerjaan) => void; onBayar: () => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const kini = useKini();
  const sisa = sisaDiLuar(k);
  const [jumlah, aturJumlah] = useState(() => teksJumlah(sisa));
  const [sisanya, aturSisanya] = useState<'tunggu' | 'hilang'>('tunggu');
  const angka = jumlah.map((n) => desimal(n) || '0');
  const kurang = sisa.map((n, i) => (jumlahBenar(angka[i]!) ? Math.max(n - keRibu(angka[i]!), 0) : 0));
  const adaKurang = kurang.some((n) => n > 0);
  const sebagian = adaKurang && sisanya === 'tunggu';
  const [centang, aturCentang] = useState<string[]>([]);
  const [cara, aturCara] = useState<CaraUang>((k.titipan?.cara as CaraUang | undefined) ?? 'tunai');
  const [kondisi, aturKondisi] = useState<'siap' | 'rawat'>('siap');
  const pegang = k.titipan && k.titipan.kembali === null ? Number(k.titipan.jumlah) : 0;
  const [denda, aturDenda] = useState('');
  const telat = kini - +new Date(k.tenggat!);
  const kurangBayar = !sebagian && sisaBayar(k) > 0;
  return (
    <Formulir tombol={sebagian ? 'Catat yang balik' : pegang ? `Balikin ${rupiah(Math.max(pegang - Number(denda || 0), 0))}` : 'Barangnya udah balik'} onBeres={onBeres} kirim={(d) => layanan.terimaSewa(cabang, k.id, { denda: sebagian ? '0' : denda || '0', alasan: d('alasan'), cara, centang, rawat: kondisi === 'rawat', ...(k.barang.length && { jumlah: angka, hilang: adaKurang && !sebagian }) })}>
      {(salah) => <>
        {k.barang.length > 0 && <JumlahBaris judul="Yang balik berapa?" kata="Di luar" barang={k.barang} sisa={sisa} nilai={jumlah} onUbah={aturJumlah} salah={salah.jumlah} />}
        {adaKurang && <View style={{ gap: 9 }}><Pilihan label={`${tulisSisa(k, kurang)} gimana?`} opsi={[{ nilai: 'tunggu', teks: 'Nyusul' }, { nilai: 'hilang', teks: 'Hilang' }] as const} nilai={sisanya} onUbah={aturSisanya} /><T s={16} w="sekunder">{sebagian ? 'Jaminannya ditahan sampai semuanya balik.' : 'Yang hilang dikurangi dari jumlah unitmu.'}</T></View>}
        {kurangBayar && <Kotak alas="krem" r={24} p={16} gap={12}><T>Sewanya masih kurang <B>{rupiah(sisaBayar(k))}</B>. Lunasin dulu, ya.</T>{boleh('kas') && <Tombol teks="Terima bayarannya" onTekan={onBayar} />}</Kotak>}
        {!!k.rincian.cek_kondisi && <Catatan>Waktu keluar: <B>{k.rincian.cek_kondisi}</B></Catatan>}
        <Cek judul="Yang balik lengkap?" isi={khas(bisnis.subkategori).cek} nilai={centang} onUbah={aturCentang} />
        <Pilihan label="Bisa langsung disewain lagi?" opsi={[{ nilai: 'siap', teks: 'Bisa' }, { nilai: 'rawat', teks: 'Dirawat dulu' }] as const} nilai={kondisi} onUbah={aturKondisi} />
        {!sebagian && adaKurang && !(pegang > 0 && Number(denda) > 0) && <Isian label="Kenapa nggak balik?" name="alasan" maks={200} salah={salah.alasan} />}
        {!sebagian && pegang > 0 && <><IsianUang label="Potong jaminan" opsional nilai={denda} onUbah={aturDenda} bantu={`${telat > 0 ? `Telat ${lama(telat)}. ` : ''}Jaminannya ${rupiah(pegang)}.`} salah={salah.denda} />{Number(denda) > 0 && <Isian label="Kenapa dipotong?" name="alasan" maks={200} salah={salah.alasan} />}<PilihCara label="Dibalikin pakai apa?" nilai={cara} onUbah={aturCara} /></>}
      </>}
    </Formulir>
  );
}
