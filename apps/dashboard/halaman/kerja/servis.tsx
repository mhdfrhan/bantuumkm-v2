'use client';
import { useState, type ReactNode } from 'react';
import { ArrowLeftIcon, CheckIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { nilaiAwal, potonganBaris, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa } from '@bantu/data/hitung';
import { habisGaransi, kataGaransi, LAMA_GARANSI, tanpaTahap } from '@bantu/data/alur';
import { dataTetap, khas } from '@bantu/data/khas';
import { hariIniTeks } from '@bantu/data/waktu';
import type { Barang, Kerjaan, Potongan } from '@bantu/data/tipe';
import { Cari, Formulir, kapan } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { dariNota, kirimPilih, PilihBanyak, RincianBiaya, useHitungPilih, type Pilih } from '@/komponen/pilih-banyak';
import { rapikanPotongan } from '@/komponen/potongan';
import { KirimNota } from '@/komponen/kirim-nota';
import { BiayaKerja, hargaKerja, useTagihan } from '@/komponen/biaya';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { StatusHarga } from '../papan';
import { JudulBagian, PanelKerja, PanelTambah, sisaBayar, useKerja, type Kerja } from './dasar';

/** Kelompoknya memakai pertanyaan "nunggu apa?", karena itu yang dicari kepala bengkel. */
const NUNGGU: { judul: string; tahap: string[]; alas: string }[] = [
  { judul: 'Perlu diperiksa', tahap: ['Terima', 'Periksa'], alas: 'bg-krem' },
  { judul: 'Nunggu kata pelanggan', tahap: ['Ajukan biaya'], alas: 'bg-peach' },
  { judul: 'Lagi dikerjain', tahap: ['Disetujui', 'Perbaiki', 'Uji'], alas: 'bg-biru' },
];
const tanda = (k: Kerjaan) => k.rincian['khas.polisi'] ?? k.rincian['khas.tipe'] ?? k.pelanggan ?? k.nomor;
/** Plat nomor untuk kendaraan, label biasa untuk barang lain. */
export const Plat = ({ k, besar }: { k: Kerjaan; besar?: boolean }) => <span className={cn('inline-block max-w-full truncate font-extrabold tabular-nums', k.rincian['khas.polisi'] ? 'rounded-lg bg-teks text-white ring-2 ring-white ring-inset' : 'rounded-lg bg-abu', besar ? 'px-5 py-2 text-3xl tracking-[-0.02em]' : 'px-3 py-1 text-xl')}>{tanda(k)}</span>;

/** Garansi masuk sebagai servis baru yang nempel ke servis lamanya, jadi riwayatnya nggak putus. */
const klaimDari = (k: Kerjaan) => ({ asal_id: k.id, pelanggan: k.pelanggan, judul: k.judul, petugas: k.petugas, rincian: dataTetap(k.rincian) });

export function Servis() {
  const kerja = useKerja('servis');
  const { aktif } = useRuang();
  const [klaim, aturKlaim] = useState<Kerjaan | null>(null);
  const [id, aturId] = useState<string | null>(null);
  const [tambah, aturTambah] = useState(false);
  const [cari, aturCari] = useState('');
  return (
    <>
      <Ambil dari={kerja.dari}>{({ isi }) => {
        const kata = cari.trim().toLowerCase();
        const jalan = kerja.aktif(isi).filter((k) => `${tanda(k)} ${k.pelanggan} ${k.judul} ${k.nomor}`.toLowerCase().includes(kata));
        const dipilih = isi.find((k) => k.id === id && !k.dibatalkan);
        const beres = isi.filter((k) => k.tahap === 'Serahkan' && !k.dibatalkan);
        return (
          <div className={cn('grid items-start gap-6', dipilih && 'xl:grid-cols-[360px_1fr]')}>
            <div className={cn('min-w-0', dipilih && 'max-xl:hidden')}>
              <div className="mb-5 flex flex-wrap gap-3"><Cari nilai={cari} onUbah={aturCari} teks="Cari nomor atau nama" />{kerja.bisaAtur && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Terima servis</Button>}</div>
              {!jalan.length && !kata && <Keadaan gambar="servis" judul="Nggak ada yang diservis">Catat barang yang masuk, nanti kelihatan lagi nunggu apa.</Keadaan>}
              <div className={cn('grid gap-6', !dipilih && 'lg:grid-cols-3')}>
                {NUNGGU.map((g) => { const k = jalan.filter((x) => g.tahap.includes(x.tahap)); return (jalan.length > 0 && (!dipilih || k.length > 0)) && (
                  <section key={g.judul}><JudulBagian jumlah={k.length}>{g.judul}</JudulBagian>
                    <ul className="grid gap-3">{k.map((x, n) => (
                      <li key={x.id} className="animate-naik" style={urut(n)}><button type="button" aria-current={x.id === id || undefined} onClick={() => aturId(x.id)} className="w-full overflow-hidden rounded-[1.75rem] bg-white text-left transition-[scale,box-shadow] active:scale-98 aria-[current]:shadow-[inset_0_0_0_3px_var(--hijau)]">
                        <span className={cn('flex items-center justify-between gap-3 p-4', g.alas)}><Plat k={x} />{x.petugas && <span className="font-bold">{x.petugas}</span>}</span>
                        <span className="block p-4 pt-3"><b className="block text-lg leading-snug">{x.judul}</b><span className="text-sekunder">{x.pelanggan}{x.tenggat ? `, janji ${kapan(x.tenggat)}` : ''}</span>{x.alur === 'B3' && x.tahap === 'Terima' && <span className="block pt-1 font-bold">Datang {x.mulai && kapan(x.mulai)}, {x.rincian['khas.alamat']}</span>}{Number(x.total) > 0 && <b className="block pt-1.5 text-lg tabular-nums">{rupiah(Number(x.total))}</b>}</span>
                      </button></li>
                    ))}</ul>
                    {!k.length && <p className="rounded-[1.75rem] border-2 border-dashed border-garis py-8 text-center text-sekunder">Kosong</p>}
                  </section>); })}
              </div>
              {beres.length > 0 && !dipilih && <details className="mt-6"><summary className="flex min-h-12 cursor-pointer items-center px-1 text-lg font-extrabold">Udah diserahin ({beres.length})</summary><ul className="grid gap-2 sm:grid-cols-2">{beres.map((k) => <li key={k.id} className="rounded-3xl bg-white"><button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="flex w-full items-center gap-4 rounded-3xl bg-white p-4 text-left"><Plat k={k} /><span className="min-w-0"><b className="block truncate">{k.judul}</b><span className="text-base text-sekunder">{k.pelanggan}{k.rincian.garansi ? `, ${kataGaransi(k.rincian.garansi)}` : ''}</span></span></button>{kerja.bisaAtur && aktif('garansi') && (k.rincian.garansi ?? '') >= hariIniTeks() && <div className="px-4 pb-4"><Button variant="secondary" className="w-full" onClick={() => aturKlaim(k)}>Klaim garansi</Button></div>}</li>)}</ul></details>}
            </div>
            {dipilih && <Lembar key={dipilih.id} k={dipilih} asal={isi.find((k) => k.id === dipilih.asal_id)} kerja={kerja} onTutup={() => aturId(null)} />}
          </div>
        );
      }}</Ambil>
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul="Terima servis" ket="Biayanya boleh diisi sekarang atau setelah dicek." sesudah={(k) => { kabari(`${k.nomor} udah diterima`); aturId(k.id); }} />
      <PanelTambah kerja={kerja} buka={!!klaim} onBuka={() => aturKlaim(null)} judul="Klaim garansi" ket={`Nempel ke servis ${klaim?.nomor ?? ''} yang dulu.`} mula={klaim ? klaimDari(klaim) : undefined} sesudah={(k) => { kabari(`${k.nomor} udah diterima`); aturId(k.id); }} />
      <PanelKerja kerja={kerja} />
    </>
  );
}

/** Satu lembar servis dari diterima sampai diserahkan. Bagian yang belum waktunya belum terbuka. */
function Lembar({ k, asal, kerja, onTutup }: { k: Kerjaan; asal?: Kerjaan; kerja: Kerja; onTutup: () => void }) {
  const { bisnis, cabang, aktif, hak } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const urutan = kerja.alur.indexOf(k.tahap);
  /* Servis cepat: harganya disetujui di tempat, jadi nggak lewat pemeriksaan dan persetujuan. */
  const cepat = tanpaTahap(k, 'Ajukan biaya');
  const cek = khas(bisnis.subkategori).cek;
  const hasil = Object.fromEntries((k.centang ?? []).map((c) => c.split(':') as [string, string]));
  const tandai = (n: string, h: string) => { const baru = { ...hasil, [n]: hasil[n] === h ? '' : h }; void kerja.catat(k, { centang: Object.entries(baru).filter(([, x]) => x).map(([a, x]) => `${a}:${x}`) }); if (k.tahap === 'Terima') void kerja.majukan(k, 'Periksa'); };
  const perlu = cek.filter((c) => hasil[c] === 'ganti');
  const jasa = (id: string | null) => katalog.data?.isi.find((b) => b.id === id)?.jenis === 'jasa';
  const [suku, ongkos] = [k.barang.filter((b) => !jasa(b.barang_id)), k.barang.filter((b) => jasa(b.barang_id))];
  const sisa = sisaBayar(k);
  const hemat = k.barang.reduce((a, b) => a + potonganBaris(b), 0);
  const nunggu = k.izin_harga?.status === 'menunggu';
  return (
    <article className="min-w-0 animate-naik rounded-[2rem] bg-white p-5 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div className="min-w-0"><Button variant="ghost" size="sm" className="mb-3 -ml-2 bg-abu" onClick={onTutup}><ArrowLeftIcon />Semua servis</Button><div><Plat k={k} besar /></div><h2 className="pt-3 text-2xl leading-tight font-extrabold tracking-[-0.035em]">{k.judul}</h2><p className="text-sekunder">{[k.pelanggan, k.rincian['khas.km'] && `${angkaBiasa(k.rincian['khas.km'])} km`, k.rincian['khas.titip'] && `titip ${k.rincian['khas.titip']}`, k.petugas && `dipegang ${k.petugas}`].filter(Boolean).join(', ')}</p>{k.alur === 'B3' && <p className="mt-3 rounded-2xl bg-krem px-5 py-3.5">{k.mulai && <b className="block">Datang {kapan(k.mulai)}</b>}{k.rincian['khas.alamat']}</p>}{k.asal_id && <div className="flex flex-wrap items-center gap-2 pt-3"><Lencana>Klaim garansi</Lencana>{asal && <Button variant="ghost" size="sm" className="bg-abu" onClick={() => kerja.aturBuka({ id: asal.id, mode: 'lihat' })}>Lihat servis {asal.nomor}</Button>}</div>}</div>
        <div className="flex flex-wrap gap-2"><KirimNota jenis="kerjaan" nota={k} teks="Kirim status" /><Button variant="secondary" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })}>Rincian</Button></div>
      </header>
      <ol className="grid gap-3">
        {!cepat && <Langkah n={1} judul="Pemeriksaan" buka={urutan <= 1} beres={urutan > 1} ringkas={perlu.length ? `Perlu ganti: ${perlu.join(', ')}` : 'Udah dicek'}>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-2">{cek.map((c) => <li key={c} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-2xl bg-white p-2 pl-4"><b className="min-w-0 py-1">{c}</b><span className="ml-auto flex gap-1.5">{[['bagus', 'Bagus'], ['ganti', 'Ganti']].map(([h, t]) => <button key={h} type="button" disabled={!kerja.bisaGerak} aria-pressed={hasil[c] === h} aria-label={`${c} ${t}`} onClick={() => tandai(c, h!)} className={cn('min-h-11 rounded-xl bg-abu px-3.5 text-base font-bold transition-[scale,background-color] active:scale-94', h === 'ganti' ? 'aria-pressed:bg-peach' : 'aria-pressed:bg-mint')}>{t}</button>)}</span></li>)}</ul>
          <p className="pt-3 text-base text-sekunder">Sekalian tanya, mau diganti semua atau yang penting aja.</p>
        </Langkah>}
        <Langkah n={cepat ? 1 : 2} judul="Rincian biaya" buka={urutan <= 1} beres={urutan >= 2} ringkas={rupiah(Number(k.total))}>
          {kerja.bisaAtur && hak('katalog') && katalog.data ? <Biaya k={k} barang={katalog.data.isi} kerja={kerja} /> : <p>Nanti diisi sama kepala bengkel.</p>}
        </Langkah>
        {urutan >= 2 && k.barang.length > 0 && <li className="grid gap-4 rounded-3xl bg-abu p-5 sm:grid-cols-2">{([['Suku cadang', suku], ['Ongkos kerja', ongkos]] as const).map(([t, b]) => <div key={t}><b>{t}</b>{b.length ? b.map((x, n) => <p key={n} className="flex justify-between gap-3 pt-1.5"><span>{x.nama}{x.jumlah !== '1' && ` x${angkaBiasa(x.jumlah)}`}</span><span className="tabular-nums">{rupiah(nilaiAwal(x) + tambahanBaris(x))}</span></p>) : <p className="pt-1.5 text-sekunder">Nggak ada</p>}</div>)}{hemat > 0 && <p className="flex justify-between gap-3 sm:col-span-2"><b>Diskon</b><span className="tabular-nums">-{rupiah(hemat)}</span></p>}{Number(k.biaya_lain) > 0 && <p className="flex justify-between gap-3 sm:col-span-2"><b>Biaya tambahan</b><span className="tabular-nums">{rupiah(Number(k.biaya_lain))}</span></p>}</li>}
        {!cepat && <Langkah n={3} judul="Kata pelanggan" buka={urutan === 2} beres={urutan > 2} ringkas={k.rincian.persetujuan ? `Setuju lewat ${k.rincian.persetujuan[0]!.toLowerCase() + k.rincian.persetujuan.slice(1)}` : 'Setuju'}>
          <div className="pb-4 empty:hidden"><StatusHarga k={k} /></div><p className="pb-4 text-lg">Kabarin {k.pelanggan} dulu: biayanya <b className="tabular-nums">{rupiah(Number(k.total))}</b>.</p>
          {kerja.bisaAtur && <><p className="pb-2 font-bold">Setuju lewat apa?</p><div className="flex flex-wrap gap-2">{['Chat WA', 'Telepon', 'Datang langsung'].map((c) => <Button key={c} disabled={nunggu || kerja.sibuk === k.id} onClick={async () => { if (aktif('persetujuan') && !await kerja.catat(k, { rincian: { persetujuan: c } })) return; await kerja.majukan(k, 'Disetujui', `${k.pelanggan} setuju`); }}>{c}</Button>)}</div>
            <div className="flex flex-wrap gap-2 pt-3"><Button variant="secondary" onClick={() => kerja.aturBuka({ id: k.id, mode: 'ubah' })}>Ubah biayanya</Button><Button variant="ghost" className="bg-white" onClick={() => kerja.aturBuka({ id: k.id, mode: 'batal' })}>Nggak jadi</Button></div></>}
        </Langkah>}
        <Langkah n={cepat ? 2 : 4} judul="Dikerjain" buka={urutan === 3 || urutan === 4 || urutan === 5} beres={urutan > 5} ringkas="Udah dites">
          <div className="flex flex-wrap items-center gap-3">{urutan === 3 ? <><p className="flex-1 basis-56">Suku cadangnya keluar dari stok begitu mulai.</p>{kerja.bisaGerak && <Button size="lg" onClick={() => kerja.majukan(k, 'Perbaiki', 'Suku cadangnya udah keluar dari stok')}>Mulai kerjain</Button>}</> : urutan === 4 ? <><p className="flex-1 basis-56">Kalau ada biaya tambahan, ubah biayanya dulu dan tanya lagi pelanggannya.</p>{kerja.bisaGerak && !cepat && <Button size="lg" onClick={() => kerja.majukan(k, 'Uji', 'Tinggal dites')}>Selesai, tinggal tes</Button>}</> : <><p className="flex-1 basis-56">Coba dulu, keluhannya masih ada nggak?</p><Lencana nada="tunggu">Lagi dites</Lencana></>}</div>
        </Langkah>
        <Langkah n={cepat ? 3 : 5} judul="Serahin" buka={urutan === 5 || (cepat && urutan === 4)} beres={urutan > 5} ringkas="Udah diserahin">
          {kerja.bisaGerak && <Formulir<Kerjaan> tombol={sisa ? `Terima ${rupiah(sisa)} dan serahin` : 'Serahin'} onBeres={(h) => { kerja.taruh(h); if (sisa && kerja.bisaTerimaUang) kerja.aturBuka({ id: k.id, mode: 'bayar', lalu: 'Serahkan' }); else void kerja.majukan(h, 'Serahkan', `${tanda(k)} udah diserahin`); }} kirim={(d) => layanan.catatKerjaan(cabang, k.id, { rincian: { garansi: d('garansi') } })}>
            {() => aktif('garansi') ? <GaransiSampai awal={k.rincian.garansi} /> : <p>Pastikan yang ambil orangnya bener.</p>}
          </Formulir>}
        </Langkah>
      </ol>
    </article>
  );
}
const Langkah = ({ n, judul, buka, beres, ringkas, children }: { n: number; judul: string; buka: boolean; beres: boolean; ringkas: string; children: ReactNode }) => (
  <li className={cn('rounded-3xl p-5 transition-colors', buka ? 'bg-abu' : 'shadow-[inset_0_0_0_2px_var(--abu)]')}><h3 className="flex flex-wrap items-center gap-x-3 text-lg font-extrabold"><span className={cn('grid size-9 shrink-0 place-items-center rounded-full', beres ? 'bg-hijau text-white' : buka ? 'bg-terang' : 'bg-abu text-sekunder')}>{beres ? <CheckIcon className="size-5" aria-label="Beres" /> : n}</span><span className={cn('whitespace-nowrap', !buka && !beres && 'text-sekunder')}>{judul}</span>{beres && <span className="ml-auto text-right text-base font-bold tabular-nums">{ringkas}</span>}</h3>{buka && <div className="pt-4">{children}</div>}</li>
);
function Biaya({ k, barang, kerja }: { k: Kerjaan; barang: Barang[]; kerja: Kerja }) {
  const { bisnis } = useRuang();
  const ada = barang.filter((b) => !b.arsip);
  const mulanya = dariNota(k.barang, ada);
  const jasa = (x: Pilih) => ada.find((b) => b.id === x.barang_id)?.jenis === 'jasa';
  const [suku, aturSuku] = useState(() => mulanya.filter((x) => !jasa(x)));
  const [ongkos, aturOngkos] = useState(() => mulanya.filter(jasa));
  const [diskon, aturDiskon] = useState<Potongan | null>(() => (k.diskon ? { ...k.diskon, nilai: k.diskon.nilai.replace('.', ',') } : null));
  /* Harga yang udah disebut waktu terima barang ikut kebawa, jadi nggak balik ke nol. */
  const [lain, aturLain] = useState(() => (Number(k.biaya_lain) ? k.biaya_lain! : !k.barang.length && hargaKerja(k) ? String(hargaKerja(k)) : ''));
  const orang = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const semua = [...suku, ...ongkos];
  const h = useHitungPilih(semua, ada, diskon, orang.data?.isi.find((p) => p.nama === k.pelanggan)?.kelompok);
  const total = h.total + Number(lain || 0);
  const tagih = useTagihan('servis', total, k);
  const cepat = tanpaTahap(k, 'Ajukan biaya');
  return (
    <Formulir<Kerjaan> tombol={k.asal_id && !total ? 'Gratis, lanjut kerjain' : cepat ? (total ? `Setuju ${rupiah(tagih.tagihan)}, mulai kerjain` : 'Isi dulu harganya') : `Ajukan ${rupiah(tagih.tagihan)}`} onBeres={(x) => { kerja.taruh(x); if (cepat) void kerja.majukan(x, 'Perbaiki', 'Suku cadangnya udah keluar dari stok'); else if (x.asal_id && Number(x.total) === 0) void kerja.majukan(x, 'Disetujui', 'Garansi, jadi nggak ditagih'); else void kerja.majukan(x, 'Ajukan biaya', x.izin_harga?.status === 'menunggu' ? 'Harganya nunggu disetujui dulu' : 'Tinggal nunggu kata pelanggan'); }} kirim={(d) => layanan.ubahKerjaan(kerja.cabang, k.id, { judul: k.judul, pelanggan: k.pelanggan ?? '', total: semua.length ? (Number(lain) ? String(total) : '') : lain || '0', ...tagih.kirim, diskon: rapikanPotongan(diskon), alasan: d('alasan'), petugas: k.petugas, mulai: k.mulai, tenggat: k.tenggat, rincian: k.rincian, barang: kirimPilih(semua, ada) })}>
      {(salah) => <>{cepat && <p className="rounded-2xl bg-krem px-5 py-4">Bilang dulu harganya ke pelanggan. Kalau setuju, langsung kerjain.</p>}{k.asal_id && <p className="rounded-2xl bg-krem px-5 py-4">Kalau ada suku cadang yang diganti, tetap dicatat biar stoknya pas. Kasih diskon 100% kalau gratis.</p>}<PilihBanyak pindai label="Suku cadang" barang={ada.filter((b) => b.jenis !== 'jasa')} nilai={suku} onUbah={aturSuku} salah={salah.barang} baris={h.baris.slice(0, suku.length)} /><PilihBanyak label="Ongkos kerja" barang={ada.filter((b) => b.jenis === 'jasa')} nilai={ongkos} onUbah={aturOngkos} baris={h.baris.slice(suku.length)} /><RincianBiaya hitung={h} diskon={diskon} onDiskon={aturDiskon} lain={lain} onLain={aturLain} salah={salah} /><BiayaKerja t={tagih} salah={salah.ongkir} /></>}
    </Formulir>
  );
}
/** Cukup pilih lamanya, tanggal habisnya terhitung sendiri. */
function GaransiSampai({ awal = '' }: { awal?: string }) {
  const [sampai, atur] = useState(awal);
  return <div><Isian label="Garansi sampai" opsional name="garansi" type="date" value={sampai} onChange={(e) => atur(e.target.value)} /><div className="flex flex-wrap gap-2 pt-2">{LAMA_GARANSI.map((h) => <Button key={h} type="button" size="sm" variant="ghost" aria-pressed={sampai === habisGaransi(h)} className="bg-white aria-pressed:bg-hijau aria-pressed:text-white" onClick={() => atur(habisGaransi(h))}>{h} hari</Button>)}</div></div>;
}
