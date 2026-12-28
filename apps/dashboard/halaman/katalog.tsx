'use client';
import { useState } from 'react';
import { ChevronDownIcon, PlusIcon, ScanBarcodeIcon, SparklesIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gambar } from '@bantu/ui/components/gambar';
import { BARIS_ISIAN, Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Susun } from '@bantu/ui/components/susun';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { KepalaDaftar, useTampilan } from '@bantu/ui/components/tampilan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { batchnya } from '@bantu/data/batch';
import { hargaBerlaku, hargaRugi, hariIniTeks, hitungHpp, modalBarang } from '@bantu/data/harga';
import { angkaBenar, angkaBiasa, bacaModal, dariTingkat, jumlahBenar, kirimModal, kirimTingkat, lebihNol, rapiModal, tulisModal, uangModal } from '@bantu/data/hitung';
import { cariKode, pakaiKode } from '@bantu/data/pindai';
import type { Barang, KirimBarang } from '@bantu/data/tipe';
import { angkaSaja, Bilah, Cari, desimal, Formulir, TombolYakin } from '@/komponen/alat';
import { JENIS_AWAL_AI } from '@bantu/data/isi-ai';
import { BarangAI } from '@/komponen/barang-ai';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { HargaBertingkat } from '@/komponen/harga-bertingkat';
import { ImporBarang } from '@/komponen/impor-barang';
import { PilihBanyak, type Pilih } from '@/komponen/pilih-banyak';
import { isiKolom, usePindai } from '@/komponen/pindai';
import { Untung } from '@/komponen/potongan';
import { dariHpp, FormRincian, HargaDariModal, hitungRincian, HPP_KOSONG, kirimHpp, Lipat } from '@/komponen/rincian-modal';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { LayarSampah, TombolSampah } from '@/komponen/sampah';
import { gambarBarang } from '@/komponen/tema';

const JENIS = [{ nilai: 'barang', teks: 'Barang' }, { nilai: 'jasa', teks: 'Jasa' }, { nilai: 'paket', teks: 'Paket' }, { nilai: 'bahan', teks: 'Bahan' }] as const;
/** Yang paling sering dicatat di tiap pola, supaya isian pertamanya langsung pas. */
export const FotoBarang = ({ nama }: { nama: string }) => {
  const g = gambarBarang(nama);
  return <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-krem text-lg font-extrabold">{g ? <Gambar nama={g} kecil className="size-12 object-contain" /> : nama.slice(0, 2)}</span>;
};

