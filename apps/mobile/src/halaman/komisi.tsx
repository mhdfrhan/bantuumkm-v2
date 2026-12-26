import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, SettingsIcon, Trash2Icon } from 'lucide-react-native';
import { DARI_KOMISI, kataKomisi, siapaAturan, tulisAturan } from '@bantu/data/komisi';
import { PEMILIK } from '@bantu/data/peran';
import { cariPola } from '@bantu/data/peta';
import type { AturanKomisi, IsiAturanKomisi, KerjaanKomisi, KomisiCabang, OrangKomisi } from '@bantu/data/tipe';
import { angkaSaja, formatTanggal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Judul, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { PilihCara, type CaraUang } from '@/komponen/alat';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const ket = (o: OrangKomisi) => [!o.kerja && 'Udah nggak kerja di sini', o.dibayar && `Dibayar terakhir ${formatTanggal(o.dibayar)}`].filter(Boolean).join(', ') || undefined;
const Cek = ({ o }: { o: OrangKomisi }) => (Number(o.sisa) < 0 ? <Lencana nada="tunggu" teks="Dipotong nanti" /> : o.dicek?.cocok && o.sisa !== '0' ? <Lencana nada="aman" teks={`Dicek ${o.dicek.oleh}`} /> : null);
const SEMUA = [{ nilai: 'jualan', teks: 'Yang jualan' }, { nilai: 'kerjaan', teks: 'Yang ngerjain' }] as const;

function Catatan({ id, kunci, onBagi }: { id: string; kunci: string; onBagi?: (kerjaan: string) => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`komisi-catatan|${cabang}|${id}|${kunci}`, () => layanan.riwayatKomisi(cabang, id));
  return <Ambil dari={dari}>{({ isi }) => (isi.length ? <View>{isi.map((x, n) => <Baris key={x.id} n={n} ringkas judul={kataKomisi(x)} ket={kapan(x.waktu)} kanan={<B angka>{Number(x.jumlah) > 0 ? '+' : ''}{rupiah(Number(x.jumlah))}</B>} onTekan={onBagi && x.kerjaan_id && x.jenis === 'dapat' ? () => onBagi(x.kerjaan_id!) : undefined} />)}</View> : <T w="sekunder">Belum ada catatannya. Komisi masuk sendiri waktu nota atau kerjaannya lunas.</T>)}</Ambil>;
}
function FormAturan({ lama, onBeres }: { lama: IsiAturanKomisi[]; onBeres: () => void }) {
  const { bisnis, cabang, muatUlang } = useRuang();
  const orang = useAmbil(`karyawan|${bisnis.id}`, () => layanan.karyawan(bisnis.id));
  const barang = useAmbil(`barang|${cabang}`, () => layanan.barang(cabang, ''));
  const adaKerja = cariPola(bisnis.pola).alur.length > 0 && bisnis.pola !== 'retail';
  const [dari, aturDari] = useState<AturanKomisi['dari']>(adaKerja && bisnis.pola !== 'fnb' ? 'kerjaan' : 'jualan');
  const [jenis, aturJenis] = useState<AturanKomisi['jenis']>('persen');
  const [nilai, aturNilai] = useState('');
  const kirim = (d: (n: string) => string) => layanan.aturKomisi(bisnis.id, [...lama, { dari, karyawan_id: d('karyawan') || null, barang_id: d('barang') || null, jenis, nilai: jenis === 'persen' ? nilai.replace(',', '.') : angkaSaja(nilai) }]);
  const ketik = (t: string) => aturNilai(jenis === 'persen' ? t.replace(/[^\d.,]/g, '').slice(0, 6) : angkaSaja(t) ? rupiah(Number(angkaSaja(t).slice(0, 8))) : '');
  return (
    <Formulir tombol="Simpan aturan" kirim={kirim} onBeres={async () => { await muatUlang(); onBeres(); kabari('Aturannya disimpan'); }}>
      {(salah) => <>
        {adaKerja && <Pilihan label="Komisinya buat siapa?" opsi={SEMUA} nilai={dari} onUbah={aturDari} />}
        <IsianPilih label="Karyawan" name="karyawan" awal="" opsi={[{ nilai: '', teks: 'Semua karyawan' }, ...(orang.data?.isi ?? []).map((o) => ({ nilai: o.id, teks: o.nama }))]} />
        <IsianPilih label="Barang atau jasa" name="barang" awal="" opsi={[{ nilai: '', teks: 'Semuanya' }, ...(barang.data?.isi ?? []).filter((b) => b.jenis !== 'bahan' && !b.arsip).map((b) => ({ nilai: b.id, teks: b.nama }))]} />
        <Pilihan label="Dihitung pakai apa?" opsi={[{ nilai: 'persen', teks: 'Persen' }, { nilai: 'rupiah', teks: 'Rupiah' }]} nilai={jenis} onUbah={(j) => { aturJenis(j); aturNilai(''); }} />
        <Isian label={jenis === 'persen' ? 'Berapa persen?' : 'Berapa rupiah tiap satuan?'} name={`aturan.${lama.length}`} jenis={jenis === 'persen' ? 'desimal' : 'angka'} nilai={nilai} onUbah={ketik} contoh={jenis === 'persen' ? '10' : 'Rp0'} bantu={jenis === 'persen' ? 'Dari yang dibayar pembeli, sesudah diskon.' : 'Misalnya tiap 1 botol atau 1 orang.'} salah={salah[`aturan.${lama.length}`] ?? salah.aturan} />
      </>}
    </Formulir>
  );
}
function Aturan({ isi, onUbah }: { isi: AturanKomisi[]; onUbah: () => void }) {
  const { bisnis, muatUlang } = useRuang();
  const [tambah, aturTambah] = useState(!isi.length);
  const hapus = async (a: AturanKomisi) => { const h = await layanan.aturKomisi(bisnis.id, isi.filter((x) => x !== a)); if (!h.ok) { ingatkan(h.galat.pesan); return; } await muatUlang(); onUbah(); kabari('Aturannya dihapus'); };
  if (tambah) return <><FormAturan lama={isi} onBeres={() => { aturTambah(false); onUbah(); }} />{isi.length > 0 && <Tombol gaya="kedua" teks="Balik" onTekan={() => aturTambah(false)} />}</>;
  return (
    <>
      <View style={{ gap: 8 }}>{isi.map((a) => <Kotak key={a.id} baris alas="abu" r={24} p={14} gap={12}><Kotak isi><B>{tulisAturan(a)}</B><T s={16} w="sekunder">{DARI_KOMISI[a.dari]}. {siapaAturan(a)}</T></Kotak><TombolIkon Ikon={Trash2Icon} alas="putih" label={`Hapus aturan ${tulisAturan(a)}, ${siapaAturan(a)}`} onTekan={() => void hapus(a)} /></Kotak>)}</View>
      {isi.length > 1 && <T s={16} w="sekunder">Kalau ada yang cocok lebih dari satu, yang paling khusus dipakai. Nggak pernah numpuk.</T>}
      <Tombol u="besar" Ikon={PlusIcon} teks="Tambah aturan" onTekan={() => aturTambah(true)} />
    </>
  );
}
function Bagi({ k, orang, onBeres }: { k: KerjaanKomisi; orang: OrangKomisi[]; onBeres: () => void }) {
  const { cabang } = useRuang();
  const semua = [...k.orang.map((o) => ({ id: o.karyawan_id, nama: o.nama })), ...orang.filter((o) => o.kerja && !k.orang.some((x) => x.karyawan_id === o.id))];
  const [bagian, atur] = useState<Record<string, string>>(Object.fromEntries(k.orang.map((o) => [o.karyawan_id, String(o.persen)])));
  const jumlah = Object.values(bagian).reduce((a, n) => a + Number(n || 0), 0);
  return (
    <Formulir tombol="Simpan pembagian" kirim={() => layanan.bagiKomisi(cabang, k.id, { versi: k.versi, orang: Object.entries(bagian).filter(([, n]) => Number(n) > 0).map(([karyawan_id, n]) => ({ karyawan_id, persen: Number(n) })) })} onBeres={() => { onBeres(); kabari('Pembagiannya disimpan'); }}>
      {() => <>
        <View style={{ gap: 8 }}>{semua.map((o) => <Kotak key={o.id} baris alas="abu" r={24} p={10} gap={12} style={{ paddingLeft: 18 }}><Kotak isi><B>{o.nama}</B></Kotak><Ketikan label={`Bagian ${o.nama} dalam persen`} jenis="angka" nilai={bagian[o.id] ?? ''} contoh="0" maks={3} onUbah={(t) => atur({ ...bagian, [o.id]: angkaSaja(t) })} style={{ width: 76 }} rata="right" /><T>%</T></Kotak>)}</View>
        <Kotak alas={jumlah === 100 ? 'mint' : 'krem'} r={24} p={16}><T>Jumlahnya <B>{jumlah}%</B>. {jumlah === 100 ? 'Udah pas.' : 'Harus pas 100%.'}</T></Kotak>
      </>}
    </Formulir>
  );
}
function KerjaanIni({ id, orang, judul, onBeres }: { id: string; orang: OrangKomisi[]; judul?: boolean; onBeres: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`komisi-kerja|${cabang}|${id}`, () => layanan.kerjaanKomisi(cabang, id));
  return <Ambil dari={dari}>{(k) => <>{judul && <T><B>{k.judul} {k.nomor}</B>, {rupiah(Number(k.total))}</T>}<Bagi key={k.versi} k={k} orang={orang} onBeres={onBeres} /></>}</Ambil>;
}
function Rincian({ o, isi, onUbah, onTutup }: { o: OrangKomisi; isi: KomisiCabang; onUbah: () => void; onTutup: () => void }) {
  const { cabang, boleh, peran } = useRuang();
  const [bayar, aturBayar] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [bagi, aturBagi] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [n, pemilik] = [Number(o.sisa), peran === PEMILIK];
  async function cek() { aturSibuk(true); const h = await layanan.cekKomisi(cabang, o.id, o.sisa); aturSibuk(false); onUbah(); if (h.ok) kabari(`Komisi ${o.nama} udah dicek`); else ingatkan(h.galat.pesan); }
  if (bagi) return <><KerjaanIni id={bagi} judul orang={isi.orang} onBeres={() => { aturBagi(null); onUbah(); }} /><Tombol gaya="kedua" teks="Balik" onTekan={() => aturBagi(null)} /></>;
  if (bayar) return (
    <>
      <Formulir tombol={`Bayar ${rupiah(n)}`} kirim={() => layanan.bayarKomisi(cabang, o.id, { sisa: o.sisa, cara })} onBeres={() => { onUbah(); onTutup(); kabari(`Komisi ${o.nama} udah dibayar`); }}>
        {() => <><View><T>Dibayar semuanya</T><Besar nilai={n} /></View><PilihCara nilai={cara} onUbah={aturCara} /><T s={16} w="sekunder">{cara === 'tunai' ? 'Diambil dari uang di laci, dan langsung masuk pengeluaran.' : 'Kirim dulu uangnya, terus tekan tombolnya. Langsung masuk pengeluaran.'}</T></>}
      </Formulir>
      <Tombol gaya="kedua" teks="Balik" onTekan={() => aturBayar(false)} />
    </>
  );
  return (
    <>
      <Kotak alas={n < 0 ? 'peach' : 'krem'} r={28} p={20} gap={8}><View><T>{n < 0 ? 'Kelebihan bayar' : 'Belum dibayar'}</T><Besar nilai={Math.abs(n)} /></View>
        {n < 0 && <T>Notanya dibalikin sesudah komisinya dibayar. Kepotong sendiri dari komisi berikutnya.</T>}
        {o.dicek && n > 0 && <T>{o.dicek.cocok ? `Udah dicek ${o.dicek.oleh}, ${kapan(o.dicek.waktu)}.` : `Dicek ${o.dicek.oleh}, tapi angkanya berubah sesudah itu.`}</T>}
        {n > 0 && boleh('komisi') && <View style={{ gap: 8, paddingTop: 8 }}>{pemilik && <Tombol u="besar" teks="Bayar" onTekan={() => aturBayar(true)} />}{!o.aku && !o.dicek?.cocok && <Tombol u="besar" gaya={pemilik ? 'putih' : 'utama'} teks="Tandai udah dicek" mati={sibuk} onTekan={() => void cek()} />}</View>}
      </Kotak>
      <View style={{ gap: 8 }}><Judul s={20}>Catatannya</Judul><Catatan id={o.id} kunci={o.sisa} onBagi={boleh('komisi') ? aturBagi : undefined} /></View>
    </>
  );
}
export default function Komisi() {
  const { cabang, bisnis, hak, peran, boleh } = useRuang();
  const pemilik = peran === PEMILIK;
  const dari = useAmbil(`komisi|${cabang}`, () => layanan.komisi(cabang));
  const aturan = useAmbil(`komisi-aturan|${bisnis.id}`, async () => (pemilik ? layanan.aturanKomisi(bisnis.id) : { ok: true as const, data: [] }));
  const [pilih, aturPilih] = useState<string | null>(null);
  const [atur, aturAtur] = useState(false);
  const [kerja, aturKerja] = useState<string | null>(null);
  const ulang = () => { dari.ulang(); aturan.ulang(); };
  return (
    <Halaman>
      <Ambil dari={dari}>{(d) => {
        const aku = d.orang.find((o) => o.aku);
        if (hak('komisi') === 'sendiri') return aku ? <><Kartu alas="krem"><View><T>{Number(aku.sisa) < 0 ? 'Dipotong dari komisi berikutnya' : 'Komisimu yang belum dibayar'}</T><Besar nilai={Math.abs(Number(aku.sisa))} s={50} /></View></Kartu><Kartu n={1} judul="Catatannya"><Catatan id={aku.id} kunci={aku.sisa} /></Kartu></> : <Keadaan gambar="koin" judul="Belum ada komisimu">Komisi masuk sendiri waktu nota atau kerjaanmu lunas.</Keadaan>;
        const kosong = pemilik && !d.berhenti && aturan.data?.length === 0;
        const tombol = pemilik && !d.berhenti ? <Tombol u="besar" gaya={kosong ? 'utama' : 'putih'} Ikon={kosong ? PlusIcon : SettingsIcon} teks={kosong ? 'Bikin aturan komisi' : 'Aturan komisi'} onTekan={() => aturAtur(true)} /> : undefined;
        if (kosong && !d.orang.some((o) => o.sisa !== '0')) return <Keadaan gambar="koin" judul="Atur komisinya dulu" tindakan={tombol}>Mau persen atau rupiah, buat semua atau orang tertentu, bebas. Sesudah itu kehitung sendiri.</Keadaan>;
        if (!d.orang.length) return <Keadaan gambar="toko" judul="Belum ada karyawan di cabang ini" tindakan={tombol}>Komisi dihitung buat karyawan yang jualan atau ngerjain.</Keadaan>;
        const terbuka = d.orang.find((o) => o.id === pilih);
        return <>
          <Kartu alas="krem"><View><T>Komisi yang belum dibayar</T><Besar nilai={d.orang.reduce((a, o) => a + Math.max(Number(o.sisa), 0), 0)} s={50} /></View>{d.berhenti && <T>Fiturnya lagi mati, jadi yang baru nggak dihitung. Yang ini masih bisa kamu bayar.</T>}{tombol}</Kartu>
          {d.belum_ada.length > 0 && <Kartu n={1} alas="peach" judul="Siapa yang ngerjain?"><T>Kerjaan ini udah beres, tapi belum ada orangnya.</T><Daftar>{d.belum_ada.map((k, n) => <Baris key={k.id} n={n} judul={`${k.judul} ${k.nomor}`} ket={kapan(k.selesai)} kanan={<B angka>{rupiah(Number(k.total))}</B>} onTekan={() => aturKerja(k.id)} />)}</Daftar></Kartu>}
          <Daftar>{d.orang.map((o, n) => <Baris key={o.id} n={n} judul={o.nama} ket={ket(o)} kanan={<><B s={18} angka w={Number(o.sisa) < 0 ? 'bahaya' : 'teks'}>{rupiah(Number(o.sisa))}</B><Cek o={o} /></>} onTekan={() => aturPilih(o.id)} />)}</Daftar>
          <Panel buka={!!terbuka} onBuka={() => aturPilih(null)} judul={terbuka?.nama ?? ''}>{terbuka && <Rincian key={terbuka.id} o={terbuka} isi={d} onUbah={ulang} onTutup={() => aturPilih(null)} />}</Panel>
          {boleh('komisi') && <Panel buka={!!kerja} onBuka={() => aturKerja(null)} judul="Siapa yang ngerjain?" ket="Kalau lebih dari satu orang, bagi persennya.">{kerja && <KerjaanIni id={kerja} orang={d.orang} onBeres={() => { aturKerja(null); ulang(); }} />}</Panel>}
        </>;
      }}</Ambil>
      <Panel buka={atur} onBuka={aturAtur} judul="Aturan komisi" ket="Cuma berlaku buat nota dan kerjaan berikutnya. Yang udah kehitung nggak berubah.">{atur && <Ambil dari={aturan}>{(isi) => <Aturan key={isi.length} isi={isi} onUbah={ulang} />}</Ambil>}</Panel>
    </Halaman>
  );
}
