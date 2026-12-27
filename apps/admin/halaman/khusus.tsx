'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { Bilah } from '@bantu/ui/components/alat';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import type { ModulKhusus } from '@bantu/data/tipe-admin';
import { FormKoleksi, Huruf, type Kolom } from '@/komponen/koleksi';
import { Formulir, Saklar } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi } from '@/komponen/ruang';

const STATUS: Record<ModulKhusus['status'], ['aman' | 'tunggu' | 'penting' | 'biasa', string]> = { baru: ['penting', 'Perlu ditawarin'], ditawarkan: ['tunggu', 'Nunggu jawaban'], dibuat: ['penting', 'Lagi dibikin'], menunggu: ['tunggu', 'Nunggu dibayar'], dicoba: ['tunggu', 'Lagi dicoba'], siap: ['tunggu', 'Nunggu dibayar'], gagal: ['biasa', 'Nggak dilanjutin'], jalan: ['aman', 'Jalan'], ditolak: ['biasa', 'Belum cocok'], selesai: ['biasa', 'Udah diganti'] };
type Ke = Parameters<typeof layanan.majukanKhusus>[1];
const LANGKAH: Partial<Record<ModulKhusus['status'], { ke: Ke; teks: string; kabar: string; utama?: boolean }[]>> = {
  baru: [{ ke: 'ditawarkan', teks: 'Kirim tawaran', kabar: 'Tawarannya udah dikirim', utama: true }, { ke: 'ditolak', teks: 'Nggak bisa dibikin', kabar: 'Permintaannya ditutup' }],
  ditawarkan: [{ ke: 'menunggu', teks: 'Catat udah setuju', kabar: 'Tinggal nunggu dibayar', utama: true }, { ke: 'ditolak', teks: 'Catat belum cocok', kabar: 'Tawarannya ditutup' }],
  menunggu: [{ ke: 'ditolak', teks: 'Nggak jadi', kabar: 'Tawarannya ditutup' }],
  dibuat: [{ ke: 'dicoba', teks: 'Minta pelanggan nyobain', kabar: 'Pelanggannya udah dikabarin', utama: true }],
  ditolak: [{ ke: 'ditawarkan', teks: 'Tawarin lagi', kabar: 'Tawarannya udah dikirim', utama: true }],
};
const BANTU: Partial<Record<ModulKhusus['status'], string>> = {
  baru: 'Isi harga dan jatahnya, simpan, terus kirim. Pelanggan belum diminta bayar.', ditawarkan: 'Pelanggan bisa setuju sendiri dari obrolannya. Kalau jawabnya lewat WA, catat di sini.',
  menunggu: 'Pelanggan udah setuju. Begitu bulan pertama dibayar, langsung bisa dibikin.', dibuat: 'Bulan pertamanya udah dibayar dan masih titipan. Centang yang udah jadi, biar pelanggan bisa ngikutin.', dicoba: 'Kalau pelanggan bilang pas, atau masa nyobanya habis, sewanya baru mulai dihitung.', gagal: 'Uangnya udah masuk antrean uang balik.', siap: 'Pelanggan bisa bayar dari obrolannya. Begitu lunas, paketnya langsung jalan.', jalan: 'Diperpanjang tiap bulan.',
};

/** Kesepakatan sebelum 27 Des 2026 dibayar sesudah modulnya siap. */
const CARA_LAMA: { ke: Ke; teks: string; kabar: string; utama?: boolean }[] = [{ ke: 'siap', teks: 'Modulnya udah siap', kabar: 'Pelanggannya udah dikabarin', utama: true }];

