'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon } from 'lucide-react';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { KEMAMPUAN, RILIS } from '@bantu/data/admin-tambahan';
import { peta } from '@bantu/data/peta';
import type { PantauTambahan, TambahanAdmin } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, TombolUnduh, useBagian } from '@/komponen/alat';
import { FormKoleksi, Huruf, PilihBanyak, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';
import { angka, AturHak, BAYAR, IsiDompet, NADA_RILIS, sampai, StatusHak } from './bagian';

export function RincianTambahan({ id }: { id: string }) {
  const { boleh } = useAdmin();
  const dari = useKoleksi('tambahan');
  const pantau = useAmbil('tambahan-pantau', () => layanan.pantauTambahan());
  const semua = [{ kunci: 'pembeli', nama: 'Yang pakai' }, { kunci: 'aturan', nama: 'Harga dan aturan' }, ...(boleh('jenis') ? [{ kunci: 'tawaran', nama: 'Ditawarin ke mana' }] : []), { kunci: 'harga', nama: 'Riwayat harga' }];
  const kini = useBagian(semua);
  return (
    <>
      <Link href="/paket?bagian=tambahan" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-bold"><ArrowLeftIcon className="size-5" aria-hidden />Semua fitur tambahan</Link>
      <Ambil dari={dari}>{(isi) => {
        const t = isi.find((x) => x.id === id);
        if (!t) return <Keadaan gambar="label" judul="Fiturnya nggak ada" tindakan={<Button asChild><Link href="/paket?bagian=tambahan">Lihat semua fitur</Link></Button>}>Mungkin udah dihapus.</Keadaan>;
        return (
          <>
            <Judul ket={t.guna} kanan={<Lencana nada={NADA_RILIS[t.rilis]}>{RILIS[t.rilis].nama}{t.dijual ? ', dijual' : ''}</Lencana>}>{t.nama}</Judul>
            <Bagian semua={semua} kini={kini} />
            {kini === 'pembeli' && <Ambil dari={pantau}>{(p) => <Pembeli t={t} p={p} onUbah={pantau.ulang} />}</Ambil>}
            {kini === 'aturan' && <Aturan t={t} onUbah={() => { dari.ulang(); pantau.ulang(); }} />}
            {kini === 'tawaran' && <Tawaran t={t} />}
            {kini === 'harga' && <Ambil dari={pantau}>{(p) => (p.harga[t.id]?.length ? <Daftar>{p.harga[t.id]!.map((h, n) => <Baris key={h.waktu} n={n} judul={`${rupiah(Number(h.dari))} jadi ${rupiah(Number(h.ke))}`} ket={`${h.oleh}, ${kapan(h.waktu)}`} />)}</Daftar> : <Keadaan gambar="koin" judul="Harganya belum pernah diganti">Sekarang {rupiah(Number(t.harga))} per {t.per}.</Keadaan>)}</Ambil>}
          </>
        );
      }}</Ambil>
    </>
  );
}

function Pembeli({ t, p, onUbah }: { t: TambahanAdmin; p: PantauTambahan; onUbah: () => void }) {
  const { boleh } = useAdmin();
  const router = useRouter();
  const [buka, aturBuka] = useState<string | null>(null);
  const punya = p.punya.filter((x) => x.tambahan === t.id);
  const dompet = p.dompet.filter((x) => x.tambahan === t.id);
  const jalan = new Set([...punya.filter((x) => x.status === 'aktif').map((x) => x.usaha_id), ...dompet.filter((x) => !x.beku && x.saldo > 0).map((x) => x.usaha_id)]).size;
  const isi: [string, string][] = [
    ['Usaha yang pakai', angka(jalan)], ...(t.tagihan === 'kredit' ? [['Kredit yang belum kepakai', angka(dompet.reduce((n, x) => n + x.saldo, 0))] as [string, string]] : t.tagihan === 'bulan' ? [['Masuk tiap bulan', rupiah(punya.filter((x) => x.status === 'aktif' && !x.gratis).reduce((n, x) => n + Number(x.harga), 0))] as [string, string]] : []),
    ...(boleh('tagihan') ? [['Uang masuk semuanya', rupiah(Number(p.uang[t.id] ?? 0))] as [string, string]] : []),
  ];
  const [px, dx] = [punya.find((x) => x.id === buka), dompet.find((x) => x.usaha_id === buka)];
  const beres = (teks: string) => { aturBuka(null); kabari(teks); onUbah(); };
  return (
    <div className="grid gap-5">
      <dl className="flex flex-wrap gap-x-12 gap-y-5 rounded-[2rem] bg-white p-6 sm:p-8">{isi.map(([k, v]) => <div key={k}><dt className="text-base text-sekunder">{k}</dt><dd className="text-2xl font-extrabold tracking-[-0.03em] tabular-nums">{v}</dd></div>)}</dl>
      {punya.length + dompet.length > 0 ? <>
        <div><TombolUnduh apa={`pemakai-${t.id}`} baris={() => [['Usaha', 'Cabang', 'Status', 'Sampai', 'Harga', 'Sisa kredit'], ...punya.map((x) => [x.nama_usaha, x.nama_cabang ?? '', x.status, x.sampai?.slice(0, 10) ?? '', x.harga, '']), ...dompet.map((x) => [x.nama_usaha, '', x.beku ? 'beku' : 'aktif', '', '', x.saldo])]} /></div>
        <Daftar>{punya.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} depan={<Huruf teks={x.nama_usaha} mati={x.status !== 'aktif'} />} judul={x.nama_usaha} ket={[x.nama_cabang, sampai(x)].filter(Boolean).join('. ')} kanan={<><StatusHak status={x.status} /><span className="text-base text-sekunder">{x.gratis ? 'Gratis' : rupiah(Number(x.harga))}</span></>} />)}
          {dompet.map((x, n) => <Baris key={x.usaha_id} n={n} onTekan={() => aturBuka(x.usaha_id)} depan={<Huruf teks={x.nama_usaha} mati={x.beku} />} judul={x.nama_usaha} ket={x.beku ? 'Berhenti dulu, sisanya nggak hilang' : `${x.buku.length} catatan`} kanan={<b>{angka(x.saldo)} kredit</b>} />)}</Daftar>
      </> : <Keadaan gambar="toko" judul={t.tagihan === 'jasa' ? 'Jasa jadinya tiket' : 'Belum ada yang pakai'} tindakan={t.tagihan === 'jasa' && boleh('tiket') ? <Button asChild><Link href="/tiket">Buka tiket</Link></Button> : boleh('usaha') ? <Button asChild><Link href="/usaha">Pilih usaha</Link></Button> : undefined}>{t.tagihan === 'jasa' ? 'Begitu tagihannya lunas, muncul tiket baru buat dikerjain tim.' : t.rilis === 'draf' ? 'Masih draf. Buka dulu di Harga dan aturan.' : 'Jual atau kasih gratis dari halaman usahanya.'}</Keadaan>}
      <Panel buka={!!px || !!dx} onBuka={() => aturBuka(null)} judul={t.nama}>
        {px && <AturHak key={px.id} p={px} t={t} onBeres={beres} onTagih={() => router.push(`/tagihan?usaha=${px.usaha_id}&jenis=tambahan&fitur=${t.id}&punya=${px.id}`)} />}
        {dx && <IsiDompet key={dx.usaha_id} d={dx} t={t} onBeres={beres} />}
      </Panel>
    </div>
  );
}

