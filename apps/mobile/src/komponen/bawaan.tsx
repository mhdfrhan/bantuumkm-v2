import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { alurBawa, alurPapan, cariAlur, diPapan, type Alur } from '@bantu/data/alur';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { angkaBiasa, dariRibu } from '@bantu/data/hitung';
import { nilaiBawaan, sisaBawaan, tagihanBawaan } from '@bantu/data/titip';
import type { Bawaan, Transaksi } from '@bantu/data/tipe';
import { angkaSaja, desimal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Galat, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Keadaan, Lencana } from '@/ui/daftar';
import { Naik, rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { Catatan, IsianUang } from './alat';
import { DaftarTambahan } from './biaya';
import { Halaman, KepalaHalaman } from './kerangka';
import { Lipat } from './lipat';
import { PilihBanyak, type Pilih } from './pilih-banyak';
import { JanjiBayar } from './janji-bayar';
import { Ambil, useAmbil, useKabar, useRuang } from './ruang';
import { StrukNota } from './struk-nota';

const KATA = {
  sales: { tab: 'Dibawa sales', baru: 'Catat yang dibawa', kosong: 'Belum ada barang yang dibawa', ket: 'Pilih siapa yang bawa dan barangnya. Nanti waktu balik, tinggal dihitung yang laku.', cek: 'Udah balik', beres: 'Udah balik semua' },
  warung: { tab: 'Titip jual', baru: 'Titip barang', kosong: 'Belum ada barang yang dititip', ket: 'Pilih warungnya dan barangnya. Tiap mampir, tinggal dihitung yang laku.', cek: 'Cek yang laku', beres: 'Udah beres semua' },
} as const;
const ribu = (n: number) => angkaBiasa(dariRibu(n));

/** Papan pesanan ditambah tab barang yang lagi di luar, kalau usahanya pakai cara itu. */
export function DenganBawaan({ children }: { children: ReactNode }) {
  const { bisnis, cabang, boleh, hak } = useRuang();
  const alur = alurBawa(bisnis, cabang);
  const adaPesanan = alurPapan(bisnis, cabang, 'pesanan').some(diPapan);
  const [lihat, aturLihat] = useState<'pesanan' | 'bawaan'>(adaPesanan ? 'pesanan' : 'bawaan');
  if (!alur || !boleh('pesanan') || hak('pesanan') === 'sendiri') return children;
  const tab = <Pilihan label="Tampilkan" tanpaLabel alas="putih" opsi={[{ nilai: 'pesanan', teks: 'Pesanan' }, { nilai: 'bawaan', teks: KATA[alur.bawa!].tab }]} nilai={lihat} onUbah={aturLihat} style={{ maxWidth: 380 }} />;
  return <KepalaHalaman value={tab}>{lihat === 'bawaan' ? <Halaman><DaftarBawaan alur={alur} /></Halaman> : children}</KepalaHalaman>;
}

function DaftarBawaan({ alur }: { alur: Alur }) {
  const { cabang } = useRuang();
  const kata = KATA[alur.bawa!];
  const dari = useAmbil(`bawaan|${cabang}`, () => layanan.bawaan(cabang));
  useKabar('pesanan', dari.ulang);
  const [tambah, aturTambah] = useState(false);
  const [cek, aturCek] = useState<string | null>(null);
  const kolom = Math.max(1, Math.floor(useLayar().isi / 380));
  const tombol = <Tombol Ikon={PlusIcon} teks={kata.baru} onTekan={() => aturTambah(true)} />;
  return <Ambil dari={dari}>{({ isi }) => {
    const luar = isi.filter((x) => !x.selesai), beres = isi.filter((x) => x.selesai);
    const nilai = luar.reduce((a, x) => a + nilaiBawaan(x), 0);
    const dibuka = isi.find((x) => x.id === cek);
    return (
      <>
        {!isi.length ? <Keadaan gambar="truk" judul={kata.kosong} tindakan={tombol}>{kata.ket}</Keadaan> : <>
          <Kotak baris antara lipat gap={12}>{luar.length ? <T s={18}><T x s={20} angka>{rupiah(nilai)}</T> barangmu lagi di luar</T> : <T s={18}>{kata.beres}</T>}{tombol}</Kotak>
          <Petak kolom={kolom} gap={14}>{luar.map((x, n) => <Kartu key={x.id} x={x} n={n} teks={KATA[cariAlur(x.alur)?.bawa ?? alur.bawa!].cek} onCek={() => aturCek(x.id)} />)}</Petak>
          {beres.length > 0 && <Lipat judul={`Udah beres (${beres.length})`}><Petak kolom={kolom} gap={14}>{beres.map((x, n) => <Kartu key={x.id} x={x} n={n} />)}</Petak></Lipat>}
        </>}
        <Panel buka={tambah} onBuka={aturTambah} judul={kata.baru} ket="Stoknya langsung berkurang. Uangnya baru dihitung waktu laku.">{tambah ? <FormBawa alur={alur} onBeres={(x) => { aturTambah(false); dari.ulang(); kabari(`${x.nomor} udah kecatat`); }} /> : null}</Panel>
        <Panel buka={!!dibuka} onBuka={() => aturCek(null)} judul={dibuka?.pembawa ?? ''} ket={dibuka ? `${dibuka.nomor}, ${kapan(dibuka.waktu)}` : undefined}>{dibuka ? <CekBawaan key={dibuka.id} x={dibuka} onTutup={() => aturCek(null)} onUbah={dari.ulang} /> : null}</Panel>
      </>
    );
  }}</Ambil>;
}

function Kartu({ x, n, teks, onCek }: { x: Bawaan; n: number; teks?: string; onCek?: () => void }) {
  const nota = x.cek.filter((c) => c.nomor);
  return (
    <Naik n={n}><Kotak alas="putih" r={28} p={20} gap={14}>
      <Kotak baris antara gap={12} style={{ alignItems: 'flex-start' }}><Kotak isi><T x s={20}>{x.pembawa}</T><T s={16} w="sekunder">{x.nomor}, {kapan(x.waktu)}{x.catatan ? `. ${x.catatan}` : ''}</T></Kotak>{x.selesai ? <Lencana nada="aman" teks="Beres" /> : <T x s={20} angka>{rupiah(nilaiBawaan(x))}</T>}</Kotak>
      <View style={{ gap: 9 }}>{x.baris.map((b) => { const sudah = [['laku', b.laku], ['balik', b.balik], ['hilang', b.hilang]].filter(([, j]) => Number(j)).map(([t, j]) => `${t} ${angkaBiasa(j!)}`).join(', '); return <Kotak key={b.barang_id} baris gap={14} style={{ alignItems: 'flex-start' }}><Kotak isi><B>{b.nama}</B>{!!sudah && <T s={16} w="sekunder">{sudah}</T>}</Kotak><T angka>{x.selesai ? angkaBiasa(b.jumlah) : ribu(sisaBawaan(b))} {b.satuan}</T></Kotak>; })}</View>
      {nota.length > 0 && <T s={16} w="sekunder">{nota.map((c) => `Nota ${c.nomor} ${rupiah(Number(c.total))}`).join(', ')}</T>}
      {onCek && <Tombol u="besar" teks={teks ?? 'Cek'} onTekan={onCek} />}
    </Kotak></Naik>
  );
}

function FormBawa({ alur, onBeres }: { alur: Alur; onBeres: (x: Bawaan) => void }) {
  const { bisnis, cabang, hak } = useRuang();
  const sales = alur.bawa === 'sales';
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [isi, aturIsi] = useState<Pilih[]>([{ barang_id: '', jumlah: '1', total: '' }]);
  const barang = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.stok !== null);
  const pakai = isi.filter((x) => x.barang_id);
  const kosong = sales ? orang.data && !orang.data.length : kenal.data && !kenal.data.isi.length;
  if (kosong) return <Catatan>{sales ? 'Belum ada karyawan di cabang ini. Tambah dulu di menu Karyawan, ya.' : 'Belum ada pelanggan. Catat dulu warungnya di menu Pelanggan, ya.'}</Catatan>;
  return (
    <Formulir tombol={sales ? 'Catat dan keluarin stoknya' : 'Titip dan keluarin stoknya'} onBeres={onBeres} kirim={(d) => layanan.bawaBarang(cabang, { alur: alur.kunci, petugas: sales ? d('petugas') || null : null, pelanggan_id: sales ? null : d('pelanggan_id') || null, catatan: d('catatan'), baris: pakai.map((x) => { const harga = angkaSaja(d(`harga.${x.barang_id}`)); return { barang_id: x.barang_id, jumlah: desimal(x.jumlah), ...(harga && { harga }) }; }) })}>
      {(salah) => <>
        {sales ? <IsianPilih label="Siapa yang bawa?" name="petugas" awal="" opsi={(orang.data ?? []).map((n) => ({ nilai: n, teks: n }))} salah={salah.petugas} />
          : <IsianPilih label="Dititip di mana?" name="pelanggan_id" awal="" opsi={(kenal.data?.isi ?? []).map((p) => ({ nilai: p.id, teks: p.nama }))} salah={salah.pelanggan_id} />}
        {hak('katalog') && <PilihBanyak label="Barangnya" barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} />}
        {pakai.length > 0 && <View style={{ gap: 14 }}><View><B>Harga jualnya</B><T s={16} w="sekunder">Kosongin kalau pakai harga toko. Harganya dikunci dari sekarang.</T></View>{pakai.map((x) => { const b = barang.find((y) => y.id === x.barang_id); return b && <IsianUang key={b.id} label={`${b.nama}, per ${b.satuan_dasar}`} opsional name={`harga.${b.id}`} contoh={rupiah(Number(b.satuan[0]!.harga))} />; })}</View>}
        <Isian label="Catatan" opsional name="catatan" maks={160} contoh={sales ? 'Misalnya: rute pasar timur' : 'Misalnya: dicek tiap Senin'} salah={salah.catatan} />
      </>}
    </Formulir>
  );
}