export function PaketKhusus() {
  const { boleh } = useAdmin();
  const dari = useKoleksi('khusus');
  const usaha = useAmbil('usaha', () => layanan.daftarUsaha()).data ?? [];
  const nama = (id: string) => usaha.find((u) => u.id === id)?.profil.nama ?? 'Usaha';
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  const [baru, aturBaru] = useState(false);
  const kolom = (tambah: boolean): Kolom<ModulKhusus>[] => [
    ...(tambah ? [{ n: 'usaha_id', gambar: (x, ubah, s) => <IsianPilih label="Buat usaha" name="usaha_id" value={x.usaha_id ?? ''} onChange={(e) => ubah({ usaha_id: e.target.value })} salah={s.usaha_id}><option value="" disabled>Pilih dulu</option>{usaha.filter((u) => u.status !== 'terhapus').map((u) => <option key={u.id} value={u.id}>{u.profil.nama}</option>)}</IsianPilih> } satisfies Kolom<ModulKhusus>] : []),
    { n: 'nama', label: 'Nama modulnya', jenis: 'teks', maks: 60 },
    { n: 'isi', gambar: (x, ubah, s) => <IsianPanjang label="Yang didapat" name="isi" bantu="Satu baris satu hal, paling banyak delapan." value={x.isi.join('\n')} onChange={(e) => ubah({ isi: e.target.value.split('\n') })} salah={s.isi} /> },
    { n: 'alur', label: 'Alur kerjanya', jenis: 'panjang', maks: 600, bantu: 'Ceritain dari awal sampai beres, pakai kata-kata pelanggan.' },
    { n: 'tidak_termasuk', gambar: (x, ubah, s) => <IsianPanjang label="Nggak termasuk" name="tidak_termasuk" bantu="Satu baris satu hal. Biar nggak salah harap." value={(x.tidak_termasuk ?? []).join('\n')} onChange={(e) => ubah({ tidak_termasuk: e.target.value.split('\n') })} salah={s.tidak_termasuk} /> },
    { n: 'tanggal_jadi', label: 'Jadinya tanggal', jenis: 'tanggal', bantu: 'Kalau lewat, pelanggan boleh minta uangnya balik penuh.' },
    { n: 'sewa', label: 'Sewa per bulan', jenis: 'uang' }, { n: 'cabang', label: 'Jatah cabang', jenis: 'angka' }, { n: 'karyawan', label: 'Jatah karyawan', jenis: 'angka' },
    { n: 'catatan', label: 'Catatan tim', jenis: 'panjang', opsional: true, bantu: 'Pelanggan nggak lihat.' },
  ];
  return (
    <Ambil dari={dari}>{(semua) => {
      const x = semua.find((y) => y.id === buka);
      return <>
        <Bilah><span className="flex-1" />{boleh('paket', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Catat permintaan</Button>}</Bilah>
        {semua.length ? <Daftar>{semua.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} depan={<Huruf teks={nama(y.usaha_id)} mati={y.status === 'selesai' || y.status === 'ditolak'} />} judul={y.nama} ket={`${nama(y.usaha_id)}, ${kapan(y.dibuat)}`} kanan={<>{Number(y.sewa) > 0 && <b>{rupiah(Number(y.sewa))}</b>}<Lencana nada={STATUS[y.status][0]}>{STATUS[y.status][1]}</Lencana></>} />)}</Daftar> : <Keadaan gambar="label" judul="Belum ada permintaan">Pelanggan yang alurnya beda sendiri bakal muncul di sini.</Keadaan>}
        <Panel buka={!!x} onBuka={() => aturBuka(null)} judul={x?.nama ?? 'Modul khusus'} ket={x ? nama(x.usaha_id) : undefined}>{x && <Isi key={x.id + x.status + (x.kabar_pada ?? '')} x={x} kolom={kolom(false)} onUbah={dari.ulang} />}</Panel>
        <Panel buka={baru} onBuka={aturBaru} judul="Catat permintaan" ket="Buat yang cerita lewat WA atau telepon.">{baru && <FormKoleksi koleksi="khusus" awal={null} kosong={{ usaha_id: '', nama: '', isi: [], alur: '', tidak_termasuk: [], tanggal_jadi: null, sewa: '', cabang: 1, karyawan: 3, catatan: '', tiket: null }} kolom={kolom(true)} onBeres={() => { aturBaru(false); dari.ulang(); }} />}</Panel>
      </>;
    }}</Ambil>
  );
}
function Isi({ x, kolom, onUbah }: { x: ModulKhusus; kolom: Kolom<ModulKhusus>[]; onUbah: () => void }) {
  const { boleh, jalankan } = useAdmin();
  const [sibuk, aturSibuk] = useState(false);
  const bisa = boleh('paket', 'ubah');
  const maju = async (ke: Ke, kabar: string) => { aturSibuk(true); const h = await jalankan(() => layanan.majukanKhusus(x.id, ke)); aturSibuk(false); (h.ok ? kabari : ingatkan)(h.ok ? kabar : h.galat.pesan); if (h.ok) onUbah(); };
  const terbuka = x.status === 'baru' || x.status === 'ditolak';
  const formulir = <FormKoleksi key={JSON.stringify(x)} koleksi="khusus" awal={x} kosong={{}} kolom={terbuka ? kolom : kolom.filter((k) => k.n === 'catatan')} onBeres={onUbah} />;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><Lencana nada={STATUS[x.status][0]}>{STATUS[x.status][1]}</Lencana>{x.tiket && boleh('tiket') && <Button asChild size="sm" variant="secondary"><Link href={`/tiket?buka=${x.tiket}`}>Buka obrolannya</Link></Button>}</div>
    {BANTU[x.status] && <p className="rounded-2xl bg-krem px-5 py-4">{BANTU[x.status]}</p>}
    {!terbuka && <section aria-label="Kesepakatan" className="rounded-3xl bg-abu p-5"><p className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(x.sewa))}</p><p className="text-sekunder">per bulan, {x.cabang} cabang, sampai {x.karyawan} karyawan</p>{x.alur && <p className="pt-4">{x.alur}</p>}<ul className="grid list-disc gap-1.5 pt-4 pl-5">{x.isi.map((i) => <li key={i}>{i}</li>)}</ul>{x.tidak_termasuk.length > 0 && <p className="pt-4"><b>Nggak termasuk:</b> {x.tidak_termasuk.join(', ')}</p>}{x.tanggal_jadi && <p className="pt-2"><b>Jadinya</b> {formatPanjang(x.tanggal_jadi)}</p>}{x.status === 'ditawarkan' && x.berlaku && <p className="pt-2 text-sekunder">{x.lewat ? 'Tawarannya udah lewat waktunya. Tutup, terus tawarin lagi.' : `Berlaku sampai ${formatPanjang(x.berlaku)}.`}</p>}{x.status === 'dicoba' && x.dicoba_sampai && <p className="pt-2 text-sekunder">Dicoba sampai {formatPanjang(x.dicoba_sampai)}.</p>}</section>}
    {x.status === 'dibuat' && x.bayar_dulu && bisa && <Kemajuan x={x} onUbah={onUbah} />}
    {terbuka && formulir}
    {bisa && LANGKAH[x.status] && <div className="grid gap-2.5">{(x.status === 'dibuat' && !x.bayar_dulu ? CARA_LAMA : LANGKAH[x.status]!).map((l) => <Button key={l.ke} size="lg" variant={l.utama ? 'default' : 'ghost'} disabled={sibuk} onClick={() => void maju(l.ke, l.kabar)}>{l.teks}</Button>)}</div>}
    {bisa && ['dibuat', 'dicoba', 'siap'].includes(x.status) && <Gagalin x={x} onUbah={onUbah} />}
    {(x.status === 'menunggu' || x.status === 'siap' || x.status === 'jalan') && boleh('tagihan', 'ubah') && <Button asChild variant="secondary"><Link href={`/tagihan?usaha=${x.usaha_id}&jenis=khusus`}>Bikin tagihannya</Link></Button>}
    {!terbuka && formulir}
  </>;
}
/** Yang dicentang langsung kelihatan pelanggan. Geser tanggalnya wajib pakai alasan. */
function Kemajuan({ x, onUbah }: { x: ModulKhusus; onUbah: () => void }) {
  const [jadi, aturJadi] = useState(x.jadi);
  const [tanggal, aturTanggal] = useState(x.tanggal_jadi ?? '');
  return (
    <Formulir tombol="Simpan kemajuannya" ragam="secondary" onBeres={() => { kabari('Pelanggan bisa lihat sekarang'); onUbah(); }} kirim={(d) => layanan.kerjakanKhusus(x.id, { jadi, kabar: d('kabar'), tanggal_jadi: tanggal, alasan: d('alasan') })}>{(s) => <>
      <fieldset className="grid gap-2"><legend className="pb-3 font-bold">{jadi.length} dari {x.isi.length} udah jadi</legend>{x.isi.map((t, n) => <Saklar key={t} nama={t} nyala={jadi.includes(n)} onUbah={(ya) => aturJadi(ya ? [...jadi, n].sort((a, b) => a - b) : jadi.filter((y) => y !== n))} />)}{s.jadi && <p role="alert" className="font-bold text-bahaya">{s.jadi}</p>}</fieldset>
      <IsianPanjang label="Kabar buat pelanggan" opsional name="kabar" defaultValue={x.kabar} maxLength={300} salah={s.kabar} />
      <Isian label="Jadinya tanggal" name="tanggal_jadi" type="date" value={tanggal} onChange={(e) => aturTanggal(e.target.value)} salah={s.tanggal_jadi} />
      {tanggal !== x.tanggal_jadi && <Isian label="Kenapa tanggalnya geser?" name="alasan" maxLength={200} salah={s.alasan} />}
    </>}</Formulir>
  );
}
function Gagalin({ x, onUbah }: { x: ModulKhusus; onUbah: () => void }) {
  const [buka, aturBuka] = useState(false);
  return buka ? <Formulir tombol="Berhenti ngerjain" ragam="destructive" kirim={(d) => layanan.majukanKhusus(x.id, 'gagal', d('alasan'))} onBeres={() => { kabari('Pelanggannya udah dikabarin'); onUbah(); }}>{(s) => <><p className="rounded-2xl bg-krem px-5 py-4">Kalau udah dibayar, uangnya langsung masuk antrean uang balik, penuh.</p><IsianPanjang label="Kenapa?" name="alasan" bantu="Pelanggan bisa baca ini." maxLength={200} salah={s.alasan} /></>}</Formulir> : <Button variant="ghost" className="text-bahaya" onClick={() => aturBuka(true)}>Nggak bisa dilanjutin</Button>;
}
