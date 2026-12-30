'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { RefreshCwIcon } from 'lucide-react';
import { formatHari, formatJam, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Tren } from '@bantu/ui/components/tren';
import { Bilah } from '@bantu/ui/components/alat';
import { cn } from '@bantu/ui/lib/utils';
import type { Cadangan, Insiden, KeadaanServer, Setelan, TitikServer } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, useBagian } from '@/komponen/alat';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, usePilihan } from '@/komponen/ruang';

const TINGKAT = [{ nilai: 'ringan', teks: 'Ringan' }, { nilai: 'sedang', teks: 'Sedang' }, { nilai: 'berat', teks: 'Berat' }];
const STATUS = { dicek: ['Lagi dicek', 'penting'], diperbaiki: ['Lagi diperbaiki', 'tunggu'], selesai: ['Selesai', 'aman'] } as const;
const BAGIAN = [{ kunci: 'keadaan', nama: 'Keadaan' }, { kunci: 'cadangan', nama: 'Cadangan data' }, { kunci: 'perawatan', nama: 'Perawatan' }, { kunci: 'gangguan', nama: 'Gangguan' }];

export function HalamanKesehatan() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Keadaan server, cadangan data, perawatan, dan catatan gangguan.">Server</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'keadaan' && <Keadaannya />}{kini === 'cadangan' && <SemuaCadangan />}{kini === 'perawatan' && <SemuaPerawatan />}{kini === 'gangguan' && <Gangguan />}
    </>
  );
}

const angka = (n: number, koma = 0) => n.toLocaleString('id-ID', { maximumFractionDigits: koma });
const ukuran = (n: number) => { const p = n < 1024 ? 0 : Math.min(Math.floor(Math.log(n) / Math.log(1024)), 4); return `${angka(n / 1024 ** p, p > 2 ? 1 : 0)} ${['B', 'KB', 'MB', 'GB', 'TB'][p]}`; };
function lama(sejak: string) {
  const m = Math.max(Math.floor((Date.now() - new Date(sejak).getTime()) / 60000), 0);
  return m < 60 ? `${m} menit` : m < 2880 ? `${Math.floor(m / 60)} jam` : `${angka(Math.floor(m / 1440))} hari`;
}
const umur = (w: string, satuan: number) => (Date.now() - new Date(w).getTime()) / satuan;
const batas = (s: Setelan[], id: string, awal: number) => Number(s.find((x) => x.id === id)?.nilai) || awal;

