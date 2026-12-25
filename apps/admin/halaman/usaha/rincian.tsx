'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import type { Hasil } from '@bantu/data/tipe';
import type { BarisUsaha, ProfilUsaha, Siklus } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, Saklar, useBagian } from '@/komponen/alat';
import { FormKoleksi } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, usePilihan } from '@/komponen/ruang';
import { StatusTagihan } from '../tagihan-bagian';
import { TambahanUsaha } from '../tambahan/usaha';
import { DataUsaha } from './data';
import { SIKLUS, STATUS } from './status';

export function RincianUsaha({ id }: { id: string }) {
  const { boleh, khusus } = useAdmin();
  const dari = useAmbil('usaha', () => layanan.daftarUsaha());
  const semua = [{ kunci: 'langganan', nama: 'Langganan' }, { kunci: 'tambahan', nama: 'Fitur tambahan' }, ...(khusus('data_usaha') ? [{ kunci: 'data', nama: 'Data usaha' }] : []), { kunci: 'pemilik', nama: 'Pemilik dan jenis' }, ...(boleh('catatan') ? [{ kunci: 'riwayat', nama: 'Riwayat' }] : [])];
  const kini = useBagian(semua);
  return (
    <>
      <Link href="/usaha" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-bold"><ArrowLeftIcon className="size-5" aria-hidden />Semua usaha</Link>
      <Ambil dari={dari}>{(isi) => {
        const u = isi.find((x) => x.id === id);
        if (!u) return <Keadaan gambar="toko" judul="Usahanya nggak ada" tindakan={<Button asChild><Link href="/usaha">Lihat semua usaha</Link></Button>}>Mungkin tautannya udah lama.</Keadaan>;
        return (
          <>
            <Judul ket={`${u.profil.pemilik}, ${u.nama_jenis}`} kanan={<Lencana nada={STATUS[u.status].nada}>{STATUS[u.status].nama}</Lencana>}>{u.profil.nama}</Judul>
            <Bagian semua={semua} kini={kini} />
            {kini === 'langganan' && <Langganan u={u} onUbah={dari.ulang} />}
            {kini === 'tambahan' && <TambahanUsaha u={u} onUbah={dari.ulang} />}
            {kini === 'data' && <DataUsaha id={id} onUbah={dari.ulang} />}
            {kini === 'pemilik' && <Pemilik u={u} onUbah={dari.ulang} />}
            {kini === 'riwayat' && <Riwayat id={id} />}
          </>
        );
      }}</Ambil>
    </>
  );
}

