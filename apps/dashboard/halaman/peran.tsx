'use client';
import { useState } from 'react';
import { LockIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { cn } from '@bantu/ui/lib/utils';
import { IZIN_KHUSUS, NAMA_HAK, peranAwal, PEMILIK, pilihanHak, rapikanHak } from '@bantu/data/peran';
import { cariModul } from '@bantu/data/peta';
import type { Hak, IzinKhusus, PeranUsaha } from '@bantu/data/tipe';
import { Formulir } from '@/komponen/alat';
import type { FiturPaket } from '@bantu/data/langganan';
import { PanelNaikPaket } from '@/komponen/beli-paket';
import { GalatUmum } from '@/komponen/galat-umum';
import { Ikon } from '@/komponen/ikon';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

type Terpakai = PeranUsaha & { dipakai: number };
const KOSONG: Terpakai = { id: '', nama: '', keterangan: '', bawaan: false, hak: { ringkasan: 'sendiri' }, khusus: [], dipakai: 0 };

export function DaftarPeran() {
  const { bisnis, modul, kunciPaket, muatUlang } = useRuang();
  const kunci = kunciPaket('peran_sendiri');
  const [naik, aturNaik] = useState<FiturPaket | null>(null);
  const dari = useAmbil(`peran|${bisnis.id}`, () => layanan.daftarPeran(bisnis.id));
  const [dibuka, buka] = useState<Terpakai | null>(null);
  const [tampil, aturTampil] = useState(false);
  const atur = (p: Terpakai) => { buka(p); aturTampil(true); };
  const beres = (pesan: string) => { aturTampil(false); dari.ulang(); kabari(pesan); };
  return (
    <Ambil dari={dari}>{({ isi }) => (
      <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 px-2"><p className="max-w-[46ch] text-sekunder">Kamu yang nentuin tiap peran bisa buka apa. Pilih satu buat diatur, atau bikin sendiri.</p><Button variant={kunci ? 'secondary' : 'default'} onClick={() => (kunci ? aturNaik(kunci) : atur(KOSONG))}>{kunci ? <LockIcon /> : <PlusIcon />}Bikin peran</Button></div>
        <PanelNaikPaket fitur={naik} onTutup={() => aturNaik(null)} onBeres={async () => { await muatUlang(); atur(KOSONG); }} />
        <Daftar>{isi.map((p, n) => {
          const menu = modul.filter((m) => cariModul(m.kunci)!.halaman && p.hak[m.kunci]).length;
          return <Baris key={p.id} n={n} onTekan={p.id === PEMILIK ? undefined : () => atur(p)} depan={<span aria-hidden className={cn('grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold', p.bawaan ? 'bg-mint' : 'bg-krem')}>{p.nama.slice(0, 1)}</span>} judul={p.nama} ket={p.id === PEMILIK ? 'Bisa semuanya, nggak bisa dikurangi.' : p.keterangan || `Bisa buka ${menu} menu`} kanan={p.id === PEMILIK ? <Lencana>Tetap</Lencana> : <><b>{menu} menu</b><span className="text-base text-sekunder">{p.dipakai ? `${p.dipakai} orang` : 'Belum dipakai'}</span></>} />;
        })}</Daftar>
        <Panel buka={tampil} onBuka={aturTampil} judul={dibuka?.id ? `Atur ${dibuka.nama}` : 'Bikin peran'}>{dibuka && <AturPeran key={dibuka.id} awal={dibuka} semua={isi} onBeres={beres} />}</Panel>
      </>
    )}</Ambil>
  );
}

function AturPeran({ awal, semua, onBeres }: { awal: Terpakai; semua: Terpakai[]; onBeres: (pesan: string) => void }) {
  const { bisnis, modul } = useRuang();
  const [hak, aturHak] = useState<Record<string, Hak>>(awal.hak);
  const [khusus, aturKhusus] = useState<IzinKhusus[]>(awal.khusus);
  const [batas, aturBatas] = useState(String(awal.batas_diskon ?? 0));
  const [yakin, aturYakin] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const isi = modul.map((m) => cariModul(m.kunci)!).filter((m) => m.halaman && m.kunci !== 'ringkasan' && m.kunci !== 'fitur');
  const ubah = (kunci: string, h: string) => aturHak((lama) => { const { [kunci]: _, ...sisa } = lama; return rapikanHak(h ? { ...sisa, [kunci]: h as Hak } : sisa); });
  const pakai = (p: PeranUsaha) => { aturHak(p.hak); aturKhusus(p.khusus); aturBatas(String(p.batas_diskon ?? 0)); };
  async function hapus() {
    const h = await layanan.hapusPeran(bisnis.id, awal.id);
    if (h.ok) onBeres(`Peran ${awal.nama} dipindah ke Sampah`); else { aturYakin(false); aturGalat(h.galat.pesan); }
  }
  return (
    <>
      <Formulir tombol="Simpan" kirim={(d) => layanan.simpanPeran(bisnis.id, awal.id || null, { nama: d('nama'), keterangan: d('keterangan'), hak, khusus, batas_diskon: Number(batas || 0) })} onBeres={(p) => onBeres(`Akses ${p.nama} udah disimpan`)}>
        {(salah) => <>
          <Isian label="Nama peran" name="nama" defaultValue={awal.nama} maxLength={40} autoComplete="off" placeholder="Misalnya: Kasir senior" salah={salah.nama} />
          <Isian label="Tugasnya" opsional name="keterangan" defaultValue={awal.keterangan} maxLength={120} autoComplete="off" />
          {!awal.id && <IsianPilih label="Contek dari peran lain" defaultValue="" onChange={(e) => { const p = semua.find((x) => x.id === e.target.value); pakai(p ?? KOSONG); }}><option value="">Mulai dari kosong</option>{semua.filter((p) => p.id !== PEMILIK).map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih>}
          <fieldset>
            <legend className="pb-2.5 text-xl font-extrabold tracking-[-0.03em]">Uang dan harga</legend>
            <ul className="rounded-3xl bg-abu px-5 py-2">{IZIN_KHUSUS.map((k) => {
              const mati = k.kunci === 'unduh' && !hak.laporan;
              return <li key={k.kunci} className="border-b-2 border-white last:border-0"><label className="flex min-h-[76px] cursor-pointer items-center justify-between gap-4 py-3"><span className="leading-snug"><b className="block">{k.nama}</b><span className="text-base text-sekunder">{mati ? 'Buka dulu menu Laporan di bawah.' : k.ket}</span></span><Switch disabled={mati} checked={!mati && khusus.includes(k.kunci)} onCheckedChange={(ya) => aturKhusus((l) => (ya ? [...l, k.kunci] : l.filter((x) => x !== k.kunci)))} /></label></li>;
            })}</ul>
            <Isian className="pt-4" label="Diskon paling besar" name="batas_diskon" inputMode="numeric" autoComplete="off" value={batas} onFocus={(e) => e.target.select()} onChange={(e) => aturBatas(e.target.value.replace(/\D/g, '').slice(0, 3))} bantu={`${Number(batas) ? `Boleh kasih diskon sampai ${batas}%.` : 'Nggak boleh kasih diskon sendiri.'} Lebih dari itu, atau di bawah modal, harus disetujui dulu.`} salah={salah.batas_diskon} />
          </fieldset>
          <fieldset>
            <legend className="pb-1 text-xl font-extrabold tracking-[-0.03em]">Menu yang bisa dibuka</legend>
            <p className="pb-2 text-base text-sekunder">Beranda selalu kebuka. Buka Kasir atau Stok berarti daftar barang ikut kelihatan.</p>
            <ul>{isi.map((m) => (
              <li key={m.kunci} className="flex min-h-[68px] items-center gap-3 border-b-2 border-abu py-2 last:border-0">
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl transition-colors duration-200', hak[m.kunci] ? 'bg-mint' : 'bg-abu text-sekunder')}><Ikon modul={m.kunci} className="size-5" /></span>
                <b className="min-w-0 flex-1 leading-snug">{m.nama}</b>
                <select aria-label={`Akses ${m.nama}`} value={hak[m.kunci] ?? ''} onChange={(e) => ubah(m.kunci, e.target.value)} className={cn('h-12 w-[10.75rem] shrink-0 rounded-xl pr-1 pl-3 text-base font-bold transition-colors duration-200', hak[m.kunci] ? 'bg-mint' : 'bg-abu text-sekunder')}>
                  <option value="">Nggak bisa</option>{pilihanHak(m.kunci).map((h) => <option key={h} value={h}>{NAMA_HAK[h]}</option>)}
                </select>
              </li>
            ))}</ul>
          </fieldset>
          {awal.dipakai > 0 && <p className="rounded-2xl bg-krem px-5 py-4">Perubahannya langsung berlaku buat {awal.dipakai} orang.</p>}
        </>}
      </Formulir>
      <GalatUmum pesan={galat} />
      {awal.bawaan && <Button variant="secondary" onClick={() => { pakai(peranAwal().find((p) => p.id === awal.id)!); kabari('Akses awal dipasang. Simpan kalau udah cocok.'); }}>Balikin ke akses awal</Button>}
      {awal.id && !awal.bawaan && <Button variant="secondary" onClick={() => (yakin ? hapus() : aturYakin(true))}>{yakin ? 'Yakin? Tekan lagi buat hapus' : 'Hapus peran ini'}</Button>}
    </>
  );
}
