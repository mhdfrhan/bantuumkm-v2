'use client';
import { useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { Angka, rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { PEMILIK } from '@bantu/data/peran';
import { idBaru } from '@bantu/data/hitung';
import type { Cabang, Perangkat } from '@bantu/data/tipe';
import { AturPrinter } from '@/komponen/atur-printer';
import { Bilah, Formulir, TombolYakin } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { LayarSampah, TombolSampah } from '@/komponen/sampah';
import { temaPola } from '@/komponen/tema';

const ALAS = ['bg-mint', 'bg-krem', 'bg-biru', 'bg-peach'];
export default function DaftarCabang() {
  const { bisnis, peran, cabangId, aturCabang, muatUlang } = useRuang();
  const [tambah, aturTambah] = useState(false);
  const [ubah, aturUbah] = useState<Cabang | null>(null);
  const [alat, aturAlat] = useState<Cabang | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [sampah, bukaSampah] = useState(false);
  const pemilik = peran === PEMILIK;
  const beres = async (pesan: string) => { aturTambah(false); aturUbah(null); await muatUlang(); kabari(pesan); };
  if (sampah) return (
    <LayarSampah balik="Balik ke cabang" onTutup={() => bukaSampah(false)} jenis={['cabang']} kosong="Cabang yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." onBalik={() => void muatUlang()} />
  );
  return (
    <>
      {pemilik && <Bilah><Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Tambah cabang</Button><TombolSampah onBuka={() => bukaSampah(true)} /></Bilah>}
      <ul className="grid gap-4 md:grid-cols-2">{bisnis.cabang.map((c, n) => <KartuCabang key={c.id} c={c} n={n} onUbah={pemilik ? () => { aturGalat(null); aturUbah(c); } : undefined} onAlat={pemilik ? () => aturAlat(c) : undefined} />)}</ul>
      <Panel buka={tambah} onBuka={aturTambah} tengah judul="Cabang baru">
        <Formulir tombol="Tambah cabang" kirim={(d) => layanan.tambahCabang(bisnis.id, { nama: d('nama'), salin: d('salin') || null })} onBeres={(c) => beres(`${c.nama} udah ditambah`)}>
          {(salah) => <>
            <Isian label="Nama cabangnya" name="nama" maxLength={60} autoComplete="off" placeholder="Misalnya: Pasar Baru" salah={salah.nama} />
            <IsianPilih label="Isi awalnya" name="salin" defaultValue={bisnis.cabang[0]!.id} bantu="Yang disalin cuma daftar jualan dan harganya. Stoknya mulai dari nol.">{bisnis.cabang.map((c) => <option key={c.id} value={c.id}>Salin dari {c.nama}</option>)}<option value="">Mulai kosong</option></IsianPilih>
          </>}
        </Formulir>
      </Panel>
      <Panel buka={!!ubah} onBuka={() => aturUbah(null)} tengah judul={ubah?.nama ?? ''}>
        {ubah && <>
          <Formulir tombol="Simpan" kirim={(d) => layanan.ubahCabang(bisnis.id, ubah.id, d('nama'))} onBeres={(c) => beres(`Namanya jadi ${c.nama}`)}>{(salah) => <Isian label="Nama cabangnya" name="nama" maxLength={60} autoComplete="off" defaultValue={ubah.nama} salah={salah.nama} />}</Formulir>
          {bisnis.cabang.length > 1 && <div className="rounded-3xl bg-abu p-5"><b className="block">{ubah.istirahat ? 'Cabangnya lagi istirahat' : 'Lagi nggak dipakai?'}</b><p className="pt-1 pb-4 text-base text-sekunder">{ubah.istirahat ? 'Catatannya masih ada. Buka lagi kalau mau dipakai nyatet.' : 'Istirahatin aja. Catatannya tetap ada, dan nggak ngabisin jatah paketmu.'}</p><Button variant="putih" onClick={async () => { const h = await layanan.istirahatkanCabang(bisnis.id, ubah.id, !ubah.istirahat); if (!h.ok) { aturGalat(h.galat.pesan); return; } if (cabangId === ubah.id) aturCabang(null); await beres(ubah.istirahat ? `${ubah.nama} buka lagi` : `${ubah.nama} diistirahatin`); }}>{ubah.istirahat ? 'Buka lagi' : 'Istirahatin'}</Button></div>}
          {bisnis.cabang.length > 1 && <TombolYakin teks="Hapus cabang" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusCabang(bisnis.id, ubah.id); if (!h.ok) { aturGalat(h.galat.pesan); return; } if (cabangId === ubah.id) aturCabang(null); await beres(`${ubah.nama} dipindah ke Sampah`); }} />}
          <GalatUmum pesan={galat} />
        </>}
      </Panel>
      <Panel buka={!!alat} onBuka={() => aturAlat(null)} judul={alat ? `Jam dan perangkat ${alat.nama}` : ''}>{alat && <FormAlat c={alat} onBeres={(c) => { aturAlat(null); void beres(`${c.nama} udah disimpan`); }} />}</Panel>
    </>
  );
}
const ZONA = [['Asia/Jakarta', 'WIB'], ['Asia/Makassar', 'WITA'], ['Asia/Jayapura', 'WIT']] as const;
function FormAlat({ c, onBeres }: { c: Cabang; onBeres: (c: Cabang) => void }) {
  const { bisnis } = useRuang();
  const [buka, aturBuka] = useState(!!c.jam);
  const [alat, aturAlat] = useState<Perangkat[]>(c.perangkat ?? []);
  const [printer, aturPrinter] = useState(false);
  const ubah = (n: number, isi: Partial<Perangkat>) => aturAlat(alat.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.aturCabang(bisnis.id, c.id, { zona_waktu: d('zona_waktu'), jam: buka ? { buka: d('jam'), tutup: d('tutup') } : null, perangkat: alat })} onBeres={onBeres}>
      {(salah) => <>
        <IsianPilih label="Zona waktunya" name="zona_waktu" defaultValue={c.zona_waktu} salah={salah.zona_waktu}>{ZONA.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</IsianPilih>
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Punya jam buka tetap</b><span className="text-base text-sekunder">Kalau dimatiin, dianggap buka terus.</span></span><Switch checked={buka} onCheckedChange={aturBuka} /></label>
        {buka && <div className="grid grid-cols-2 gap-3"><Isian label="Buka" name="jam" type="time" defaultValue={c.jam?.buka ?? '08:00'} salah={salah.jam} /><Isian label="Tutup" name="tutup" type="time" defaultValue={c.jam?.tutup ?? '21:00'} /></div>}
        <fieldset className="min-w-0"><legend className="pb-2 font-bold">Perangkat kasir</legend><p className="pb-3 text-base text-sekunder">Lebar kertasnya dipakai waktu nyetak nota dari dashboard.</p>
          <ul className="grid gap-2">{alat.map((p, n) => <li key={p.id} className="grid grid-cols-[1fr_3rem] gap-2 rounded-3xl bg-abu p-3"><input aria-label={`Nama perangkat ${n + 1}`} placeholder="Tablet kasir" maxLength={40} value={p.nama} onChange={(e) => ubah(n, { nama: e.target.value })} className="h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau" /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus perangkat ${n + 1}`} onClick={() => aturAlat(alat.filter((_, i) => i !== n))}><Trash2Icon /></Button><select aria-label={`Printer perangkat ${n + 1}`} value={p.printer ?? ''} onChange={(e) => ubah(n, { printer: (e.target.value || null) as Perangkat['printer'] })} className="col-span-2 h-12 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau"><option value="">Tanpa printer</option><option value="58">Printer kertas 58 mm</option><option value="80">Printer kertas 80 mm</option></select></li>)}</ul>
          <Button type="button" variant="ghost" size="sm" className="mt-2 mr-2 bg-abu" onClick={() => aturPrinter(true)}>Sambungin printer di komputer ini</Button><AturPrinter buka={printer} onBuka={aturPrinter} /><Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => aturAlat([...alat, { id: idBaru(), nama: '', printer: null, dicatat: new Date().toISOString() }])}><PlusIcon />Tambah perangkat</Button><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.perangkat}</p></fieldset>
      </>}
    </Formulir>
  );
}
function KartuCabang({ c, n, onUbah, onAlat }: { c: Cabang; n: number; onUbah?: () => void; onAlat?: () => void }) {
  const { bisnis } = useRuang();
  const { data, galat } = useAmbil(`cabang|${c.id}`, () => layanan.ringkasan(bisnis.id, c.id, 'minggu'));
  const masuk = data?.angka.find((a) => a.kunci === 'masuk');
  return (
    <li style={urut(n)} className={cn('relative min-h-56 animate-naik overflow-hidden last:odd:md:col-span-2 rounded-[2rem] p-7', ALAS[n % 4])}>
      <Gambar nama={temaPola(bisnis.pola, bisnis.subkategori).gambar} kecil className="absolute -right-3 -bottom-4 w-[38%] max-w-44 animate-lompat" style={urut(n + 2)} />
      <h2 className="text-3xl font-extrabold tracking-[-0.04em]">{c.nama}</h2>
      {c.istirahat && <p className="pt-1 font-bold">Lagi istirahat</p>}
      <div className="relative z-1 mt-3 flex flex-wrap gap-2">
      {onUbah && <Button variant="putih" size="sm" aria-label={`Ubah ${c.nama}`} onClick={onUbah}>Ubah</Button>}
      {onAlat && <Button variant="putih" size="sm" aria-label={`Jam dan perangkat ${c.nama}`} onClick={onAlat}>Jam dan perangkat</Button>}
      </div>
      {(c.jam || !!c.perangkat?.length) && <p className="pt-3 text-base">{[c.jam && `Buka ${c.jam.buka.replace(':', '.')} sampai ${c.jam.tutup.replace(':', '.')}`, c.perangkat?.length && `${c.perangkat.length} perangkat`].filter(Boolean).join(', ')}</p>}
      {galat?.kode === 'belum_siap' ? null : galat ? <p className="max-w-[60%] pt-6">Uang masuknya cuma kelihatan buat yang tugas di sini.</p> : <><p className="pt-6">Masuk 7 hari ini</p><p className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{masuk ? <Angka nilai={Number(masuk.nilai)} format={rupiah} /> : 'Rp0'}</p></>}
    </li>
  );
}