type Tindakan = 'paket' | 'hari' | 'henti' | 'hapus' | 'jatah' | null;
function Langganan({ u, onUbah }: { u: BarisUsaha; onUbah: () => void }) {
  const { boleh, jalankan } = useAdmin();
  const paket = usePilihan('paket');
  const tambahan = usePilihan('tambahan');
  const tagihan = usePilihan('tagihan').filter((t) => t.usaha_id === u.id);
  const [buka, aturBuka] = useState<Tindakan>(null);
  const ubah = boleh('usaha', 'ubah');
  const atur = boleh('usaha', 'atur');
  const beres = (teks: string) => { aturBuka(null); kabari(teks); onUbah(); };
  const langsung = async (f: () => Promise<Hasil<unknown>>, teks: string) => { const h = await jalankan(f); if (h.ok) beres(teks); else ingatkan(h.galat.pesan); };
  const fakta: [string, string][] = [
    ['Paket', `${u.nama_paket}, ${u.siklus} bulan`], ['Aktif sampai', formatPanjang(u.berakhir)], ['Harga paketnya', u.coba ? 'Masih masa coba' : rupiah(Number(u.harga))], ['Belum dibayar', rupiah(Number(u.belum_dibayar))],
    ['Cabang', `${u.cabang} dari ${u.jatah.cabang}`], ['Karyawan aktif', `${u.karyawan} dari ${u.jatah.karyawan}`], ['Terdaftar', formatPanjang(u.dibuat)], ['Fitur tambahan', u.tambahan.map((t) => tambahan.find((x) => x.id === t)?.nama ?? t).join(', ') || 'Belum ada'],
  ];
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-5">
        {u.henti && <p className="rounded-3xl bg-peach px-6 py-4">Dihentikan {kapan(u.henti.waktu)}. Alasannya: {u.henti.alasan}</p>}
        <section aria-label="Langganan sekarang" className="rounded-[2rem] bg-white p-6 sm:p-8"><dl className="grid grid-cols-2 gap-x-5 gap-y-5 sm:gap-x-8">{fakta.map(([k, v]) => <div key={k}><dt className="text-base text-sekunder">{k}</dt><dd className="text-lg leading-snug font-bold tabular-nums">{v}</dd></div>)}</dl></section>
        <section aria-labelledby="tagihannya"><h2 id="tagihannya" className="px-3 pb-2 text-lg font-extrabold">Tagihannya</h2>{tagihan.length ? <Daftar>{tagihan.map((t, n) => <Baris key={t.id} n={n} judul={t.baris[0]!.nama} ket={`${t.nomor}, ${formatPanjang(t.terbit)}`} kanan={<><b>{rupiah(Number(t.total))}</b><StatusTagihan t={t} /></>} />)}</Daftar> : <p className="rounded-3xl bg-white p-6 text-sekunder">Belum pernah ada tagihan.</p>}{boleh('tagihan', 'ubah') && <Button asChild variant="secondary" className="mt-3"><Link href={`/tagihan?usaha=${u.id}`}>Bikin tagihan</Link></Button>}</section>
      </div>
      {ubah && <section aria-label="Tindakan" className="grid content-start gap-2.5 rounded-[2rem] bg-white p-6">
        <h2 className="pb-1 text-xl font-extrabold tracking-[-0.03em]">Mau diapain?</h2>
        {u.terhapus ? (atur ? <Button onClick={() => langsung(() => layanan.pulihkanUsaha(u.id), 'Usahanya balik lagi')}>Pulihin usaha ini</Button> : <p className="text-sekunder">Cuma yang boleh atur penuh yang bisa mulihin.</p>) : <>
          <Button variant="secondary" onClick={() => aturBuka('hari')}>Tambah hari</Button>
          <Button variant="secondary" onClick={() => aturBuka('paket')}>Ganti paket</Button>
          <Button variant="secondary" onClick={() => aturBuka('jatah')}>Atur jatah dan catatan</Button>
          <Button asChild variant="secondary"><Link href={`/usaha/${u.id}?bagian=tambahan`}>Atur fitur tambahan</Link></Button>
          {atur && <>{u.henti ? <Button onClick={() => langsung(() => layanan.lanjutkan(u.id), 'Usahanya aktif lagi')}>Aktifin lagi</Button> : <Button variant="ghost" onClick={() => aturBuka('henti')}>Hentikan sementara</Button>}<Button variant="ghost" className="text-bahaya" onClick={() => aturBuka('hapus')}>Hapus usaha</Button></>}
        </>}
      </section>}
      <Panel buka={buka === 'hari'} onBuka={() => aturBuka(null)} tengah judul="Tambah hari"><Formulir tombol="Tambah" kirim={(d) => layanan.perpanjang(u.id, Number(d('hari')), d('alasan'))} onBeres={(x) => beres(`Aktif sampai ${formatPanjang(x.berakhir)}`)}>{(s) => <><Isian label="Berapa hari?" name="hari" inputMode="numeric" defaultValue="7" salah={s.hari} /><Isian label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} /></>}</Formulir></Panel>
      <Panel buka={buka === 'paket'} onBuka={() => aturBuka(null)} tengah judul="Ganti paket" ket="Langsung pindah tanpa nunggu bayar. Tanggal habisnya tetap. Kalau harus bayar dulu, bikin tagihan aja.">
        <Formulir tombol="Pindahin sekarang" kirim={(d) => layanan.pindahPaket(u.id, d('paket'), d('siklus') as Siklus, d('alasan'))} onBeres={() => beres('Paketnya udah diganti')}>{(s) => <>
          <IsianPilih key={paket.length} label="Paket" name="paket" defaultValue={u.paket} salah={s.paket}>{paket.map((p) => <option key={p.id} value={p.id}>{p.nama}, {p.cabang} cabang dan {p.karyawan} karyawan</option>)}</IsianPilih>
          <IsianPilih label="Dibayar tiap" name="siklus" defaultValue={u.siklus}>{SIKLUS.map((x) => <option key={x.nilai} value={x.nilai}>{x.teks}</option>)}</IsianPilih>
          <Isian label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
        </>}</Formulir>
      </Panel>
      <Panel buka={buka === 'jatah'} onBuka={() => aturBuka(null)} judul="Jatah dan catatan"><FormKoleksi koleksi="usaha" awal={asliUsaha(u)} kosong={{}} onBeres={() => { aturBuka(null); onUbah(); }} kolom={[{ n: 'batas', gambar: (x, atur1, s) => <div className="grid gap-4"><Saklar nama="Jatah khusus" ket={`Paketnya ${u.nama_paket}. Nyalain kalau usaha ini boleh lebih dari paketnya.`} nyala={!!x.batas} onUbah={(ya) => atur1({ batas: ya ? { cabang: u.jatah.cabang, karyawan: u.jatah.karyawan } : null })} />{x.batas && <div className="grid grid-cols-2 gap-3">{(['cabang', 'karyawan'] as const).map((k) => <Isian key={k} label={k === 'cabang' ? 'Cabang' : 'Karyawan'} inputMode="numeric" value={String(x.batas![k])} onChange={(e) => atur1({ batas: { ...x.batas!, [k]: Number(e.target.value.replace(/\D/g, '').slice(0, 4)) } })} />)}</div>}<p role="alert" className="font-bold text-bahaya">{s.batas}</p></div> }, { n: 'catatan', label: 'Catatan tim', jenis: 'panjang', opsional: true, bantu: 'Cuma kelihatan di admin.' }]} /></Panel>
      <Panel buka={buka === 'henti'} onBuka={() => aturBuka(null)} tengah judul="Hentikan sementara" ket="Pemilik dan karyawannya nggak bisa masuk sampai diaktifin lagi. Datanya tetap aman."><Formulir tombol="Hentikan" ragam="destructive" kirim={(d) => layanan.hentikan(u.id, d('alasan'))} onBeres={() => beres('Usahanya dihentikan')}>{(s) => <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />}</Formulir></Panel>
      <Panel buka={buka === 'hapus'} onBuka={() => aturBuka(null)} tengah judul="Hapus usaha" ket="Hilang dari daftar dan nggak bisa dibuka pemiliknya. Masih bisa kamu pulihin dari saringan Dihapus."><Formulir tombol="Hapus" ragam="destructive" kirim={(d) => layanan.hapusUsaha(u.id, d('alasan'))} onBeres={() => beres('Usahanya dihapus')}>{(s) => <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />}</Formulir></Panel>
    </div>
  );
}
/** Kolom hitungan tidak ikut dikirim. */
const asliUsaha = ({ profil: _p, status: _s, cabang: _c, karyawan: _k, jatah: _j, nama_jenis: _n, nama_paket: _m, belum_dibayar: _b, tambahan: _t, daftar_cabang: _d, ...u }: BarisUsaha) => u;