/** Mulai 80 persen dikasih warna kuning, mulai 90 persen merah. */
function Ukur({ nama, persen, besar, ket }: { nama: string; persen: number | null; besar: string; ket: string }) {
  const nada = persen === null ? 'biasa' : persen >= 90 ? 'penting' : persen >= 80 ? 'tunggu' : 'aman';
  return (
    <section aria-label={nama} className="grid content-start gap-1 rounded-[2rem] bg-white p-6">
      <div className="flex items-center justify-between gap-3"><h2 className="font-bold">{nama}</h2>{nada !== 'aman' && nada !== 'biasa' && <Lencana nada={nada}>{nada === 'penting' ? 'Hampir penuh' : 'Mulai penuh'}</Lencana>}</div>
      <p className="text-[clamp(1.75rem,2.6vw,2.5rem)] leading-tight font-extrabold tracking-[-0.045em] tabular-nums">{besar}</p>
      {persen !== null && <div role="meter" aria-label={`${nama} terpakai`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(persen)} className="my-2 h-3 overflow-hidden rounded-full bg-abu"><div className={cn('h-full rounded-full transition-[width] duration-700 ease-lepas', nada === 'penting' ? 'bg-bahaya' : nada === 'tunggu' ? 'bg-[#d9a400]' : 'bg-hijau')} style={{ width: `${Math.min(persen, 100)}%` }} /></div>}
      <p className="text-base text-sekunder">{ket}</p>
    </section>
  );
}
const GRAFIK = [{ nilai: 'cpu', teks: 'Prosesor' }, { nilai: 'ram', teks: 'RAM' }, { nilai: 'disk', teks: 'Penyimpanan' }, { nilai: 'permintaan', teks: 'Permintaan' }, { nilai: 'gagal', teks: 'Gagal' }, { nilai: 'lambat', teks: 'Waktu jawab' }] as const;
type Ukuran = (typeof GRAFIK)[number]['nilai'];
/** Dua puluh empat jam terakhir, satu batang per jam. */
function Riwayat({ titik }: { titik: TitikServer[] }) {
  const [apa, aturApa] = useState<Ukuran>('cpu');
  const [mulai] = useState(() => Math.floor(Date.now() / 3600000) * 3600000 - 23 * 3600000);
  const isi = Array.from({ length: 24 }, (_, n) => {
    const awal = mulai + n * 3600000;
    const jam = titik.filter((t) => { const w = new Date(t.waktu).getTime(); return w >= awal && w < awal + 3600000; }).map((t) => t[apa]);
    const jumlah = jam.reduce((a, b) => a + b, 0);
    const w = new Date(awal).toISOString();
    return { label: n % 4 === 3 ? formatJam(w).slice(0, 2) : '\u00a0', panjang: `${formatHari(w)} jam ${formatJam(w)}`, nilai: !jam.length ? 0 : apa === 'permintaan' || apa === 'gagal' ? jumlah : apa === 'lambat' ? Math.max(...jam) : Math.round(jumlah / jam.length) };
  });
  const persen = apa === 'cpu' || apa === 'ram' || apa === 'disk';
  return (
    <section aria-label="Sehari terakhir" className="flex flex-col rounded-[2rem] bg-white p-6 *:last:grow sm:p-8">
      <div role="group" aria-label="Yang dilihat" className="mb-6 flex flex-wrap gap-2">{GRAFIK.map((g) => <button key={g.nilai} type="button" aria-pressed={g.nilai === apa} onClick={() => aturApa(g.nilai)} className="min-h-11 rounded-full bg-abu px-4 text-base font-bold transition-[background-color,scale] duration-200 ease-pegas active:scale-94 aria-pressed:bg-mint">{g.teks}</button>)}</div>
      <Tren key={apa} judul="Sehari terakhir" titik={isi} penuh={persen ? 100 : undefined} kosong="Belum ada catatan" tulis={(n) => (persen ? `${angka(n)}%` : apa === 'lambat' ? `${angka(n)} ms` : `${angka(n)} kali`)} />
    </section>
  );
}
const NAMA_PROGRAM: Record<string, string> = { api: 'Server aplikasi', admin: 'Server admin' };
function Keadaannya() {
  const { boleh } = useAdmin();
  const setelan = usePilihan('sistem');
  const luar = usePilihan('sambungan').filter((s) => s.status !== 'mati');
  const dari = useAmbil('server', () => layanan.keadaanServer());
  return (
    <Ambil dari={dari}>{(k) => {
      const cek = periksa(k, setelan);
      return (
        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-4">
            <Ukur nama="RAM" persen={k.ram && (k.ram.pakai / k.ram.total) * 100} besar={k.ram ? `Sisa ${ukuran(k.ram.total - k.ram.pakai)}` : 'Nggak kebaca'} ket={k.ram ? `Kepakai ${ukuran(k.ram.pakai)} dari ${ukuran(k.ram.total)}` : 'Sistemnya nggak ngasih angkanya.'} />
            <Ukur nama="Penyimpanan" persen={k.disk && (k.disk.pakai / k.disk.total) * 100} besar={k.disk ? `Sisa ${ukuran(k.disk.total - k.disk.pakai)}` : 'Nggak kebaca'} ket={k.disk ? `Kepakai ${ukuran(k.disk.pakai)} dari ${ukuran(k.disk.total)}` : 'Sistemnya nggak ngasih angkanya.'} />
            <Ukur nama="Prosesor" persen={k.cpu} besar={k.cpu === null ? 'Lagi diukur' : `${angka(k.cpu)}%`} ket={`${k.inti} inti, ${k.sistem}`} />
            <Ukur nama="Database" persen={k.database.batas ? (k.database.sambungan / k.database.batas) * 100 : null} besar={ukuran(k.database.ukuran)} ket={`${angka(k.database.sambungan)} dari ${angka(k.database.batas)} sambungan`} />
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:grid-rows-[1fr_auto]">
            <Riwayat titik={k.riwayat} />
            <section aria-labelledby="dipantau" className="flex flex-col xl:col-start-2 xl:row-span-2 xl:row-start-1"><h2 id="dipantau" className="px-3 pb-2 text-lg font-extrabold">Yang dipantau</h2><Daftar className="flex grow flex-col justify-between">{cek.map((c, n) => <Baris key={c.nama} n={n} judul={c.nama} ket={c.ket} kanan={<Lencana nada={c.aman ? 'aman' : 'penting'}>{c.aman ? 'Aman' : 'Perlu dilihat'}</Lencana>} />)}{luar.map((s) => <Baris key={s.id} judul={s.nama} ket={s.penyedia} kanan={<Lencana nada={s.status === 'nyala' ? 'aman' : 'tunggu'}>{s.status === 'nyala' ? 'Nyala' : 'Uji coba'}</Lencana>} />)}</Daftar></section>
            <section aria-labelledby="program"><h2 id="program" className="px-3 pb-2 text-lg font-extrabold">Program yang jalan</h2>{k.program.length ? <Daftar>{k.program.map((p) => <Baris key={p.nama} judul={NAMA_PROGRAM[p.nama] ?? p.nama} ket={`RAM ${ukuran(p.ram)}, ${angka(p.permintaan)} permintaan, ${angka(p.gagal)} gagal`} kanan={<b className="tabular-nums">{angka(p.lambat)} ms</b>} />)}</Daftar> : <p className="rounded-3xl bg-white p-5 text-sekunder">Belum ada yang lapor.</p>}</section>
          </div>
          <section aria-labelledby="tabel"><h2 id="tabel" className="px-3 pb-2 text-lg font-extrabold">Isi database yang paling besar</h2><Daftar className="xl:grid xl:grid-cols-2 xl:gap-y-1 xl:*:mt-0!">{k.database.terbesar.map((t) => <Baris key={t.nama} judul={t.nama} ket={`${angka(t.baris)} baris`} kanan={<b className="tabular-nums">{ukuran(t.ukuran)}</b>} />)}</Daftar></section>
          <div className="flex flex-wrap items-center gap-3"><Button variant="secondary" onClick={dari.ulang}><RefreshCwIcon />Ukur lagi</Button>{boleh('sistem') && <Button asChild variant="secondary"><Link href="/sistem?cari=Batas%20pantauan">Atur batas peringatannya</Link></Button>}<p className="text-base text-sekunder">Diukur {kapan(k.waktu)}. Nyala terus {lama(k.nyala_sejak)}. {k.database.versi}.</p></div>
        </div>
      );
    }}</Ambil>
  );
}
function periksa(k: KeadaanServer, s: Setelan[]): { nama: string; ket: string; aman: boolean }[] {
  const lambat = Math.max(0, ...k.program.map((p) => p.lambat));
  const minta = k.riwayat.slice(-4).reduce((n, t) => n + t.permintaan, 0);
  const gagal = k.riwayat.slice(-4).reduce((n, t) => n + t.gagal, 0);
  const jam = k.cadangan_terakhir ? umur(k.cadangan_terakhir, 3600000) : null;
  return [
    { nama: 'Kecepatan server', ket: `Paling lama ${angka(lambat)} ms, batasnya ${angka(batas(s, 'alarm_lambat', 250))} ms`, aman: lambat <= batas(s, 'alarm_lambat', 250) },
    { nama: 'Permintaan gagal', ket: `${angka(gagal)} dari ${angka(minta)} sejam terakhir`, aman: gagal * 100 <= minta },
    { nama: 'Antrean pesan', ket: k.surat_antre ? `${angka(k.surat_antre)} nunggu, paling lama ${lama(k.surat_tertua!)}` : 'Nggak ada yang nunggu', aman: !k.surat_tertua || umur(k.surat_tertua, 60000) <= batas(s, 'alarm_antrean', 15) },
    { nama: 'Cadangan data', ket: jam === null ? 'Belum pernah dibikin' : `Terakhir ${lama(k.cadangan_terakhir!)} yang lalu`, aman: jam !== null && jam <= batas(s, 'alarm_cadangan', 26) },
    { nama: 'Cadangan di luar server', ket: !k.cadangan_luar ? 'Belum dipasang' : k.cadangan_luar.terakhir ? `Terakhir ${lama(k.cadangan_luar.terakhir)} yang lalu` : k.cadangan_luar.masalah || 'Belum ada yang sampai', aman: !!k.cadangan_luar?.terakhir && umur(k.cadangan_luar.terakhir, 3600000) <= batas(s, 'alarm_cadangan', 26) },
    { nama: 'Foto di R2', ket: !k.foto_luar ? 'Belum dipasang, fotonya masih di database' : k.foto_luar.masalah || (k.foto_luar.menunggu ? `${angka(k.foto_luar.menunggu)} lagi dipindah` : 'Semua udah dipindah'), aman: !k.foto_luar?.masalah },
    { nama: 'Notifikasi HP', ket: !k.kabar_hp ? 'Belum dipasang, kabarnya cuma di dalam aplikasi' : k.kabar_hp.macet ? `${angka(k.kabar_hp.macet)} gagal diantar` : k.kabar_hp.terkirim ? `${angka(k.kabar_hp.terkirim)} diterima Google sehari terakhir` : 'Belum ada yang dikirim sehari terakhir', aman: !k.kabar_hp || k.kabar_hp.macet < 5 },
    { nama: 'Kabar ke tim', ket: k.kabar_tim ? 'Admin Utama dapat email kalau ada masalah' : 'Belum jalan, emailnya belum disambung', aman: k.kabar_tim },
  ];
}