export default function Katalog() {
  const { cabang, boleh, hak, aktif, peran, bisnis, khusus } = useRuang();
  const [impor, aturImpor] = useState(false);
  const [sampah, bukaSampah] = useState(false);
  const [ai, aturAi] = useState(false);
  const dari = useAmbil(`katalog|${cabang}|${peran}`, () => layanan.barang(cabang, ''));
  const [cari, aturCari] = useState('');
  const [tambah, aturTambah] = useState(false);
  const [detail, aturDetail] = useState<Barang | null>(null);
  const [ubah, aturUbah] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  /* Kode baru yang dipindai berurutan. Yang paling depan sedang diisi, sisanya nunggu giliran. */
  const [antre, aturAntre] = useState<string[]>([]);
  const buka = (b: Barang) => { aturDetail(b); aturUbah(false); aturGalat(null); };
  const beres = (pesan: string) => { aturDetail(null); aturAntre(antre.slice(1)); aturTambah(antre.length > 1); dari.ulang(); kabari(pesan); };
  const semua = dari.data?.isi ?? [];
  const nama = (id: string) => semua.find((b) => b.id === id);
  const berkode = pakaiKode(bisnis);
  usePindai(berkode && !impor && !ai && !sampah && !!dari.data, (kode) => {
    const ada = cariKode(semua, kode);
    const mengisi = tambah || ubah;
    if (ada) { if (mengisi) ingatkan(`Kode ini udah dipakai ${ada.barang.nama}`); else buka(ada.barang); return; }
    if (!boleh('katalog')) { ingatkan('Kode ini belum ada di daftar barang'); return; }
    if (!mengisi) { aturDetail(null); aturAntre([kode]); aturTambah(true); return; }
    const kolom = document.querySelector<HTMLInputElement>('input[name="kode"]');
    if (kolom?.value === kode || antre.includes(kode)) return;
    if (kolom && !kolom.value) { isiKolom(kolom, kode); return; }
    if (!tambah) { ingatkan('Barang ini udah punya kode. Simpan dulu, baru pindai yang lain.'); return; }
    aturAntre([...(antre.length ? antre : [kolom?.value ?? '']), kode]);
    kabari(`Dicatat. ${Math.max(antre.length, 1)} kode nunggu diisi sesudah ini`);
  });
  const tampilan = useTampilan('katalog');
  const baris = (b: Barang, n: number) => <Baris key={b.id} n={n} ringkas={tampilan.ringkas} depan={<FotoBarang nama={b.nama} />} judul={b.nama} ket={tampilan.ringkas ? undefined : b.satuan.length > 1 ? `${b.satuan.length} pilihan satuan` : `per ${b.satuan[0]!.nama}`} kanan={(() => { const h = hargaBerlaku(b, b.satuan[0]!, '0', { bertingkat: false }); return <><b className="text-lg">{rupiah(Number(h.harga))}</b>{h.jenis === 'promo' && <Lencana nada="aman">Promo</Lencana>}{b.gratis && b.gratis.mulai <= hariIniTeks() && b.gratis.selesai >= hariIniTeks() && <Lencana nada="aman">Beli {b.gratis.beli} gratis {b.gratis.gratis}</Lencana>}</>; })()} onTekan={() => buka(b)} />;
  const d = detail;
  /* Modalnya naik sejak harganya terakhir ditetapkan, jadi untungnya diam-diam mengecil. */
  const turun = khusus('modal') ? semua.flatMap((b) => { if (b.arsip || !b.hpp?.patokan) return []; const kini = hitungHpp(b, semua).total; return kini !== null && kini > Number(b.hpp.patokan) ? [{ b, naik: rapiModal(kini - Number(b.hpp.patokan)) }] : []; }) : [];
  if (sampah) return <LayarSampah balik="Balik ke daftar" onTutup={() => bukaSampah(false)} jenis={['barang']} kosong="Barang yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." onBalik={dari.ulang} />;
  return (
    <>
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" />{boleh('katalog') && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Tambah</Button>}{boleh('katalog') && <Button variant="putih" className="min-h-[52px]" onClick={() => aturImpor(true)}><UploadIcon />Dari berkas</Button>}{boleh('katalog') && <TombolSampah onBuka={() => bukaSampah(true)} />}</Bilah>
      {berkode && boleh('katalog') && <p className="-mt-1 mb-4 flex items-center gap-2 px-1 text-base text-sekunder"><ScanBarcodeIcon className="size-5 shrink-0" aria-hidden />Punya pemindai? Langsung pindai aja, nggak usah tekan apa-apa dulu.</p>}
      {turun.length > 0 && <section className="mb-4 rounded-[2rem] bg-peach p-5 sm:p-6"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Untungnya turun</h2><p className="pt-1 pb-3">Modalnya naik sejak harganya terakhir kamu simpan.</p><ul className="flex flex-wrap gap-2">{turun.map(({ b, naik }) => <li key={b.id}><button type="button" onClick={() => buka(b)} className="min-h-12 rounded-2xl bg-white px-4 py-2 text-left font-bold transition-[scale] active:scale-96">{b.nama}<span className="block text-base font-medium text-sekunder">Modal naik {rupiah(naik)}</span></button></li>)}</ul></section>}
      <Ambil dari={dari}>{({ isi }) => {
        const cocok = isi.filter((b) => b.nama.toLowerCase().includes(cari.trim().toLowerCase()));
        const tampil = cocok.filter((b) => !b.arsip);
        const kelompok = [...new Set(tampil.map((b) => b.kelompok ?? 'Tanpa kelompok'))];
        return <>
          {!isi.some((b) => !b.arsip) ? <Keadaan gambar="label" judul="Belum ada isinya" tindakan={boleh('katalog') && <Button onClick={() => aturTambah(true)}>Tambah yang pertama</Button>}>Mulai dari yang paling sering dibeli orang.</Keadaan>
            : tampil.length ? <><KepalaDaftar dari={tampilan}>{tampil.length} barang</KepalaDaftar><Susun>{kelompok.map((k) => <section key={k}><h2 className="px-4 pt-2 pb-2.5 text-lg font-extrabold">{k}</h2><Daftar>{tampil.filter((b) => (b.kelompok ?? 'Tanpa kelompok') === k).map(baris)}</Daftar></section>)}</Susun></>
              : <p className="py-10 text-center text-lg">Nggak ketemu. Coba kata lain.</p>}
        </>;
      }}</Ambil>
      <Panel buka={!!d} onBuka={() => aturDetail(null)} judul={d ? (ubah ? `Ubah ${d.nama}` : d.nama) : ''} ket={d?.kelompok ?? undefined}>
        {d && ubah && <FormBarang awal={d} semua={semua} onBeres={(b) => beres(`${b.nama} udah diubah`)} />}
        {d && !ubah && <>
          <div><h3 className="pb-2 font-bold">Harganya</h3><dl className="rounded-3xl bg-abu px-5 py-2">
            {d.satuan.map((s) => <div key={s.id} className="flex min-h-12 items-center justify-between gap-4"><dt>{s.nama}{s.faktor !== '1' && <span className="text-base text-sekunder"> ({angkaBiasa(s.faktor)} {d.satuan_dasar})</span>}{s.kode && <span className="block text-base text-sekunder">Kode {s.kode}</span>}</dt><dd className="font-bold tabular-nums">{rupiah(Number(s.harga))}</dd></div>)}
            {aktif('harga_bertingkat') && d.grosir.map((g) => <div key={g.min} className="flex min-h-12 items-center justify-between gap-4"><dt>Beli {angkaBiasa(g.min)} {d.satuan_dasar} ke atas</dt><dd className="font-bold tabular-nums">{rupiah(Number(g.harga))}</dd></div>)}
            {d.promo && d.promo.selesai >= hariIniTeks() && <div className="flex min-h-12 items-center justify-between gap-4"><dt>Promo<span className="block text-base text-sekunder">{tanggal(d.promo.mulai)} sampai {tanggal(d.promo.selesai)}</span></dt><dd className="font-bold tabular-nums">{rupiah(Number(d.promo.harga))}</dd></div>}
            {d.gratis && d.gratis.selesai >= hariIniTeks() && <div className="flex min-h-12 items-center justify-between gap-4"><dt>Beli {d.gratis.beli} gratis {d.gratis.gratis}</dt><dd className="text-base text-sekunder">{tanggal(d.gratis.mulai)} sampai {tanggal(d.gratis.selesai)}</dd></div>}
            {bisnis.kelompok_harga?.map((k) => d.harga_kelompok?.[k.id] && <div key={k.id} className="flex min-h-12 items-center justify-between gap-4"><dt>{k.nama}</dt><dd className="font-bold tabular-nums">{rupiah(Number(d.harga_kelompok[k.id]))}</dd></div>)}
          </dl></div>
          {d.jenis !== 'bahan' && d.modal !== undefined && <Untung harga={Number(hargaBerlaku(d, d.satuan[0]!, '0', { bertingkat: false }).harga)} modal={Number(d.modal) || null} label={`Untung tiap ${d.satuan_dasar}`} />}
          {!!d.isi_paket?.length && <div><h3 className="pb-2 font-bold">Isi paketnya</h3><ul className="grid gap-2">{d.isi_paket.map((r) => <li key={r.barang_id} className="flex justify-between"><span>{nama(r.barang_id)?.nama ?? 'Barang lama'}</span><span>{angkaBiasa(r.jumlah)} {nama(r.barang_id)?.satuan_dasar}</span></li>)}</ul></div>}
          {d.modal !== undefined && <p className="flex justify-between"><span>Modal per {d.satuan_dasar}</span><b className="tabular-nums">{Number(d.modal) > 0 ? uangModal(Number(d.modal)) : 'Belum diisi'}</b></p>}
          {d.stok !== null && hak('stok') && <p className="flex justify-between"><span>Sisa stok</span><b>{angkaBiasa(d.stok)} {d.satuan_dasar}</b></p>}
          {d.kedaluwarsa && aktif('kedaluwarsa') && <p className="flex justify-between"><span>{batchnya(d).length > 1 ? 'Kedaluwarsa paling dekat' : 'Kedaluwarsa'}</span><b>{tanggal(d.kedaluwarsa)}</b></p>}
          {d.resep.length > 0 && aktif('resep') && <div><h3 className="pb-2 font-bold">Resep {angkaBiasa((d.hpp ?? d.bikin)?.hasil ?? '1')} {d.satuan_dasar}</h3><ul className="grid gap-2">{d.resep.map((r) => <li key={r.barang_id} className="flex justify-between"><span>{nama(r.barang_id)?.nama ?? 'Bahan lama'}</span><span>{angkaBiasa(r.jumlah)} {nama(r.barang_id)?.satuan_dasar}</span></li>)}</ul></div>}
          {boleh('katalog') && <div className="grid gap-2">
            <Button size="lg" onClick={() => aturUbah(true)}>Ubah</Button>
              <TombolYakin teks="Hapus" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusBarang(cabang, d.id); if (h.ok) beres(`${d.nama} dipindah ke Sampah`); else aturGalat(h.galat.pesan); }} />
          </div>}
          <GalatUmum pesan={galat} />
        </>}
      </Panel>
      <Panel buka={tambah} onBuka={(b) => { aturTambah(b); aturAntre([]); }} judul="Tambah jualan" ket={antre.length > 1 ? `Habis ini masih ada ${antre.length - 1} kode lagi.` : 'Isi yang penting dulu aja.'}>
        {!antre.length && <button type="button" onClick={() => { aturTambah(false); aturAi(true); }} className="flex min-h-16 items-center gap-4 rounded-3xl bg-krem px-5 py-4 text-left transition-[scale] active:scale-96"><SparklesIcon className="size-6 shrink-0" aria-hidden /><span><b className="block">Isi pakai AI</b><span className="text-base text-sekunder">Tulis atau ngomong aja, bisa banyak barang sekaligus.</span></span></button>}
        <FormBarang key={antre[0] ?? ''} kodeAwal={antre[0]} semua={semua} onBeres={(b) => beres(`${b.nama} udah masuk`)} />
      </Panel>
      <Panel buka={ai} onBuka={aturAi} judul="Isi pakai AI" ket="Dibaca jadi daftar barang, terus kamu cek dulu."><BarangAI awal={JENIS_AWAL_AI[bisnis.pola] ?? ['barang', 'pcs']} semua={semua} onBeres={(n) => { aturAi(false); dari.ulang(); kabari(`${n} barang udah masuk`); }} /></Panel>
      <Panel buka={impor} onBuka={(b) => { aturImpor(b); if (!b) dari.ulang(); }} judul="Masukin dari berkas" ket="Buat yang barangnya udah banyak."><ImporBarang onBeres={() => { aturImpor(false); dari.ulang(); }} /></Panel>
    </>
  );
}