const LINGKUP = [{ nilai: 'usaha', teks: 'Satu usaha' }, { nilai: 'cabang', teks: 'Tiap cabang yang dibeli' }, { nilai: 'ruang', teks: 'Semua usaha pemiliknya' }];
/** Kolomnya sama buat bikin baru dan mengubah. */
export function useKolomTambahan(): Kolom<TambahanAdmin>[] {
  const semua = usePilihan('tambahan');
  const usaha = useAmbil('usaha', () => layanan.daftarUsaha()).data ?? [];
  const paket = usePilihan('paket');
  const jenis = usePilihan('jenis');
  const bukanSatuan = (x: TambahanAdmin) => x.tagihan === 'kredit' || x.tagihan === 'jasa';
  return [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 }, { n: 'guna', label: 'Buat apa?', jenis: 'panjang', maks: 160 },
    { n: 'rilis', label: 'Siapa yang bisa pakai?', jenis: 'pilih', opsi: Object.entries(RILIS).map(([nilai, r]) => ({ nilai, teks: `${r.nama}: ${r.ket}` })), bantu: 'Buka ke umum cuma kalau cara kerjanya udah jadi di aplikasi.' },
    { n: 'peserta', label: 'Peserta uji coba', jenis: 'banyak', bila: (x) => x.rilis === 'uji', opsi: usaha.filter((u) => u.status !== 'terhapus').map((u) => ({ nilai: u.id, teks: u.profil.nama })) },
    { n: 'dijual', label: 'Dijual', jenis: 'saklar', bila: (x) => x.rilis === 'uji' || x.rilis === 'umum' || x.dijual, bantu: 'Kalau mati, yang udah punya tetap jalan dan tetap bisa perpanjang.' },
    { n: 'tagihan', label: 'Bayarnya', jenis: 'pilih', opsi: BAYAR }, { n: 'harga', label: 'Harga', jenis: 'uang' }, { n: 'per', label: 'Harga itu buat', jenis: 'teks', bantu: 'Misalnya: cabang, 100 pesan, sekali datang', maks: 40 },
    { n: 'isi', label: 'Dapat berapa tiap beli?', jenis: 'angka', bila: (x) => bukanSatuan(x) || !!x.jatah || x.isi !== 1, bantu: 'Misalnya 100 kredit atau 5 karyawan. Yang udah dibeli tetap dapat jumlah waktu dibayar.' },
    { n: 'maks', label: 'Paling banyak berapa?', jenis: 'angka', bila: (x) => bukanSatuan(x) || !!x.jatah, bantu: 'Buat tambahan jatah: paling banyak dipunyai satu pemilik. Buat kuota dan jasa: paling banyak sekali beli.' },
    { n: 'balik_hari', label: 'Batas berubah pikiran, dalam hari', jenis: 'angka', opsional: true, bantu: 'Kosongin buat ikut aturan umum di Sistem. 0 berarti nggak bisa.' },
    { n: 'lingkup', label: 'Berlaku buat', jenis: 'pilih', opsi: LINGKUP }, 
    { n: 'jatah', bila: (x) => !bukanSatuan(x), gambar: (x, ubah, s) => <PilihBanyak label="Nambah jatah paket?" bantu="Pilih satu, atau kosongin kalau nggak. Cuma bisa dipilih waktu bikin baru, dan bayarnya tiap bulan buat semua usaha pemiliknya." opsi={[{ nilai: 'karyawan', teks: 'Karyawan' }, { nilai: 'cabang', teks: 'Cabang' }]} nilai={x.jatah ? [x.jatah] : []} onUbah={(n) => ubah({ jatah: (n.at(-1) as TambahanAdmin['jatah'] | undefined) ?? null })} salah={s.jatah} /> },
    { n: 'butuh', gambar: (x, ubah, s) => <PilihBanyak label="Syaratnya" bantu="Usahanya harus punya ini dulu." opsi={[...Object.entries(KEMAMPUAN).map(([nilai, teks]) => ({ nilai, teks })), ...semua.filter((t) => t.id !== x.id).map((t) => ({ nilai: t.id, teks: t.nama }))]} nilai={x.butuh} onUbah={(butuh) => ubah({ butuh })} salah={s.butuh} /> },
    { n: 'paket', label: 'Cuma buat paket', jenis: 'banyak', bantu: 'Kosongin kalau semua paket boleh.', opsi: paket.map((p) => ({ nilai: p.id, teks: p.nama })) }, { n: 'jenis', label: 'Cuma buat jenis usaha', jenis: 'banyak', bantu: 'Kosongin kalau semua yang memenuhi syarat boleh.', opsi: jenis.map((j) => ({ nilai: j.id, teks: j.nama })) },
    { n: 'peran', label: 'Siapa yang bisa buka di usahanya?', jenis: 'banyak', bantu: 'Ini usulan awal. Pemilik tetap bisa mengaturnya.', opsi: peta.peran.map((r) => ({ nilai: r.kunci, teks: r.nama })) },
    { n: 'letak', label: 'Letaknya di aplikasi', jenis: 'teks', opsional: true, maks: 80 }, { n: 'hasil', label: 'Yang didapat', jenis: 'panjang', opsional: true, maks: 200 }, { n: 'berhenti', label: 'Kalau berhenti, gimana?', jenis: 'panjang', opsional: true, maks: 200, bantu: 'Ditulis di halaman beli, supaya pelanggan tahu dari awal.' },
  ];
}
export const TAMBAHAN_KOSONG: Partial<TambahanAdmin> = { nama: '', guna: '', tagihan: 'bulan', harga: '', per: 'usaha', rilis: 'draf', dijual: false, peserta: [], lingkup: 'usaha', isi: 1, jatah: null, maks: 10, balik_hari: null, butuh: ['support'], paket: [], jenis: [], peran: ['pemilik'], letak: '', hasil: '', berhenti: '' };
function Aturan({ t, onUbah }: { t: TambahanAdmin; onUbah: () => void }) {
  const kolom = useKolomTambahan();
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section aria-label="Harga dan aturan" className="rounded-[2rem] bg-white p-6 sm:p-8"><FormKoleksi key={JSON.stringify(t)} koleksi="tambahan" jadwal awal={t} kosong={{}} kolom={kolom} onBeres={onUbah} /></section>
      <aside className="grid content-start gap-4 rounded-[2rem] bg-krem p-6 sm:p-8"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Kalau diubah</h2><p>Harga baru cuma kena ke pembelian dan perpanjangan berikutnya. Yang udah dibayar nggak berubah.</p><p>Aturan syarat, paket, dan jenis usaha dicek waktu beli. Yang udah punya nggak dicabut, kecuali syaratnya hilang.</p><p>Menambah fitur di sini bikin barang jualannya. Kalau cara kerjanya belum ada di aplikasi, tetap perlu dibuatkan dulu.</p></aside>
    </div>
  );
}

function Tawaran({ t }: { t: TambahanAdmin }) {
  const { boleh } = useAdmin();
  const dari = useKoleksi('jenis');
  const [pilih, aturPilih] = useState<string[] | null>(null);
  return (
    <Ambil dari={dari}>{(jenis) => {
      const kini = pilih ?? jenis.filter((j) => j.disarankan.includes(t.id)).map((j) => j.id);
      return (
        <section aria-label="Ditawarin ke mana" className="rounded-[2rem] bg-white p-6 sm:p-8">
          <Formulir tombol="Simpan tawaran" kirim={() => layanan.aturSaran(t.id, kini)} onBeres={() => { aturPilih(null); kabari('Tawarannya udah diatur'); dari.ulang(); }}>{(s) => <fieldset disabled={!boleh('jenis', 'ubah')}><PilihBanyak label="Muncul sebagai tawaran di jenis usaha ini" bantu="Tiap jenis usaha paling banyak tiga tawaran." opsi={jenis.map((j) => ({ nilai: j.id, teks: j.nama }))} nilai={kini} onUbah={aturPilih} salah={s.jenis} /></fieldset>}</Formulir>
        </section>
      );
    }}</Ambil>
  );
}
