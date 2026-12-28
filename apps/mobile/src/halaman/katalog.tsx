import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, SparklesIcon, Trash2Icon, UploadIcon } from 'lucide-react-native';
import { batchnya } from '@bantu/data/batch';
import { hargaBerlaku, hargaRugi, hariIniTeks, hitungHpp, modalBarang } from '@bantu/data/harga';
import { angkaBenar, angkaBiasa, bacaModal, dariTingkat, jumlahBenar, kirimModal, kirimTingkat, lebihNol, rapiModal, tulisModal, uangModal } from '@bantu/data/hitung';
import { JENIS_AWAL_AI } from '@bantu/data/isi-ai';
import { pakaiKode } from '@bantu/data/pindai';
import type { Barang, KirimBarang } from '@bantu/data/tipe';
import { angkaSaja, desimal } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { Susun } from '@/ui/susun';
import { B, Galat, Judul, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana, Rinci } from '@/ui/daftar';
import { KepalaDaftar, useTampilan } from '@/ui/tampilan';
import { rupiah } from '@/ui/gerak';
import { Cari, Formulir, GalatUmum, Isian, IsianTanggal, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan, Duduk, IsianSaran, IsianUang, TombolYakin } from '@/komponen/alat';
import { BarangAI } from '@/komponen/barang-ai';
import { ImporBarang } from '@/komponen/impor-barang';
import { FotoBarang } from '@/komponen/foto-barang';
import { HargaBertingkat } from '@/komponen/harga-bertingkat';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { Untung } from '@/komponen/potongan';
import { dariHpp, FormRincian, HargaDariModal, hitungRincian, HPP_KOSONG, kirimHpp } from '@/komponen/rincian-modal';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { useSampah } from '@/komponen/sampah';

