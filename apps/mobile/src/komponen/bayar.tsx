import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { kolomAlur, type Alur } from '@bantu/data/alur';
import { keRibu } from '@bantu/data/hitung';
import { barisBulat, barisTambahan, hitungTambahan, jumlahTambahan, selisihBulat, TANPA_ATURAN } from '@bantu/data/biaya-nota';
import { daftarWadah } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { POIN_AWAL, poinBisa, sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { BagianBayar, CaraBayar, KirimJual, Pelanggan, Transaksi } from '@bantu/data/tipe';
import { angkaSaja } from '@/lib/format';
import { antrean, bayarKasir } from '@/lib/layanan';
import { B, Kotak, T, Tautan, Tekan, Tombol } from '@/ui/dasar';
import { Lompat, rupiah, Samping } from '@/ui/gerak';
import { GalatUmum, Isian, IsianPilih } from '@/ui/isian';
import { getar, ingatkan } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { DaftarTambahan } from './biaya';
import { useRuang } from './ruang';
import { JanjiBayar } from './janji-bayar';
import { StrukNota } from './struk-nota';
import { FormWadah, tulisWadah } from './wadah';

const CARA = [{ nilai: 'tunai', teks: 'Tunai' }, { nilai: 'qris', teks: 'QRIS' }, { nilai: 'transfer', teks: 'Transfer' }] as const;
type Cara = CaraBayar | 'campur';
const pecahan = (t: number) => [...new Set([t, ...[10000, 20000, 50000, 100000].map((p) => Math.ceil(t / p) * p)])].slice(0, 4);
type Props = { /** Nomor kirim keranjang ini. */ idKirim: string; ringkas: string; /** Meja yang sudah dipilih dari denah. */ meja?: string | null; /** Cara pesanan ini. Kosong berarti cara utama cabangnya. */ cara?: Alur; buka: boolean; onBuka: (b: boolean) => void; nota: Pick<KirimJual, 'isi' | 'diskon' | 'pelanggan_id' | 'asal_harga' | 'sales' | 'tahan_id' | 'rincian' | 'ongkir'>; total: number; pelanggan: Pelanggan[]; onTerjual: () => void; onSelesai: () => void };
export function Bayar({ idKirim, ringkas, meja, cara: alur, buka, onBuka, nota: kiriman, total: semula, pelanggan, onTerjual, onSelesai }: Props) {
  const { cabang, bisnis, aktif, modul, boleh } = useRuang();
  const [wadah, aturWadah] = useState<string | null>(null);
  const router = useRouter();
  const { putus } = antrean.usePakai();
  const [cara, aturCara] = useState<Cara>('tunai');
  const [sisanya, aturSisanya] = useState<CaraBayar>('qris');
  const [sebagian, aturSebagian] = useState('');
  const [uang, aturUang] = useState('');
  const [orang, aturOrang] = useState(kiriman.pelanggan_id ?? '');
  const [rincian, aturRincian] = useState<Record<string, string>>(meja ? { meja } : {});
  const [tempo, aturTempo] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [pakaiPoin, aturPakaiPoin] = useState(false);
  const [nota, aturNota] = useState<{ t: Transaksi & { kembalian: string }; diterima: number } | null>(null);
  /* State belum tentu sempat berubah kalau tombolnya ditekan dua kali cepat, jadi kuncinya di sini. */
  const kunci = useRef(false);
  /* Udah dikirim tapi belum ada jawaban. Isinya dikunci, cuma bisa dicek lagi dengan nomor yang sama. */
  const [belumPasti, aturBelumPasti] = useState<{ isi: KirimJual & { id_kirim: string }; pesan: string; total: number; ringkas: string } | null>(null);
  const bisaNanti = aktif('bayar_nanti') && !putus;
  const kolom = modul.map((m) => cariModul(m.kunci)!).filter((m) => m.isian?.di.includes('kasir') && kolomAlur(bisnis, cabang, alur, m.kunci));
  const campur = cara === 'campur';
  const pemilikPoin = pelanggan.find((p) => p.id === kiriman.pelanggan_id);
  const bisaPoin = putus ? 0 : poinBisa(pemilikPoin, bisnis.poin, semula);
  const poin = pakaiPoin ? bisaPoin : 0;
  const nilaiPoin = (bisnis.poin ?? POIN_AWAL).nilai;
  const biaya = bisnis.biaya ?? TANPA_ATURAN, barangnya = semula - poin * nilaiPoin, tambahan = hitungTambahan(barangnya, biaya, Number(kiriman.ongkir || 0));
  const pas = barangnya + jumlahTambahan(tambahan);
  /* Cuma dibulatkan kalau seluruhnya tunai. */
  const bulat = cara === 'tunai' ? selisihBulat(pas, biaya) : 0, total = pas + bulat;
  const susunan: [string, number][] = poin || tambahan.length || bulat ? [['Barangnya', semula], ...(poin ? [[`Potong ${tulisPoin(poin)}`, -poin * nilaiPoin] as [string, number]] : []), ...barisTambahan([...tambahan, ...barisBulat(bulat)])] : [];
  const tunai = campur ? Number(sebagian || 0) : cara === 'tunai' ? total : 0;
  const lain = total - tunai;
  const adaNanti = cara === 'nanti' || (campur && sisanya === 'nanti');
  const diterima = Number(uang || 0) || (total === 0 ? 0 : campur ? tunai : 0);
  const kurang = (tunai > 0 && diterima < tunai) || (adaNanti && !orang) || (campur && (tunai <= 0 || lain <= 0));
  /* Tanpa nomor meja, yang dipanggil nomor notanya. */
  const diantar = !alur?.diambil && /\d/.test(nota?.t.rincian.meja ?? '');
  async function kirim() {
    if (kunci.current) return;
    /* Dicek sebelum uangnya diterima. Tanpa internet, servernya baru bisa nolak belakangan. */
    const belum = alur?.papan && kolom.find((m) => alur.wajib?.[m.kunci] && !rincian[m.kunci]?.trim());
    if (belum) { aturGalat(alur!.wajib![belum.kunci]!); return; }
    kunci.current = true; aturSibuk(true); aturGalat(null);
    const bayar: BagianBayar[] | undefined = campur ? [{ cara: 'tunai', jumlah: String(tunai) }, { cara: sisanya, jumlah: String(lain) }] : undefined;
    const isi = belumPasti?.isi ?? { ...kiriman, alur: alur?.kunci, id_kirim: idKirim, tagih: String(total), poin: poin ? String(poin) : undefined, rincian: { ...kiriman.rincian, ...rincian }, cara_bayar: campur ? 'tunai' : cara, bayar, diterima: String(diterima), jatuh_tempo: (adaNanti && tempo) || undefined, pelanggan_id: kiriman.pelanggan_id || (adaNanti ? orang : null) };
    const h = await bayarKasir(cabang, isi, belumPasti ? { ringkas: belumPasti.ringkas, total: String(belumPasti.total) } : { ringkas, total: String(total) });
    kunci.current = false; aturSibuk(false);
    if (!h.ok && h.galat.kode === 'belum_pasti') { aturBelumPasti((x) => ({ isi, total, ringkas, ...x, pesan: h.galat.pesan })); if (!belumPasti) onTerjual(); return; }
    if (!h.ok && belumPasti) { aturBelumPasti(null); ingatkan(`Notanya nggak kecatat. ${h.galat.pesan}`); onBuka(false); onSelesai(); return; }
    if (!h.ok) { aturGalat(h.galat.kode === 'harga_berubah' ? `${h.galat.pesan} Tutup dulu, terus tekan Bayar lagi.` : Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    getar('beres');
    aturNota({ t: h.data, diterima });
    onTerjual();
  }
  const diHp = nota?.t.nomor === 'Belum terkirim';
  if (nota) {
    const kembali = Number(nota.t.kembalian);
    const utang = Number(nota.t.utang);
    const selesai = () => { onBuka(false); onSelesai(); };
    return (
      <Panel buka={buka} onBuka={(b) => { if (!b) selesai(); }} judul={utang ? 'Udah dicatat' : 'Lunas!'} ket={utang ? `${nota.t.pelanggan} masih punya sisa ${rupiah(utang)}.` : diHp ? 'Kesimpen di HP ini, dikirim begitu internetnya nyambung.' : undefined} kaki={<Tombol u="besar" teks="Pembeli berikutnya" onTekan={selesai} />}>
        {!!alur?.lunas && !diHp && <Lompat><Kotak alas="krem" r={24} p={20} tengah><T rata="center">{diantar ? 'Diantar ke meja' : 'Nomor antreannya'}</T><T x s={54} angka rata="center">{diantar ? nota.t.rincian.meja : nota.t.nomor}</T><T rata="center">{diantar ? `Nota ${nota.t.nomor}` : 'Dipanggil kalau udah jadi.'}</T></Kotak></Lompat>}
        {!utang && <Lompat><Kotak alas="terang" r={24} px={20} py={16}><T>{kembali ? 'Kembaliannya' : 'Uangnya pas'}</T>{kembali > 0 && <T x s={46} angka>{rupiah(kembali)}</T>}</Kotak></Lompat>}
        {!diHp && daftarWadah(bisnis).length > 0 && pelanggan.length > 0 && boleh('pelanggan') && (wadah === 'isi'
          ? <Kotak alas="biru" r={24} p={16} gap={14}><T x s={20}>Wadahnya gimana?</T><FormWadah pelanggan={pelanggan} awal={{ pelanggan_id: nota.t.pelanggan_id, tukar: Math.min(Math.trunc(nota.t.baris.reduce((a, b) => a + keRibu(b.jumlah), 0) / 1000), 99) }} onBeres={(p) => { aturWadah(p.wadah?.length ? `${p.nama} sekarang bawa ${tulisWadah(p)}` : `${p.nama} nggak bawa wadah`); onTerjual(); }} /></Kotak>
          : wadah ? <Kotak alas="mint" r={16} px={18} py={13}><B>{wadah}</B></Kotak> : <Tombol gaya="kedua" teks={`Catat ${daftarWadah(bisnis).map((w) => w.nama.toLowerCase()).join(' atau ')} yang dibawa`} onTekan={() => aturWadah('isi')} />)}
        <StrukNota t={nota.t} tunai={nota.diterima} kembalian={kembali} />
      </Panel>
    );
  }
  if (belumPasti) return (
    <Panel buka={buka} onBuka={(b) => { if (!b && !sibuk) { onBuka(false); onSelesai(); } }} judul="Belum pasti kecatat" kaki={<View style={{ gap: 8 }}><Tombol u="besar" mati={sibuk} teks={sibuk ? 'Lagi dicek' : 'Cek lagi'} onTekan={kirim} /><Tombol gaya="polos" mati={sibuk} teks="Layani yang lain dulu" onTekan={() => { onBuka(false); onSelesai(); }} /></View>}>
      <Kotak alas="krem" r={24} px={20} py={16} gap={6}><T>Total</T><T x s={38} angka>{rupiah(belumPasti.total)}</T><T>{belumPasti.ringkas}</T></Kotak>
      <T>{belumPasti.pesan}</T>
      <T w="sekunder">Jangan dicatat ulang, nanti dobel. Nota ini dicek sendiri begitu internetnya nyambung.</T>
    </Panel>
  );
  /* Harga pelanggan ikut kelompoknya, jadi yang belum dipilih di keranjang cuma boleh yang tanpa kelompok. */
  const bisaDipilih = pelanggan.filter((p) => !p.kelompok || p.id === kiriman.pelanggan_id);
  const opsi: { nilai: Cara; teks: string }[] = putus ? [CARA[0]] : [...CARA, ...(bisaNanti ? [{ nilai: 'nanti' as const, teks: 'Bayar nanti' }] : []), { nilai: 'campur', teks: 'Dua cara' }];
  return (
    <Panel buka={buka} onBuka={(b) => { if (!sibuk) onBuka(b); }} judul="Bayar" kaki={<View style={{ gap: 10 }}><GalatUmum pesan={galat} /><Tombol u="besar" mati={kurang || sibuk} teks={sibuk ? 'Lagi dicatat' : cara === 'nanti' ? 'Catat bayar nanti' : cara === 'tunai' ? 'Terima uangnya' : 'Uangnya udah masuk'} onTekan={kirim} /></View>}>
      <Kotak alas="mint" r={24} px={20} py={14}><T>Total</T><T x s={42} angka>{rupiah(total)}</T><DaftarTambahan isi={susunan} /></Kotak>
      {bisaPoin > 0 && <Tekan keadaan={{ selected: pakaiPoin }} onTekan={() => { getar(); aturPakaiPoin(!pakaiPoin); aturUang(''); aturSebagian(''); }} style={{ minHeight: 56, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: pakaiPoin ? W.mint : W.abu }}><Kotak isi><B>{pakaiPoin ? 'Poinnya dipakai' : `Pakai poin ${pemilikPoin!.nama}`}</B><T s={16}>Punya {tulisPoin(sisaPoin(pemilikPoin!))}</T></Kotak><B angka>-{rupiah(bisaPoin * nilaiPoin)}</B></Tekan>}
      {putus && <Kotak alas="krem" r={16} px={18} py={13}><T>Lagi tanpa internet, jadi cuma bisa terima tunai. Notanya kesimpen di HP ini dulu.</T></Kotak>}
      {kolom.map((m) => <Isian key={m.kunci} label={m.isian!.label} opsional={!alur?.wajib?.[m.kunci]} maks={160} contoh={m.isian!.contoh} jenis={m.isian!.jenis === 'nomor' || m.isian!.jenis === 'uang' ? 'angka' : m.isian!.jenis === 'angka' ? 'desimal' : 'teks'} nilai={rincian[m.kunci] ?? ''} onUbah={(t) => aturRincian((r) => ({ ...r, [m.kunci]: t }))} />)}
      {!putus && <Pilihan label="Bayar pakai apa?" opsi={opsi} nilai={cara} kolom={3} onUbah={(c) => { aturCara(c); aturGalat(null); aturUang(''); }} />}
      {campur && <Samping style={{ gap: 18 }}><Isian label="Tunainya berapa?" jenis="angka" contoh="Rp0" nilai={sebagian ? rupiah(Number(sebagian)) : ''} onUbah={(t) => aturSebagian(angkaSaja(t).slice(0, 11))} salah={sebagian && lain <= 0 ? 'Harus kurang dari totalnya.' : undefined} /><Pilihan label={`Sisanya ${lain > 0 && tunai > 0 ? `${rupiah(lain)} ` : ''}pakai`} opsi={[CARA[1], CARA[2], ...(bisaNanti ? [{ nilai: 'nanti' as const, teks: 'Bayar nanti' }] : [])]} nilai={sisanya as 'qris'} onUbah={(c) => aturSisanya(c)} /></Samping>}
      {tunai > 0 && (!campur || lain > 0) && (
        <View style={{ gap: 12 }}>
          <Isian label="Uang tunai yang diterima" jenis="angka" nilai={uang ? rupiah(Number(uang)) : ''} onUbah={(t) => aturUang(angkaSaja(t).slice(0, 11))} contoh={campur ? rupiah(tunai) : 'Rp0'} />
          {!campur && <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>{pecahan(tunai).map((p) => <View key={p} style={{ width: '50%', padding: 4 }}><Tekan keadaan={{ selected: diterima === p }} onTekan={() => { getar(); aturUang(String(p)); }} style={{ minHeight: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: diterima === p ? W.mint : W.abu }}><B>{p === tunai ? 'Uang pas' : rupiah(p)}</B></Tekan></View>)}</View>}
          <Kotak baris antara accessibilityLiveRegion="polite"><T>{diterima < tunai && uang ? 'Masih kurang' : 'Kembalian'}</T><T x s={26} angka w={diterima < tunai && uang ? 'bahaya' : 'teks'}>{rupiah(uang ? Math.abs(diterima - tunai) : 0)}</T></Kotak>
        </View>
      )}
      {adaNanti && (pelanggan.length
        ? <IsianPilih label="Siapa yang bayar nanti?" nilai={orang} onUbah={aturOrang} bantu={bisaDipilih.length < pelanggan.length && !kiriman.pelanggan_id ? 'Pelanggan yang punya harga khusus dipilih dari keranjang.' : undefined} opsi={(kiriman.pelanggan_id ? bisaDipilih.filter((p) => p.id === kiriman.pelanggan_id) : bisaDipilih).map((p) => ({ nilai: p.id, teks: p.nama, ket: Number(p.belum_bayar) ? `Masih ${rupiah(Number(p.belum_bayar))}` : undefined }))} />
        : <Kotak alas="krem" r={16} px={18} py={10}><T>Belum ada pelanggan yang dicatat.</T><Tautan teks="Tambah pelanggan" onTekan={() => { onBuka(false); router.replace('/pelanggan' as never); }} /></Kotak>)}
      {adaNanti && pelanggan.length > 0 && <JanjiBayar nilai={tempo} onUbah={aturTempo} />}
      {((!campur && (cara === 'qris' || cara === 'transfer')) || (campur && sisanya !== 'nanti')) && <Kotak alas="krem" r={16} px={18} py={13}><T>Cek dulu uangnya udah masuk, baru tandai lunas. Pengecekan otomatis belum ada.</T></Kotak>}
    </Panel>
  );
}