function Pemilik({ u, onUbah }: { u: BarisUsaha; onUbah: () => void }) {
  const { boleh, khusus, jalankan } = useAdmin();
  const jenis = usePilihan('jenis');
  const kategori = usePilihan('kategori');
  const pola = usePilihan('pola');
  const kerja = (id: string) => pola.find((p) => p.id === jenis.find((j) => j.id === id)?.pola);
  const bantu = async (apa: 'keluarkan' | 'autentikator') => { const h = await jalankan(() => layanan.bantuAkun(u.id, apa)); kabari(h.ok ? (apa === 'keluarkan' ? 'Udah dikeluarin dari semua perangkat' : 'Autentikatornya udah dilepas') : h.galat.pesan); if (h.ok) onUbah(); };
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section aria-label="Data pemilik" className="rounded-[2rem] bg-white p-6 sm:p-8">
        <FormKoleksi<'profil'> key={JSON.stringify(u.profil)} koleksi="profil" awal={u.profil} kosong={{}} onBeres={onUbah} kolom={[
          { n: 'nama', label: 'Nama usaha', jenis: 'teks', maks: 80 }, { n: 'pemilik', label: 'Nama pemilik', jenis: 'teks', maks: 60 }, { n: 'nomor_wa', label: 'Nomor WA buat masuk', jenis: 'teks', maks: 20 }, { n: 'email', label: 'Email', jenis: 'teks', opsional: true },
          { n: 'jenis', gambar: (x, ubah, s) => <IsianPilih label="Jenis usaha" name="jenis" value={x.jenis} onChange={(e) => ubah({ jenis: e.target.value })} salah={s.jenis}>{kategori.map((k) => <optgroup key={k.id} label={k.nama}>{jenis.filter((j) => j.kategori === k.id).map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</optgroup>)}</IsianPilih> },
          { n: 'dampak', bila: (x: ProfilUsaha) => x.jenis !== u.profil.jenis, gambar: (x) => { const [a, b] = [kerja(u.profil.jenis), kerja(x.jenis)]; return <div className="rounded-3xl bg-krem p-5"><b>Menunya jadi: {b?.menu_utama.map((m) => m.label).join(', ')}</b><p className="pt-1 text-base">{a?.id === b?.id ? 'Cara kerjanya tetap sama, cuma fitur awalnya yang beda.' : `Sebelumnya: ${a?.menu_utama.map((m) => m.label).join(', ')}. Menu lama yang masih ada isinya tetap bisa dibuka.`}</p></div>; } },
        ]} />
      </section>
      {khusus('data_usaha') && boleh('usaha') && <section aria-label="Bantu akun" className="grid content-start gap-3 rounded-[2rem] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-extrabold tracking-[-0.03em]">Bantu pemilik masuk</h2>
        <p className="text-sekunder">Pastiin dulu kalau ini beneran pemiliknya. Kami nggak pernah bisa lihat atau minta kata sandinya.</p>
        <Button variant="secondary" onClick={() => bantu('keluarkan')}>Keluarin semua perangkat</Button>
        <Button variant="secondary" onClick={() => bantu('autentikator')}>Lepas autentikator</Button>
        <p className="rounded-2xl bg-abu px-5 py-4 text-base">Lupa kata sandi? Pemiliknya bisa ganti sendiri dari halaman masuk. Kirim kode dari sini baru bisa setelah pengirim email disambungkan.</p>
        {u.sesi_dicabut && <p className="text-base text-sekunder">Terakhir dikeluarin {kapan(u.sesi_dicabut)}.</p>}
      </section>}
    </div>
  );
}
function Riwayat({ id }: { id: string }) {
  const dari = useAmbil('catatan', () => layanan.catatan());
  const [punya, tagihan, pesanan] = [usePilihan('punya'), usePilihan('tagihan'), usePilihan('pesanan')];
  const milik = new Set([id, ...[...punya, ...tagihan, ...pesanan].filter((x) => x.usaha_id === id).map((x) => x.id)]);
  return <Ambil dari={dari}>{(isi) => { const x = isi.filter((c) => c.item && milik.has(c.item)); return x.length ? <Daftar>{x.map((c, n) => <Baris key={c.id} n={Math.min(n, 12)} judul={c.teks} ket={`${c.oleh}, ${kapan(c.waktu)}${c.alasan ? `. ${c.alasan}` : ''}`} />)}</Daftar> : <Keadaan gambar="label" judul="Belum pernah diubah">Semua yang tim lakukan ke usaha ini bakal muncul di sini.</Keadaan>; }}</Ambil>;
}
