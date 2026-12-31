'use client';
import { useState } from 'react';
import { FileTextIcon, ArrowLeftIcon, CheckIcon, ClockIcon, EyeIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { BARIS_ISIAN, Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang, berpaket, cariAlur, jelasPaket, kolomAlur, kolomPapan, tertahan, tetangga } from '@bantu/data/alur';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { hitungNota, nilaiAwal, persenPotongan, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa, keRibu, ringkasBaris } from '@bantu/data/hitung';
import { biasanyaTerpakai, isiTerkunci, tulisSisa } from '@bantu/data/sebagian';
import { cariKhas, khas, type KolomKhas } from '@bantu/data/khas';
import { JATAH, jatahKelas } from '@bantu/data/kelas';
import { alurModul, cariModul } from '@bantu/data/peta';
import { AREA_MEJA } from '@bantu/data/meja';
import type { KirimKerjaan, Kerjaan, Modul, Potongan } from '@bantu/data/tipe';
import { angkaSaja, Bilah, Cari, dariKolom, desimal, Formulir, kapan, keKolom, PilihCara, TerimaBayaran, TombolYakin, type CaraUang } from '@/komponen/alat';
import { DokumenKerjaan } from '@/komponen/dokumen';
import { KirimNota } from '@/komponen/kirim-nota';
import { LabelKerja } from '@/komponen/label-kerja';
import { TombolFitur } from '@/komponen/tombol-fitur';
import { layanan } from '@/komponen/layanan';
import { BiayaKerja, hargaKerja, useTagihan } from '@/komponen/biaya';
import { dariNota, kirimPilih, PilihBanyak, RincianBiaya, useHitungPilih, type Pilih } from '@/komponen/pilih-banyak';
import { Ambil, useAmbil, useKabar, useRuang } from '@/komponen/ruang';
import { CaraIni, useCara } from '@/komponen/pilih-alur';
import { BAHAN_KOSONG, BahanTitipanKerja, IsianBahan, kirimBahan } from '@/komponen/bahan-titipan';
import { rapikanPotongan } from '@/komponen/potongan';
import { temaPola } from '@/komponen/tema';

const BAYAR = { belum: ['penting', 'Belum bayar'], sebagian: ['tunggu', 'Baru sebagian'], lunas: ['aman', 'Lunas'] } as const;
/** Kata-kata di formulir, supaya bengkel tidak ditanya seperti laundry. */
const KATA: Record<string, { barang: string; judul: string; bebas?: boolean; tenggat?: string }> = {
  pekerjaan: { barang: 'Mau dikerjain apa aja?', judul: 'Catatan barangnya', bebas: true, tenggat: 'Selesai kapan?' },
  jadwal: { barang: 'Layanan yang dipilih', judul: 'Catatan', bebas: true },
  servis: { barang: 'Suku cadang dan ongkosnya', judul: 'Barang dan keluhannya', tenggat: 'Janji selesai' },
  sewa: { barang: 'Yang disewa', judul: 'Catatan', bebas: true, tenggat: 'Balik kapan?' },
  pesanan: { barang: 'Yang dipesan', judul: 'Catatan', bebas: true, tenggat: 'Harus sampai kapan?' },
  produksi: { barang: 'Yang mau dibikin', judul: 'Catatan', bebas: true, tenggat: 'Target selesai' },
  proyek: { barang: 'Layanan yang dipakai', judul: 'Nama proyeknya', tenggat: 'Target selesai' },
};
const NAMA: Record<string, string> = { jadwal: 'Jadwal', produksi: 'Produksi', sewa: 'Sewa', servis: 'Servis', proyek: 'Proyek' };
const DURASI = [15, 30, 45, 60, 90, 120, 180, 240];
const namaDurasi = (m: number) => (m < 60 ? `${m} menit` : `${angkaBiasa(String(m / 60))} jam`);
/** Kolom yang baru masuk akal setelah kerjaannya jalan. */
const NANTI = new Set(['persetujuan', 'garansi', 'cek_kondisi', 'hasil_rusak', 'kirim_sebagian', 'referensi', 'kode_digital']);
const TANPA_ANTAR = new Set(['jadwal', 'servis', 'proyek', 'produksi']);

/** `lalu` adalah tahap yang langsung dituju begitu bayarannya lunas. */
export type Buka = { id: string; mode: 'lihat' | 'bayar' | 'ubah' | 'batal' | 'dokumen'; lalu?: string; /** Uang muka aja udah cukup buat lanjut. */ muka?: boolean };
/** Papan tahap untuk dapur, laundry, bengkel, sewa, proyek, dan pola lain. Tahapnya dari peta usaha. */
export function Papan({ modul, tahapSaja }: { modul: string; tahapSaja?: string[] }) {
  const { cabang, bisnis, hak, boleh } = useRuang();
  const alur = alurModul(bisnis.pola, modul)!;
  const dari = useAmbil(`${modul}|${cabang}`, () => layanan.kerjaan(cabang, modul));
  useKabar(modul, dari.ulang);
  const [cari, aturCari] = useState('');
  const [dipilih, aturTahap] = useState<string | null>(null);
  const [tambah, aturTambah] = useState(false);
  const [baru, aturBaru] = useState<string | null>(null);
  const [buka, aturBuka] = useState<Buka | null>(null);
  const bolehTambah = boleh(modul) && hak(modul) !== 'sendiri' && modul !== 'dapur';
  const dibuka = dari.data?.isi.find((k) => k.id === buka?.id) ?? null;
  async function pindah(k: Kerjaan, ke: string) {
    /* Yang ditaruh kerjaan yang dibawa, bukan yang lama di layar: habis dibayar, sisanya sudah berubah. */
    const taruh = (t: string) => dari.ubah((d) => ({ ...d, isi: d.isi.map((x) => (x.id === k.id ? { ...k, tahap: t } : x)) }));
    aturBaru(k.id); taruh(ke);
    const h = await layanan.ubahTahap(cabang, k.id, ke);
    if (h.ok) { dari.ubah((d) => ({ ...d, isi: d.isi.map((x) => (x.id === k.id ? h.data : x)) })); kabari(`${k.pelanggan ?? k.nomor} pindah ke ${ke}`); return; }
    taruh(k.tahap); ingatkan(h.galat.pesan);
    /* Langsung dibukakan tempat membereskannya. */
    if (['belum_lunas', 'belum_muka'].includes(h.galat.kode) && boleh('kas')) aturBuka({ id: k.id, mode: 'bayar', lalu: ke, muka: h.galat.kode === 'belum_muka' });
    if (h.galat.kode === 'belum_harga' && bolehTambah) aturBuka({ id: k.id, mode: 'ubah' });
    if (h.galat.kode === 'bahan_belum') aturBuka({ id: k.id, mode: 'lihat' });
    if (h.galat.kode === 'belum_disetujui' && bolehTambah) aturBuka({ id: k.id, mode: 'ubah' });
  }
  const beres = (pesan: string, k?: Kerjaan) => {
    const b = buka;
    aturBuka(null); kabari(pesan);
    if (k && b?.mode === 'bayar' && b.lalu && !tertahan(bisnis.pola, k, b.lalu) && (b.muka || k.status_bayar === 'lunas')) void pindah(k, b.lalu); else dari.ulang();
  };
  return (
    <>
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" />{bolehTambah && !tahapSaja && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Tambah</Button>}</Bilah>
      <Ambil dari={dari}>{(d) => {
        if (!d.isi.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul="Belum ada kerjaan" tindakan={bolehTambah && <Button onClick={() => aturTambah(true)}>Tambah yang pertama</Button>}>{modul === 'dapur' ? 'Pesanan dari kasir bakal langsung muncul di sini.' : `Yang kamu catat bakal jalan dari ${alur[0]} sampai ${alur.at(-1)}.`}</Keadaan>;
        const kolom = tahapSaja ?? kolomPapan(bisnis, cabang, modul, alur, d.isi);
        const kata = cari.trim().toLowerCase();
        const cocok = d.isi.filter((k) => `${k.judul} ${k.pelanggan} ${k.nomor}`.toLowerCase().includes(kata));
        const per = (t: string) => cocok.filter((k) => k.tahap === t && !k.dibatalkan);
        /* Di ponsel cuma satu tahap yang tampil, jadi mulai dari yang ada isinya. */
        const tahap = dipilih ?? kolom.find((t) => per(t).length) ?? kolom[0]!;
        const batal = tahapSaja ? [] : cocok.filter((k) => k.dibatalkan);
        return (
          <>
            <div role="group" aria-label="Tahap" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 xl:hidden">{kolom.map((t) => <button key={t} type="button" aria-pressed={t === tahap} onClick={() => aturTahap(t)} className="flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white pr-2.5 pl-5 font-bold transition-[background-color,color,scale] duration-150 ease-pegas active:scale-95 aria-pressed:bg-hijau aria-pressed:text-white">{t}<span key={per(t).length} className="grid h-7 min-w-7 animate-lompat place-items-center rounded-full bg-mint px-1.5 text-base text-teks">{per(t).length}</span></button>)}</div>
            <div className="xl:flex xl:snap-x xl:gap-4 xl:overflow-x-auto xl:overflow-y-hidden xl:pb-4">
              {kolom.map((t, i) => {
                const n = alur.indexOf(t);
                return (
                  <section key={t} aria-label={t} className={cn('xl:block xl:min-w-[268px] xl:flex-1 xl:snap-start', kolom.length < 3 && 'xl:max-w-[420px]', t !== tahap && 'hidden')}>
                    <h2 className="hidden items-center justify-between px-2 pb-3 text-lg font-extrabold xl:flex">{t}<span key={per(t).length} className="grid h-8 min-w-8 animate-lompat place-items-center rounded-full bg-white px-2 text-base">{per(t).length}</span></h2>
                    <ul className="grid gap-3 sm:max-xl:grid-cols-2">
                      {per(t).map((k, j) => <Kartu key={k.id} k={k} urutan={k.id === baru ? 0 : i + j} lompat={k.id === baru} lanjut={boleh(modul) ? tetangga(bisnis.pola, k).lanjut : undefined} mundur={boleh(modul) ? tetangga(bisnis.pola, k).mundur : undefined} selesai={n === alur.length - 1} onPindah={(ke) => pindah(k, ke)} onBuka={() => aturBuka({ id: k.id, mode: 'lihat' })} />)}
                    </ul>
                    {!per(t).length && <p className="rounded-3xl border-2 border-dashed border-garis px-5 py-8 text-center text-sekunder">{kata ? 'Nggak ada yang cocok' : 'Kosong'}</p>}
                  </section>
                );
              })}
            </div>
            {batal.length > 0 && <details className="mt-6"><summary className="flex min-h-12 cursor-pointer items-center px-4 text-lg font-extrabold">Yang dibatalin ({batal.length})</summary><Daftar>{batal.map((k, n) => <Baris key={k.id} n={n} judul={k.judul} ket={`${k.nomor}, ${k.dibatalkan!.alasan}, ${k.dibatalkan!.oleh}`} kanan={<Lencana nada="penting">Batal</Lencana>} onTekan={() => aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></details>}
          </>
        );
      }}</Ambil>
      <Panel buka={tambah} onBuka={aturTambah} judul={`${NAMA[modul] ?? 'Pesanan'} baru`} ket={`Langsung masuk ke ${alur[0]}.`}>
        <FormKerjaan modul={modul} tombol="Simpan" kirim={(k) => layanan.tambahKerjaan(cabang, modul, k)} onBeres={(k) => { aturTambah(false); aturBaru(k.id); aturTahap(k.tahap); dari.ulang(); kabari(`${k.nomor} udah kecatat`); }} />
      </Panel>
      <Panel buka={!!dibuka} onBuka={() => aturBuka(null)} judul={dibuka?.judul ?? ''} ket={dibuka ? `${dibuka.nomor}, ${dibuka.dibatalkan ? 'dibatalkan' : dibuka.tahap}` : undefined}>
        {dibuka && buka && <Rincian k={dibuka} mode={buka.mode} muka={buka.muka} bisaAtur={boleh(modul) && hak(modul) !== 'sendiri'} selesai={dibuka.tahap === alur.at(-1)} onMode={(mode) => aturBuka({ id: dibuka.id, mode })} onBeres={beres} />}
      </Panel>
    </>
  );
}

function Kartu({ k, urutan, lompat, lanjut, mundur, selesai, onPindah, onBuka }: { k: Kerjaan; urutan: number; lompat: boolean; lanjut?: string; mundur?: string; selesai: boolean; onPindah: (ke: string) => void; onBuka: () => void }) {
  const lewat = !selesai && !!k.tenggat && +new Date(k.tenggat) < Date.now();
  const [nada, teks] = BAYAR[k.status_bayar];
  const total = Number(k.total);
  const waktu = k.modul === 'jadwal' ? k.mulai : k.tenggat;
  return (
    <li style={urut(urutan)} className={cn('relative flex flex-col rounded-[1.75rem] bg-white p-5', lompat ? 'animate-lompat' : 'animate-naik')}>
      <p className="flex justify-between gap-3 text-base text-sekunder"><span>{k.nomor}</span>{k.petugas && <span>{k.petugas}</span>}</p>
      {k.alur && <Cara k={k} />}
      <h3 className="pt-1 text-lg leading-snug font-extrabold tracking-[-0.02em]"><button type="button" onClick={onBuka} className="text-left after:absolute after:inset-0 after:rounded-[1.75rem]">{k.judul}</button></h3>
      <p>{k.pelanggan}</p>
      <div className="flex flex-wrap items-center gap-2 pt-3.5">
        {total > 0 ? <><b className="mr-1 text-lg tabular-nums">{rupiah(total)}</b><Lencana nada={nada}>{teks}</Lencana></> : k.modul !== 'produksi' && <Lencana>Biaya belum ada</Lencana>}
        {k.izin_harga?.status === 'menunggu' && <Lencana nada="tunggu">Harganya nunggu disetujui</Lencana>}
        {waktu && !selesai && <Lencana nada={lewat ? 'penting' : 'biasa'}><ClockIcon aria-hidden />{lewat ? 'Lewat, ' : ''}{kapan(waktu)}</Lencana>}
      </div>
      {k.status_bayar === 'sebagian' && <p className="pt-2 text-base text-sekunder">Sisa {rupiah(total - Number(k.dibayar))}</p>}
      {(lanjut || mundur) && <div className="relative z-1 mt-auto flex gap-2 pt-4">
        {mundur && <Button variant="ghost" size="icon" className="size-12 bg-abu" aria-label={`Balikin ${k.judul} ke ${mundur}`} onClick={() => onPindah(mundur)}><ArrowLeftIcon /></Button>}
        {lanjut && <Button variant="secondary" className="h-auto flex-1 px-3 py-2 leading-tight whitespace-normal" onClick={() => onPindah(lanjut)}>Lanjut: {lanjut}</Button>}
      </div>}
    </li>
  );
}

/** Nama caranya, cuma ditulis kalau cabang ini pakai lebih dari satu. */
export function Cara({ k }: { k: Kerjaan }) {
  const { bisnis, cabang } = useRuang();
  const a = cariAlur(k.alur);
  const lain = alurCabang(bisnis, cabang).filter((x) => x.papan === k.modul);
  return a && (lain.length > 1 || !lain.includes(a)) ? <p className="text-base font-bold">{a.singkat}{k.rincian.kirim && a.ambil ? ', diantar' : a.ambil ? ', diambil' : ''}</p> : null;
}

/** Bahan yang udah kemasak nggak bisa balik ke rak, jadi ditanya dulu sebelum stoknya dibalikin. */
export function BahanBatal({ k, nilai, onUbah }: { k: Kerjaan; nilai: boolean; onUbah: (n: boolean) => void }) {
  const { aktif } = useRuang();
  if (!k.stok_keluar || !k.barang.length || !aktif('stok')) return null;
  return <><Pilihan nama="bahan" label={k.modul === 'servis' || k.modul === 'pesanan' ? 'Barangnya gimana?' : 'Bahannya gimana?'} opsi={[{ nilai: 'utuh', teks: 'Masih utuh' }, { nilai: 'pakai', teks: 'Udah kepakai' }]} nilai={nilai ? 'pakai' : 'utuh'} onUbah={(n) => onUbah(n === 'pakai')} className="grid-cols-2" /><p className="text-base text-sekunder">{nilai ? 'Stoknya nggak balik, dan modalnya dihitung rugi di laporan.' : 'Stoknya balik lagi ke rak.'}</p></>;
}
export const samarkan = (n: string) => `${'•'.repeat(Math.max(n.length - 4, 0))}${n.slice(-4)}`;
export function Rincian({ k, mode, muka, bisaAtur, selesai, onMode, onBeres }: { k: Kerjaan; mode: Buka['mode']; muka?: boolean; bisaAtur: boolean; selesai: boolean; onMode: (m: Buka['mode']) => void; onBeres: (pesan: string, k?: Kerjaan) => void }) {
  const { cabang, boleh, bisnis } = useRuang();
  const [buka, aturBuka] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [biaya, aturBiaya] = useState('');
  const [terpakai, aturTerpakai] = useState(() => biasanyaTerpakai(k));
  const sisa = Number(k.total) - Number(k.dibayar);
  const dibayar = Number(k.dibayar);
  if (mode === 'bayar') return <TerimaBayaran sisa={sisa} muka={muka} kirim={(j, c) => layanan.bayarKerjaan(cabang, k.id, j, c)} onBeres={(h) => onBeres(h.status_bayar === 'lunas' ? 'Lunas!' : 'Bayarannya kecatat', h)} />;
  if (mode === 'ubah') return <FormKerjaan modul={k.modul} awal={k} tombol="Simpan" kirim={(i) => layanan.ubahKerjaan(cabang, k.id, i)} onBeres={(h) => onBeres(`${k.nomor} udah diubah`, h)} />;
  if (mode === 'dokumen') return <DokumenKerjaan k={k} onBalik={() => onMode('lihat')} />;
  const kembali = dibayar - Number(biaya || 0);
  if (mode === 'batal') return (
    <Formulir tombol="Batalin" kirim={(d) => layanan.batalkanKerjaan(cabang, k.id, { alasan: d('alasan'), uang_kembali: kembali !== 0 && boleh('kas') ? cara : null, terpakai, ...(biaya && { biaya }) })} onBeres={() => onBeres(`${k.nomor} dibatalin`)}>
      {(salah) => <>
        <Isian label="Kenapa dibatalin?" name="alasan" maxLength={200} autoComplete="off" salah={salah.alasan} />
        <BahanBatal k={k} nilai={terpakai} onUbah={aturTerpakai} />
        {boleh('kas') && ['servis', 'pekerjaan', 'proyek', 'jadwal'].includes(k.modul) && <Isian label="Biaya yang tetap ditagih" opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={biaya ? rupiah(Number(biaya)) : ''} onChange={(e) => aturBiaya(angkaSaja(e.target.value).slice(0, 11).replace(/^0+/, ''))} bantu="Misalnya biaya periksa, atau uang muka yang hangus." salah={salah.biaya} />}
        {boleh('kas') && kembali < 0 && <PilihCara label={`Terima ${rupiah(-kembali)} pakai apa?`} nilai={cara} onUbah={aturCara} />}
        {dibayar > 0 && kembali >= 0 && (boleh('kas') ? kembali > 0 && <PilihCara label={`Balikin ${rupiah(kembali)} pakai apa?`} nilai={cara} onUbah={aturCara} /> : <p className="rounded-2xl bg-krem px-5 py-4">Udah dibayar {rupiah(dibayar)}. Uangnya dibalikin sama yang pegang kas.</p>)}
      </>}
    </Formulir>
  );
  const isi: [string, React.ReactNode][] = [
    ['Pelanggan', k.pelanggan], ['Caranya', cariAlur(k.alur)?.nama], ['Mulai', k.mulai && kapan(k.mulai)], ['Selesai', k.tenggat && kapan(k.tenggat)], ['Petugas', k.petugas],
    ...Object.entries(k.rincian).map(([m, n]): [string, React.ReactNode] => {
      const j = cariModul(m)?.isian ?? { label: m === AREA_MEJA ? 'Area' : cariKhas(bisnis.subkategori, m)?.label ?? m, jenis: cariKhas(bisnis.subkategori, m)?.jenis ?? 'teks' };
      return [j.label, j.jenis === 'uang' ? rupiah(Number(n)) : j.jenis === 'nomor' ? <span className="inline-flex items-center gap-2">{buka ? n : samarkan(n)}{!buka && <Button type="button" variant="ghost" size="icon" aria-label="Lihat nomornya" onClick={() => aturBuka(true)}><EyeIcon /></Button>}</span> : j.jenis === 'tanggal' ? n.split('-').reverse().join('/') : n];
    }),
    ['Dibikin', k.modul === 'produksi' && k.jejak?.['Masukkan stok jadi'] && kapan(k.jejak['Masukkan stok jadi'])],
    ['Dibatalin', k.dibatalkan && `${k.dibatalkan.alasan}, ${k.dibatalkan.oleh}`],
  ];
  return (
    <>
      <dl>{isi.filter(([, n]) => n).map(([l, n]) => <div key={l} className="flex min-h-12 items-center justify-between gap-6 border-b-2 border-abu py-2 last:border-0"><dt className="text-sekunder">{l}</dt><dd className="min-w-0 text-right font-bold">{n}</dd></div>)}</dl>
      {k.barang.length > 0 && <ul className="grid gap-3 rounded-3xl bg-abu px-5 py-4">{k.barang.map((b, n) => <li key={n} className="flex justify-between gap-4"><span><b>{b.nama}</b><span className="block text-base text-sekunder">{angkaBiasa(b.jumlah)} {b.satuan}{b.ditagih && `, dihitung ${angkaBiasa(b.ditagih)}`}{b.catatan && `, ${b.catatan}`}</span></span>{k.modul !== 'produksi' && <span className="tabular-nums">{rupiah(nilaiAwal(b) + tambahanBaris(b))}</span>}</li>)}{k.modul !== 'produksi' && <PotonganNota k={k} />}</ul>}
      {!!k.bahan_keluar?.length && <section><h3 className="pb-1 font-bold">Bahan yang kepakai</h3><ul>{k.bahan_keluar.map((b) => <li key={b.nama} className="flex justify-between gap-4 border-b-2 border-abu py-2.5 last:border-0"><span>{b.nama}</span><b className="tabular-nums">{angkaBiasa(b.jumlah)} {b.satuan}</b></li>)}</ul></section>}
      {([['Udah balik', k.kembali], ['Udah diambil', k.diambil]] as const).map(([judul, gerak]) => !!gerak?.length && <section key={judul}><h3 className="pb-1 font-bold">{judul}</h3><ul>{gerak.map((g, n) => <li key={n} className="border-b-2 border-abu py-2.5 last:border-0"><b>{tulisSisa(k, g.jumlah.map(keRibu))}</b>{'hilang' in g && g.hilang ? ', nggak balik' : 'rawat' in g && g.rawat ? ', dirawat dulu' : ''}<span className="block text-base text-sekunder">{kapan(g.waktu)}, {g.oleh}</span></li>)}</ul></section>)}
      {(k.kelas_id || berpaket(k)) && !!k.hadir?.length && <section><h3 className="pb-2 font-bold">{k.kelas_id ? `Hadir ${k.hadir.length} dari ${jatahKelas(k)} pertemuan` : `Kepakai ${k.hadir.length} dari ${jatahKelas(k)} kali`}</h3><ul className="flex flex-wrap gap-2">{k.hadir.map((t) => <li key={t} className="rounded-xl bg-mint px-3 py-1.5 font-bold tabular-nums">{t.split('-').reverse().join('/')}</li>)}</ul></section>}
      <BahanTitipanKerja k={k} bisaHitung={bisaAtur && !selesai && !k.dibatalkan} onBeres={onBeres} />
      <StatusHarga k={k} />
      {Number(k.total) > 0 && <p className="rounded-3xl bg-mint px-6 py-4">{sisa > 0 && !k.dibatalkan ? 'Sisa tagihan' : 'Total'}<b className="block text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(sisa > 0 && !k.dibatalkan ? sisa : Number(k.total))}</b>{dibayar > 0 && sisa > 0 && <span>Udah dibayar {rupiah(dibayar)} dari {rupiah(Number(k.total))}</span>}</p>}
      {k.alur === 'P2' && !k.dibatalkan && !k.stok_keluar && <BikinBarang k={k} onBeres={onBeres} />}
      {!k.dibatalkan && <div className="grid gap-2">
        {sisa > 0 && boleh('kas') && k.izin_harga?.status !== 'menunggu' && <Button size="lg" onClick={() => onMode('bayar')}>Terima bayaran</Button>}
        {k.modul !== 'produksi' && k.modul !== 'dapur' && <KirimNota jenis="kerjaan" nota={k} teks="Kirim status ke pelanggan" />}
        {k.modul === 'pekerjaan' && <LabelKerja k={k} />}
        {k.modul !== 'produksi' && k.modul !== 'dapur' && <TombolFitur kunci="dokumen" lebar teks="Bikin dokumen" ikon={<FileTextIcon />} onBuka={() => onMode('dokumen')} />}
        {bisaAtur && k.modul !== 'dapur' && !k.bulanan_id && <Button variant="secondary" onClick={() => onMode('ubah')}>Ubah</Button>}
        {bisaAtur && (!selesai || !!k.bulanan_id) && <Button variant="secondary" onClick={() => onMode('batal')}>Batalin</Button>}
        {bisaAtur && !dibayar && !k.stok_keluar && k.modul !== 'dapur' && <TombolYakin teks="Hapus, salah catat" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKerjaan(cabang, k.id); if (h.ok) onBeres(`${k.nomor} dihapus`); else aturGalat(h.galat.pesan); }} />}
      </div>}
      <p role="alert" className="font-bold text-bahaya empty:hidden">{galat}</p>
    </>
  );
}

/** Isi pesanan khusus masuk ke rencana produksi. Server yang nandain, jadi nggak kebikin dua kali. */
function BikinBarang({ k, onBeres }: { k: Kerjaan; onBeres: (pesan: string, k?: Kerjaan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  if (!boleh('produksi')) return null;
  const tahan = tertahan(bisnis.pola, k, 'Dikemas');
  const belum = k.barang.some((b, n) => b.barang_id && !k.rencana?.includes(n));
  async function masukkan() {
    aturSibuk(true);
    const h = await layanan.rencanakan(cabang, k.id);
    aturSibuk(false);
    if (h.ok) onBeres('Udah masuk rencana produksi', h.data); else ingatkan(h.galat.pesan);
  }
  if (!belum) return k.rencana?.length ? <p className="flex items-center gap-2.5 rounded-3xl bg-mint px-6 py-4 font-bold"><CheckIcon className="size-5" aria-hidden />Udah masuk rencana produksi</p> : null;
  return tahan ? <p className="rounded-3xl bg-krem px-6 py-4">{tahan.pesan}</p> : <Button size="lg" variant="secondary" disabled={sibuk} onClick={masukkan}>{sibuk ? 'Lagi dimasukin' : 'Bikin barangnya'}</Button>;
}

const SEWA_LEBIH = 'Sewa hari berikutnya';
/** Diskon dan biaya tambahan di bawah daftar barang, supaya jumlahnya pas dengan totalnya. */
export function PotonganNota({ k }: { k: Kerjaan }) {
  const hemat = k.barang.reduce((a, b) => a + Math.max(nilaiAwal(b) - Number(b.total), 0), 0);
  const isi = [[hemat, 'Diskon', `-${rupiah(hemat)}`], [Number(k.biaya_lain ?? 0), k.modul === 'sewa' ? SEWA_LEBIH : 'Biaya tambahan', rupiah(Number(k.biaya_lain ?? 0))], ...barisTambahan(k.tambahan).map(([l, n]) => [Math.abs(n), l, rupiah(n)] as const)] as const;
  return isi.map(([n, l, t]) => n > 0 && <li key={l} className="flex justify-between gap-4 border-t-2 border-dashed border-garis pt-3"><b>{l}</b><span className="tabular-nums">{t}</span></li>);
}
export const StatusHarga = ({ k }: { k: Kerjaan }) => {
  const s = k.izin_harga;
  return s ? <p className={cn('rounded-2xl px-5 py-4', s.status === 'disetujui' ? 'bg-mint' : 'bg-krem')}>{s.status === 'menunggu' ? `Harganya nunggu disetujui, jadi belum bisa dibayar. Alasannya: ${s.alasan}` : s.status === 'disetujui' ? `Harganya disetujui ${s.penyetuju}` : `Diskonnya ditolak ${s.penyetuju}, jadi balik ke harga toko.`}</p> : null;
};

/** `mula` mengisi kolom dari tempat yang ditekan, misalnya jam kosong di kalender. */
export function FormKerjaan({ modul, awal, mula, tombol, kirim, onBeres }: { modul: string; awal?: Kerjaan; mula?: { /** Cara yang langsung kepilih. */ alur?: string; mulai?: string; tenggat?: string; petugas?: string | null; barang?: Pilih[]; rincian?: Record<string, string>; pelanggan?: string | null; judul?: string; asal_id?: string }; tombol: string; kirim: (k: KirimKerjaan) => ReturnType<typeof layanan.tambahKerjaan>; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, modul: aktif, aktif: nyala, boleh, hak } = useRuang();
  const kata = KATA[modul]!;
  const pilihan = useCara(modul, mula?.alur);
  const baru = !awal && !mula?.asal_id;
  const alur = awal ? cariAlur(awal.alur) : pilihan.cara;
  const wajib = (m: string) => !!alur?.wajib?.[m];
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  /* Nota lama baru bisa dibuka setelah katalognya datang, karena satuannya dicocokkan lagi. */
  const [diubah, aturPilih] = useState<Pilih[] | null>(null);
  const nilaiBarang = awal ? awal.barang.reduce((a, b) => a + Number(b.total), 0) : 0;
  const [diskon, aturDiskon] = useState<Potongan | null>(() => (awal?.diskon ? { ...awal.diskon, nilai: awal.diskon.nilai.replace('.', ',') } : awal?.barang.length && hargaKerja(awal) < nilaiBarang ? { jenis: 'rupiah', nilai: String(nilaiBarang - hargaKerja(awal)) } : null));
  const [lain, aturLain] = useState(() => (awal?.barang.length ? angkaSaja(awal.biaya_lain ?? String(Math.max(hargaKerja(awal) - nilaiBarang, 0))).replace(/^0+/, '') : ''));
  const [punya, aturPunya] = useState(awal?.pelanggan ?? mula?.pelanggan ?? '');
  const [termin, aturTermin] = useState(() => awal?.termin?.map((x) => ({ ...x })) ?? []);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [muka, aturMuka] = useState('');
  const [jatah, aturJatah] = useState(awal?.rincian[JATAH] ?? '');
  const [bahan, aturBahan] = useState([BAHAN_KOSONG]);
  const titipan = !awal && !!alur?.titipan;
  const barang = (katalog.data?.isi ?? []).filter((b) => !b.arsip && (modul === 'produksi' ? b.jenis === 'barang' || b.jenis === 'paket' : modul === 'servis' || b.jenis !== 'bahan'));
  const isi = diubah ?? (awal ? dariNota(awal.barang, barang) : mula?.barang ?? []);
  /* Yang dijual per jam, lamanya ikut jumlah jamnya. Jadi tidak ada yang bayar 1 jam tapi pakai 2 jam. */
  const pilihBarang = (n: Pilih[]) => {
    aturPilih(n);
    const jamnya = modul === 'jadwal' ? n.reduce((a, x) => a + (barang.find((b) => b.id === x.barang_id)?.satuan.find((s) => s.id === x.satuan_id)?.nama.toLowerCase() === 'jam' ? keRibu(desimal(x.jumlah) || '0') : 0), 0) : 0;
    if (jamnya > 0 && jamnya <= 24000) aturLamanya(Math.round(jamnya * 0.06));
  };
  const kunciBarang = !!awal && isiTerkunci(awal);
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === punya.trim().toLowerCase())?.kelompok;
  const [mulaiJadwal, aturMulaiJadwal] = useState(keKolom(awal?.mulai ?? mula?.mulai));
  const [lamanya, aturLamanya] = useState(() => (awal?.mulai && awal.tenggat ? Math.round((+new Date(awal.tenggat) - +new Date(awal.mulai)) / 60000) : 30));
  const jam = dariKolom(mulaiJadwal);
  const hitung = useHitungPilih(isi, barang, diskon, kelompok, modul === 'jadwal' && !awal?.kelas_id && !alur?.paket ? { mulai: jam, tenggat: jam && new Date(+new Date(jam) + lamanya * 60000).toISOString() } : undefined);
  /* Barang yang sudah keluar memakai harga di notanya, bukan harga katalog yang mungkin sudah berubah. */
  const beku = awal && kunciBarang ? hitungNota(awal.barang, rapikanPotongan(diskon)) : null;
  const rincian = beku && !('salah' in beku) ? { baris: beku.baris, awal: beku.baris.reduce((a, b) => a + nilaiAwal(b), 0), total: beku.total, persen: persenPotongan(beku.baris), salah: null } : hitung;
  const pakaiRincian = modul !== 'produksi' && (kunciBarang ? !!awal?.barang.length : isi.some((x) => x.barang_id));
  const kolom = aktif.map((m) => cariModul(m.kunci)!).filter((m) => m.isian?.di.includes('papan') && !(m.kunci === 'termin' && modul === 'proyek') && m.kunci !== 'kirim_sebagian' && (awal || !NANTI.has(m.kunci)) && !(m.kunci === 'kirim' && TANPA_ANTAR.has(modul)) && kolomAlur(bisnis, cabang, alur, m.kunci) && !(m.kunci === 'antrean' && alur));
  const kolomKhas = khas(bisnis.subkategori).isian.filter((m) => m.kunci !== JATAH || !!awal?.kelas_id).concat(alur?.isian ?? []);
  const pakaiTermin = modul === 'proyek' && nyala('termin');
  const uangMuka = !awal && modul !== 'produksi' && boleh('kas') && (bisnis.pola !== 'work' || nyala('uang_muka') || !!alur?.lunas);
  const kapanMulai = alur?.kapan?.kolom === 'mulai' && modul !== 'jadwal' && modul !== 'sewa' ? alur.kapan.label : null;
  const kapanSelesai = alur?.kapan?.kolom === 'tenggat' ? alur.kapan.label : null;
  const judulAwal = awal && kata.bebas && awal.judul === ringkasBaris(awal.barang) ? '' : awal?.judul;
  const totalAwal = awal && !awal.barang.length && hargaKerja(awal) ? String(hargaKerja(awal)) : '';
  const [ketik, aturKetik] = useState(totalAwal);
  const tagih = useTagihan(modul, pakaiRincian ? rincian.total + Number(lain || 0) : Number(ketik || 0), awal);
  if (awal?.barang.length && katalog.data === null && !katalog.galat) return <p role="status" className="py-8 text-center text-sekunder">Lagi diambil</p>;
  return (
    <Formulir tombol={tombol} onBeres={onBeres} kirim={(d) => {
      const mulai = dariKolom(d('mulai'));
      return kirim({
        ...(baru && pilihan.opsi.length > 1 && { alur: alur!.kunci }),
        judul: d('judul'), pelanggan: d('pelanggan'), total: pakaiRincian ? (Number(lain) ? String(rincian.total + Number(lain)) : '') : angkaSaja(d('total')) || '0', ...(pakaiRincian && { diskon: rapikanPotongan(diskon), alasan: d('alasan') }), dibayar: angkaSaja(d('dibayar')) || '0', cara_bayar: cara, barang: kirimPilih(isi, barang), petugas: d('petugas') || null, mulai,
        tenggat: modul === 'jadwal' ? mulai && new Date(+new Date(mulai) + lamanya * 60000).toISOString() : dariKolom(d('tenggat')),
        rincian: { ...Object.fromEntries(kolom.map((m) => { const n = d(`rincian.${m.kunci}`); return [m.kunci, m.isian!.jenis === 'uang' ? angkaSaja(n) : m.isian!.jenis === 'angka' ? desimal(n) : n]; })), ...bacaKhas(kolomKhas, d) },
        ...(pakaiTermin && { termin }), ...(mula?.asal_id && { asal_id: mula.asal_id }), ...(titipan && { bahan: kirimBahan(bahan) }), ...tagih.kirim,
      });
    }}>
      {(salah) => <>
        {baru && !(mula?.alur && alur?.paket) && <CaraIni {...pilihan} />}
        {modul !== 'produksi' && <><Isian label="Punya siapa?" name="pelanggan" maxLength={80} autoComplete="off" list="kenal" value={punya} onChange={(e) => aturPunya(e.target.value)} salah={salah.pelanggan} /><datalist id="kenal">{kenal.data?.isi.map((p) => <option key={p.id} value={p.nama} />)}</datalist>{kelompok && <p className="rounded-2xl bg-mint px-5 py-4">Pakai harga {bisnis.kelompok_harga?.find((x) => x.id === kelompok)?.nama}, kecuali ada harga yang lebih murah.</p>}</>}
        {!kata.bebas && <Isian label={kata.judul} name="judul" maxLength={120} defaultValue={awal?.judul ?? mula?.judul} salah={salah.judul} />}
        {titipan && <IsianBahan nilai={bahan} onUbah={aturBahan} salah={salah.bahan} />}
        {kunciBarang ? <p className="rounded-2xl bg-krem px-5 py-4">{awal?.stok_keluar ? 'Barangnya udah keluar dari stok' : modul === 'sewa' ? 'Barangnya lagi di luar' : 'Barangnya udah ada yang diserahin'}, jadi daftarnya nggak bisa diubah lagi.</p>
          : hak('katalog') && <PilihBanyak pindai label={kata.barang} barang={barang} nilai={isi} onUbah={pilihBarang} salah={salah.barang} baris={modul === 'produksi' ? undefined : hitung.baris} />}
        {(modul === 'jadwal' || modul === 'sewa') && !awal?.kelas_id && <Isian label={modul === 'sewa' ? 'Diambil kapan?' : alur?.paket ? awal?.hadir?.length ? 'Janji berikutnya' : 'Janji pertama' : 'Kapan?'} opsional={!!alur?.paket} bantu={alur?.paket ? 'Boleh diisi nanti waktu orangnya udah pasti mau datang.' : undefined} name="mulai" type="datetime-local" value={mulaiJadwal} onChange={(e) => aturMulaiJadwal(e.target.value)} salah={salah.mulai} />}
        {kapanMulai && <Isian label={kapanMulai} name="mulai" type="datetime-local" defaultValue={keKolom(awal?.mulai ?? mula?.mulai)} salah={salah.mulai} />}
        {modul === 'jadwal' && !awal?.kelas_id && (!alur?.paket || mulaiJadwal) && <IsianPilih label="Berapa lama?" name="durasi" value={lamanya} onChange={(e) => aturLamanya(Number(e.target.value))}>{[...new Set([...DURASI, lamanya])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{namaDurasi(m)}</option>)}</IsianPilih>}
        {kata.tenggat && bisnis.pola !== 'digital' && (modul !== 'pekerjaan' || nyala('tenggat')) && <Isian label={kapanSelesai ?? kata.tenggat} opsional={modul !== 'sewa' && !kapanSelesai} name="tenggat" type="datetime-local" defaultValue={keKolom(awal?.tenggat ?? mula?.tenggat)} salah={salah.tenggat} />}
        {!!orang.data?.length && !awal?.kelas_id && (modul !== 'jadwal' || nyala('petugas')) && bisnis.pola !== 'digital' && <IsianPilih label={alur?.sopir ? 'Sopirnya siapa?' : 'Siapa yang kerjain?'} opsional={!wajib('petugas')} name="petugas" defaultValue={awal?.petugas ?? mula?.petugas ?? ''} salah={salah.petugas}><option value="">Belum ditentuin</option>{orang.data.map((n) => <option key={n}>{n}</option>)}</IsianPilih>}
        {kolom.map((m) => <KolomFitur key={m.kunci} wajib={wajib(m.kunci)} m={m} awal={awal?.rincian[m.kunci] ?? mula?.rincian?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} />)}
        {kolomKhas.map((m) => <IsianKhas key={m.kunci} wajib={wajib(m.kunci)} m={m} awal={awal?.rincian[m.kunci] ?? mula?.rincian?.[m.kunci]} salah={salah[`rincian.${m.kunci}`]} onUbah={m.kunci === JATAH ? aturJatah : undefined} />)}
        {kata.bebas && <Isian label={kata.judul} opsional name="judul" maxLength={120} defaultValue={judulAwal} salah={salah.judul} />}
        {modul !== 'produksi' && (pakaiRincian ? <RincianBiaya hitung={rincian} diskon={diskon} onDiskon={aturDiskon} lain={lain} onLain={aturLain} salah={salah} {...(modul === 'sewa' && { namaLain: SEWA_LEBIH, bantuLain: 'Harga barang di atas buat satu hari. Hari berikutnya ditulis di sini.' })} /> : <Isian label="Biayanya" name="total" inputMode="numeric" defaultValue={totalAwal} onChange={(e) => aturKetik(angkaSaja(e.target.value))} placeholder="Rp0" bantu={alur?.paket ? jelasPaket(0, jatah, rupiah) : 'Belum tahu? Kosongin aja dulu.'} salah={salah.total} />)}
        {modul !== 'produksi' && <BiayaKerja t={tagih} salah={salah.ongkir} />}
        {alur?.paket && pakaiRincian && <p role="status" className="rounded-2xl bg-krem px-5 py-4">{jelasPaket(rincian.total + Number(lain || 0), jatah, rupiah)}</p>}
        {pakaiTermin && <AturTermin nilai={termin} onUbah={aturTermin} salah={salah.termin} />}
        {uangMuka && <><Isian label="Dibayar sekarang" bantu={alur?.muka ? 'Uang mukanya jadi tanda jadi. Belum bayar juga nggak apa-apa, nanti kami ingetin.' : alur?.lunas && baru ? `Di cara ini ${alur.bayar.toLowerCase()}.` : undefined} opsional name="dibayar" inputMode="numeric" placeholder="Rp0" value={muka ? rupiah(Number(muka)) : ''} onChange={(e) => aturMuka(angkaSaja(e.target.value).slice(0, 11))} salah={salah.dibayar} />{muka && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
      </>}
    </Formulir>
  );
}
/** Pembagian bayaran proyek. Jumlah semuanya harus pas dengan biayanya, dan itu dicek saat disimpan. */
function AturTermin({ nilai, onUbah, salah }: { nilai: { nama: string; jumlah: string }[]; onUbah: (n: { nama: string; jumlah: string }[]) => void; salah?: string }) {
  const ubah = (i: number, isi: Partial<{ nama: string; jumlah: string }>) => onUbah(nilai.map((x, n) => (n === i ? { ...x, ...isi } : x)));
  const kelas = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
  return (
    <fieldset className="min-w-0"><legend className="pb-2 font-bold">Bayarnya dibagi berapa kali?</legend>
      <ul className="grid gap-2">{nilai.map((x, i) => <li key={i} className={BARIS_ISIAN}><input aria-label={`Nama tahap bayar ${i + 1}`} placeholder="Uang muka" maxLength={60} value={x.nama} onChange={(e) => ubah(i, { nama: e.target.value })} className={kelas} /><input aria-label={`Jumlah tahap bayar ${i + 1}`} placeholder="Rp0" inputMode="numeric" value={x.jumlah ? rupiah(Number(x.jumlah)) : ''} onChange={(e) => ubah(i, { jumlah: angkaSaja(e.target.value).slice(0, 11) })} className={kelas} /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus tahap bayar ${i + 1}`} onClick={() => onUbah(nilai.filter((_, n) => n !== i))}><Trash2Icon /></Button></li>)}</ul>
      <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => onUbah([...nilai, { nama: nilai.length ? 'Pelunasan' : 'Uang muka', jumlah: '' }])}><PlusIcon />Tambah tahap bayar</Button>
      <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p>
    </fieldset>
  );
}
/** Kolom khas satu jenis usaha, misalnya nomor polisi di bengkel. */
export const IsianKhas = ({ m, awal, salah, wajib, onUbah }: { m: KolomKhas; awal?: string; salah?: string; wajib?: boolean; onUbah?: (n: string) => void }) => m.pilihan
  ? <IsianPilih label={m.label} opsional={!wajib} name={`rincian.${m.kunci}`} defaultValue={awal ?? ''} salah={salah}><option value="">Belum dipilih</option>{m.pilihan.map((p) => <option key={p}>{p}</option>)}</IsianPilih>
  : <Isian label={m.label} opsional={!wajib} name={`rincian.${m.kunci}`} type={m.jenis === 'tanggal' ? 'date' : 'text'} inputMode={m.jenis === 'angka' ? 'decimal' : undefined} maxLength={160} autoComplete="off" placeholder={m.contoh} defaultValue={awal} salah={salah} onChange={onUbah && ((e) => onUbah(e.target.value))} />;
export const bacaKhas = (kolom: KolomKhas[], d: (n: string) => string) => Object.fromEntries(kolom.map((m) => [m.kunci, m.jenis === 'angka' ? desimal(d(`rincian.${m.kunci}`)) : d(`rincian.${m.kunci}`)]));

const PAPAN_KETIK = { teks: undefined, angka: 'decimal', uang: 'numeric', nomor: 'numeric', tanggal: undefined } as const;
/** Satu kolom dari fitur yang menyala, misalnya nomor meja atau uang jaminan. */
export function KolomFitur({ m, awal, salah, wajib }: { m: Modul; awal?: string; salah?: string; wajib?: boolean }) {
  const j = m.isian!;
  return <Isian label={j.label} opsional={!wajib} name={`rincian.${m.kunci}`} type={j.jenis === 'tanggal' ? 'date' : 'text'} inputMode={PAPAN_KETIK[j.jenis]} maxLength={160} autoComplete="off" placeholder={j.contoh} defaultValue={awal} salah={salah} />;
}