const JENIS = [{ nilai: 'barang', teks: 'Barang' }, { nilai: 'jasa', teks: 'Jasa' }, { nilai: 'paket', teks: 'Paket' }, { nilai: 'bahan', teks: 'Bahan' }] as const;
const tanggal = (t: string) => t.split('-').reverse().join('/');
const LAINNYA = 'Tanpa kelompok';
export default function Katalog() {
  const { cabang, boleh, hak, aktif, peran, bisnis, khusus } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil(`katalog|${cabang}|${peran}`, () => layanan.barang(cabang, ''));
  const [cari, aturCari] = useState('');
  const [tambah, aturTambah] = useState(false);
  const [ai, aturAi] = useState(false);
  const [impor, aturImpor] = useState(false);
  const [arsipnya, aturArsip] = useState(false);
  const [detail, aturDetail] = useState<Barang | null>(null);
  const [ubah, aturUbah] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const buka = (b: Barang) => { aturDetail(b); aturUbah(false); aturGalat(null); };
  const beres = (pesan: string) => { aturDetail(null); aturTambah(false); dari.ulang(); kabari(pesan); };
  const semua = dari.data?.isi ?? [];
  const nama = (id: string) => semua.find((b) => b.id === id);
  const tampilan = useTampilan('katalog');
  const satu = (b: Barang, n: number) => { const h = hargaBerlaku(b, b.satuan[0]!, '0', { bertingkat: false }); return <Baris key={b.id} n={n} ringkas={tampilan.ringkas} depan={<FotoBarang nama={b.nama} />} judul={b.nama} ket={tampilan.ringkas ? undefined : b.satuan.length > 1 ? `${b.satuan.length} pilihan satuan` : `per ${b.satuan[0]!.nama}`} kanan={<><B s={18} angka>{rupiah(Number(h.harga))}</B>{h.jenis === 'promo' && <Lencana nada="aman" teks="Promo" />}</>} onTekan={() => buka(b)} />; };
  const d = detail;
  /* Modalnya naik sejak harganya terakhir ditetapkan, jadi untungnya diam-diam mengecil. */
  const turun = khusus('modal') ? semua.flatMap((b) => { if (b.arsip || !b.hpp?.patokan) return []; const kini = hitungHpp(b, semua).total; return kini !== null && kini > Number(b.hpp.patokan) ? [{ b, naik: rapiModal(kini - Number(b.hpp.patokan)) }] : []; }) : [];
  const sampah = useSampah('Balik ke daftar', { jenis: ['barang'], kosong: 'Barang yang kamu hapus nunggu di sini, jadi masih bisa dibalikin.', onBalik: dari.ulang }, boleh('katalog'));
  if (sampah.layar) return sampah.layar;
  return (
    <Halaman>
      <Kotak baris lipat gap={8}><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" style={{ flexGrow: 100, flexShrink: 1, flexBasis: 160, minWidth: 160 }} />{boleh('katalog') && <Tombol Ikon={PlusIcon} teks="Tambah" style={{ flexGrow: 1 }} onTekan={() => aturTambah(true)} />}{boleh('katalog') && <Tombol gaya="putih" Ikon={UploadIcon} teks="Dari berkas" style={{ flexGrow: 1 }} onTekan={() => aturImpor(true)} />}</Kotak>
      {turun.length > 0 && <Kartu alas="peach" judul="Untungnya turun"><T>Modalnya naik sejak harganya terakhir kamu simpan.</T><Kotak baris lipat gap={8}>{turun.map(({ b, naik }) => <Tekan key={b.id} onTekan={() => buka(b)} style={{ minHeight: 48, borderRadius: 16, backgroundColor: W.putih, paddingHorizontal: 16, paddingVertical: 9 }}><B>{b.nama}</B><T s={16} w="sekunder">Modal naik {rupiah(naik)}</T></Tekan>)}</Kotak></Kartu>}
      <Ambil dari={dari}>{({ isi }) => {
        const cocok = isi.filter((b) => b.nama.toLowerCase().includes(cari.trim().toLowerCase()));
        const tampil = cocok.filter((b) => !b.arsip);
        const arsip = cocok.filter((b) => b.arsip);
        const bagian = [...new Set(tampil.map((b) => b.kelompok ?? LAINNYA))].map((k) => ({ kunci: k, berat: tampil.filter((b) => (b.kelompok ?? LAINNYA) === k).length, kartu: <View key={k} style={{ gap: 9 }}><Judul s={18} style={{ paddingHorizontal: 12, paddingTop: 4 }}>{k}</Judul><Daftar>{tampil.filter((b) => (b.kelompok ?? LAINNYA) === k).map(satu)}</Daftar></View> }));
        return <>
          {!isi.some((b) => !b.arsip) ? <Keadaan gambar="label" judul="Belum ada isinya" tindakan={boleh('katalog') ? <Tombol teks="Tambah yang pertama" onTekan={() => aturTambah(true)} /> : undefined}>Mulai dari yang paling sering dibeli orang. Barangnya udah banyak? Masukin sekaligus dari berkas.</Keadaan>
            : tampil.length ? <><KepalaDaftar dari={tampilan}>{`${tampil.length} barang`}</KepalaDaftar><Susun dua={lebar >= 820} isi={bagian} /></>
              : !arsip.length && <T s={18} rata="center" style={{ paddingVertical: 36 }}>Nggak ketemu. Coba kata lain.</T>}
          {arsip.length > 0 && <><Tombol gaya="polos" teks={`${arsipnya ? 'Tutup' : 'Lihat'} yang udah nggak dijual (${arsip.length})`} onTekan={() => aturArsip(!arsipnya)} />{arsipnya && <Daftar>{arsip.map(satu)}</Daftar>}</>}
        </>;
      }}</Ambil>
      {sampah.tombol}
      <Panel buka={!!d} onBuka={() => aturDetail(null)} judul={d ? (ubah ? `Ubah ${d.nama}` : d.nama) : ''} ket={d?.kelompok ?? undefined}>
        {d && ubah && <FormBarang awal={d} semua={semua} onBeres={(b) => beres(`${b.nama} udah diubah`)} />}
        {d && !ubah && <>
          {d.arsip && <Catatan>Lagi nggak dijual. Riwayatnya tetap ada di nota dan laporan.</Catatan>}
          <View style={{ gap: 8 }}><B>Harganya</B><Kotak alas="abu" r={22} px={18} py={6}><Rinci isi={[
            ...d.satuan.map((s) => [s.nama, rupiah(Number(s.harga)), [s.faktor !== '1' && `Isi ${angkaBiasa(s.faktor)} ${d.satuan_dasar}`, s.kode && `Kode ${s.kode}`].filter(Boolean).join(', ')] as const),
            ...(aktif('harga_bertingkat') ? d.grosir.map((g) => [`Beli ${angkaBiasa(g.min)} ${d.satuan_dasar} ke atas`, rupiah(Number(g.harga))] as const) : []),
            ...(d.promo && d.promo.selesai >= hariIniTeks() ? [['Promo', rupiah(Number(d.promo.harga)), `${tanggal(d.promo.mulai)} sampai ${tanggal(d.promo.selesai)}`] as const] : []),
            ...(bisnis.kelompok_harga ?? []).flatMap((k) => (d.harga_kelompok?.[k.id] ? [[k.nama, rupiah(Number(d.harga_kelompok[k.id]))] as const] : [])),
          ]} /></Kotak></View>
          {d.jenis !== 'bahan' && d.modal !== undefined && <Untung harga={Number(hargaBerlaku(d, d.satuan[0]!, '0', { bertingkat: false }).harga)} modal={Number(d.modal) || null} label={`Untung tiap ${d.satuan_dasar}`} />}
          {!!d.isi_paket?.length && <View><B>Isi paketnya</B><Rinci isi={d.isi_paket.map((r) => [nama(r.barang_id)?.nama ?? 'Barang lama', `${angkaBiasa(r.jumlah)} ${nama(r.barang_id)?.satuan_dasar ?? ''}`] as const)} /></View>}
          <Rinci isi={[
            ...(d.modal !== undefined ? [[`Modal per ${d.satuan_dasar}`, Number(d.modal) > 0 ? uangModal(Number(d.modal)) : 'Belum diisi'] as const] : []),
            ...(d.stok !== null && hak('stok') ? [['Sisa stok', `${angkaBiasa(d.stok)} ${d.satuan_dasar}`] as const] : []),
            ...(d.kedaluwarsa && aktif('kedaluwarsa') ? [[batchnya(d).length > 1 ? 'Kedaluwarsa paling dekat' : 'Kedaluwarsa', tanggal(d.kedaluwarsa)] as const] : []),
          ]} />
          {d.resep.length > 0 && aktif('resep') && <View><B>Resep {angkaBiasa((d.hpp ?? d.bikin)?.hasil ?? '1')} {d.satuan_dasar}</B><Rinci isi={d.resep.map((r) => [nama(r.barang_id)?.nama ?? 'Bahan lama', `${angkaBiasa(r.jumlah)} ${nama(r.barang_id)?.satuan_dasar ?? ''}`] as const)} /></View>}
          {boleh('katalog') && (d.arsip ? <Tombol u="besar" teks="Jual lagi" onTekan={async () => { const h = await layanan.pulihkanBarang(cabang, d.id); if (h.ok) beres(`${d.nama} dijual lagi`); else aturGalat(h.galat.pesan); }} /> : <Kotak baris gap={8}><Tombol penuh teks="Ubah" onTekan={() => aturUbah(true)} /><View style={{ flex: 1 }}><TombolYakin gaya="abu" teks="Hapus" yakin="Yakin hapus?" onYakin={async () => { const h = await layanan.hapusBarang(cabang, d.id); if (h.ok) beres(h.data.diarsipkan ? `${d.nama} udah pernah kejual, jadi disimpan di arsip` : `${d.nama} dihapus`); else aturGalat(h.galat.pesan); }} /></View></Kotak>)}
          <GalatUmum pesan={galat} />
        </>}
      </Panel>
      <Panel buka={tambah} onBuka={aturTambah} judul="Tambah jualan" ket="Isi yang penting dulu aja."><Tombol gaya="kedua" Ikon={SparklesIcon} teks="Isi pakai AI" onTekan={() => { aturTambah(false); aturAi(true); }} /><FormBarang semua={semua} onBeres={(b) => beres(`${b.nama} udah masuk`)} /></Panel>
      <Panel buka={ai} onBuka={aturAi} judul="Isi pakai AI" ket="Dibaca jadi daftar barang, terus kamu cek dulu.">{ai && <BarangAI awal={JENIS_AWAL_AI[bisnis.pola] ?? ['barang', 'pcs']} semua={semua} onBeres={(n) => { aturAi(false); dari.ulang(); kabari(`${n} barang udah masuk`); }} />}</Panel>
      <Panel buka={impor} onBuka={(b) => { aturImpor(b); if (!b) dari.ulang(); }} judul="Masukin dari berkas" ket="Buat yang barangnya udah banyak.">{impor && <ImporBarang onBeres={() => { aturImpor(false); dari.ulang(); }} />}</Panel>
    </Halaman>
  );
}