const CARA = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }, { nilai: 'nanti', teks: 'Bayar nanti' }, { nilai: 'sebagian', teks: 'Sebagian dulu' }] as const;
type Hitungan = { laku: string; balik: string; hilang: string };
const BAGIAN = [['laku', 'Laku'], ['balik', 'Balik'], ['hilang', 'Hilang']] as const;
function CekBawaan({ x, onTutup, onUbah }: { x: Bawaan; onTutup: () => void; onUbah: () => void }) {
  const { bisnis, cabang, boleh } = useRuang();
  const lebar = useLayar().isi >= 600;
  const sales = cariAlur(x.alur)?.bawa === 'sales';
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [isi, aturIsi] = useState<Hitungan[]>(() => x.baris.map(() => ({ laku: '', balik: '', hilang: '' })));
  const [cara, aturCara] = useState<(typeof CARA)[number]['nilai']>('tunai');
  const [uang, aturUang] = useState(''), [tempo, aturTempo] = useState('');
  const [nota, aturNota] = useState<{ t: Transaksi; kembali: number; diterima: number } | null>(null);
  const angka = isi.map((y) => ({ laku: desimal(y.laku || '0'), balik: desimal(y.balik || '0'), hilang: desimal(y.hilang || '0') }));
  const { harga, tambahan, total } = tagihanBawaan(x.baris, angka.map((y) => y.laku), bisnis.biaya, cara === 'tunai');
  const masuk = Number(uang || 0), sebagian = cara === 'sebagian', utang = cara === 'nanti' || sebagian;
  const ubah = (i: number, b: Partial<Hitungan>) => aturIsi(isi.map((y, n) => (n === i ? { ...y, ...b } : y)));
  if (nota) return <><StrukNota t={nota.t} tunai={nota.diterima} kembalian={nota.kembali} /><Tombol u="besar" teks="Selesai" onTekan={onTutup} /></>;
  if (x.selesai) return <Catatan alas="mint">Yang ini udah beres.</Catatan>;
  return (
    <Formulir tombol={total > 0 ? 'Simpan dan bikin notanya' : 'Simpan hitungannya'} kirim={async (d) => {
      if (total > 0 && sebagian && (masuk <= 0 || masuk >= total)) return { ok: false, galat: { kode: 'isian_salah', pesan: 'Cek lagi isiannya.', request_id: '', isian: { bayar: 'Isi yang dibayar sekarang, kurang dari totalnya.' } } };
      return layanan.cekBawaan(cabang, x.id, { baris: angka, alasan: d('alasan'), pelanggan_id: d('pelanggan_id') || null, cara_bayar: sebagian ? 'nanti' : cara, jatuh_tempo: (utang && tempo) || undefined, ...(sebagian && { bayar: [{ cara: 'tunai' as const, jumlah: String(masuk) }, { cara: 'nanti' as const, jumlah: String(total - masuk) }] }), diterima: cara === 'tunai' ? String(masuk || total) : sebagian ? String(masuk) : '0', ...(total > 0 && { tagih: String(total) }) });
    }} onBeres={(h) => { onUbah(); if (h.nota) aturNota({ t: h.nota, kembali: Number(h.kembalian), diterima: cara === 'tunai' ? masuk || total : sebagian ? masuk : 0 }); else { onTutup(); kabari('Hitungannya disimpan'); } }}>
      {(salah) => <>
        <T w="sekunder">{sales ? 'Hitung semuanya. Laku, balik, dan hilang harus pas dengan yang dibawa.' : 'Isi yang laku dan yang kamu ambil lagi. Sisanya tetap di warung.'}</T>
        {x.baris.map((b, i) => { const sisa = sisaBawaan(b); return sisa > 0 && (
          <Kotak key={b.barang_id} alas="abu" r={22} p={14} gap={10}><View><B>{b.nama}</B><T s={16} w="sekunder">Ada {ribu(sisa)} {b.satuan}, {rupiah(Number(b.harga))} per {b.satuan}</T></View>
            <Kotak baris gap={8}>{BAGIAN.map(([kunci, teks]) => <View key={kunci} style={{ flex: 1, minWidth: 0, gap: 4 }}><T s={16}>{teks}</T><Ketikan label={`${teks}, ${b.nama}`} contoh="0" maks={10} nilai={isi[i]![kunci]} onUbah={(t) => ubah(i, { [kunci]: t.replace(/[^\d,.]/g, '') })} /></View>)}</Kotak>
          </Kotak>); })}
        <Galat>{salah.baris}</Galat>
        {angka.some((y) => Number(y.hilang) > 0) && <Isian label="Kenapa hilang atau rusak?" name="alasan" maks={160} salah={salah.alasan} />}
        {total > 0 && (!boleh('kas') ? <Catatan>Yang laku {rupiah(total)}. Notanya dibikin sama yang pegang kas, ya.</Catatan> : <>
          <Kotak alas="mint" r={22} px={20} py={15} gap={6}><View><T>Total</T><Besar s={36} nilai={total} /></View>{tambahan.length > 0 && <DaftarTambahan isi={[['Barangnya', harga], ...barisTambahan(tambahan)]} />}</Kotak>
          <Pilihan label="Uangnya gimana?" kolom={lebar ? 3 : 2} opsi={CARA} nilai={cara} onUbah={(c) => { aturCara(c); aturUang(''); }} />
          {(cara === 'tunai' || sebagian) && <IsianUang label={sebagian ? 'Dibayar tunai sekarang' : 'Uang tunai yang diterima'} opsional={!sebagian} nilai={uang} onUbah={aturUang} contoh={sebagian ? 'Rp0' : rupiah(total)} bantu={sebagian ? (masuk > 0 && masuk < total ? `Sisanya ${rupiah(total - masuk)} jadi utang.` : undefined) : masuk > total ? `Kembaliannya ${rupiah(masuk - total)}.` : 'Kosongin kalau uangnya pas.'} salah={salah.bayar} />}
          {utang && (sales ? <IsianPilih label="Siapa yang bayar nanti?" name="pelanggan_id" awal="" opsi={(kenal.data?.isi ?? []).map((p) => ({ nilai: p.id, teks: p.nama }))} salah={salah.pelanggan_id} /> : <><Catatan>Dicatat jadi utang {x.pembawa}.</Catatan><Galat>{salah.pelanggan_id}</Galat></>)}
          {utang && <JanjiBayar nilai={tempo} onUbah={aturTempo} salah={salah.jatuh_tempo} />}
          {(cara === 'qris' || cara === 'transfer') && <Catatan>Cek dulu uangnya udah masuk, baru disimpan. Pengecekan otomatis belum ada.</Catatan>}
        </>)}
      </>}
    </Formulir>
  );
}
