'use client';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang, bolehBelakangan, kolomAlur, type Alur } from '@bantu/data/alur';
import { hargaBerlaku } from '@bantu/data/harga';
import { layakJual } from '@bantu/data/batch';
import { angkaBiasa, dariRibu, idBaru, keRibu } from '@bantu/data/hitung';
import { cariKode, pakaiKode } from '@bantu/data/pindai';
import type { Barang, Halaman, Kerjaan, Tahanan } from '@bantu/data/tipe';
import { Cari, desimal, Formulir } from '@/komponen/alat';
import { Bayar } from '@/komponen/bayar';
import { BelumJelas, useNotaGantung } from '@/komponen/nota-gantung';
import { BukaKasir } from '@/komponen/buka-kasir';
import { bukaTahanan, DaftarTahanan, hitungKeranjang, jumlahSah, Keranjang, kirimBaris, kirimNota, NOTA_POLOS, rincianNota, tambahSatu, type AturanNota, type BarisKeranjang } from '@/komponen/keranjang';
import { layanan } from '@/komponen/layanan';
import { bunyi } from '@/komponen/bunyi';
import { usePindai } from '@/komponen/pindai';
import { PilihMeja } from '@/komponen/pilih-meja';
import { MintaIzin } from '@/komponen/potongan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { Susun } from '@/komponen/susun';
import { DaftarSampah } from '@/komponen/sampah';
import { gambarBarang } from '@/komponen/tema';
import { Lantai } from './kerja/lantai';

/** Pesanan makan: dikirim ke dapur dulu, bayarnya belakangan, atau ditambahkan ke tagihan yang sudah jalan. */
export type Pesanan = { meja: string | null; /** Tagihan yang masih jalan per meja. Kalau mejanya dipilih, pesanannya ikut ke situ. */ tagihan?: Map<number, Kerjaan>; ke?: Kerjaan; bayarDulu?: boolean; /** Cara pesanan ini. Kosong berarti cara utama cabangnya. */ cara?: Alur; onBeres: () => void };

export default function Kasir() {
  const { cabang, bisnis } = useRuang();
  return bisnis.pola === 'fnb' ? <Lantai key={cabang} /> : <Etalase />;
}
export function Etalase({ pesanan }: { pesanan?: Pesanan }) {
  const { cabang, peran } = useRuang();
  const dari = useAmbil(`kasir|${cabang}|${peran}`, () => layanan.barang(cabang, ''));
  return <Ambil dari={dari}>{(d) => <Rak key={cabang} data={d} pesanan={pesanan} onTerjual={() => { dari.ulang(); pesanan?.onBeres(); }} />}</Ambil>;
}

