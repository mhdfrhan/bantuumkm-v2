'use client';
import { useState } from 'react';
import { CheckIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { hariIni } from '@bantu/data/batch';
import { JATAH, jatahKelas, pesertaKelas, sesiBerikut } from '@bantu/data/kelas';
import type { Kelas, Kerjaan } from '@bantu/data/tipe';
import { sehari, hariMinggu } from '@bantu/data/waktu';
import { angkaSaja, formatPanjang, Formulir, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { namaHari, PilihHari } from '@/komponen/hari';
import { layanan } from '@/komponen/layanan';
import { useHitungPilih } from '@/komponen/pilih-banyak';
import { BiayaKerja, useTagihan } from '@/komponen/biaya';
import { useAmbil, useRuang } from '@/komponen/ruang';
import { alurCabang } from '@bantu/data/alur';
import { sisaBayar, type Kerja } from './dasar';

const jam = (t: string) => t.replace(':', '.');
type Buka = { mode: 'absen' | 'daftar' | 'atur'; id: string | null };

/* Kelas: kursinya kelihatan, jadi langsung ketahuan masih bisa nerima murid atau nggak. */
export function DaftarKelas({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { bisnis, cabang, hak, muatUlang } = useRuang();
  const [buka, aturBuka] = useState<Buka | null>(null);
  const kelas = (bisnis.kelas ?? []).filter((k) => k.cabang_id === cabang);
  const x = kelas.find((k) => k.id === buka?.id);
  const bisaKelola = hak('jadwal') === 'kelola';
  const selesai = async (pesan: string) => { aturBuka(null); await muatUlang(); kabari(pesan); };
  const tambah = <Button className="min-h-[52px]" onClick={() => aturBuka({ mode: 'atur', id: null })}><PlusIcon />Bikin kelas</Button>;
  return (
    <>
      {!kelas.length ? <Keadaan gambar="label" judul="Belum ada kelas" tindakan={bisaKelola && tambah}>Tentuin hari, jam, dan jumlah kursinya. Muridnya tinggal didaftarin.</Keadaan> : <>
        {bisaKelola && <div className="mb-5 flex justify-end">{tambah}</div>}
        <ul className="grid gap-4 md:grid-cols-2 md:*:only:col-span-full 2xl:grid-cols-3">{kelas.map((k, n) => {
          const murid = pesertaKelas(isi, k.id);
          const kosong = k.kapasitas - murid.length;
          const berikut = sesiBerikut(k);
          const kini = berikut && sehari(berikut.mulai);
          return (
            <li key={k.id} className="flex animate-naik flex-col rounded-[2rem] bg-white p-6 sm:p-7" style={urut(n)}>
              <div className="flex items-start justify-between gap-3"><h2 className="text-2xl leading-tight font-extrabold tracking-[-0.035em]">{k.nama}</h2><Lencana nada={!kosong ? 'penting' : kosong <= 2 ? 'tunggu' : 'aman'}>{kosong ? `${kosong} kursi lagi` : 'Penuh'}</Lencana></div>
              <p className="pt-1">{namaHari(k.hari)}, {jam(k.mulai)} sampai {jam(k.selesai)}</p><p className="text-sekunder">{k.pengajar ? `Sama ${k.pengajar}` : 'Pengajarnya belum ditentuin'}</p>
              <div role="img" aria-label={`${murid.length} dari ${k.kapasitas} kursi terisi`} className="my-5 flex flex-wrap gap-1.5">{k.kapasitas <= 40 ? Array.from({ length: k.kapasitas }, (_, i) => <span key={i} style={urut(i / 3)} className={cn('size-7 animate-lompat rounded-t-xl rounded-b-md', i < murid.length ? 'bg-hijau' : 'bg-abu')} />) : <span className="h-7 w-full overflow-hidden rounded-xl bg-abu"><span className="block h-full origin-left animate-panjang bg-hijau" style={{ width: `${(murid.length / k.kapasitas) * 100}%` }} /></span>}</div>
              <p className="pb-5"><b>{murid.length} dari {k.kapasitas}</b> kursi terisi</p>
              <div className="mt-auto grid gap-2">{murid.length > 0 && kerja.bisaGerak && <Button size="lg" variant={kini ? 'default' : 'secondary'} onClick={() => aturBuka({ mode: 'absen', id: k.id })}>{kini ? 'Absen hari ini' : 'Murid dan absen'}</Button>}
                <div className="flex gap-2">{kerja.bisaAtur && <Button className="flex-auto" variant={murid.length ? 'ghost' : 'default'} disabled={!kosong} onClick={() => aturBuka({ mode: 'daftar', id: k.id })}>Daftarin murid</Button>}{bisaKelola && <Button className="flex-auto" variant="ghost" onClick={() => aturBuka({ mode: 'atur', id: k.id })}>Atur</Button>}</div></div>
            </li>);
        })}</ul></>}
      <Panel buka={buka?.mode === 'absen' && !!x} onBuka={() => aturBuka(null)} judul={x?.nama ?? ''} ket={x ? `${namaHari(x.hari)}, ${jam(x.mulai)}` : undefined}>{x && <Absen kelas={x} isi={isi} kerja={kerja} />}</Panel>
      <Panel buka={buka?.mode === 'daftar' && !!x} onBuka={() => aturBuka(null)} tengah judul="Murid baru" ket={x ? `Masuk ke ${x.nama}` : undefined}>{x && <Daftarkan kelas={x} onBeres={(k) => { aturBuka(null); kerja.taruh(k); void kerja.majukan(k, 'Konfirmasi', `${k.pelanggan} dapat kursi di ${x.nama}`); }} />}</Panel>
      <Panel buka={buka?.mode === 'atur'} onBuka={() => aturBuka(null)} judul={x ? `Atur ${x.nama}` : 'Kelas baru'}>{buka?.mode === 'atur' && <AturKelas key={x?.id} awal={x} onBeres={(k) => { void selesai(`${k.nama} udah disimpan`); kerja.dari.ulang(); }} onHapus={() => void selesai('Kelasnya dihapus')} />}</Panel>
    </>
  );
}
/** Satu ketukan satu pertemuan. Kalau salah tekan, tekan lagi buat batalin. */
function Absen({ kelas, isi, kerja }: { kelas: Kelas; isi: Kerjaan[]; kerja: Kerja }) {
  const [tanggal, aturTanggal] = useState(hariIni());
  /* Yang pertemuan terakhirnya baru diabsen tetap kelihatan, supaya masih bisa dibatalkan. */
  const murid = isi.filter((k) => k.kelas_id === kelas.id && !k.dibatalkan && (k.tahap !== 'Selesai' || k.hadir?.includes(tanggal))).sort((a, b) => (a.pelanggan ?? '').localeCompare(b.pelanggan ?? ''));
  const datang = murid.filter((k) => k.hadir?.includes(tanggal)).length;
  const cocok = kelas.hari.includes(hariMinggu(tanggal));
  return (
    <div className="grid gap-4">
      <Isian label="Tanggal pertemuan" type="date" max={hariIni()} value={tanggal} onChange={(e) => aturTanggal(e.target.value || hariIni())} bantu={cocok ? undefined : `Kelas ini biasanya ${namaHari(kelas.hari)}.`} />
      <p className="rounded-3xl bg-mint px-6 py-4">Yang datang {formatPanjang(`${tanggal}T12:00:00`)}<b className="block text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{datang} dari {murid.length}</b></p>
      <ul className="grid gap-2">{murid.map((k) => {
        const ada = !!k.hadir?.includes(tanggal);
        const sisa = jatahKelas(k) - (k.hadir?.length ?? 0);
        return (
          <li key={k.id} className={cn('flex items-center gap-3 rounded-3xl p-3 pl-5 transition-colors', ada ? 'bg-mint' : 'bg-abu')}>
            <button type="button" onClick={() => kerja.aturBuka({ id: k.id, mode: 'lihat' })} className="min-w-0 flex-1 py-1 text-left"><b className="block leading-tight">{k.pelanggan}</b><span className={cn('text-base', sisa <= 1 ? 'font-bold' : 'text-sekunder')}>{sisa ? `Sisa ${sisa} pertemuan` : 'Paketnya habis'}{sisaBayar(k) > 0 && `, kurang ${rupiah(sisaBayar(k))}`}</span></button>
            <Button variant={ada ? 'default' : 'putih'} aria-pressed={ada} disabled={kerja.sibuk === k.id} onClick={() => kerja.jalankan(k, layanan.absen(kerja.cabang, k.id, tanggal, ada), ada ? `Absen ${k.pelanggan} dibatalin` : undefined, 'Selesai')}>{ada && <CheckIcon />}Hadir</Button>
          </li>);
      })}</ul>
    </div>
  );
}
function Daftarkan({ kelas, onBeres }: { kelas: Kelas; onBeres: (k: Kerjaan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const paket = (katalog.data?.isi ?? []).filter((b) => !b.arsip && b.jenis !== 'bahan');
  const [pilih, aturPilih] = useState('');
  const [nama, aturNama] = useState('');
  const [muka, aturMuka] = useState<string | null>(null);
  /* Kursinya dikunci setelah lunas, jadi uangnya langsung diisi penuh. Tetap bisa diganti. */
  const diawal = alurCabang(bisnis, cabang).some((a) => a.kelas && a.lunas);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const b = paket.find((x) => x.id === pilih);
  const kelompok = kenal.data?.isi.find((p) => p.nama.toLowerCase() === nama.trim().toLowerCase())?.kelompok;
  const { total } = useHitungPilih(b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1', total: '' }] : [], paket, null, kelompok);
  const tagih = useTagihan('jadwal', total, undefined, true);
  const uangnya = boleh('kas') && total > 0 ? muka ?? (diawal ? String(tagih.tagihan) : '') : '';
  /* Nama paket seperti "8 pertemuan" langsung mengisi jatahnya. */
  const tebak = /(\d+)\s*(x|kali|pertemuan|sesi)/i.exec(b?.nama ?? '')?.[1];
  return (
    <Formulir tombol="Daftarin" onBeres={onBeres} kirim={(d) => layanan.tambahKerjaan(cabang, 'jadwal', { judul: '', pelanggan: d('pelanggan'), total: '', dibayar: angkaSaja(uangnya) || '0', cara_bayar: cara, kelas_id: kelas.id, barang: b ? [{ barang_id: b.id, satuan_id: b.satuan[0]!.id, jumlah: '1' }] : [], rincian: { [JATAH]: d('jatah') } })}>
      {(salah) => <>
        <GalatUmum pesan={salah.kelas_id ?? null} />
        <Isian label="Nama muridnya" name="pelanggan" list="kenal-kelas" maxLength={80} autoComplete="off" value={nama} onChange={(e) => aturNama(e.target.value)} salah={salah.pelanggan} /><datalist id="kenal-kelas">{kenal.data?.isi.map((p) => <option key={p.id} value={p.nama} />)}</datalist>
        <IsianPilih label="Ambil paket apa?" value={pilih} onChange={(e) => aturPilih(e.target.value)} salah={salah.barang} bantu={katalog.data && !paket.length ? 'Isi dulu paketnya di menu Barang dan layanan.' : undefined}><option value="">Belum dipilih</option>{paket.map((x) => <option key={x.id} value={x.id}>{x.nama}, {rupiah(Number(x.satuan[0]!.harga))}</option>)}</IsianPilih>
        <Isian key={pilih} label="Berapa pertemuan?" name="jatah" inputMode="numeric" defaultValue={tebak ?? '8'} bantu="Berkurang satu tiap kali muridnya hadir." salah={salah[`rincian.${JATAH}`]} />
        {total > 0 && <p className="flex items-baseline justify-between rounded-3xl bg-mint px-6 py-4"><span>Biayanya</span><b className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(total)}</b></p>}
        <BiayaKerja t={tagih} />
        {boleh('kas') && total > 0 && <><Isian label="Dibayar sekarang" opsional inputMode="numeric" placeholder="Rp0" value={uangnya ? rupiah(Number(uangnya)) : ''} onChange={(e) => aturMuka(angkaSaja(e.target.value).slice(0, 11))} bantu={diawal ? 'Kursinya dikunci setelah lunas.' : 'Harus lunas sebelum pertemuan terakhir.'} salah={salah.dibayar} />{uangnya && <PilihCara nilai={cara} onUbah={aturCara} />}</>}
      </>}
    </Formulir>
  );
}
function AturKelas({ awal, onBeres, onHapus }: { awal?: Kelas; onBeres: (k: Kelas) => void; onHapus: () => void }) {
  const { cabang } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [hari, aturHari] = useState<number[]>(awal?.hari ?? []);
  const [guru, aturGuru] = useState(awal?.pengajar ?? '');
  const [galat, aturGalat] = useState<string | null>(null);
  return (
    <>
      <Formulir tombol="Simpan kelas" onBeres={onBeres} kirim={(d) => layanan.simpanKelas(cabang, awal?.id ?? null, { nama: d('nama'), kapasitas: Number(d('kapasitas') || 'x'), pengajar: guru || null, hari, mulai: d('mulai'), selesai: d('selesai') })}>
        {(salah) => <>
          <Isian label="Nama kelasnya" name="nama" maxLength={60} autoComplete="off" placeholder="Matematika SMP" defaultValue={awal?.nama} salah={salah.nama} />
          <Isian label="Berapa kursi?" name="kapasitas" inputMode="numeric" placeholder="12" defaultValue={awal ? String(awal.kapasitas) : ''} bantu="Kalau udah penuh, pendaftaran berikutnya ditolak." salah={salah.kapasitas} />
          <div className="rounded-3xl bg-abu p-4"><PilihHari label="Hari apa aja?" nilai={hari} onUbah={aturHari} salah={salah.hari} /></div>
          <div className="grid grid-cols-2 items-start gap-3"><Isian label="Mulai" name="mulai" type="time" defaultValue={awal?.mulai ?? '16:00'} /><Isian label="Selesai" name="selesai" type="time" defaultValue={awal?.selesai ?? '17:30'} /></div>
          <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.jam}</p>
          <IsianPilih label="Siapa yang ngajar?" opsional value={guru} onChange={(e) => aturGuru(e.target.value)} salah={salah.pengajar} bantu={orang.data && !orang.data.length ? 'Tambah pengajarnya di menu Karyawan.' : undefined}><option value="">Belum ditentuin</option>{[...new Set([...(orang.data ?? []), ...(awal?.pengajar ? [awal.pengajar] : [])])].map((n) => <option key={n}>{n}</option>)}</IsianPilih>
        </>}
      </Formulir>
      {awal && <TombolYakin teks="Hapus kelas" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKelas(cabang, awal.id); if (h.ok) onHapus(); else aturGalat(h.galat.pesan); }} />}
      <GalatUmum pesan={galat} />
    </>
  );
}