const HARI_INI = { jalan: ['Lagi dibikin', 'tunggu'], jadi: ['Jadi', 'aman'], gagal: ['Gagal', 'penting'], dihapus: ['Udah dibuang', 'biasa'] } as const;
const Jadwal = ({ children, cari }: { children: ReactNode; cari: string }) => { const { boleh } = useAdmin(); return <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-white p-6"><div className="max-w-[60ch]">{children}</div>{boleh('sistem') && <Button asChild variant="secondary"><Link href={`/sistem?cari=${encodeURIComponent(cari)}`}>Atur jadwalnya</Link></Button>}</div>; };
const nilai = (s: Setelan[], id: string) => s.find((x) => x.id === id)?.nilai ?? '';
const pukulBerapa = (n: string) => `${n.padStart(2, '0')}.00 WIB`;
function SemuaCadangan() {
  const { boleh, jalankan } = useAdmin();
  const s = usePilihan('sistem');
  const dari = useAmbil('cadangan', () => layanan.daftarCadangan());
  const [buka, aturBuka] = useState<Cadangan | null>(null);
  const [tampil, aturTampil] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  async function bikin() { aturSibuk(true); const h = await jalankan(() => layanan.buatCadangan()); aturSibuk(false); if (!h.ok) ingatkan(h.galat.pesan); else if (h.data.status === 'gagal') ingatkan('Cadangannya gagal dibikin. Buka catatannya buat lihat sebabnya.'); else kabari(h.data.status === 'jadi' ? 'Cadangannya udah jadi' : 'Lagi dibikin, tunggu sebentar lagi'); dari.ulang(); }
  return (
    <>
      {s.length > 0 && <Jadwal cari="Cadangan data"><p className="text-lg font-extrabold">{nilai(s, 'cadangan_auto') === 'ya' ? `Dibikin sendiri tiap hari jam ${pukulBerapa(nilai(s, 'cadangan_jam'))}` : 'Cadangan otomatisnya lagi mati'}</p><p className="text-sekunder">Disimpan {nilai(s, 'cadangan_simpan')} hari, isinya terkunci. Tiga yang terakhir nggak pernah dibuang.</p></Jadwal>}
      <Ambil dari={dari}>{(isi) => <>
        {boleh('kesehatan', 'ubah') && <Bilah><span className="flex-1" /><Button disabled={sibuk} onClick={() => void bikin()}>{sibuk ? 'Lagi dibikin' : 'Bikin cadangan sekarang'}</Button></Bilah>}
        {isi.length ? <Daftar>{isi.map((c, n) => <Baris key={c.id} n={Math.min(n, 12)} onTekan={() => { aturBuka(c); aturTampil(true); }} judul={kapan(c.mulai)} ket={c.status === 'jadi' ? `${ukuran(c.ukuran)}, ${angka(c.baris)} baris${c.dicek ? ', udah dites' : ''}${c.luar ? ', ada di luar server' : ''}` : c.masalah || (c.otomatis ? 'Otomatis' : c.oleh)} kanan={<Lencana nada={c.masalah && c.status === 'jadi' ? 'penting' : HARI_INI[c.status][1]}>{c.masalah && c.status === 'jadi' ? 'Bermasalah' : HARI_INI[c.status][0]}</Lencana>} />)}</Daftar> : <Keadaan gambar="dus" judul="Belum ada cadangan">Bikin satu sekarang, supaya datanya aman kalau servernya kenapa-kenapa.</Keadaan>}
      </>}</Ambil>
      <Panel buka={tampil} onBuka={aturTampil} tengah judul={buka ? `Cadangan ${kapan(buka.mulai)}` : ''}>{buka && <>
        <dl className="grid gap-3 rounded-3xl bg-abu p-5">{([['Ukuran', ukuran(buka.ukuran)], ['Isinya', `${angka(buka.baris)} baris dari ${angka(buka.tabel)} tabel`], ['Dibikin', buka.otomatis ? 'Otomatis' : buka.oleh], ['Dites', buka.dicek ? kapan(buka.dicek) : 'Belum pernah'], ['Di luar server', buka.luar ? kapan(buka.luar) : 'Belum ada']] as const).map(([n, t]) => <div key={n} className="flex justify-between gap-4"><dt>{n}</dt><dd className="text-right font-bold">{t}</dd></div>)}</dl>
        {buka.masalah && <p className="rounded-2xl bg-peach px-5 py-4">{buka.masalah}</p>}
        {!buka.luar && buka.luar_masalah && <p className="rounded-2xl bg-peach px-5 py-4">Belum sampai di luar server. {buka.luar_masalah}</p>}
        {buka.status === 'jadi' && boleh('kesehatan', 'ubah') && <Formulir tombol="Tes cadangannya" kirim={() => layanan.cekCadangan(buka.id)} onBeres={(c) => { aturBuka(c); dari.ulang(); if (c.masalah) ingatkan('Cadangannya bermasalah. Bikin yang baru, ya.'); else kabari('Cadangannya bisa dibuka dan isinya utuh'); }}>{() => <p className="text-sekunder">Dibuka dan dibaca ulang semuanya, buat mastiin beneran bisa dipakai. Data yang lagi jalan nggak disentuh.</p>}</Formulir>}
        {buka.status === 'jadi' && <p className="text-base text-sekunder">Kalau suatu saat datanya harus dikembalikan, itu dikerjain langsung di server dengan panduan pemulihan. Sengaja nggak ada tombolnya, supaya data hari ini nggak ketimpa karena salah tekan.</p>}
      </>}</Panel>
    </>
  );
}
function SemuaPerawatan() {
  const { boleh, jalankan } = useAdmin();
  const s = usePilihan('sistem');
  const dari = useAmbil('perawatan', () => layanan.daftarPerawatan());
  const [sibuk, aturSibuk] = useState(false);
  async function rawat() { aturSibuk(true); const h = await jalankan(() => layanan.rawatSekarang()); aturSibuk(false); if (h.ok) { kabari('Perawatannya beres'); dari.ulang(); } else ingatkan(h.galat.pesan); }
  const hari = nilai(s, 'rawat_hari');
  return (
    <>
      {s.length > 0 && <Jadwal cari="Perawatan"><p className="text-lg font-extrabold">{nilai(s, 'rawat_auto') === 'ya' ? `Jalan sendiri ${hari === 'setiap hari' ? 'setiap hari' : `tiap ${hari[0]?.toUpperCase()}${hari.slice(1)}`} jam ${pukulBerapa(nilai(s, 'rawat_jam'))}` : 'Perawatan otomatisnya lagi mati'}</p><p className="text-sekunder">Bersihin sesi lama, kode kedaluwarsa, dan sisa lain yang udah nggak dipakai. {nilai(s, 'rawat_tutup') === 'ya' ? 'Layanannya ditutup sebentar selama perawatan.' : 'Pelanggan tetap bisa jualan.'}</p></Jadwal>}
      <Ambil dari={dari}>{(isi) => <>
        {boleh('kesehatan', 'atur') && <Bilah><span className="flex-1" /><Button disabled={sibuk} onClick={() => void rawat()}>{sibuk ? 'Lagi dirawat' : 'Rawat sekarang'}</Button></Bilah>}
        {isi.length ? <Daftar>{isi.map((p, n) => <Baris key={p.id} n={Math.min(n, 12)} judul={kapan(p.waktu)} ket={p.hasil.filter((h) => h.jumlah).map((h) => `${h.nama} ${angka(h.jumlah)}`).join(', ') || 'Nggak ada yang perlu dibersihin'} kanan={<span className="text-base text-sekunder">{p.otomatis ? 'Otomatis' : p.oleh}</span>} />)}</Daftar> : <Keadaan gambar="servis" judul="Belum pernah dirawat">Nanti hasil tiap perawatan muncul di sini.</Keadaan>}
      </>}</Ambil>
    </>
  );
}
function Gangguan() {
  const [kini] = useState(() => new Date().toISOString());
  const kolom = (baru: boolean): Kolom<Insiden>[] => [
    { n: 'judul', label: 'Apa yang terjadi?', jenis: 'teks' }, { n: 'tingkat', label: 'Separah apa?', jenis: 'pilih', opsi: TINGKAT }, ...(baru ? [] : [{ n: 'status', label: 'Status', jenis: 'pilih' as const, opsi: Object.entries(STATUS).map(([nilai, [teks]]) => ({ nilai, teks })) }]),
    { n: 'kabar', gambar: (x, ubah) => <Kabar x={x} ubah={ubah} /> },
  ];
  return <KelolaKoleksi koleksi="insiden" tambah="Catat gangguan" keadaan="Semoga tetap kosong." kosong={{ judul: '', tingkat: 'ringan', status: 'dicek', mulai: kini, selesai: null, kabar: [] }} kolom={kolom} cari={(i) => i.judul} baris={(i) => ({ judul: i.judul, ket: `Mulai ${kapan(i.mulai)}`, kanan: <Lencana nada={STATUS[i.status][1]}>{STATUS[i.status][0]}</Lencana> })} />;
}
/** Kabar lama tidak bisa diubah, yang baru ditaruh paling akhir. */
function Kabar({ x, ubah }: { x: Insiden; ubah: (p: Partial<Insiden>) => void }) {
  const lama = x.kabar.filter((k) => k.waktu);
  return <div className="grid gap-4">{lama.length > 0 && <ol className="grid gap-2" aria-label="Kabar sebelumnya">{lama.map((k, n) => <li key={n} className="rounded-2xl bg-abu px-5 py-3.5">{k.isi}<span className="block text-base text-sekunder">{k.oleh}, {kapan(k.waktu)}</span></li>)}</ol>}<IsianPanjang label="Kabar terbaru" opsional maxLength={500} value={x.kabar.find((k) => !k.waktu)?.isi ?? ''} onChange={(e) => ubah({ kabar: e.target.value ? [...lama, { waktu: '', oleh: '', isi: e.target.value }] : lama })} /></div>;
}
