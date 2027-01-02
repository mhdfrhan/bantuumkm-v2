import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRightIcon, ScanLineIcon, Trash2Icon } from 'lucide-react-native';
import { alurCabang, bolehBelakangan, kolomAlur, type Alur } from '@bantu/data/alur';
import { layakJual } from '@bantu/data/batch';
import { hargaBerlaku } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu, ringkasBaris } from '@bantu/data/hitung';
import { cariKode, pakaiKode } from '@bantu/data/pindai';
import type { Barang, Kerjaan, Tahanan } from '@bantu/data/tipe';
import { usePindaiAlat } from '@/lib/alat-hp';
import { desimal } from '@/lib/format';
import { bukaTahanan, hitungKeranjang, jumlahSah, kirimNota, NOTA_POLOS, rincianNota, satuanBaris, tambahSatu, useDraf, type BarisKeranjang } from '@/lib/keranjang';
import { antrean, cekRagu, contoh, layanan, ragu, stokKurang } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Keadaan, Memuat } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { Lompat, Naik, rupiah } from '@/ui/gerak';
import { Cari, Formulir, Isian } from '@/ui/isian';
import { getar, ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { KameraKode } from '@/komponen/kamera';
import { Bayar } from '@/komponen/bayar';
import { BukaKasir } from '@/komponen/buka-kasir';
import { DaftarTahanan, GulungKeranjang, IsiKeranjang, KakiKeranjang, KeranjangKosong } from '@/komponen/keranjang';
import { Halaman, TINGGI_NAV } from '@/komponen/kerangka';
import { PanelJumlah } from '@/komponen/papan-angka';
import { PilihMeja } from '@/komponen/pilih-meja';
import { MintaIzin } from '@/komponen/potongan';
import { SiapPutus } from '@/komponen/siap-putus';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { DaftarSampah } from '@/komponen/sampah';
import { gambarBarang } from '@/komponen/tema';

const SEMUA = 'Semua';
const SERING = 'Sering dibeli';
/** Pesanan makan: dikirim ke dapur dulu, bayarnya belakangan, atau ditambahkan ke tagihan yang sudah jalan. */
export type Pesanan = { meja: string | null; /** Tagihan yang masih jalan per meja. Kalau mejanya dipilih, pesanannya ikut ke situ. */ tagihan?: Map<number, Kerjaan>; ke?: Kerjaan; bayarDulu?: boolean; /** Cara pesanan ini. Kosong berarti cara utama cabangnya. */ cara?: Alur; onBeres: () => void };
export function Etalase({ pesanan }: { pesanan?: Pesanan }) {
  const { cabang, peran } = useRuang();
  const { isi: antre } = antrean.usePakai();
  const dari = useAmbil(`kasir|${cabang}|${peran}`, () => layanan.barang(cabang, ''));
  const shift = useAmbil(`buka|${cabang}`, async () => { const h = await layanan.shift(cabang); return h.ok ? { ok: true as const, data: { buka: !!h.data && !h.data.ditutup } } : h; });
  const banyak = useRef(antre.length);
  /* Setelah antreannya berubah, stoknya diambil ulang. */
  useEffect(() => { if (banyak.current !== antre.length) { banyak.current = antre.length; dari.ulang(); } }, [antre.length, dari.ulang]);
  if (dari.data && (shift.data?.buka || shift.galat)) return <Rak barang={dari.data.isi} onUlang={dari.ulang} pesanan={pesanan} />;
  return <Halaman>{!shift.data && !shift.galat ? <Memuat /> : shift.data && !shift.data.buka ? <BelumBuka onBeres={shift.ulang} /> : <Ambil dari={dari}>{() => null}</Ambil>}</Halaman>;
}
function BelumBuka({ onBeres }: { onBeres: () => void }) {
  const { boleh } = useRuang();
  const { isi, pendek } = useLayar();
  const dua = isi >= 640;
  return (
    <Naik><Kotak alas="putih" r={28} p={dua ? 28 : 20} gap={20} style={{ flexDirection: dua ? 'row' : 'column', alignItems: dua ? 'center' : 'stretch' }}>
      <Kotak tengah style={dua && { flex: 1 }}><Lompat><Gambar nama="koin" u={dua && !pendek ? 220 : 130} kecil={!dua} /></Lompat></Kotak>
      <View style={[{ gap: 18 }, dua && { flex: 1 }]}><Judul s={dua ? 36 : 30}>Buka kasir dulu, yuk</Judul>{boleh('kas') ? <BukaKasir onBeres={onBeres} /> : <T s={18}>Minta yang pegang kas buat buka kasirnya dulu, ya.</T>}</View>
    </Kotak></Naik>
  );
}

function Rak({ barang, onUlang, pesanan }: { barang: Barang[]; onUlang: () => void; pesanan?: Pesanan }) {
  const { aktif, bisnis, boleh, cabang, user, hak } = useRuang();
  const { tepi, rel, dua, isi: lebarIsi, aman, pendek } = useLayar();
  const { putus, halangan } = antrean.usePakai();
  const router = useRouter();
  const [cari, aturCari] = useState('');
  const [kelompok, aturKelompok] = useState(SEMUA);
  const [lihat, aturLihat] = useState(false);
  const [bayar, aturBayar] = useState(0);
  const [bukaBayar, aturBukaBayar] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [timbang, aturTimbang] = useState<Barang | null>(null);
  const [panel, aturPanel] = useState<'simpan' | 'izin' | 'tahanan' | 'pindai' | null>(null);
  const draf = useDraf([bisnis.id, cabang, user, pesanan?.ke ? `ke ${pesanan.ke.id}` : pesanan?.meja ? `meja ${pesanan.meja}` : pesanan && !pesanan.bayarDulu ? 'bungkus' : ''].filter(Boolean).join('|'), barang);
  const { isi: keranjang } = draf;
  /* Mejanya boleh dipilih duluan, belakangan, atau nggak sama sekali. */
  const aturan = { ...draf.aturan, meja: draf.aturan.meja ?? pesanan?.meja ?? undefined };
  const pakaiMeja = !!pesanan && !pesanan.ke && aktif('meja') && kolomAlur(bisnis, cabang, pesanan.cara, 'meja');
  const ke = pesanan?.ke ?? pesanan?.tagihan?.get(Number(aturan.meja));
  /* Aplikasinya mati waktu notanya lagi dikirim. Isinya udah pindah ke daftar yang belum jelas, jadi nggak boleh dibayar dua kali. */
  useEffect(() => { if (draf.nomor && ragu.baca().some((x) => x.isi.id_kirim === draf.nomor)) draf.kosongkan(); /* Cukup waktu layarnya dibuka. */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const orang = useAmbil(`kenal|${bisnis.id}|${hak('pelanggan')}`, () => layanan.pelanggan(bisnis.id));
  const petugas = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const tahanan = useAmbil(`tahan|${cabang}`, () => layanan.tahanan(cabang));
  const riwayat = useAmbil(`sering|${cabang}`, () => layanan.transaksi(cabang));
  const pelanggan = orang.data?.isi ?? [];
  const langganan = pelanggan.find((p) => p.id === aturan.pelanggan)?.kelompok;
  const jualan = barang.filter((b) => b.jenis !== 'bahan' && !b.arsip);
  /* Paling banyak muncul di nota terakhir, jadi yang laris tidak perlu dicari. */
  const sering = useMemo(() => {
    const n = new Map<string, number>();
    for (const t of riwayat.data?.isi ?? []) if (t.jenis === 'jual') for (const b of t.baris) if (b.barang_id) n.set(b.barang_id, (n.get(b.barang_id) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id);
  }, [riwayat.data]);
  const kelompoknya = [SEMUA, ...(sering.length > 2 && jualan.length > 12 ? [SERING] : []), ...new Set(jualan.flatMap((b) => b.kelompok ?? []))];
  const kata = cari.trim().toLowerCase();
  const tampil = (kelompok === SERING ? sering.flatMap((id) => jualan.find((b) => b.id === id) ?? []) : jualan.filter((b) => kelompok === SEMUA || b.kelompok === kelompok)).filter((b) => !kata || b.nama.toLowerCase().includes(kata) || b.satuan.some((s) => s.kode === cari.trim()));
  const hitung = hitungKeranjang(keranjang, aturan, { bertingkat: aktif('harga_bertingkat'), kelompok: langganan, biaya: bisnis.biaya });
  const kirimNotanya = kirimNota(keranjang, aturan);

  const masukin = (b: Barang, satuan: string, jumlah = '1', senilai?: string) => {
    getar();
    draf.aturIsi((k) => {
      const ada = k.findIndex((x) => x.barang.id === b.id && x.satuan === satuan);
      const baru: BarisKeranjang = { barang: b, satuan, jumlah, senilai };
      return ada < 0 ? [...k, baru] : k.map((x, i) => (i !== ada ? x : senilai || x.senilai ? { ...x, jumlah, senilai } : { ...x, jumlah: jumlah === '1' ? tambahSatu(x.jumlah, 1) : dariRibu(keRibu(desimal(x.jumlah)) + keRibu(desimal(jumlah))).replace('.', ',') }));
    });
  };
  const terimaKode = (kode: string) => {
    /* Waktu lagi bayar atau minta izin, keranjangnya nggak boleh berubah diam-diam. Kalau udah lunas, pindaian berikutnya langsung buat pembeli berikutnya. */
    const lunas = bukaBayar && !keranjang.length;
    if ((bukaBayar && !lunas) || (panel && panel !== 'pindai') || timbang) { ingatkan('Tutup dulu yang lagi kebuka, baru pindai lagi'); return; }
    const x = cariKode(jualan, kode);
    if (!x) { ingatkan('Kode ini belum ada di daftar barang'); return; }
    if (lunas) { aturBukaBayar(false); tahanan.ulang(); orang.ulang(); pesanan?.onBeres(); }
    if (panel) aturPanel(null);
    masukin(x.barang, x.satuan); kabari(`${x.barang.nama} masuk keranjang`);
  };
  usePindaiAlat(pakaiKode(bisnis) && jualan.length > 0, terimaKode);
  /* Kalau kolom carinya lagi aktif, Android memberikan pindaiannya ke papan ketik dulu. Jadi kode yang utuh di sini dianggap pindaian. */
  const ketikCari = (t: string) => { const kode = t.trim(); if (pakaiKode(bisnis) && kode.length >= 6 && cariKode(jualan, kode)) { aturCari(''); terimaKode(kode); } else aturCari(t); };
  /* Barang timbangan langsung membuka papan angka, sisanya cukup sekali tekan. */
  const pilih = (b: Barang) => { if (aktif('timbang') && /^(kg|kilo|gram|ons)$/i.test(b.satuan[0]!.nama)) aturTimbang(b); else masukin(b, b.satuan[0]!.id); };
  const ubah = (i: number, isi: Partial<BarisKeranjang> | null) => draf.aturIsi((k) => (isi ? k.map((b, n) => (n === i ? { ...b, ...isi } : b)) : k.filter((_, n) => n !== i)));
  if (!jualan.length) return <Halaman><Keadaan gambar="label" judul="Belum ada yang bisa dijual" tindakan={hak('katalog') ? <Tombol teks="Isi jualanmu" onTekan={() => router.replace('/katalog' as never)} /> : undefined}>Isi dulu barangnya, nanti langsung muncul di sini.</Keadaan></Halaman>;

  async function kirimDapur() {
    const kurang = stokKurang(barang, hitung.baris);
    if (kurang) { ingatkan(kurang); return; }
    aturSibuk(true);
    const h = ke ? await layanan.tambahPesanan(cabang, ke.id, kirimNotanya.isi) : await layanan.pesan(cabang, { isi: kirimNotanya.isi, diskon: kirimNotanya.diskon, asal_harga: kirimNotanya.asal_harga, ongkir: kirimNotanya.ongkir, alur: pesanan!.cara?.kunci, rincian: rincianNota(aturan) });
    aturSibuk(false);
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    draf.kosongkan(); aturLihat(false); onUlang(); kabari(`${h.data.nomor} udah masuk dapur`); pesanan!.onBeres();
  }
  /* Batasnya diperiksa sebelum layar bayar, supaya pembeli tidak menunggu di depan uangnya. */
  async function keBayar() {
    if (putus && halangan) { ingatkan(halangan); return; }
    const kurang = stokKurang(barang, hitung.baris);
    if (kurang) { ingatkan(kurang); return; }
    aturSibuk(true);
    const h = await layanan.hitungKeranjang(cabang, kirimNotanya);
    aturSibuk(false);
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    if (Number(h.data.total) !== hitung.total) { onUlang(); ingatkan('Harganya barusan berubah. Cek lagi totalnya, ya.'); return; }
    aturLihat(false);
    const t = tahanan.data?.isi.find((x) => x.id === draf.tahan);
    if (h.data.perlu_izin && !(t?.izin?.status === 'disetujui' && t.total === h.data.total)) aturPanel('izin');
    else { draf.siapkanNomor(); aturBayar((n) => n + 1); aturBukaBayar(true); }
  }
  async function simpanKeranjang(nama: string, alasan?: string) {
    const h = await layanan.tahan(cabang, { nama, ...kirimNotanya, diskon: kirimNotanya.diskon ?? null, pelanggan_id: aturan.pelanggan || null, asal_harga: aturan.asal || null, rincian: rincianNota(aturan), alasan });
    if (h.ok) { if (draf.tahan) await layanan.hapusTahanan(cabang, draf.tahan); draf.kosongkan(); aturPanel(null); aturLihat(false); tahanan.ulang(); }
    return h;
  }
  const bukaLagi = (t: Tahanan) => {
    if (keranjang.length) { kabari('Simpan atau selesaiin dulu keranjang yang sekarang'); return; }
    const h = bukaTahanan(t, barang);
    if (h.hilang) ingatkan('Ada barang yang udah nggak dijual, jadi dilewati');
    draf.ganti(h.isi, h.aturan, t.id); aturPanel(null);
  };
  /* Lebar raknya ditentuin pasti, supaya kartu paling kanan nggak kepotong keranjang. */
  const lebarRak = dua ? lebarIsi - 16 - Math.min((lebarIsi - 16) * 0.4, 440) : lebarIsi;
  const kolom = Math.max(2, Math.floor((lebarRak + 12) / 166));
  const bawah = rel ? aman.bottom + 20 : Math.max(aman.bottom, 10) + TINGGI_NAV + 16;
  const lebarKartu = (lebarRak - (kolom - 1) * 12) / kolom;
  const rombongan = susunLajur(tampil, kolom, lebarKartu);
  const adaBilah = !dua && keranjang.length > 0;
  /* Potongannya diatur di tagihan mejanya, jadi yang telanjur diisi di sini nggak ikut. */
  const pilihMeja = pakaiMeja && <PilihMeja nilai={aturan.meja} tagihan={pesanan?.tagihan} onUbah={(meja) => draf.aturAturan(pesanan?.tagihan?.has(Number(meja)) ? { ...NOTA_POLOS, meja } : { ...aturan, meja })} />;
  const isinya = <IsiKeranjang isi={keranjang} hitung={hitung} aturan={aturan} onAturan={ke ? undefined : draf.aturAturan} pesanan={!!pesanan} onUbah={ubah} pelanggan={pelanggan} petugas={petugas.data ?? []} />;
  /* Pelayan bantu pilih, terus catatannya dikirim ke kasir. Kalau itu cara utamanya, tombolnya yang paling besar. */
  const cara = alurCabang(bisnis, cabang);
  const lewatPelayan = !pesanan && !putus && cara.some((a) => a.kunci === 'T2');
  const pelayanDulu = lewatPelayan && cara[0]!.kunci === 'T2';
  const simpan = () => { aturLihat(false); aturPanel('simpan'); };
  const kirim = pesanan ? (!putus && (ke || bolehBelakangan(pesanan.cara)) ? { teks: ke ? 'Tambahin ke tagihan' : pesanan.bayarDulu ? 'Bikin dulu, bayar belakangan' : 'Kirim ke dapur', utama: !pesanan.bayarDulu, onTekan: kirimDapur } : undefined) : pelayanDulu ? { teks: 'Kirim ke kasir', utama: true, onTekan: simpan } : undefined;
  const kaki = (ringkas?: boolean) => <KakiKeranjang ringkas={ringkas} isi={keranjang} hitung={hitung} sibuk={sibuk} kirim={kirim} onBayar={ke || !boleh('kasir') ? undefined : keBayar} teksSimpan={lewatPelayan ? 'Kirim ke kasir' : undefined} onSimpan={putus || !boleh('kasir') || ke || pesanan?.meja || pelayanDulu ? undefined : simpan} />;
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 16, paddingHorizontal: tepi }}>
      <View style={dua ? { width: lebarRak } : { flex: 1, minWidth: 0 }}>
        <Kotak baris gap={8} style={{ paddingBottom: 10 }}>
          <Cari nilai={cari} onUbah={ketikCari} teks={pesanan ? 'Cari menu' : 'Cari barang'} kanan={pakaiKode(bisnis) && <TombolIkon Ikon={ScanLineIcon} label="Pindai kode barang" alas="mint" u={44} bulat onTekan={() => aturPanel('pindai')} />} />
          {!!tahanan.data?.isi.length && !pesanan?.ke && <Tekan label={`Keranjang yang disimpan, ada ${tahanan.data.isi.length}`} onTekan={() => aturPanel('tahanan')} style={{ minHeight: 52, borderRadius: 26, backgroundColor: W.putih, paddingLeft: 16, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}><B s={16}>{lewatPelayan ? 'Nunggu bayar' : 'Disimpan'}</B><Kotak tengah alas="hijau" r={13} style={{ minWidth: 26, height: 26, paddingHorizontal: 6 }}><B s={15} w="putih">{tahanan.data.isi.length}</B></Kotak></Tekan>}
        </Kotak>
        <SiapPutus bawah={12} />
        <BelumJelas onUbah={onUlang} />
        {kelompoknya.length > 2 && <View style={{ paddingBottom: 12 }}><Keping label="Kelompok" tepi={dua ? 0 : tepi} nyala="hijau" opsi={kelompoknya.map((k) => ({ nilai: k, teks: k }))} nilai={kelompok} onUbah={aturKelompok} /></View>}
        <FlatList
          key={kolom} data={rombongan} keyExtractor={(r) => r[0]![0]!.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} extraData={[keranjang, langganan]}
          contentContainerStyle={{ gap: 12, paddingBottom: bawah + (adaBilah ? 72 : 0) }}
          ListEmptyComponent={<T s={18} rata="center" style={{ paddingVertical: 36 }}>Nggak ketemu. Coba kata lain.</T>}
          renderItem={({ item: lajur, index: r }) => <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>{lajur.map((isi, l) => <View key={l} style={{ gap: 12 }}>{isi.map((b, n) => <KartuBarang key={b.id} b={b} n={r ? 99 : n * kolom + l} lebar={lebarKartu} langganan={langganan} asal={aturan.asal} banyak={keranjang.filter((k) => k.barang.id === b.id).reduce((a, k) => a + (k.senilai ? 1000 : jumlahSah(k.jumlah) ? keRibu(desimal(k.jumlah)) : 0), 0)} satuan={keranjang.find((k) => k.barang.id === b.id)} onTekan={() => pilih(b)} />)}</View>)}</View>}
        />
      </View>
      {dua && (
        <View accessibilityLabel="Keranjang" style={{ flex: 1, minWidth: 0, backgroundColor: W.putih, borderRadius: 28, padding: pendek ? 14 : 20, marginBottom: Math.max(aman.bottom, 12) }}>
          {!pendek && <Judul s={24} style={{ paddingBottom: 6 }}>{pesanan ? 'Pesanannya' : 'Keranjang'}</Judul>}
          {pilihMeja && <View style={{ paddingBottom: 6 }}>{pilihMeja}</View>}
          {keranjang.length ? <><GulungKeranjang>{isinya}</GulungKeranjang>{kaki(pendek)}</> : <View style={{ flex: 1, justifyContent: 'center' }}><KeranjangKosong /></View>}
        </View>
      )}
      {adaBilah && (
        <Lompat style={{ position: 'absolute', left: tepi, right: tepi, bottom: bawah - 6 }}>
          <Tekan skala={0.98} label={`Lihat keranjang, ${keranjang.length} jenis, ${rupiah(hitung.tagihan)}`} onTekan={() => aturLihat(true)} style={{ minHeight: 62, borderRadius: 31, backgroundColor: W.hijau, paddingLeft: 24, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Kotak isi><B w="putih" s={18}>Keranjang</B><T s={15} w="putih">{keranjang.length} jenis barang</T></Kotak><T x s={22} w="putih" angka>{rupiah(hitung.tagihan)}</T><ChevronRightIcon size={22} color={W.putih} /></Tekan>
        </Lompat>
      )}
      <Panel buka={lihat && !dua} onBuka={aturLihat} judul="Keranjang" kaki={keranjang.length ? kaki() : undefined}>{pilihMeja}{keranjang.length ? isinya : <KeranjangKosong />}</Panel>
      <PanelJumlah barang={timbang} aturan={aturan} kelompok={langganan} onBuka={() => aturTimbang(null)} onSimpan={(h) => { masukin(timbang!, h.satuan, h.jumlah, h.senilai); aturTimbang(null); }} />
      <Panel buka={panel === 'pindai'} onBuka={() => aturPanel(null)} judul="Pindai kode barang"><Pindai barang={jualan} onKetemu={(b, s) => { masukin(b, s); aturPanel(null); kabari(`${b.nama} masuk keranjang`); }} /></Panel>
      <Panel buka={panel === 'tahanan'} onBuka={() => aturPanel(null)} judul={lewatPelayan ? 'Yang nunggu dibayar' : 'Keranjang yang disimpan'}><DaftarTahanan isi={tahanan.data?.isi ?? []} onBuka={bukaLagi} onHapus={async (t) => { const h = await layanan.hapusTahanan(cabang, t.id); if (h.ok) { if (t.id === draf.tahan) draf.ganti(keranjang, aturan, null); tahanan.ulang(); kabari('Keranjangnya dihapus'); } else ingatkan(h.galat.pesan); }} /><SampahKeranjang onBalik={tahanan.ulang} /></Panel>
      <Panel buka={panel === 'simpan'} onBuka={() => aturPanel(null)} judul={lewatPelayan ? 'Kirim ke kasir' : 'Simpan dulu'} ket={lewatPelayan ? 'Muncul di tombol Nunggu bayar. Barangnya diserahin setelah dibayar, ya.' : 'Layani pembeli lain. Keranjangnya nggak hilang dan stoknya belum berkurang.'}>
        <Formulir tombol={lewatPelayan ? 'Kirim' : 'Simpan'} kirim={(d) => simpanKeranjang(d('nama'))} onBeres={() => kabari(lewatPelayan ? 'Udah masuk ke kasir' : 'Keranjangnya disimpan')}>{() => <Isian label="Punya siapa?" name="nama" opsional maks={40} contoh="Misalnya: Bu Wati" />}</Formulir>
      </Panel>
      <Panel buka={panel === 'izin'} onBuka={() => aturPanel(null)} judul="Harga ini perlu persetujuan" ket={`Total ${rupiah(hitung.tagihan)}. Begitu disetujui, keranjangnya muncul di tombol Disimpan.`}>
        <MintaIzin onKirim={async (alasan) => { const h = await simpanKeranjang(pelanggan.find((p) => p.id === aturan.pelanggan)?.nama ?? '', alasan); return h.ok ? null : Object.values(h.galat.isian)[0] ?? h.galat.pesan; }} />
      </Panel>
      {bayar > 0 && <BayarTetap key={bayar} id={draf.nomor} ringkas={ringkasBaris(hitung.baris)} meja={aturan.meja} cara={pesanan?.cara} buka={bukaBayar} onBuka={aturBukaBayar} nota={{ ...kirimNotanya, sales: aturan.sales || null, tahan_id: draf.tahan, rincian: rincianNota(aturan) }} total={hitung.total} pelanggan={pelanggan} onTerjual={() => { draf.kosongkan(); onUlang(); }} onSelesai={() => { tahanan.ulang(); orang.ulang(); pesanan?.onBeres(); }} />}
    </View>
  );
}
function SampahKeranjang({ onBalik }: { onBalik: () => void }) {
  const [buka, aturBuka] = useState(false);
  return buka ? <View style={{ gap: 10 }}><B>Yang dihapus</B><DaftarSampah jenis={['tahanan']} kosong="Keranjang yang dihapus nunggu di sini." onBalik={onBalik} /></View> : <Tombol gaya="polos" Ikon={Trash2Icon} teks="Lihat yang dihapus" onTekan={() => aturBuka(true)} />;
}
/** Nomornya dipegang selama panelnya kebuka, karena keranjangnya udah kosong duluan begitu notanya masuk. */
function BayarTetap({ id, ...isi }: { id?: string } & Omit<Parameters<typeof Bayar>[0], 'idKirim'>) {
  const [idKirim] = useState(id);
  return idKirim ? <Bayar idKirim={idKirim} {...isi} /> : null;
}
/** Nota yang jawabannya hilang di jalan. Dikirim ulang dengan nomor yang sama, jadi nggak mungkin dobel. */
function BelumJelas({ onUbah }: { onUbah: () => void }) {
  const { user, cabang } = useRuang();
  const isi = ragu.usePakai().filter((x) => x.user === user && x.cabang === cabang);
  const [sibuk, aturSibuk] = useState(false);
  if (!isi.length) return null;
  const nunggu = isi.filter((x) => !x.ditolak);
  const cek = async () => { aturSibuk(true); const h = await cekRagu(); aturSibuk(false); if (h.masuk) { kabari(`${h.masuk} nota udah kecatat`); onUbah(); } else if (h.sisa) ingatkan('Belum ada jawaban dari server. Nanti dicek lagi sendiri.'); };
  return (
    <Kotak alas="peach" r={24} p={16} gap={12} style={{ marginBottom: 12 }}>
      {nunggu.length > 0 && <Kotak baris antara lipat gap={10}><Kotak isi style={{ minWidth: 190 }}><B>{nunggu.length} nota belum jelas kecatat</B><T s={16}>{nunggu.map((x) => rupiah(Number(x.total))).join(', ')}. Jangan dicatat ulang dulu.</T></Kotak><Tombol gaya="putih" mati={sibuk} teks={sibuk ? 'Lagi dicek' : 'Cek lagi'} onTekan={() => void cek()} /></Kotak>}
      {isi.filter((x) => x.ditolak).map((x) => <Kotak key={x.isi.id_kirim} gap={10}><View><B>{x.ringkas}, {rupiah(Number(x.total))} nggak kecatat</B><T s={16}>{x.ditolak} Kalau barangnya udah diserahin, catat lagi dari awal.</T></View><Tombol gaya="putih" teks="Oke, ngerti" luar={{ alignSelf: 'flex-start' }} onTekan={() => ragu.buang(x.isi.id_kirim)} /></Kotak>)}
    </Kotak>
  );
}
/** Tiap kartu setinggi isinya. Barang berikutnya masuk ke lajur yang paling pendek, jadi nggak ada ruang kosong. Dibagi per 24 barang supaya daftar panjang tetap ringan. */
function susunLajur(isi: Barang[], kolom: number, lebar: number): Barang[][][] {
  const baris = (teks: string, huruf: number) => Math.ceil((teks.length * huruf * 0.56) / (lebar - 32));
  return Array.from({ length: Math.ceil(isi.length / 24) }, (_, r) => {
    const lajur = Array.from({ length: kolom }, () => ({ isi: [] as Barang[], tinggi: 0 }));
    for (const b of isi.slice(r * 24, r * 24 + 24)) {
      const l = lajur.reduce((a, x) => (x.tinggi < a.tinggi ? x : a));
      l.isi.push(b); l.tinggi += 160 + baris(b.nama, 17) * 24 + baris(`${rupiah(Number(b.satuan[0]!.harga))} / ${b.satuan[0]!.nama}`, 16) * 22;
    }
    return lajur.map((x) => x.isi).filter((x) => x.length);
  });
}
function KartuBarang({ b, n, lebar, banyak, satuan, langganan, asal, onTekan }: { b: Barang; n: number; lebar: number; banyak: number; satuan?: BarisKeranjang; langganan?: string | null; asal: string; onTekan: () => void }) {
  const { aktif } = useRuang();
  const gambar = gambarBarang(b.nama);
  const layak = aktif('kedaluwarsa') ? layakJual(b) : b.stok === null ? null : keRibu(b.stok);
  const habis = layak !== null && layak <= 0;
  const lewat = habis && (b.stok === null || keRibu(b.stok) > 0);
  const s = b.satuan[0]!;
  const harga = hargaBerlaku(b, s, '0', { bertingkat: false, kelompok: langganan, asal: asal || null });
  /* Satuannya sudah ada di baris sisa stok, jadi nggak ditulis dua kali. */
  const satuanSama = layak !== null && !habis && s.nama === b.satuan_dasar;
  const u = lebar < 150 ? 68 : 84;
  return (
    <Naik n={n < 14 ? n / 2 : 0} style={{ width: lebar }}>
      <Tekan mati={habis} onTekan={onTekan} label={`Tambah ${b.nama}, ${rupiah(Number(harga.harga))} per ${s.nama}`} style={{ borderRadius: 26, backgroundColor: W.putih, padding: 13, borderWidth: 3, borderColor: banyak ? W.hijau : W.putih }}>
        <View style={{ height: u + 4, alignItems: 'center', justifyContent: 'center' }}>{gambar ? <Gambar nama={gambar} u={u} /> : <Kotak tengah alas="krem" r={24} style={{ width: u - 8, height: u - 8 }}><T x s={26}>{b.nama.slice(0, 2)}</T></Kotak>}</View>
        <B style={{ paddingTop: 8 }}>{b.nama}</B>
        <Kotak baris lipat style={{ columnGap: 5 }}>{Number(harga.harga) < Number(s.harga) && <T s={16} w="sekunder" angka style={{ textDecorationLine: 'line-through' }}>{rupiah(Number(s.harga))}</T>}<T s={16} angka>{rupiah(Number(harga.harga))}</T>{!satuanSama && <T s={16} w="sekunder">{`/ ${s.nama}`}</T>}</Kotak>
        {layak !== null && <T s={15} w="sekunder">{lewat ? 'Udah lewat tanggal' : habis ? 'Habis' : `Sisa ${angkaBiasa(dariRibu(layak))} ${b.satuan_dasar}`}</T>}
        {banyak > 0 && <Lompat key={banyak} style={{ position: 'absolute', top: 8, right: 8 }}><Kotak tengah alas="hijau" r={17} style={{ minWidth: 34, height: 34, paddingHorizontal: 9 }}><T x s={16} w="putih">{satuan?.senilai ? rupiah(Number(satuan.senilai)) : angkaBiasa(dariRibu(banyak))}{satuan && !satuan.senilai && satuanBaris(satuan).id === s.id && /^kg$/i.test(s.nama) ? ' kg' : ''}</T></Kotak></Lompat>}
      </Tekan>
    </Naik>
  );
}
/** Kamera, atau diketik. Pemindai yang dicolok ke HP juga mengetik ke kolom ini. */
function Pindai({ barang, onKetemu }: { barang: Barang[]; onKetemu: (b: Barang, satuan: string) => void }) {
  const berkode = barang.flatMap((b) => b.satuan.filter((s) => s.kode).map((s) => ({ b, s })));
  return (
    <>
      <KameraKode onKode={(kode) => { const x = berkode.find(({ s }) => s.kode === kode); if (x) { getar('beres'); onKetemu(x.b, x.s.id); } else ingatkan('Kode ini belum ada di daftar barangmu.'); return !!x; }} />
      <Formulir<{ b: Barang; s: string }> tombol="Cari" onBeres={({ b, s }) => onKetemu(b, s)} kirim={async (d) => { const x = berkode.find(({ s }) => s.kode === d('kode')); return x ? { ok: true, data: { b: x.b, s: x.s.id } } : { ok: false, galat: { kode: 'tidak_ada', pesan: '', request_id: '', isian: { kode: d('kode') ? 'Kode ini belum ada di daftar barangmu.' : 'Kodenya belum diisi.' } } }; }}>{(salah) => <Isian label="Kode barang" name="kode" jenis="angka" maks={40} salah={salah.kode} />}</Formulir>
      {berkode.length > 0 ? contoh && <View style={{ gap: 8 }}><B>Atau coba salah satu kode yang ada</B>{berkode.slice(0, 6).map(({ b, s }) => <Tekan key={s.id} skala={0.98} onTekan={() => onKetemu(b, s.id)} style={{ minHeight: 52, borderRadius: 16, backgroundColor: W.abu, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}><B style={{ flex: 1 }}>{b.nama}, {s.nama}</B><T s={16} w="sekunder">{s.kode}</T></Tekan>)}</View>
        : <T w="sekunder">Belum ada barang yang punya kode. Kodenya bisa diisi di menu Barang.</T>}
    </>
  );
}