const LENGKAP = ['satuan_lain', 'grosir', 'resep', 'batas_menipis', 'modal', 'promo', 'gratis', 'harga_kelompok', 'hpp', 'susut', 'hasil'];
type SatuanLain = { nama: string; faktor: string; harga: string; kode: string };
const kePilih = (x: { barang_id: string; jumlah: string }[] | undefined): Pilih[] => x?.map((r) => ({ barang_id: r.barang_id, jumlah: r.jumlah.replace('.', ','), total: '' })) ?? [];
function FormBarang({ awal, semua, onBeres }: { awal?: Barang; semua: Barang[]; onBeres: (b: Barang) => void }) {
  const { cabang, bisnis, aktif, khusus } = useRuang();
  const [jenis, aturJenis] = useState<Barang['jenis']>(awal?.jenis ?? 'barang');
  const [lain, aturLain] = useState<SatuanLain[]>(awal?.satuan.slice(1).map((s) => ({ nama: s.nama, faktor: s.faktor.replace('.', ','), harga: s.harga, kode: s.kode ?? '' })) ?? []);
  const [resep, aturResep] = useState(() => kePilih(awal?.resep));
  const [paket, aturPaket] = useState(() => kePilih(awal?.isi_paket));
  const [harga, aturHarga] = useState(awal?.satuan[0]!.harga ?? '');
  const [modal, aturModal] = useState(Number(awal?.modal) ? awal!.modal! : '');
  const [hpp, aturHpp] = useState(awal?.hpp ? dariHpp(awal.hpp) : null);
  const [satuan, aturSatuan] = useState(awal?.satuan_dasar ?? 'pcs');
  const [varian, aturVarian] = useState('');
  const hitungStok = jenis === 'barang' || jenis === 'bahan';
  const bolehModal = khusus('modal') && jenis !== 'paket';
  const isiJumlah = (x: Pilih[]) => x.filter((r) => r.barang_id).map((r) => ({ barang_id: r.barang_id, jumlah: desimal(r.jumlah) }));
  const [pakaiGrosir, pakaiResep, pakaiSatuan, pakaiTanggal] = [aktif('harga_bertingkat') && jenis !== 'bahan', aktif('resep') && jenis !== 'paket', aktif('satuan') && jenis === 'barang', aktif('kedaluwarsa') && jenis !== 'jasa'];
  const isiResep = pakaiResep ? isiJumlah(resep) : awal?.resep ?? [];
  const sah = (x: Barang['resep']) => x.filter((r) => jumlahBenar(r.jumlah));
  const modalKini = jenis === 'paket' ? (paket.some((x) => x.barang_id && lebihNol(desimal(x.jumlah))) ? modalBarang({ ...(awal ?? semua[0]!), id: awal?.id ?? '', isi_paket: sah(isiJumlah(paket)) }, semua) : null) : hpp ? hitungRincian(hpp, sah(isiResep), semua, awal?.id).total : Number(modal) || null;
  const ubahLain = (i: number, isi: Partial<SatuanLain>) => aturLain(lain.map((s, n) => (n === i ? { ...s, ...isi } : s)));
  /* Grosir dan promo ikut dicek waktu diketik, bukan sesudah kejual. */
  const [tingkat, aturTingkat] = useState(dariTingkat(awal?.grosir ?? []));
  const [promo, aturPromo] = useState(awal?.promo?.harga ?? '');
  const rugi = khusus('modal') && jenis !== 'bahan' ? hargaRugi(modalKini, { satuan: [{ nama: `per ${satuan || 'satuan'}`, faktor: '1', harga }, ...lain.filter((s) => jumlahBenar(desimal(s.faktor))).map((s) => ({ nama: `per ${s.nama || 'satuan lain'}`, faktor: desimal(s.faktor), harga: s.harga }))], grosir: pakaiGrosir ? tingkat.map((g) => g.harga) : [], promo }) : [];
  const kekecilan = /^(g|gr|gram|ml|cc)$/i.test(satuan.trim());
  const kemasan = pakaiKode(bisnis);
  const berkode = kemasan && jenis === 'barang' && !varian.trim();
  return (
    <Formulir tombol="Simpan" onBeres={onBeres} kirim={async (d) => {
      const isi: KirimBarang = {
        jenis, nama: d('nama'), harga, satuan_dasar: d('satuan_dasar'), stok: hitungStok && d('stok') ? desimal(d('stok')) : null, kelompok: d('kelompok') || null, batas_menipis: hitungStok && d('batas_menipis') ? desimal(d('batas_menipis')) : null, minimum: awal?.minimum ?? null,
        ...(berkode && { kode: d('kode') || null }),
        /* Barang berstok punya modal rata-rata sendiri, jadi rincian yang sudah ada tidak menimpanya. */
        ...(bolehModal && (hpp ? { hpp: kirimHpp(hpp), ...(!awal?.hpp && { modal: '0' }) } : { hpp: null, modal: kirimModal(modal) })),
        ...(jenis === 'paket' && { isi_paket: isiJumlah(paket), hpp: null }),
        ...(jenis !== 'bahan' && { gratis: Number(angkaSaja(d('gratis_beli'))) || Number(angkaSaja(d('gratis_gratis'))) ? { beli: Number(angkaSaja(d('gratis_beli'))), gratis: Number(angkaSaja(d('gratis_gratis'))), mulai: d('gratis_mulai'), selesai: d('gratis_selesai') } : null, promo: angkaSaja(d('promo_harga')) ? { harga: angkaSaja(d('promo_harga')), mulai: d('promo_mulai'), selesai: d('promo_selesai') } : null, harga_kelompok: Object.fromEntries((bisnis.kelompok_harga ?? []).flatMap((k) => (angkaSaja(d(`kelompok.${k.id}`)) ? [[k.id, angkaSaja(d(`kelompok.${k.id}`))]] : []))) }),
        /* Kolom dari fitur yang sedang mati tidak boleh menghapus isi lamanya. */
        satuan_lain: pakaiSatuan ? lain.map((s) => ({ nama: s.nama, faktor: desimal(s.faktor), harga: s.harga, kode: s.kode || null })) : awal?.satuan.slice(1).map((s) => ({ nama: s.nama, faktor: s.faktor, harga: s.harga })) ?? [],
        grosir: pakaiGrosir ? kirimTingkat(tingkat) : awal?.grosir ?? [],
        kedaluwarsa: pakaiTanggal && !(awal && batchnya(awal).length > 1) ? d('kedaluwarsa') || null : awal?.kedaluwarsa ?? null,
        resep: jenis === 'paket' ? [] : isiResep,
        varian: varian.trim() ? varian.split(',') : undefined,
      };
      return awal ? layanan.ubahBarang(cabang, awal.id, isi) : layanan.tambahBarang(cabang, isi);
    }}>
      {(salah) => <>
        <Pilihan label="Jenisnya" opsi={JENIS} nilai={jenis as 'barang'} onUbah={aturJenis} kolom={4} />
        <Isian label="Namanya" name="nama" maks={80} awal={awal?.nama} salah={salah.nama} />
        <Duduk><IsianUang label={jenis === 'bahan' ? 'Harga beli' : 'Harga'} name="harga" nilai={harga} onUbah={aturHarga} salah={salah.harga} /><Isian label="Per apa?" name="satuan_dasar" maks={20} contoh="bungkus" nilai={satuan} onUbah={aturSatuan} salah={salah.satuan_dasar} /></Duduk>
        {kekecilan && <Catatan>Lebih aman pakai {/^(ml|cc)$/i.test(satuan.trim()) ? 'liter' : 'kg'}. Harga per {satuan.trim()} gampang kebulatan, jadi untungnya bisa meleset. Jual sedikit tetap bisa, tulis 0,25.</Catatan>}
        {jenis === 'paket' && <PilihBanyak label="Isi paketnya" bantu="Stok tiap isinya ikut berkurang waktu paketnya kejual." barang={semua.filter((b) => b.id !== awal?.id && b.jenis !== 'bahan' && !b.arsip)} nilai={paket} onUbah={aturPaket} salah={salah.isi_paket} />}
        {!awal && hitungStok && <Isian label="Stok sekarang" opsional name="stok" jenis="desimal" bantu="Kosongin kalau nggak mau dihitung stoknya." salah={salah.stok} />}
        {berkode && <Isian label="Kode di kemasan" opsional name="kode" jenis="angka" maks={40} awal={awal?.satuan[0]!.kode ?? ''} bantu="Angka di bawah garis-garis. Dipakai waktu pindai." salah={salah.kode} />}
        <Lipat polos judul="Isian yang lebih lengkap" buka={!!awal} salah={LENGKAP.some((k) => salah[k])}>
          <IsianSaran label="Kelompok" opsional name="kelompok" maks={40} contoh="Misalnya: Minuman" awal={awal?.kelompok ?? ''} saran={[...new Set(semua.flatMap((b) => b.kelompok ?? []))]} />
          {hitungStok && <Isian label="Ingatkan kalau stok tinggal" opsional name="batas_menipis" jenis="desimal" awal={awal?.batas_menipis?.replace('.', ',') ?? ''} salah={salah.batas_menipis} />}
          {pakaiTanggal && (awal && batchnya(awal).length > 1 ? <Catatan>Barang ini punya {batchnya(awal).length} tanggal kedaluwarsa. Aturnya di menu Stok, ya.</Catatan> : <IsianTanggal label="Kedaluwarsa" opsional name="kedaluwarsa" awal={awal?.kedaluwarsa ?? ''} />)}
          {pakaiGrosir && <HargaBertingkat nilai={tingkat} onUbah={aturTingkat} satuan={satuan} salah={salah.grosir} />}
          {pakaiSatuan && <View style={{ gap: 8 }}><B>Dijual pakai satuan lain</B>
            {lain.map((s, i) => (
              <Kotak key={i} alas="abu" r={24} p={12} gap={8}>
                <Kotak baris gap={8}><Ketikan label={`Nama satuan ${i + 1}`} contoh="dus" jenis="teks" rata="left" maks={30} nilai={s.nama} onUbah={(t) => ubahLain(i, { nama: t })} style={{ flex: 1 }} /><TombolIkon Ikon={Trash2Icon} label={`Hapus satuan ${i + 1}`} alas="putih" u={48} onTekan={() => aturLain(lain.filter((_, n) => n !== i))} /></Kotak>
                <Kotak baris gap={8}><Ketikan label={`Isi satuan ${i + 1}`} contoh={`isi ${satuan}`} rata="left" nilai={s.faktor} onUbah={(t) => ubahLain(i, { faktor: t })} style={{ flex: 1 }} /><Ketikan label={`Harga satuan ${i + 1}`} contoh="Rp0" jenis="angka" rata="right" maks={16} nilai={s.harga ? rupiah(Number(s.harga)) : ''} onUbah={(t) => ubahLain(i, { harga: angkaSaja(t).slice(0, 11) })} style={{ flex: 1 }} /></Kotak>
                {kemasan && <Ketikan label={`Kode satuan ${i + 1}`} contoh="Kode di kemasannya, boleh kosong" jenis="angka" rata="left" maks={40} nilai={s.kode} onUbah={(t) => ubahLain(i, { kode: t })} />}
              </Kotak>))}
            <Tombol gaya="kedua" u="kecil" Ikon={PlusIcon} teks="Tambah satuan" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturLain([...lain, { nama: '', faktor: '', harga: '', kode: '' }])} /><Galat>{salah.satuan_lain}</Galat></View>}
          {pakaiResep && <PilihBanyak label={`Bahan buat ${angkaBiasa(jumlahBenar(desimal(hpp?.hasil ?? '')) ? desimal(hpp!.hasil) : awal?.bikin?.hasil ?? '1')} ${satuan || 'satuan'}`} bantu="Bahannya ikut berkurang tiap kali kejual." barang={semua.filter((b) => b.jenis === 'bahan' && b.id !== awal?.id && !b.arsip)} nilai={resep} onUbah={aturResep} salah={salah.resep} />}
          {khusus('modal') && <Lipat judul="Modal dan untung" ket={modalKini ? `Modal ${uangModal(modalKini)}` : 'Belum diisi'} buka={!!awal && !modalKini} salah={!!(salah.modal ?? salah.hpp ?? salah.susut ?? salah.hasil)}>
            {bolehModal && <Pilihan label="Modalnya dari mana?" opsi={[{ nilai: 'langsung', teks: 'Tulis langsung' }, { nilai: 'rinci', teks: 'Dirinci' }]} nilai={hpp ? 'rinci' : 'langsung'} onUbah={(v) => aturHpp(v === 'rinci' ? (awal?.hpp ? dariHpp(awal.hpp) : HPP_KOSONG) : null)} />}
            {bolehModal && !hpp && <Isian contoh="Rp0" jenis="desimal" label={`Modal tiap ${satuan || 'satuan'}`} opsional name="modal" nilai={tulisModal(modal)} onUbah={(t) => aturModal(bacaModal(t))} bantu="Harga beli atau biaya bikinnya. Boleh pakai koma." salah={salah.modal} />}
            {bolehModal && hpp && <FormRincian nilai={hpp} onUbah={aturHpp} resep={sah(isiResep)} semua={semua} satuan={satuan} id={awal?.id} salah={salah} />}
            {jenis === 'paket' && <T>Modalnya dihitung dari isi paketnya.</T>}
            {jenis !== 'bahan' && angkaBenar(harga || '0') && <Untung harga={Number(harga || 0)} modal={modalKini} label={`Untung tiap ${satuan || 'satuan'}`} />}
            {jenis !== 'bahan' && !!modalKini && <HargaDariModal modal={modalKini} onPakai={aturHarga} />}
          </Lipat>}
          {jenis !== 'bahan' && <Lipat judul="Promo dan harga khusus" ket={awal?.promo && awal.promo.selesai >= hariIniTeks() ? `Promo ${rupiah(Number(awal.promo.harga))}` : awal?.gratis && awal.gratis.selesai >= hariIniTeks() ? `Beli ${awal.gratis.beli} gratis ${awal.gratis.gratis}` : undefined} salah={!!(salah.promo ?? salah.gratis ?? salah.harga_kelompok)}>
            <IsianUang label="Harga promo" opsional name="promo_harga" nilai={promo} onUbah={aturPromo} bantu="Harganya balik sendiri begitu tanggalnya lewat." salah={salah.promo} />
            <IsianTanggal label="Promo mulai" name="promo_mulai" awal={awal?.promo?.mulai ?? hariIniTeks()} />
            <IsianTanggal label="Promo sampai" name="promo_selesai" awal={awal?.promo?.selesai ?? ''} />
            <Duduk><Isian label="Beli berapa?" opsional name="gratis_beli" jenis="angka" maks={4} contoh="2" awal={awal?.gratis ? String(awal.gratis.beli) : ''} /><Isian label="Gratis berapa?" opsional name="gratis_gratis" jenis="angka" maks={4} contoh="1" awal={awal?.gratis ? String(awal.gratis.gratis) : ''} /></Duduk>
            <IsianTanggal label="Gratisnya mulai" name="gratis_mulai" awal={awal?.gratis?.mulai ?? hariIniTeks()} />
            <IsianTanggal label="Gratisnya sampai" name="gratis_selesai" awal={awal?.gratis?.selesai ?? ''} />
            <Galat>{salah.gratis}</Galat>
            {bisnis.kelompok_harga?.map((k) => <IsianUang key={k.id} label={`Harga ${k.nama}`} opsional name={`kelompok.${k.id}`} contoh="Ikut harga biasa" awal={awal?.harga_kelompok?.[k.id] ?? ''} salah={salah.harga_kelompok} />)}
            {!bisnis.kelompok_harga?.length && <T s={16} w="sekunder">Mau harga beda buat langganan? Bikin kelompok harganya dulu di Pengaturan.</T>}
          </Lipat>}
          {!awal && aktif('varian') && jenis === 'barang' && <Isian label="Pilihannya" opsional maks={200} contoh="S, M, L, XL" nilai={varian} onUbah={aturVarian} bantu="Pisahin pakai koma. Tiap pilihan punya stok sendiri." />}
        </Lipat>
        {rugi.length > 0 && <Catatan>Hati-hati, {rugi.join(', ')} masih di bawah modalnya. Tiap kejual kamu rugi.</Catatan>}
      </>}
    </Formulir>
  );
}