function Rak({ data, pesanan, onTerjual }: { data: Halaman<Barang>; pesanan?: Pesanan; onTerjual: () => void }) {
  const [cari, aturCari] = useState('');
  const [kelompok, aturKelompok] = useState('Semua');
  const [pilihannya, aturKeranjang] = useState<BarisKeranjang[]>([]);
  /* Harganya selalu dari daftar terbaru, bukan dari waktu barangnya dipilih. */
  const keranjang = pilihannya.map((k) => { const b = data.isi.find((x) => x.id === k.barang.id); return b?.satuan.some((s) => s.id === k.satuan) ? { ...k, barang: b } : k; });
  /* Satu keranjang satu nomor kirim, sampai notanya jadi atau keranjangnya dikosongkan. */
  const [nomor, aturNomor] = useState(idBaru);
  const [lihat, aturLihat] = useState(false);
  const [bayar, aturBayar] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [aturan, aturAturan] = useState<AturanNota>(() => ({ ...NOTA_POLOS, meja: pesanan?.meja ?? undefined }));
  const [tahanId, aturTahanId] = useState<string | null>(null);
  const [panel, aturPanel] = useState<'simpan' | 'izin' | 'tahanan' | null>(null);
  const { aktif, bisnis, boleh, cabang, hak } = useRuang();
  const orang = useAmbil(`kenal|${bisnis.id}|${hak('pelanggan')}`, () => layanan.pelanggan(bisnis.id));
  const petugas = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const tahanan = useAmbil(`tahan|${cabang}`, () => layanan.tahanan(cabang));
  const pelanggan = orang.data?.isi ?? [];
  const shift = useAmbil(`shift|${cabang}`, async () => { const h = await layanan.shift(cabang); return h.ok ? { ok: true as const, data: { buka: !!h.data && !h.data.ditutup } } : h; });
  const jualan = data.isi.filter((b) => b.jenis !== 'bahan' && !b.arsip);
  const daftarKelompok = ['Semua', ...new Set(jualan.flatMap((b) => b.kelompok ?? []))];
  const tampil = jualan.filter((b) => (kelompok === 'Semua' || b.kelompok === kelompok) && b.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const hitung = hitungKeranjang(keranjang, aturan, { bertingkat: aktif('harga_bertingkat'), kelompok: pelanggan.find((p) => p.id === aturan.pelanggan)?.kelompok, biaya: bisnis.biaya });
  const kosongkan = () => { aturNomor(idBaru()); aturKeranjang([]); aturAturan(NOTA_POLOS); aturTahanId(null); };
  const nunggu = useNotaGantung();
  /* Kalau yang ternyata kecatat itu keranjang ini, isinya dikosongkan supaya nggak dijual dua kali. */
  const notaSelesai = () => { tahanan.ulang(); orang.ulang(); onTerjual(); };
  const sudahMasuk = (masuk: string[]) => { if (masuk.includes(nomor)) kosongkan(); tahanan.ulang(); orang.ulang(); onTerjual(); };
  const sisaLayak = (b: Barang) => (aktif('kedaluwarsa') ? layakJual(b) : b.stok === null ? null : keRibu(b.stok));
  const tambah = (barang: Barang, s = barang.satuan[0]!.id) => aturKeranjang((k) => {
    const ada = k.findIndex((b) => b.barang.id === barang.id && b.satuan === s);
    return ada < 0 ? [...k, { barang, satuan: s, jumlah: '1' }] : k.map((b, i) => (i === ada ? { ...b, jumlah: tambahSatu(b.jumlah, 1), senilai: undefined } : b));
  });
  const ubah = (i: number, isi: Partial<BarisKeranjang> | null) => aturKeranjang((k) => (isi ? k.map((b, n) => (n === i ? { ...b, ...isi } : b)) : k.filter((_, n) => n !== i)));
  const kirimNotanya = kirimNota(keranjang, aturan);
  /* Mejanya boleh dipilih duluan, belakangan, atau nggak sama sekali. */
  const pakaiMeja = !!pesanan && !pesanan.ke && aktif('meja') && kolomAlur(bisnis, cabang, pesanan.cara, 'meja');
  const ke = pesanan?.ke ?? pesanan?.tagihan?.get(Number(aturan.meja));
  usePindai(pakaiKode(bisnis) && !!shift.data?.buka, (kode) => {
    /* Waktu lagi bayar atau minta izin, keranjangnya nggak boleh berubah diam-diam. Kalau udah lunas, pindaian berikutnya langsung buat pembeli berikutnya. */
    const lunas = bayar && !keranjang.length;
    const gagal = (pesan: string) => { bunyi(false); ingatkan(pesan); };
    if ((bayar && !lunas) || panel) { gagal('Tutup dulu yang lagi kebuka, baru pindai lagi'); return; }
    const x = cariKode(jualan, kode);
    if (!x) { gagal('Kode ini belum ada di daftar barang'); return; }
    const sisa = sisaLayak(x.barang);
    if (sisa !== null && sisa <= 0) { gagal(`${x.barang.nama} lagi habis`); return; }
    if (lunas) { aturBayar(false); notaSelesai(); }
    bunyi(true);
    tambah(x.barang, x.satuan);
    kabari(`${x.barang.nama} masuk keranjang`);
  });
  if (!shift.data && !shift.galat) return <Memuat />;
  if (shift.data && !shift.data.buka) return (
    <div className="grid items-center gap-8 rounded-[2rem] bg-white p-7 sm:p-12 lg:grid-cols-2">
      <Gambar nama="koin" segera className="mx-auto h-44 w-auto animate-lompat lg:h-64" />
      <div><h2 className="pb-6 text-[clamp(2rem,4vw,3rem)] leading-[1.08] font-extrabold tracking-[-0.045em]">Buka kasir dulu, yuk</h2>{boleh('kas') ? <BukaKasir onBeres={shift.ulang} /> : <p className="text-lg">Minta yang pegang kas buat buka kasirnya dulu, ya.</p>}</div>
    </div>
  );
  if (!jualan.length) return <Keadaan gambar="label" judul="Belum ada yang bisa dijual" tindakan={<Button asChild><Link href="/katalog">Isi jualanmu</Link></Button>}>Isi dulu barang atau menunya, nanti langsung muncul di sini.</Keadaan>;
  async function kirimDapur() {
    aturSibuk(true);
    const h = ke ? await layanan.tambahPesanan(cabang, ke.id, kirimBaris(keranjang)) : await layanan.pesan(cabang, { isi: kirimBaris(keranjang), diskon: kirimNotanya.diskon, asal_harga: kirimNotanya.asal_harga, ongkir: kirimNotanya.ongkir, alur: pesanan!.cara?.kunci, rincian: rincianNota(aturan) });
    aturSibuk(false);
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    kosongkan(); aturLihat(false); kabari(`${h.data.nomor} udah masuk dapur`); onTerjual();
  }
  /* Batasnya diperiksa sebelum layar bayar, supaya pembeli tidak menunggu di depan uangnya. */
  async function keBayar() {
    if (nunggu.length) { ingatkan('Nota sebelumnya belum jelas kecatat. Tekan Cek lagi dulu, ya.'); return; }
    aturSibuk(true);
    const h = await layanan.hitungKeranjang(cabang, kirimNotanya);
    aturSibuk(false);
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); return; }
    if (Number(h.data.total) !== hitung.total) { onTerjual(); kabari('Harganya barusan berubah. Cek lagi totalnya, ya.'); return; }
    aturLihat(false);
    const disetujui = tahanan.data?.isi.find((t) => t.id === tahanId)?.izin?.status === 'disetujui' && tahanan.data.isi.find((t) => t.id === tahanId)!.total === h.data.total;
    if (h.data.perlu_izin && !disetujui) aturPanel('izin'); else aturBayar(true);
  }
  async function simpanKeranjang(nama: string, alasan?: string) {
    const h = await layanan.tahan(cabang, { nama, ...kirimNotanya, diskon: kirimNotanya.diskon ?? null, pelanggan_id: aturan.pelanggan || null, asal_harga: aturan.asal || null, rincian: rincianNota(aturan), alasan });
    if (h.ok) { if (tahanId) await layanan.hapusTahanan(cabang, tahanId); kosongkan(); aturPanel(null); aturLihat(false); tahanan.ulang(); }
    return h;
  }
  const bukaLagi = (t: Tahanan) => {
    if (keranjang.length) { kabari('Simpan atau selesaiin dulu keranjang yang sekarang'); return; }
    const h = bukaTahanan(t, data.isi);
    aturKeranjang(h.isi); aturAturan(h.aturan); aturTahanId(t.id); aturPanel(null);
  };
  /* Pelayan bantu pilih, terus catatannya dikirim ke kasir. Kalau itu cara utamanya, tombolnya yang paling besar. */
  const cara = alurCabang(bisnis, cabang);
  const lewatPelayan = !pesanan && cara.some((a) => a.kunci === 'T2');
  const pelayanDulu = lewatPelayan && cara[0]!.kunci === 'T2';
  const simpan = () => { if (nunggu.length) { ingatkan('Nota sebelumnya belum jelas kecatat. Tekan Cek lagi dulu, ya.'); return; } aturLihat(false); aturPanel('simpan'); };
  const kirim = pesanan ? (ke || bolehBelakangan(pesanan.cara) ? { teks: ke ? 'Tambahin ke tagihan' : pesanan.bayarDulu ? 'Bikin dulu, bayar belakangan' : 'Kirim ke dapur', sibuk, onTekan: kirimDapur } : undefined) : pelayanDulu ? { teks: 'Kirim ke kasir', sibuk, onTekan: simpan } : undefined;
  const isiKeranjang = <Keranjang isi={keranjang} hitung={hitung} aturan={aturan} onAturan={ke ? undefined : aturAturan} onUbah={ubah} pelanggan={pelanggan} petugas={petugas.data ?? []} sibuk={sibuk} onSimpan={!boleh('kasir') || ke || pesanan?.meja || pelayanDulu ? undefined : simpan} teksSimpan={lewatPelayan ? 'Kirim ke kasir' : undefined} kirim={kirim} utamaKirim={pelayanDulu || (!!kirim && !pesanan?.bayarDulu)} onBayar={ke || !boleh('kasir') ? undefined : keBayar} />;
  /* Potongannya diatur di tagihan mejanya, jadi yang telanjur diisi di sini nggak ikut. */
  const pilihMeja = pakaiMeja && <PilihMeja nilai={aturan.meja} tagihan={pesanan?.tagihan} onUbah={(meja) => aturAturan((a) => (pesanan?.tagihan?.has(Number(meja)) ? { ...NOTA_POLOS, meja } : { ...a, meja }))} />;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        <BelumJelas jeda={bayar} onMasuk={sudahMasuk} />
        <div className="mb-3 flex gap-2"><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" />{!pesanan?.ke && boleh('kasir') && <Button type="button" variant="putih" className="min-h-[52px] shrink-0" onClick={() => aturPanel('tahanan')}>{lewatPelayan ? 'Nunggu bayar' : 'Disimpan'}{!!tahanan.data?.isi.length && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-hijau px-1.5 text-base text-white tabular-nums">{tahanan.data.isi.length}</span>}</Button>}</div>
        <div role="group" aria-label="Kelompok" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">{daftarKelompok.map((k) => <button key={k} type="button" aria-pressed={k === kelompok} onClick={() => aturKelompok(k)} className="min-h-11 shrink-0 rounded-full bg-white px-5 font-bold transition-[background-color,color,scale] duration-150 ease-pegas active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{k}</button>)}</div>
        <Susun key={kelompok} className={cn('grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4', keranjang.length && 'max-xl:pb-24')}>
          {tampil.map((b, n) => {
            const banyak = keranjang.filter((k) => k.barang.id === b.id).length ? keranjang.filter((k) => k.barang.id === b.id).reduce((a, k) => a + (jumlahSah(k.jumlah) ? keRibu(desimal(k.jumlah)) : 0), 0) : 0;
            const gambar = gambarBarang(b.nama);
            const layak = sisaLayak(b);
            const habis = layak !== null && layak <= 0;
            const lewat = habis && (b.stok === null || keRibu(b.stok) > 0);
            const harga = hargaBerlaku(b, b.satuan[0]!, '0', { bertingkat: false, kelompok: pelanggan.find((p) => p.id === aturan.pelanggan)?.kelompok, asal: aturan.asal || null });
            return (
              <li key={b.id} className="animate-naik" style={urut(n / 2)}>
                <button type="button" disabled={habis} onClick={() => tambah(b)} aria-label={`Tambah ${b.nama}, ${rupiah(Number(harga.harga))} per ${b.satuan[0]!.nama}`} className="relative flex w-full flex-col rounded-[1.75rem] bg-white p-3.5 sm:p-4 text-left transition-[scale,box-shadow] duration-100 active:scale-95 disabled:opacity-50 data-dipilih:shadow-[inset_0_0_0_3px_var(--hijau)]" data-dipilih={banyak ? '' : undefined}>
                  <span className="grid h-24 place-items-center" aria-hidden>{gambar ? <Gambar nama={gambar} kecil className="h-24 w-auto" /> : <span className="grid size-20 place-items-center rounded-[1.75rem] bg-krem text-3xl font-extrabold tracking-[-0.04em]">{b.nama.slice(0, 2)}</span>}</span>
                  <b className="pt-3 leading-tight wrap-break-word">{b.nama}</b><span className="pt-1 text-base max-[22rem]:text-[0.9375rem] max-[22rem]:tracking-tight">{Number(harga.harga) < Number(b.satuan[0]!.harga) && <s className="mr-1.5 text-sekunder">{rupiah(Number(b.satuan[0]!.harga))}</s>}{rupiah(Number(harga.harga))} <span className="whitespace-nowrap text-sekunder">/ {b.satuan[0]!.nama}</span></span>
                  {layak !== null && <span className="text-[0.9375rem] text-sekunder">{lewat ? 'Udah lewat tanggal' : habis ? 'Habis' : `Sisa ${angkaBiasa(dariRibu(layak))} ${b.satuan_dasar}`}</span>}
                  {banyak > 0 && <span key={banyak} className="absolute top-3 right-3 grid h-9 min-w-9 animate-lompat place-items-center rounded-full bg-hijau px-2 font-extrabold text-white">{angkaBiasa(dariRibu(banyak))}</span>}
                </button>
              </li>
            );
          })}
        </Susun>
        {!tampil.length && <p className="py-10 text-center text-lg">Nggak ketemu. Coba kata lain.</p>}
      </div>
      <aside className="sticky top-3 hidden max-h-[max(420px,calc(100dvh-196px))] flex-col rounded-[2rem] bg-white p-6 xl:flex [&>*]:shrink-0" aria-label="Keranjang"><h2 className="pb-3 text-2xl font-extrabold tracking-[-0.035em]">{pesanan ? 'Pesanannya' : 'Keranjang'}</h2>{pilihMeja}{isiKeranjang}</aside>
      {keranjang.length > 0 && <button type="button" onClick={() => aturLihat(true)} className="fixed inset-x-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+84px)] z-30 flex min-h-16 animate-lompat items-center justify-between rounded-full bg-hijau px-7 text-lg font-bold text-white transition-[scale] duration-100 active:scale-98 lg:bottom-6 lg:left-[312px] xl:hidden"><span>{keranjang.length} jenis barang</span><span className="tabular-nums">{rupiah(hitung.tagihan)}</span></button>}
      <Panel buka={lihat} onBuka={aturLihat} judul="Keranjang">{pilihMeja}{isiKeranjang}</Panel>
      <Panel buka={panel === 'tahanan'} onBuka={() => aturPanel(null)} judul={lewatPelayan ? 'Yang nunggu dibayar' : 'Keranjang yang disimpan'}><DaftarTahanan isi={tahanan.data?.isi ?? []} onBuka={bukaLagi} onHapus={async (t) => { const h = await layanan.hapusTahanan(cabang, t.id); if (h.ok) { if (t.id === tahanId) aturTahanId(null); tahanan.ulang(); kabari('Keranjangnya dipindah ke Sampah'); } else ingatkan(h.galat.pesan); }} />{panel === 'tahanan' && <SampahKeranjang onBalik={tahanan.ulang} />}</Panel>
      <Panel buka={panel === 'simpan'} onBuka={() => aturPanel(null)} tengah judul={lewatPelayan ? 'Kirim ke kasir' : 'Simpan dulu'} ket={lewatPelayan ? 'Muncul di tombol Nunggu bayar. Barangnya diserahin setelah dibayar, ya.' : 'Layani pembeli lain. Keranjangnya nggak hilang dan stoknya belum berkurang.'}>
        <Formulir tombol={lewatPelayan ? 'Kirim' : 'Simpan'} kirim={(d) => simpanKeranjang(d('nama'))} onBeres={() => kabari(lewatPelayan ? 'Udah masuk ke kasir' : 'Keranjangnya disimpan')}>{() => <Isian label="Punya siapa?" name="nama" opsional maxLength={40} autoComplete="off" placeholder="Misalnya: Bu Wati" />}</Formulir>
      </Panel>
      <Panel buka={panel === 'izin'} onBuka={() => aturPanel(null)} tengah judul="Harga ini perlu persetujuan" ket={`Total ${rupiah(hitung.tagihan)}. Begitu disetujui, keranjangnya muncul di tombol Disimpan.`}>
        <MintaIzin onKirim={async (alasan) => { const h = await simpanKeranjang(pelanggan.find((p) => p.id === aturan.pelanggan)?.nama ?? '', alasan); return h.ok ? null : Object.values(h.galat.isian)[0] ?? h.galat.pesan; }} />
      </Panel>
      <Bayar key={String(bayar)} idKirim={nomor} buka={bayar} onBuka={aturBayar} nota={{ ...kirimNotanya, sales: aturan.sales || null, tahan_id: tahanId, rincian: rincianNota(aturan) }} total={hitung.total} meja={aturan.meja} cara={pesanan?.cara} pelanggan={pelanggan} onTerjual={kosongkan} onSelesai={notaSelesai} />
    </div>
  );
}
/** Keranjang yang kehapus nggak langsung hilang. Dibuka cuma kalau dicari. */
function SampahKeranjang({ onBalik }: { onBalik: () => void }) {
  const [buka, aturBuka] = useState(false);
  return buka ? <section><h3 className="pb-2 font-bold">Yang dihapus</h3><DaftarSampah jenis={['tahanan']} kosong="Keranjang yang dihapus nunggu di sini." onBalik={onBalik} /></section> : <Button type="button" variant="secondary" onClick={() => aturBuka(true)}><Trash2Icon />Lihat yang dihapus</Button>;
}
