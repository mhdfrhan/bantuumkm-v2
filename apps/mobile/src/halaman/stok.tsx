import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShoppingBasketIcon, ArrowLeftRightIcon, ClipboardListIcon, PlusIcon, Trash2Icon } from 'lucide-react-native';
import { batchUrut, hariIni, layakJual, lewatTanggal } from '@bantu/data/batch';
import { angkaBiasa, dariRibu, jumlahBenar, keRibu } from '@bantu/data/hitung';
import type { Barang, Pindahan } from '@bantu/data/tipe';
import { desimal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { KepalaDaftar, useTampilan } from '@/ui/tampilan';
import { Batang, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian, IsianPilih, IsianTanggal, Ketikan } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, TombolYakin } from '@/komponen/alat';
import { FotoBarang } from '@/komponen/foto-barang';
import { Halaman } from '@/komponen/kerangka';
import { RencanaBeliCabang } from '@/komponen/rencana-beli';
import { TombolFitur } from '@/komponen/tombol-fitur';
import { JumlahBaris, PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const tipis = (b: Barang) => !!b.stok && !!b.batas_menipis && keRibu(b.stok) <= keRibu(b.batas_menipis);
type Mode = 'lihat' | 'hitung' | 'rusak' | 'tanggal';
const tulisTanggal = (t: string | null) => (t ? t.split('-').reverse().join('/') : 'Tanpa tanggal');
const jumlahLewat = (b: Barang) => keRibu(b.stok ?? '0') - (layakJual(b) ?? 0);
export default function Stok() {
  const { cabang, boleh, bisnis, aktif } = useRuang();
  const tampilan = useTampilan('stok');
  const { tepi } = useLayar();
  const router = useRouter();
  const pakaiTanggal = aktif('kedaluwarsa');
  const dari = useAmbil(`stok|${cabang}`, () => layanan.barang(cabang, ''));
  const [cari, aturCari] = useState('');
  const [saring, aturSaring] = useState<'semua' | 'tipis'>('semua');
  const [buka, aturBuka] = useState<{ b: Barang; mode: Mode } | null>(null);
  const [fisik, aturFisik] = useState(false);
  const [pindah, aturPindah] = useState(false);
  const [rencana, aturRencana] = useState(false);
  const b = buka?.b;
  const beres = (x: Barang) => { aturBuka(null); dari.ulang(); kabari(`Stok ${x.nama} jadi ${angkaBiasa(x.stok!)} ${x.satuan_dasar}`); };
  const punya = (dari.data?.isi ?? []).filter((x) => x.stok !== null && !x.arsip);
  const menipis = punya.filter(tipis).length;
  /* Satu cabang cuma punya dua tombol, jadi muat sebaris. */
  const sebaris = bisnis.cabang.length === 1 && boleh('stok') && punya.length > 0;
  const rencanaBeli = <TombolFitur kunci="stok_lanjutan" penuh={sebaris} teks="Rencana beli" Ikon={ShoppingBasketIcon} onBuka={() => aturRencana(true)} />;
  return (
    <Halaman>
      <Kotak baris gap={8}><Cari nilai={cari} onUbah={aturCari} teks="Cari barang" /></Kotak>
      <Keping label="Tampilkan" tepi={tepi} nyala="hijau" opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'tipis', teks: menipis ? `Mau habis (${menipis})` : 'Mau habis' }]} nilai={saring} onUbah={(n) => aturSaring(n as 'semua')} />
      {(bisnis.cabang.length > 1 || (boleh('stok') && punya.length > 0)) && <Kotak baris gap={8} style={{ maxWidth: 420 }}>{boleh('stok') && punya.length > 0 && <Tombol penuh gaya="putih" Ikon={ClipboardListIcon} teks="Hitung semua" onTekan={() => aturFisik(true)} />}{bisnis.cabang.length > 1 && <Tombol penuh gaya="putih" Ikon={ArrowLeftRightIcon} teks="Antar cabang" onTekan={() => aturPindah(true)} />}{sebaris && rencanaBeli}</Kotak>}
      {punya.length > 0 && !sebaris && rencanaBeli}
      <Ambil dari={dari}>{() => {
        if (!punya.length) return <Keadaan gambar="dus" judul="Belum ada stok yang dihitung" tindakan={boleh('katalog') ? <Tombol teks="Tambah barang" onTekan={() => router.replace('/katalog' as never)} /> : undefined}>Isi jumlah stoknya waktu kamu nambah jualan atau bahan.</Keadaan>;
        const tampil = punya.filter((x) => (saring === 'semua' || tipis(x)) && x.nama.toLowerCase().includes(cari.trim().toLowerCase())).sort((x, y) => Number(pakaiTanggal && jumlahLewat(y) > 0) - Number(pakaiTanggal && jumlahLewat(x) > 0) || Number(tipis(y)) - Number(tipis(x)));
        return tampil.length
          ? <><KepalaDaftar dari={tampilan}>{`${tampil.length} barang`}</KepalaDaftar><Daftar key={saring}>{tampil.map((x, n) => { const batas = x.batas_menipis ? keRibu(x.batas_menipis) : 0; return <Baris key={x.id} n={n} ringkas={tampilan.ringkas} depan={<FotoBarang nama={x.nama} />} judul={x.nama} ket={!tampilan.ringkas && batas ? `Ingatkan di ${angkaBiasa(x.batas_menipis!)} ${x.satuan_dasar}` : undefined} kanan={<><B s={18}>{angkaBiasa(x.stok!)} {x.satuan_dasar}</B>{pakaiTanggal && jumlahLewat(x) > 0 ? <Lencana nada="penting" teks={`Lewat tanggal ${angkaBiasa(dariRibu(jumlahLewat(x)))}`} /> : tipis(x) && <Lencana nada="penting" teks="Mau habis" />}</>} bawah={batas > 0 && <Batang bagian={Math.min(keRibu(x.stok!) / (batas * 4), 1)} n={n} warna={tipis(x) ? 'bata' : 'hijau'} t={9} />} onTekan={() => aturBuka({ b: x, mode: 'lihat' })} />; })}</Daftar></>
          : <T s={18} rata="center" style={{ paddingVertical: 36 }}>{saring === 'tipis' && !cari ? 'Aman, belum ada yang mau habis.' : 'Nggak ketemu. Coba kata lain.'}</T>;
      }}</Ambil>
      <Panel buka={!!b} onBuka={() => aturBuka(null)} judul={buka?.mode === 'hitung' ? `Hitung ulang ${b!.nama}` : buka?.mode === 'rusak' ? `${b!.nama} rusak` : buka?.mode === 'tanggal' ? `Tanggal ${b!.nama}` : b?.nama ?? ''} ket={b ? `Di catatan sekarang ada ${angkaBiasa(b.stok!)} ${b.satuan_dasar}.` : undefined}>
        {b && buka.mode === 'lihat' && <>{boleh('stok') && <Kotak baris gap={8}><Tombol penuh teks="Hitung ulang" onTekan={() => aturBuka({ b, mode: 'hitung' })} /><Tombol penuh gaya="kedua" teks="Catat rusak" onTekan={() => aturBuka({ b, mode: 'rusak' })} /></Kotak>}{pakaiTanggal && <Tanggal b={b} onAtur={boleh('stok') ? () => aturBuka({ b, mode: 'tanggal' }) : undefined} />}<Riwayat b={b} /></>}
        {b && buka.mode === 'tanggal' && <AturTanggal b={b} onBeres={beres} />}
        {b && buka.mode === 'hitung' && <Formulir tombol="Simpan hitungan" kirim={(d) => layanan.ubahStok(cabang, b.id, desimal(d('stok')), d('alasan'))} onBeres={beres}>{(salah) => <><Isian label={`Yang ada sekarang (${b.satuan_dasar})`} name="stok" jenis="desimal" salah={salah.stok} /><IsianPilih label="Kenapa beda?" name="alasan" awal="" opsi={['Hitungan fisik', 'Barang hilang', 'Salah catat'].map((x) => ({ nilai: x, teks: x }))} salah={salah.alasan} /></>}</Formulir>}
        {b && buka.mode === 'rusak' && <Formulir tombol="Kurangi stoknya" kirim={(d) => layanan.catatRusak(cabang, b.id, desimal(d('jumlah')), d('alasan'), d('batch') || null)} onBeres={beres}>{(salah) => <><Isian label={`Berapa ${b.satuan_dasar} yang rusak?`} name="jumlah" jenis="desimal" salah={salah.jumlah} />{pakaiTanggal && batchUrut(b).length > 1 && <IsianPilih label="Yang tanggal berapa?" name="batch" opsi={batchUrut(b).map((x) => ({ nilai: x.id, teks: tulisTanggal(x.kedaluwarsa), ket: `Ada ${angkaBiasa(x.jumlah)} ${b.satuan_dasar}` }))} />}<Isian label="Kenapa rusak?" name="alasan" maks={120} contoh="Misalnya: busuk, pecah" salah={salah.alasan} /></>}</Formulir>}
      </Panel>
      <Panel buka={fisik} onBuka={aturFisik} judul="Hitung stok" ket="Isi yang udah dihitung aja. Yang kosong nggak berubah."><HitungFisik barang={punya} onBeres={(beda) => { aturFisik(false); dari.ulang(); kabari(beda ? `${beda} barang dibetulin` : 'Semuanya cocok'); }} /></Panel>
      <Panel buka={rencana} onBuka={aturRencana} judul="Rencana beli" ket="Dihitung dari penjualan 30 hari terakhir. Kami nggak pernah belanja sendiri.">{rencana && <RencanaBeliCabang barang={punya} onStok={dari.ulang} />}</Panel>
      <Panel buka={pindah} onBuka={(x) => { aturPindah(x); if (!x) dari.ulang(); }} judul="Antar cabang" ket="Barang yang masih di jalan nggak dihitung di dua cabang."><AntarCabang barang={punya} onUbah={dari.ulang} /></Panel>
    </Halaman>
  );
}
/** Yang tanggalnya paling dekat di atas, karena itu yang keluar duluan. */
function Tanggal({ b, onAtur }: { b: Barang; onAtur?: () => void }) {
  const isi = batchUrut(b);
  const tanpa = keRibu(b.stok!) - isi.reduce((a, x) => a + keRibu(x.jumlah), 0);
  const depan = isi.find((x) => !lewatTanggal(x));
  return (
    <View style={{ gap: 8 }}><B>Tanggal kedaluwarsanya</B>
      {isi.length ? isi.map((x) => { const lewat = lewatTanggal(x); return <Kotak key={x.id} baris antara gap={12} alas={lewat ? 'peach' : x === depan ? 'mint' : 'abu'} r={22} px={18} py={13}><Kotak isi><B>{tulisTanggal(x.kedaluwarsa)}</B><T s={16}>{lewat ? 'Udah lewat, nggak bisa dijual' : x === depan ? 'Keluar duluan' : 'Nunggu giliran'}{x.kode && `, ${x.kode}`}</T></Kotak><B s={18}>{angkaBiasa(x.jumlah)} {b.satuan_dasar}</B></Kotak>; }) : <T w="sekunder">Belum ada tanggalnya, jadi semua dianggap masih layak.</T>}
      {isi.length > 0 && tanpa > 0 && <Kotak baris antara alas="abu" r={22} px={18} py={13}><T>Tanpa tanggal</T><B>{angkaBiasa(dariRibu(tanpa))} {b.satuan_dasar}</B></Kotak>}
      {onAtur && <Tombol gaya="kedua" teks="Betulin tanggal" onTekan={onAtur} />}
    </View>
  );
}
function AturTanggal({ b, onBeres }: { b: Barang; onBeres: (b: Barang) => void }) {
  const { cabang } = useRuang();
  const [isi, aturIsi] = useState(() => { const ada = batchUrut(b).map((x) => ({ id: x.id as string | null, kode: x.kode, kedaluwarsa: x.kedaluwarsa ?? '', jumlah: x.jumlah.replace('.', ',') })); return ada.length ? ada : [{ id: null, kode: '', kedaluwarsa: '', jumlah: b.stok!.replace('.', ',') }]; });
  const ubah = (n: number, baru: Partial<(typeof isi)[number]>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  const jumlah = isi.reduce((a, x) => a + (jumlahBenar(desimal(x.jumlah)) ? keRibu(desimal(x.jumlah)) : 0), 0);
  const beda = jumlah - keRibu(b.stok!);
  return (
    <Formulir tombol="Simpan tanggal" onBeres={onBeres} kirim={(d) => layanan.aturBatch(cabang, b.id, isi.map((x) => ({ ...x, kedaluwarsa: x.kedaluwarsa || null, jumlah: desimal(x.jumlah) || '0' })), d('alasan'))}>
      {(salah) => <>
        <View style={{ gap: 8 }}>{isi.map((x, n) => (
          <Kotak key={x.id ?? n} alas="abu" r={24} p={14} gap={10}>
            <IsianTanggal opsional label={isi.length > 1 ? `Kedaluwarsa ${n + 1}` : 'Kedaluwarsa'} nilai={x.kedaluwarsa} onUbah={(t) => ubah(n, { kedaluwarsa: t })} />
            <Kotak baris gap={8}><Ketikan label={`Jumlah tanggal ${n + 1}`} nilai={x.jumlah} maks={13} onUbah={(t) => ubah(n, { jumlah: t })} style={{ width: 92 }} /><Ketikan label={`Nomor batch ${n + 1}`} contoh="Nomor batch" jenis="teks" rata="left" maks={40} nilai={x.kode} onUbah={(t) => ubah(n, { kode: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus tanggal ${n + 1}`} alas="putih" u={48} onTekan={() => aturIsi(isi.filter((_, i) => i !== n))} /></Kotak>
            <Galat>{salah[`batch.${n}`]}</Galat>{!!x.kedaluwarsa && x.kedaluwarsa < hariIni() && <T s={16}>Udah lewat, jadi nggak bakal bisa dijual.</T>}
          </Kotak>))}
          <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah tanggal" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturIsi([...isi, { id: null, kode: '', kedaluwarsa: '', jumlah: beda < 0 ? dariRibu(-beda).replace('.', ',') : '0' }])} />
        </View>
        <Catatan alas={beda ? 'krem' : 'mint'}>Jumlahnya {angkaBiasa(dariRibu(jumlah))} {b.satuan_dasar}{beda ? `. Stoknya ikut ${beda > 0 ? 'nambah' : 'berkurang'} ${angkaBiasa(dariRibu(Math.abs(beda)))}.` : ', sama dengan stoknya.'}</Catatan>
        <Isian label="Kenapa diubah?" name="alasan" maks={120} contoh="Misalnya: salah tulis tanggal" salah={salah.alasan} />
        <Galat>{salah.batch}</Galat>
      </>}
    </Formulir>
  );
}
/** Tiap gerakan dan sisanya, jadi selisih bisa ditelusuri sampai ke sebabnya. */
function Riwayat({ b }: { b: Barang }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`mutasi|${cabang}|${b.id}`, () => layanan.riwayatStok(cabang, b.id));
  return <View style={{ gap: 4 }}><B>Keluar masuknya</B><Ambil dari={dari}>{({ isi }) => isi.length ? <View>{isi.map((m, n) => { const naik = !m.jumlah.startsWith('-'); return <Kotak key={m.id} baris antara gap={14} style={{ alignItems: 'flex-start', paddingVertical: 12, borderTopWidth: n ? 2 : 0, borderColor: W.abu }}><Kotak isi><B>{m.sebab}</B><T s={16} w="sekunder">{kapan(m.waktu)}, {m.oleh}{m.rujukan && `, ${m.rujukan}`}{m.nilai && Number(m.nilai) ? `, ${rupiah(Number(m.nilai))}` : ''}</T></Kotak><View style={{ alignItems: 'flex-end' }}><B w={naik ? 'hijau' : 'teks'}>{naik ? '+' : '-'}{angkaBiasa(m.jumlah.replace('-', ''))}</B><T s={16} w="sekunder">jadi {angkaBiasa(m.sisa)}</T></View></Kotak>; })}</View> : <T w="sekunder">Belum ada yang keluar atau masuk sejak dicatat.</T>}</Ambil></View>;
}
function HitungFisik({ barang, onBeres }: { barang: Barang[]; onBeres: (beda: number) => void }) {
  const { cabang } = useRuang();
  const [isi, aturIsi] = useState<Record<string, string>>({});
  const terisi = Object.entries(isi).filter(([, n]) => n.trim());
  return (
    <Formulir tombol={terisi.length ? `Simpan ${terisi.length} hitungan` : 'Simpan hitungan'} kirim={() => layanan.hitungFisik(cabang, terisi.map(([barang_id, stok]) => ({ barang_id, stok: desimal(stok) })))} onBeres={(h) => onBeres(h.beda)}>
      {(salah) => <><View style={{ gap: 8 }}>{barang.map((b) => { const n = isi[b.id]?.trim(); const sah = !!n && /^\d{1,9}([.,]\d{1,3})?$/.test(n); const beda = sah ? keRibu(desimal(n)) - keRibu(b.stok!) : 0; return <Kotak key={b.id} alas="abu" r={24} p={12} gap={4}><Kotak baris gap={12} style={{ paddingLeft: 6 }}><Kotak isi><B>{b.nama}</B><T s={16} w="sekunder">Catatan {angkaBiasa(b.stok!)} {b.satuan_dasar}{beda !== 0 && <B w="teks">, {beda > 0 ? 'lebih' : 'kurang'} {angkaBiasa(dariRibu(Math.abs(beda)))}</B>}</T></Kotak><Ketikan label={`Hitungan ${b.nama}`} nilai={isi[b.id] ?? ''} besar maks={13} salah={!!salah[b.id]} onUbah={(t) => aturIsi({ ...isi, [b.id]: t })} style={{ width: 96, height: 52 }} /></Kotak><Galat>{salah[b.id]}</Galat></Kotak>; })}</View><Galat>{salah.semua}</Galat></>}
    </Formulir>
  );
}
const STATUS = { jalan: ['tunggu', 'Di jalan'], sampai: ['aman', 'Udah sampai'], dibatalkan: ['biasa', 'Dibatalin'] } as const;
function AntarCabang({ barang, onUbah }: { barang: Barang[]; onUbah: () => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const dari = useAmbil(`pindahan|${cabang}`, () => layanan.pindahan(cabang));
  const [kirim, aturKirim] = useState(false);
  const [terima, aturTerima] = useState<Pindahan | null>(null);
  const [isi, aturIsi] = useState<Pilih[]>([]);
  const beres = (pesan: string) => { aturKirim(false); aturTerima(null); aturIsi([]); dari.ulang(); onUbah(); kabari(pesan); };
  if (terima) return <Terima p={terima} onBeres={beres} />;
  if (kirim) return (
    <Formulir tombol="Kirim" kirim={(d) => layanan.kirimStok(cabang, { ke: d('ke'), catatan: d('catatan'), baris: isi.filter((x) => x.barang_id).map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah) })) })} onBeres={(p) => beres(`${p.nomor} dikirim ke ${p.nama_ke}`)}>
      {(salah) => <><Catatan>Dari <B>{bisnis.cabang.find((c) => c.id === cabang)!.nama}</B></Catatan><IsianPilih label="Dikirim ke mana?" name="ke" awal="" opsi={bisnis.cabang.filter((c) => c.id !== cabang).map((c) => ({ nilai: c.id, teks: c.nama }))} salah={salah.ke} /><PilihBanyak label="Barangnya" barang={barang} nilai={isi} onUbah={aturIsi} salah={salah.baris} /><Isian label="Catatan" opsional name="catatan" maks={160} contoh="Misalnya: dibawa Dodi" /></>}
    </Formulir>
  );
  return <>
    {boleh('stok') && <Tombol u="besar" Ikon={PlusIcon} teks="Kirim ke cabang lain" onTekan={() => aturKirim(true)} />}
    <Ambil dari={dari}>{({ isi: semua }) => semua.length ? <View style={{ gap: 8 }}>{semua.map((p) => { const [nada, teks] = STATUS[p.status]; const masuk = p.ke === cabang; return (
      <Kotak key={p.id} alas="abu" r={24} p={18} gap={9}><Kotak baris gap={10} style={{ alignItems: 'flex-start' }}><Kotak isi><B>{masuk ? `Dari ${p.nama_dari}` : `Ke ${p.nama_ke}`}</B><T s={16} w="sekunder">{p.nomor}, {kapan(p.waktu)}, {p.oleh}</T></Kotak><Lencana nada={nada} teks={teks} /></Kotak>
        <View>{p.baris.map((x, n) => <T key={n}>{x.nama} {angkaBiasa(x.jumlah)} {x.satuan}{x.diterima !== null && x.diterima !== x.jumlah && <B>, yang sampai {angkaBiasa(x.diterima)}</B>}</T>)}</View>{!!p.catatan && <T s={16} w="sekunder">{p.catatan}</T>}{p.selisih && <B s={16}>Bedanya karena: {p.selisih}</B>}
        {p.status === 'jalan' && boleh('stok') && (masuk ? <Tombol teks="Udah sampai" onTekan={() => aturTerima(p)} /> : <TombolYakin gaya="putih" teks="Batalin kiriman" yakin="Yakin? Stoknya balik ke sini" onYakin={async () => { const h = await layanan.batalkanPindahan(cabang, p.id); if (h.ok) beres('Dibatalin, stoknya balik'); else ingatkan(h.galat.pesan); }} />)}</Kotak>); })}</View> : <T w="sekunder">Belum pernah ada kiriman.</T>}</Ambil>
  </>;
}
function Terima({ p, onBeres }: { p: Pindahan; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [jumlah, aturJumlah] = useState(() => p.baris.map((x) => x.jumlah.replace('.', ',')));
  const beda = jumlah.some((n, i) => !/^\d{1,9}([.,]\d{1,3})?$/.test(n) || keRibu(desimal(n)) !== keRibu(p.baris[i]!.jumlah));
  return (
    <Formulir tombol="Masukin ke stok" kirim={(d) => layanan.terimaStok(cabang, p.id, { diterima: jumlah.map(desimal), alasan: d('alasan') })} onBeres={() => onBeres('Udah masuk stok di sini')}>
      {(salah) => <><JumlahBaris judul={`Hitung yang sampai dari ${p.nama_dari}`} kata="Dikirim" barang={p.baris} sisa={p.baris.map((x) => keRibu(x.jumlah))} nilai={jumlah} onUbah={aturJumlah} salah={salah.diterima} />{beda && <Isian label="Kenapa beda?" name="alasan" maks={160} contoh="Misalnya: pecah di jalan" salah={salah.alasan} />}</>}
    </Formulir>
  );
}
