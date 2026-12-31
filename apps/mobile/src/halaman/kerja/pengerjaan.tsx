import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react-native';
import { cariAlur, kolomAlur } from '@bantu/data/alur';
import { hargaBerlaku } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, keRibu } from '@bantu/data/hitung';
import { khas } from '@bantu/data/khas';
import { cariModul } from '@bantu/data/peta';
import { sisaDiambil, tulisSisa } from '@bantu/data/sebagian';
import type { Kerjaan } from '@bantu/data/tipe';
import { awalHari } from '@bantu/data/waktu';
import { angkaSaja, desimal, formatTanggal, kapan, kapanKecil } from '@/lib/format';
import { jumlahSah } from '@/lib/keranjang';
import { LabelKerja } from '@/komponen/label-kerja';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, Petak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Lompat, Naik, rupiah, Samping } from '@/ui/gerak';
import { Cari, Formulir, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping, Pilihan } from '@/ui/pilihan';
import { useLayar, W, type Warna } from '@/ui/warna';
import { Catatan, IsianSaran, IsianUang, PilihCara, type CaraUang } from '@/komponen/alat';
import { bacaKhas, IsianKhas, KolomFitur } from '@/komponen/kerjaan';
import { Cara, CaraIni, useCara } from '@/komponen/pilih-alur';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { JumlahBaris, useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { JAM, JudulBagian, lama, PanelKerja, Sepi, sisaBayar, useKerja, useKini, type Kerja } from './dasar';

/** Sebutan barangnya ikut jenis usaha, jadi tukang jahit tidak melihat kata cucian. */
const BENDA: Record<string, string> = { laundry: 'cucian', laundry_item: 'cucian', shoes: 'sepatu atau tas', print: 'cetakan', tailor: 'jahitan', wash: 'kendaraan' };
const benda = (sub: string) => BENDA[sub] ?? 'barang';
const pendek = (k: Kerjaan) => k.nomor.split('-').at(-1)!;
const urutJanji = (a: Kerjaan, b: Kerjaan) => (a.tenggat ?? 'z').localeCompare(b.tenggat ?? 'z');
/** Yang masih harus dijemput, atau yang masih nunggu pelanggannya setuju. Dua-duanya belum boleh dikerjain. */
const perluJemput = (k: Kerjaan) => k.tahap === 'Terima barang' && !!cariAlur(k.alur)?.wajib?.kirim;
const nungguSetuju = (k: Kerjaan) => ['Terima barang', 'Hitung tarif'].includes(k.tahap) && !!cariAlur(k.alur)?.setuju;
/** Rak tempat barangnya sekarang: antre, satu langkah pengerjaan, atau cek akhir. */
export const rakKerja = (k: Kerjaan, langkah: string[]) => (k.tahap === 'Periksa' ? 'Cek akhir' : k.tahap === 'Kerjakan' ? langkah.find((l) => !k.centang?.includes(l)) ?? 'Cek akhir' : 'Antre');

export function Pengerjaan({ bagian }: { bagian: string | null }) {
  const kerja = useKerja('pekerjaan');
  return (
    <Halaman>
      <Ambil dari={kerja.dari}>{({ isi }) => bagian === 'proses' ? <Proses isi={kerja.aktif(isi)} kerja={kerja} /> : bagian === 'siap-diambil' ? <RakAmbil isi={kerja.aktif(isi)} kerja={kerja} /> : <Loket semua={isi} isi={kerja.aktif(isi)} kerja={kerja} />}</Ambil>
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}

/* Loket: terima barang, lalu lihat mana yang harus selesai duluan. */
function Loket({ semua, isi, kerja }: { semua: Kerjaan[]; isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const luas = useLayar().isi >= 980;
  const [terima, aturTerima] = useState(false);
  const [baru, aturBaru] = useState<Kerjaan | null>(null);
  const [cari, aturCari] = useState('');
  const nama = benda(bisnis.subkategori);
  const langkah = khas(bisnis.subkategori).langkah;
  const kata = cari.trim().toLowerCase();
  const cocok = isi.filter((k) => k.tahap !== 'Siap diambil' && `${k.nomor} ${k.pelanggan} ${k.judul}`.toLowerCase().includes(kata)).sort(urutJanji);
  const [jemput, setuju] = [cocok.filter(perluJemput), cocok.filter(nungguSetuju)];
  const belum = cocok.filter((k) => !perluJemput(k) && !nungguSetuju(k));
  const besok = awalHari(kini, 1);
  const janji = (k: Kerjaan) => (k.tenggat ? +new Date(k.tenggat) : Infinity);
  const bagi: [string, Kerjaan[], Warna][] = [
    ['Telat', belum.filter((k) => janji(k) < kini), 'peach'],
    ['Janji hari ini', belum.filter((k) => janji(k) >= kini && janji(k) < besok), 'krem'],
    ['Besok dan seterusnya', belum.filter((k) => janji(k) >= besok), 'abu'],
  ];
  const batal = semua.filter((k) => k.dibatalkan);
  const sukses = (k: Kerjaan) => { kerja.taruh(k); aturBaru(k); if (!perluJemput(k)) void kerja.majukan(k, nungguSetuju(k) ? 'Hitung tarif' : 'Konfirmasi'); };
  const isian = baru ? <Label k={baru} onLagi={() => aturBaru(null)} /> : <TerimaBarang kerja={kerja} onBeres={sukses} />;
  const daftar = (
    <View style={{ gap: 14 }}>
      {!luas && kerja.bisaAtur && <Tombol u="besar" Ikon={PlusIcon} teks={`Terima ${nama}`} onTekan={() => { aturBaru(null); aturTerima(true); }} />}
      <Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Cari nama atau nomor" /></Kotak>
      {jemput.length > 0 && <View style={{ gap: 10 }}><JudulBagian jumlah={jemput.length}>Perlu dijemput</JudulBagian>{jemput.map((k, n) => <Tunggu key={k.id} k={k} n={n} ket={k.rincian.kirim}>
        {kerja.bisaAtur && <Tombol penuh mati={kerja.sibuk === k.id} teks="Udah dijemput, isi jumlahnya" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah', lalu: 'Konfirmasi' })} />}
      </Tunggu>)}</View>}
      {setuju.length > 0 && <View style={{ gap: 10 }}><JudulBagian jumlah={setuju.length}>Nunggu pelanggan setuju</JudulBagian>{setuju.map((k, n) => <Tunggu key={k.id} k={k} n={n} ket={Number(k.total) ? rupiah(Number(k.total)) : 'Biayanya belum diisi'}>
        {kerja.bisaAtur && <><Tombol penuh mati={kerja.sibuk === k.id} teks="Pelanggan setuju" onTekan={() => void kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} setuju`)} /><Tombol gaya="kedua" teks="Ubah" onTekan={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })} /></>}
      </Tunggu>)}</View>}
      {!cocok.length && !kata && <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul={`Belum ada ${nama} masuk`}>Begitu diterima, langsung kelihatan harus selesai kapan.</Keadaan>}
      {bagi.map(([judul, k, alas]) => k.length > 0 && (
        <View key={judul} style={{ gap: 10 }}><JudulBagian jumlah={k.length}>{judul}</JudulBagian>
          <Daftar>{k.map((x, n) => <Baris key={x.id} n={Math.min(n, 8)} depan={<Kotak tengah alas={alas} r={16} style={{ minWidth: 60, height: 52, paddingHorizontal: 8 }}><T x s={18} angka>{pendek(x)}</T></Kotak>} judul={x.pelanggan ?? x.nomor} ket={x.tenggat ? `${rakKerja(x, langkah)}, ${kapanKecil(x.tenggat)}` : rakKerja(x, langkah)} onTekan={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} />)}</Daftar>
        </View>
      ))}
      {!!kata && !cocok.length && <Sepi>Nggak ada yang cocok. Yang udah jadi ada di menu Siap diambil.</Sepi>}
      {batal.length > 0 && <Lipat judul="Yang dibatalin" ket={`${batal.length} pesanan`}>{batal.map((k) => <View key={k.id}><B>{k.pelanggan}</B><T s={16} w="sekunder">{k.nomor}, {k.dibatalkan!.alasan}</T></View>)}</Lipat>}
    </View>
  );
  if (!luas || !kerja.bisaAtur) return <>{daftar}<Panel buka={terima} onBuka={(b) => { aturTerima(b); if (!b) aturBaru(null); }} judul={baru ? 'Udah diterima' : `Terima ${nama}`}>{isian}</Panel></>;
  return <Kotak baris gap={18} style={{ alignItems: 'flex-start' }}><Kotak alas="putih" r={28} p={20} gap={18} style={{ width: 410 }}><Judul s={24}>Terima {nama}</Judul>{isian}</Kotak><Kotak isi>{daftar}</Kotak></Kotak>;
}
const Tunggu = ({ k, n, ket, children }: { k: Kerjaan; n: number; ket?: string; children: ReactNode }) => (
  <Samping n={Math.min(n, 8)}><Kotak alas="putih" r={26} p={18} gap={14}><View style={{ gap: 2 }}><B s={19}>{k.pelanggan}</B><T s={16} w="sekunder">{k.judul}</T>{!!ket && <B style={{ paddingTop: 3 }}>{ket}</B>}</View><Kotak baris gap={8}>{children}</Kotak></Kotak></Samping>
);
function Label({ k, onLagi }: { k: Kerjaan; onLagi: () => void }) {
  return (
    <View style={{ gap: 18 }}>
      <Lompat><Kotak alas="terang" r={26} p={22} gap={2} style={{ alignItems: 'center' }}><T>Tempel nomor ini</T><T x s={48} angka>{k.nomor}</T><B s={18}>{k.pelanggan}</B>{!!k.tenggat && <T style={{ paddingTop: 6 }}>Janji {kapanKecil(k.tenggat)}</T>}</Kotak></Lompat>
      <Kotak baris antara gap={12}><T style={{ flexShrink: 1 }}>{!sisaBayar(k) ? 'Udah lunas' : cariAlur(k.alur)?.bayar ?? 'Dibayar waktu ambil'}</T><T x s={22} angka>{rupiah(sisaBayar(k) || Number(k.total))}</T></Kotak>
      <LabelKerja k={k} />
      <Tombol u="besar" teks="Terima berikutnya" onTekan={onLagi} />
    </View>
  );
}

const JANJI = [{ nilai: '6', teks: 'Hari ini' }, { nilai: '24', teks: 'Besok' }, { nilai: '48', teks: '2 hari' }, { nilai: '72', teks: '3 hari' }] as const;
const LUAS = /^(m²|m2|meter persegi)/i;
/** Banner dan spanduk ditagih per meter persegi, jadi cukup isi panjang dan lebarnya. */
function Luas({ nama, onUbah }: { nama: string; onUbah: (n: string) => void }) {
  const [p, aturP] = useState('');
  const [l, aturL] = useState('');
  const hitung = (a: string, b: string) => { aturP(a); aturL(b); if (jumlahSah(a) && jumlahSah(b)) onUbah(dariRibu(Math.max(Math.round((keRibu(desimal(a)) * keRibu(desimal(b))) / 1000), 1)).replace('.', ',')); };
  return <Kotak baris gap={10}><Kotak isi><Ketikan label={`Panjang ${nama}, meter`} contoh="Panjang (m)" maks={6} nilai={p} onUbah={(t) => hitung(t, l)} /></Kotak><T w="putih">x</T><Kotak isi><Ketikan label={`Lebar ${nama}, meter`} contoh="Lebar (m)" maks={6} nilai={l} onUbah={(t) => hitung(p, t)} /></Kotak></Kotak>;
}
function TerimaBarang({ kerja, onBeres }: { kerja: Kerja; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, aktif, boleh } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [pilih, aturPilih] = useState<Record<string, string>>({});
  const [janji, aturJanji] = useState<(typeof JANJI)[number]['nilai']>('48');
  const [muka, aturMuka] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [punya, aturPunya] = useState('');
  const layananku = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan').flatMap((b) => b.satuan.map((s) => ({ kunci: `${b.id}|${s.id}`, b, s, minimum: s.faktor === '1' ? b.minimum ?? null : null })));
  const terpilih = layananku.filter((x) => pilih[x.kunci] !== undefined);
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok;
  const hitung = useHitungPilih(terpilih.map((x) => ({ barang_id: x.b.id, satuan_id: x.s.id, jumlah: pilih[x.kunci]!, total: '' })), katalog.data?.isi ?? [], null, kelompok);
  const total = hitung.total;
  const tagih = useTagihan('pekerjaan', total);
  const pilihan = useCara('pekerjaan');
  const alur = pilihan.cara;
  /* Di cara bayar di awal, uangnya langsung diisi penuh. Tetap bisa diganti. */
  const diawal = !!alur?.lunas;
  const uangnya = boleh('kas') && total > 0 ? muka ?? (diawal ? String(tagih.tagihan) : '') : '';
  const isi = (k: string, n: string) => aturPilih((p) => ({ ...p, [k]: n }));
  const geser = (k: string, beda: number) => aturPilih((p) => ({ ...p, [k]: dariRibu(Math.max(keRibu(jumlahSah(p[k]!) ? desimal(p[k]!) : '0') + beda, 0)).replace('.', ',') }));
  const kolom = khas(bisnis.subkategori).isian;
  return (
    <Formulir tombol={total > 0 ? `Terima, ${rupiah(tagih.tagihan)}` : 'Terima'} onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'pekerjaan', {
      ...(pilihan.opsi.length > 1 && { alur: alur!.kunci }), judul: '', pelanggan: d('pelanggan'), total: terpilih.length ? '' : '0', ...tagih.kirim, dibayar: uangnya || '0', cara_bayar: cara, barang: terpilih.map((x) => ({ barang_id: x.b.id, satuan_id: x.s.id, jumlah: desimal(pilih[x.kunci]!) || '0' })),
      tenggat: aktif('tenggat') ? new Date(Date.now() + Number(janji) * JAM).toISOString() : null, rincian: { ...bacaKhas(kolom, d), kirim: d('rincian.kirim') },
    })}>
      {(salah) => <>
        <CaraIni {...pilihan} />
        <IsianSaran label="Punya siapa?" name="pelanggan" maks={80} saran={kenal.data?.isi.map((p) => p.nama) ?? []} onUbah={aturPunya} salah={salah.pelanggan} />
        <View style={{ gap: 10 }}><B>Mau diapain?</B>
          <Petak kolom={2} gap={8}>{layananku.map((x) => { const ya = pilih[x.kunci] !== undefined; return (
            <Tekan key={x.kunci} skala={0.96} keadaan={{ selected: ya }} onTekan={() => aturPilih((p) => { const { [x.kunci]: ada, ...sisa } = p; return ada === undefined ? { ...p, [x.kunci]: x.minimum?.replace('.', ',') ?? '1' } : sisa; })} luar={{ flex: 1 }} style={{ flex: 1, minHeight: 78, borderRadius: 22, padding: 14, gap: 4, justifyContent: 'space-between', backgroundColor: ya ? W.mint : W.abu, borderWidth: 2, borderColor: ya ? W.hijau : W.abu }}><B>{x.b.nama}{x.s.faktor === '1' && x.b.satuan[0] !== x.s ? `, ${x.s.nama.split(', ').at(-1)}` : ''}</B><T s={16} w="sekunder" angka>{rupiah(Number(hargaBerlaku(x.b, x.s, '1', { bertingkat: false, kelompok }).harga))} / {x.s.nama.split(', ')[0]}</T></Tekan>
          ); })}</Petak>
          {katalog.data && !layananku.length && <Catatan>Isi dulu layananmu di menu Barang dan layanan.</Catatan>}
          <Galat>{salah.barang ?? salah.judul}</Galat>
        </View>
        {terpilih.map((x, i) => {
          const berat = x.s.nama.startsWith('kg');
          const n = pilih[x.kunci]!;
          const sah = jumlahSah(n);
          const kena = x.minimum && sah && keRibu(desimal(n)) < keRibu(x.minimum);
          return (
            <Lompat key={x.kunci}><Kotak alas="teks" r={26} p={16} gap={12}>
              <Kotak baris antara gap={10}><T w="putih" style={{ flex: 1 }}>{x.b.nama}</T><B w="putih" angka>{rupiah(Number(hitung.baris[i]?.total ?? 0))}</B></Kotak>
              <Kotak baris gap={10}><TombolIkon Ikon={MinusIcon} alas="putih" u={54} label={`Kurangi ${x.b.nama}`} onTekan={() => geser(x.kunci, berat ? -100 : -1000)} /><Kotak isi><Ketikan besar label={`${berat ? 'Berat' : 'Jumlah'} ${x.b.nama}`} maks={7} salah={!sah} nilai={n} onUbah={(t) => isi(x.kunci, t)} /></Kotak><B s={19} w="putih">{x.s.nama.split(', ')[0]}</B><TombolIkon Ikon={PlusIcon} alas="putih" u={54} label={`Tambah ${x.b.nama}`} onTekan={() => geser(x.kunci, berat ? 100 : 1000)} /></Kotak>
              {LUAS.test(x.s.nama) && <Luas nama={x.b.nama} onUbah={(t) => isi(x.kunci, t)} />}
              {!!kena && <T s={16} w="putih">Minimal {angkaBiasa(x.minimum!)}, jadi dihitung segitu</T>}
            </Kotak></Lompat>
          );
        })}
        {aktif('tenggat') && <Pilihan label="Selesai kapan?" opsi={JANJI} nilai={janji} onUbah={aturJanji} kolom={2} />}
        {kolom.map((m) => <IsianKhas key={m.kunci} m={m} salah={salah[`rincian.${m.kunci}`]} />)}
        {aktif('kirim') && kolomAlur(bisnis, cabang, alur, 'kirim') && <KolomFitur m={cariModul('kirim')!} wajib={!!alur?.wajib?.kirim} salah={salah['rincian.kirim']} />}
        <BiayaKerja t={tagih} salah={salah.ongkir} />
        {boleh('kas') && total > 0 && <><IsianUang label="Dibayar sekarang" opsional nilai={uangnya} onUbah={aturMuka} bantu={diawal ? 'Di cara ini baru dikerjain setelah lunas.' : alur?.muka ? 'Uang mukanya diterima setelah pelanggan setuju juga boleh.' : alur?.kunci === 'K1' || !alur ? 'Kosongin kalau dibayar waktu ambil.' : undefined} salah={salah.dibayar} />{!!Number(uangnya) && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
      </>}
    </Formulir>
  );
}

/* Proses: satu rak untuk tiap langkah, jadi petugas cukup melihat raknya sendiri. */
function Proses({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const { isi: lebar, tepi } = useLayar();
  const langkah = khas(bisnis.subkategori).langkah;
  const rak = ['Antre', ...langkah, 'Cek akhir'];
  const jalan = isi.filter((k) => k.tahap !== 'Siap diambil' && !perluJemput(k) && !nungguSetuju(k)).sort(urutJanji);
  const [dipilih, pilih] = useState<string | null>(null);
  const di = (r: string) => jalan.filter((k) => rakKerja(k, langkah) === r);
  const tampil = dipilih ?? rak.find((r) => di(r).length) ?? rak[0]!;
  async function maju(k: Kerjaan) {
    const r = rakKerja(k, langkah);
    if (r === 'Antre') { await kerja.majukan(k, 'Kerjakan', `${k.nomor} mulai ${(langkah[0] ?? 'dikerjain').toLowerCase()}`); return; }
    if (r === 'Cek akhir') { await kerja.majukan(k, 'Siap diambil', `${k.nomor} pindah ke Siap diambil`); return; }
    if (await kerja.catat(k, { centang: [...(k.centang ?? []), r] }, `${k.nomor}: ${r.toLowerCase()} beres`) && r === langkah.at(-1)) await kerja.majukan(k, 'Periksa');
  }
  if (!jalan.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul="Nggak ada yang antre">Semua udah beres. Yang baru diterima bakal muncul di sini.</Keadaan>;
  const kartu = (r: string, kolom: number) => {
    const k = di(r);
    if (!k.length) return <Sepi>Kosong</Sepi>;
    return <Petak kolom={kolom} gap={12}>{k.map((x, n) => {
      const telat = !!x.tenggat && +new Date(x.tenggat) < kini;
      return (
        <Naik key={x.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={24} p={16} gap={12} style={{ flex: 1, justifyContent: 'space-between' }}>
          <Tekan skala={0.98} label={`Buka ${x.nomor}, ${x.pelanggan}`} onTekan={() => kerja.aturBuka({ id: x.id, mode: 'lihat' })} style={{ gap: 3 }}>
            <Kotak baris antara gap={8}><T x s={28} angka>{pendek(x)}</T>{!!x.tenggat && <Lencana nada={telat ? 'penting' : 'biasa'} teks={telat ? `Telat ${lama(kini - +new Date(x.tenggat))}` : `${lama(+new Date(x.tenggat) - kini)} lagi`} />}</Kotak>
            <B numberOfLines={1}>{x.pelanggan}</B><T s={16} w="sekunder" numberOfLines={2}>{x.judul}</T><Cara k={x} />
            {!!x.rincian['khas.pesan'] && <Kotak alas="krem" r={10} px={10} py={4} style={{ alignSelf: 'flex-start', marginTop: 6 }}><B s={16}>{x.rincian['khas.pesan']}</B></Kotak>}
          </Tekan>
          {kerja.bisaGerak && <Tombol gaya={r === 'Antre' ? 'utama' : 'kedua'} Ikon={r === 'Antre' ? undefined : CheckIcon} mati={kerja.sibuk === x.id} teks={r === 'Antre' ? `Mulai ${(langkah[0] ?? 'kerjain').toLowerCase()}` : r === 'Cek akhir' ? 'Lolos, siap diambil' : `${r} beres`} onTekan={() => maju(x)} style={{ paddingHorizontal: 12 }} />}
        </Kotak></Naik>
      );
    })}</Petak>;
  };
  if (lebar >= rak.length * 226) return <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, gap: 12 }}>{rak.map((r) => <View key={r} style={{ flex: 1, minWidth: 214, gap: 10 }}><Kotak baris antara px={6}><Judul s={18}>{r}</Judul><B>{di(r).length}</B></Kotak>{kartu(r, 1)}</View>)}</ScrollView>;
  return <><Keping label="Rak" tepi={tepi} nyala="hijau" opsi={rak.map((r) => ({ nilai: r, teks: di(r).length ? `${r} ${di(r).length}` : r }))} nilai={tampil} onUbah={pilih} /><Samping key={tampil}>{kartu(tampil, Math.max(1, Math.floor(lebar / 300)))}</Samping></>;
}

/* Siap diambil: cari nomor tiketnya, terima sisa bayarannya, lalu serahkan. */
const sejak = (k: Kerjaan) => +new Date(k.jejak?.['Siap diambil'] ?? k.tenggat ?? Date.now());
function RakAmbil({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const kini = useKini();
  const { isi: lebar } = useLayar();
  const [cari, aturCari] = useState('');
  const [sebagian, aturSebagian] = useState<Kerjaan | null>(null);
  const siap = isi.filter((k) => k.tahap === 'Siap diambil').sort((a, b) => sejak(a) - sejak(b));
  const cocok = siap.filter((k) => `${k.nomor} ${k.pelanggan}`.toLowerCase().includes(cari.trim().toLowerCase()));
  const tagih = siap.reduce((a, k) => a + sisaBayar(k), 0);
  if (!siap.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).teman} judul="Raknya kosong">Yang udah lolos cek akhir nunggu diambil di sini.</Keadaan>;
  return (
    <>
      <Kotak alas="biru" r={28} p={18} gap={12}><Judul s={22}>Yang datang nomor berapa?</Judul><Kotak baris><Cari nilai={cari} onUbah={aturCari} teks="Nomor atau nama" /></Kotak><T>{siap.length} nunggu diambil{tagih ? <>, <B>{rupiah(tagih)}</B> belum dibayar</> : ', semua lunas'}</T></Kotak>
      {cocok.length ? <Petak kolom={Math.max(1, Math.floor(lebar / 300))} gap={12}>{cocok.map((k, n) => {
        const nunggu = kini - sejak(k);
        const sisa = sisaBayar(k);
        return (
          <Naik key={k.id} n={Math.min(n, 6)} style={{ flex: 1 }}><Kotak alas="putih" r={26} p={18} gap={14} style={{ flex: 1, justifyContent: 'space-between' }}>
            <Tekan skala={0.98} label={`Buka ${k.nomor}, ${k.pelanggan}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} style={{ gap: 3 }}>
              <T x s={34} angka>{k.nomor}</T><B s={18} numberOfLines={1}>{k.pelanggan}</B><T s={16} w="sekunder" numberOfLines={2}>{k.diambil?.length ? `Tinggal ${tulisSisa(k, sisaDiambil(k))}` : k.judul}</T>{!!k.rincian.kirim && <B s={16} style={{ paddingTop: 4 }}>Diantar ke {k.rincian.kirim}</B>}
              <Kotak baris lipat gap={8} style={{ paddingTop: 9 }}>{sisa > 0 ? <Lencana nada="tunggu" teks={`Kurang ${rupiah(sisa)}`} /> : <Lencana nada="aman" teks="Lunas" />}{nunggu >= 48 * JAM ? <Lencana nada="penting" teks={`${lama(nunggu)} belum diambil`} /> : <Lencana teks={`Jadi ${formatTanggal(new Date(sejak(k)).toISOString())}`} />}</Kotak>
            </Tekan>
            {kerja.bisaGerak && <View style={{ gap: 8 }}>
              <Tombol u="besar" mati={kerja.sibuk === k.id} teks={sisa ? (kerja.bisaTerimaUang ? 'Bayar dan serahin' : 'Belum lunas') : k.rincian.kirim && cariAlur(k.alur)?.wajib?.kirim ? 'Udah diantar' : k.diambil?.length ? 'Serahin sisanya' : 'Serahin'} onTekan={() => (sisa && kerja.bisaTerimaUang ? kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Serahkan' }) : void kerja.majukan(k, 'Serahkan', `${k.nomor} udah diserahin ke ${k.pelanggan}`))} />
              {!sisa && sisaDiambil(k).reduce((a, x) => a + x, 0) > 1000 && <Tombol gaya="polos" u="kecil" teks="Diambil sebagian" onTekan={() => aturSebagian(k)} />}
            </View>}
          </Kotak></Naik>
        );
      })}</Petak> : <Sepi>Belum ada di rak. Coba lihat di menu Proses, ya.</Sepi>}
      <Panel buka={!!sebagian} onBuka={() => aturSebagian(null)} judul={`${sebagian?.pelanggan ?? ''} ambil sebagian`} ket="Isi yang beneran dibawa. Sisanya tetap di rak.">{sebagian && <AmbilSebagian k={sebagian} onBeres={(h) => { aturSebagian(null); kerja.taruh(h); kabari(h.tahap === 'Serahkan' ? `${h.nomor} udah diambil semua` : `${tulisSisa(h, sisaDiambil(h))} masih di rak`); }} />}</Panel>
    </>
  );
}
function AmbilSebagian({ k, onBeres }: { k: Kerjaan; onBeres: (k: Kerjaan) => void }) {
  const { cabang } = useRuang();
  const sisa = sisaDiambil(k);
  const [jumlah, atur] = useState(() => sisa.map(() => ''));
  const dibawa = jumlah.map((n) => (jumlahSah(n) ? keRibu(desimal(n)) : 0));
  return <Formulir tombol={dibawa.some(Boolean) ? `Serahin ${tulisSisa(k, dibawa)}` : 'Serahin'} onBeres={onBeres} kirim={() => layanan.ambilSebagian(cabang, k.id, jumlah.map((n) => desimal(n) || '0'))}>{(salah) => <JumlahBaris judul="Yang dibawa sekarang" kata="Di rak" barang={k.barang} sisa={sisa} nilai={jumlah} onUbah={atur} salah={salah.jumlah} />}</Formulir>;
}