const tanggal = (t: string) => t.split('-').reverse().join('/');
const LENGKAP = ['minimum', 'satuan_lain', 'grosir', 'resep', 'batas_menipis', 'modal', 'promo', 'gratis', 'harga_kelompok', 'hpp', 'susut', 'hasil'];
type SatuanLain = { nama: string; faktor: string; harga: string; kode: string };
function FormBarang({ awal, kodeAwal, semua, onBeres }: { awal?: Barang; /** Dari pemindai. */ kodeAwal?: string; semua: Barang[]; onBeres: (b: Barang) => void }) {
  const { cabang, bisnis, aktif, khusus } = useRuang();
  const [jenisAwal, satuanAwal] = (kodeAwal ? undefined : JENIS_AWAL_AI[bisnis.pola]) ?? ['barang', 'pcs'];
  const [jenis, aturJenis] = useState<Barang['jenis']>(awal?.jenis ?? jenisAwal);
  const [lain, aturLain] = useState<SatuanLain[]>(awal?.satuan.slice(1).map((s) => ({ nama: s.nama, faktor: s.faktor.replace('.', ','), harga: s.harga, kode: s.kode ?? '' })) ?? []);
  const [kode, aturKode] = useState(awal?.satuan[0]!.kode ?? kodeAwal ?? '');
  const [tingkat, aturTingkat] = useState(dariTingkat(awal?.grosir ?? []));
  const [resep, aturResep] = useState<Pilih[]>(awal?.resep.map((r) => ({ barang_id: r.barang_id, satuan_id: '', jumlah: r.jumlah.replace('.', ','), total: '' })) ?? []);
  const [paket, aturPaket] = useState<Pilih[]>(awal?.isi_paket?.map((r) => ({ barang_id: r.barang_id, satuan_id: '', jumlah: r.jumlah.replace('.', ','), total: '' })) ?? []);
  const [harga, aturHarga] = useState(awal?.satuan[0]!.harga ?? '');
  const [modal, aturModal] = useState(Number(awal?.modal) ? awal!.modal! : '');
  const [hpp, aturHpp] = useState(awal?.hpp ? dariHpp(awal.hpp) : null);
  const [satuan, aturSatuan] = useState(awal?.satuan_dasar ?? satuanAwal);
  const [lengkap, aturLengkap] = useState(!!awal);
  const unit = bisnis.pola === 'rental';
  const berkode = pakaiKode(bisnis) && (jenis === 'barang' || jenis === 'bahan');
  const hitungStok = jenis !== 'paket' && (jenis !== 'jasa' || unit);
  const bolehModal = khusus('modal') && jenis !== 'paket';
  const isiJumlah = (x: Pilih[]) => x.filter((r) => r.barang_id).map((r) => ({ barang_id: r.barang_id, jumlah: desimal(r.jumlah) }));
  const [pakaiGrosir, pakaiResep, pakaiSatuan, pakaiTanggal] = [aktif('harga_bertingkat') && jenis !== 'bahan', aktif('resep') && jenis !== 'paket', aktif('satuan') && jenis === 'barang', aktif('kedaluwarsa') && jenis !== 'jasa'];
  const isiResep = pakaiResep ? isiJumlah(resep) : awal?.resep ?? [];
  const sah = (x: Barang['resep']) => x.filter((r) => jumlahBenar(r.jumlah));
  const modalKini = jenis === 'paket' ? (paket.some((x) => x.barang_id && lebihNol(desimal(x.jumlah))) ? modalBarang({ ...(awal ?? semua[0]!), id: awal?.id ?? '', isi_paket: sah(isiJumlah(paket)) }, semua) : null) : hpp ? hitungRincian(hpp, sah(isiResep), semua, awal?.id).total : Number(modal) || null;
  const ubahLain = (i: number, isi: Partial<SatuanLain>) => aturLain(lain.map((s, n) => (n === i ? { ...s, ...isi } : s)));
  const [promo, aturPromo] = useState(awal?.promo?.harga ?? '');
  /* Semua harga dicek waktu diketik, bukan sesudah kejual. */
  const rugi = khusus('modal') && jenis !== 'bahan' ? hargaRugi(modalKini, { satuan: [{ nama: `per ${satuan || 'satuan'}`, faktor: '1', harga }, ...lain.filter((s) => jumlahBenar(desimal(s.faktor))).map((s) => ({ nama: `per ${s.nama || 'satuan lain'}`, faktor: desimal(s.faktor), harga: s.harga }))], grosir: pakaiGrosir ? tingkat.map((g) => g.harga) : [], promo }) : [];
  const kolom = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
  return (
    <Formulir tombol="Simpan" onBeres={onBeres} kirim={async (d) => {
      const isi: KirimBarang = {
        jenis, nama: d('nama'), harga, satuan_dasar: d('satuan_dasar'), stok: hitungStok && d('stok') ? desimal(d('stok')) : null, kelompok: d('kelompok') || null, batas_menipis: hitungStok && d('batas_menipis') ? desimal(d('batas_menipis')) : null, minimum: bisnis.pola === 'work' ? (d('minimum') ? desimal(d('minimum')) : null) : awal?.minimum ?? null,
        /* Barang berstok punya modal rata-rata sendiri, jadi rincian yang sudah ada tidak menimpanya. */
        ...(bolehModal && (hpp ? { hpp: kirimHpp(hpp), ...(!awal?.hpp && { modal: '0' }) } : { hpp: null, modal: kirimModal(modal) })),
        ...(jenis === 'paket' && { isi_paket: isiJumlah(paket), hpp: null }),
        ...(jenis !== 'bahan' && { gratis: Number(angkaSaja(d('gratis_beli'))) || Number(angkaSaja(d('gratis_gratis'))) ? { beli: Number(angkaSaja(d('gratis_beli'))), gratis: Number(angkaSaja(d('gratis_gratis'))), mulai: d('gratis_mulai'), selesai: d('gratis_selesai') } : null, promo: d('promo_harga') ? { harga: angkaSaja(d('promo_harga')), mulai: d('promo_mulai'), selesai: d('promo_selesai') } : null, harga_kelompok: Object.fromEntries((bisnis.kelompok_harga ?? []).flatMap((k) => (angkaSaja(d(`kelompok.${k.id}`)) ? [[k.id, angkaSaja(d(`kelompok.${k.id}`))]] : []))) }),
        /* Kolom dari fitur yang sedang mati tidak boleh menghapus isi lamanya. */
        satuan_lain: pakaiSatuan ? lain.map((s) => ({ nama: s.nama, faktor: desimal(s.faktor), harga: s.harga, ...(berkode && { kode: s.kode.trim() || null }) })) : awal?.satuan.slice(1).map((s) => ({ nama: s.nama, faktor: s.faktor, harga: s.harga })) ?? [],
        grosir: pakaiGrosir ? kirimTingkat(tingkat) : awal?.grosir ?? [],
        /* Tiap ukuran atau warna punya kodenya sendiri, jadi diisi sesudah pilihannya jadi. */
        ...(berkode && { kode: d('varian') ? null : kode.trim() || null }),
        kedaluwarsa: pakaiTanggal && !(awal && batchnya(awal).length > 1) ? d('kedaluwarsa') || null : awal?.kedaluwarsa ?? null,
        resep: jenis === 'paket' ? [] : isiResep,
        varian: d('varian') ? d('varian').split(',') : undefined,
      };
      const h = awal ? await layanan.ubahBarang(cabang, awal.id, isi) : await layanan.tambahBarang(cabang, isi);
      if (!h.ok && LENGKAP.some((k) => h.galat.isian[k])) aturLengkap(true);
      return h;
    }}>
      {(salah) => <>
        <Pilihan nama="jenis" label="Jenisnya" opsi={JENIS} nilai={jenis as 'barang'} onUbah={aturJenis} className="grid-cols-2 sm:grid-cols-4" />
        <Isian label="Namanya" name="nama" maxLength={80} autoComplete="off" defaultValue={awal?.nama} autoFocus={!!kodeAwal} salah={salah.nama} />
        <div className="grid grid-cols-2 items-start gap-3"><Isian label={jenis === 'bahan' ? 'Harga beli' : 'Harga'} name="harga" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={harga ? rupiah(Number(harga)) : ''} onChange={(e) => aturHarga(angkaSaja(e.target.value).slice(0, 11))} salah={salah.harga} /><Isian label="Per apa?" name="satuan_dasar" maxLength={20} placeholder="bungkus" value={satuan} onChange={(e) => aturSatuan(e.target.value)} salah={salah.satuan_dasar} /></div>
        {berkode && <Isian label="Kode di kemasan" opsional name="kode" data-kode="" maxLength={40} autoComplete="off" value={kode} onChange={(e) => aturKode(e.target.value)} bantu="Pindai aja, atau ketik angka di bawah garis-garisnya." salah={salah.kode} />}
        {jenis === 'paket' && <PilihBanyak mode="resep" label="Isi paketnya" bantu="Stok tiap isinya ikut berkurang waktu paketnya kejual." barang={semua.filter((b) => b.id !== awal?.id && b.jenis !== 'bahan' && !b.arsip)} nilai={paket} onUbah={aturPaket} salah={salah.isi_paket} />}
        {!awal && hitungStok && <Isian label={unit ? 'Punya berapa unit?' : 'Stok sekarang'} opsional={!unit} name="stok" inputMode="decimal" bantu={unit ? 'Dipakai buat ngecek masih ada yang bisa disewa.' : 'Kosongin kalau nggak mau dihitung stoknya.'} salah={salah.stok} />}
        <Button type="button" variant="ghost" className="justify-between bg-abu" aria-expanded={lengkap} onClick={() => aturLengkap(!lengkap)}>Isian yang lebih lengkap<ChevronDownIcon className={cn('transition-[rotate] duration-200', lengkap && 'rotate-180')} /></Button>
        <div className="grid gap-6" hidden={!lengkap}>
          <Isian label="Kelompok" opsional name="kelompok" maxLength={40} list="kelompok-barang" autoComplete="off" placeholder="Misalnya: Minuman" defaultValue={awal?.kelompok ?? ''} /><datalist id="kelompok-barang">{[...new Set(semua.flatMap((b) => b.kelompok ?? []))].map((k) => <option key={k} value={k} />)}</datalist>
          {hitungStok && !unit && <Isian label="Ingatkan kalau stok tinggal" opsional name="batas_menipis" inputMode="decimal" defaultValue={awal?.batas_menipis?.replace('.', ',') ?? ''} salah={salah.batas_menipis} />}
          {bisnis.pola === 'work' && <Isian label="Paling sedikit dihitung" opsional name="minimum" inputMode="decimal" placeholder="3" defaultValue={awal?.minimum?.replace('.', ',') ?? ''} bantu="Misalnya isi 3, jadi 2,2 kg tetap dihitung 3 kg." salah={salah.minimum} />}
          {pakaiTanggal && awal && batchnya(awal).length > 1 ? <p className="rounded-2xl bg-krem px-5 py-4">Barang ini punya {batchnya(awal).length} tanggal kedaluwarsa. Aturnya di menu Stok, ya.</p> : pakaiTanggal && <Isian label="Kedaluwarsa" opsional name="kedaluwarsa" type="date" defaultValue={awal?.kedaluwarsa ?? ''} />}
          {pakaiGrosir && <HargaBertingkat nilai={tingkat} onUbah={aturTingkat} satuan={satuan} salah={salah.grosir} />}
          {pakaiSatuan && <fieldset className="min-w-0"><legend className="font-bold">Dijual pakai satuan lain</legend><p className="pb-2.5 text-base text-sekunder">Tulis namanya, isinya berapa, terus harganya.</p>
            <ul className="grid gap-2">{lain.map((s, i) => <li key={i} className={BARIS_ISIAN}>
              <input aria-label={`Nama satuan ${i + 1}`} placeholder="dus" maxLength={30} value={s.nama} onChange={(e) => ubahLain(i, { nama: e.target.value })} className={kolom} /><input aria-label={`Isi satuan ${i + 1}`} placeholder="isi" inputMode="decimal" value={s.faktor} onChange={(e) => ubahLain(i, { faktor: e.target.value })} className={kolom} />
              <input aria-label={`Harga satuan ${i + 1}`} placeholder="Rp0" inputMode="numeric" value={s.harga ? rupiah(Number(s.harga)) : ''} onChange={(e) => ubahLain(i, { harga: angkaSaja(e.target.value).slice(0, 11) })} className={kolom} />{berkode && <input aria-label={`Kode satuan ${i + 1}`} data-kode="" placeholder="kode" maxLength={40} autoComplete="off" value={s.kode} onChange={(e) => ubahLain(i, { kode: e.target.value })} className={kolom} />}<Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus satuan ${i + 1}`} onClick={() => aturLain(lain.filter((_, n) => n !== i))}><Trash2Icon /></Button>
            </li>)}</ul>
            <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => aturLain([...lain, { nama: '', faktor: '', harga: '', kode: '' }])}><PlusIcon />Tambah satuan</Button><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.satuan_lain}</p></fieldset>}
          {pakaiResep && <PilihBanyak mode="resep" label={`Bahan buat ${angkaBiasa(jumlahBenar(desimal(hpp?.hasil ?? '')) ? desimal(hpp!.hasil) : awal?.bikin?.hasil ?? '1')} ${satuan || 'satuan'}`} bantu="Bahannya ikut berkurang tiap kali kejual atau diproduksi." barang={semua.filter((b) => b.jenis === 'bahan' && b.id !== awal?.id && !b.arsip)} nilai={resep} onUbah={aturResep} salah={salah.resep} />}
          {khusus('modal') && <Lipat judul="Modal dan untung" ket={modalKini ? `Modal ${uangModal(modalKini)}` : 'Belum diisi'} buka={!!awal && !modalKini} salah={!!(salah.modal ?? salah.hpp ?? salah.susut ?? salah.hasil)}>
            {bolehModal && <Pilihan nama="cara_modal" label="Modalnya dari mana?" opsi={[{ nilai: 'langsung', teks: 'Tulis langsung' }, { nilai: 'rinci', teks: 'Dirinci' }]} nilai={hpp ? 'rinci' : 'langsung'} onUbah={(v) => aturHpp(v === 'rinci' ? (awal?.hpp ? dariHpp(awal.hpp) : HPP_KOSONG) : null)} className="grid-cols-2" />}
            {bolehModal && !hpp && <Isian label={`Modal tiap ${satuan || 'satuan'}`} opsional name="modal" inputMode="decimal" autoComplete="off" placeholder="Rp0" value={tulisModal(modal)} onChange={(e) => aturModal(bacaModal(e.target.value))} bantu="Harga beli atau biaya bikinnya. Boleh pakai koma." salah={salah.modal} />}
            {bolehModal && hpp && <FormRincian nilai={hpp} onUbah={aturHpp} resep={sah(isiResep)} semua={semua} satuan={satuan} id={awal?.id} salah={salah} />}
            {jenis === 'paket' && <p>Modalnya dihitung dari isi paketnya.</p>}
            {jenis !== 'bahan' && angkaBenar(harga || '0') && <Untung harga={Number(harga || 0)} modal={modalKini} label={`Untung tiap ${satuan || 'satuan'}`} />}
            {jenis !== 'bahan' && !!modalKini && <HargaDariModal modal={modalKini} onPakai={aturHarga} />}
          </Lipat>}
          {jenis !== 'bahan' && <Lipat judul="Promo dan harga khusus" ket={awal?.promo && awal.promo.selesai >= hariIniTeks() ? `Promo ${rupiah(Number(awal.promo.harga))}` : awal?.gratis && awal.gratis.selesai >= hariIniTeks() ? `Beli ${awal.gratis.beli} gratis ${awal.gratis.gratis}` : undefined} salah={!!(salah.promo ?? salah.gratis ?? salah.harga_kelompok)}>
            <Isian label="Harga promo" opsional name="promo_harga" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={promo ? rupiah(Number(promo)) : ''} onChange={(e) => aturPromo(angkaSaja(e.target.value).slice(0, 11))} bantu="Harganya balik sendiri begitu tanggalnya lewat." salah={salah.promo} />
            <div className="grid grid-cols-2 gap-3"><Isian label="Mulai" name="promo_mulai" type="date" defaultValue={awal?.promo?.mulai ?? hariIniTeks()} /><Isian label="Sampai" name="promo_selesai" type="date" defaultValue={awal?.promo?.selesai ?? ''} /></div>
            <div className="grid grid-cols-2 gap-3"><Isian label="Beli berapa?" opsional name="gratis_beli" inputMode="numeric" maxLength={4} autoComplete="off" placeholder="2" defaultValue={awal?.gratis ? String(awal.gratis.beli) : ''} /><Isian label="Gratis berapa?" opsional name="gratis_gratis" inputMode="numeric" maxLength={4} autoComplete="off" placeholder="1" defaultValue={awal?.gratis ? String(awal.gratis.gratis) : ''} /></div>
            <div className="grid grid-cols-2 gap-3"><Isian label="Gratisnya mulai" name="gratis_mulai" type="date" defaultValue={awal?.gratis?.mulai ?? hariIniTeks()} /><Isian label="Gratisnya sampai" name="gratis_selesai" type="date" defaultValue={awal?.gratis?.selesai ?? ''} /></div>
            <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.gratis}</p>
            {bisnis.kelompok_harga?.map((k) => <Isian key={k.id} label={`Harga ${k.nama}`} opsional name={`kelompok.${k.id}`} inputMode="numeric" autoComplete="off" placeholder="Ikut harga biasa" defaultValue={awal?.harga_kelompok?.[k.id] ?? ''} salah={salah.harga_kelompok} />)}
            {!bisnis.kelompok_harga?.length && <p className="text-base text-sekunder">Mau harga beda buat langganan atau aplikasi pesan antar? Bikin kelompok harganya dulu di Pengaturan.</p>}
          </Lipat>}
          {!awal && aktif('varian') && jenis === 'barang' && <Isian label="Pilihannya" opsional name="varian" maxLength={200} autoComplete="off" placeholder="S, M, L, XL" bantu="Pisahin pakai koma. Tiap pilihan punya stok sendiri." />}
        </div>
        {rugi.length > 0 && <p role="status" className="rounded-3xl bg-krem px-5 py-4">Hati-hati, {rugi.join(', ')} masih di bawah modalnya. Tiap kejual kamu rugi.</p>}
      </>}
    </Formulir>
  );
}
