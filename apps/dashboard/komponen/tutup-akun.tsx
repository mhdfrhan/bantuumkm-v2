'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { formatPanjang } from '@bantu/data/waktu';
import type { UsahaTutup } from '@bantu/data/tipe';
import { Formulir } from './alat';
import { layanan } from './layanan';
import { Ambil, keluarAkun, useAmbil, useRuang } from './ruang';

/** Dipakai kabar di atas halaman dan di Akunku. */
export function useBatalTutup() {
  const { muatUlang } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  return { sibuk, batal: async (id?: string) => {
    aturSibuk(true);
    const h = await layanan.batalTutup(id);
    if (h.ok) { await muatUlang(); kabari('Usahamu jalan lagi'); } else ingatkan(h.galat.pesan);
    aturSibuk(false);
    return h.ok;
  } };
}
export function TutupAkun() {
  const [buka, aturBuka] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => aturBuka(true)}>Tutup akun</Button>
      <Panel buka={buka} onBuka={aturBuka} judul="Tutup akun">{buka && <Isi onTutup={() => aturBuka(false)} />}</Panel>
    </>
  );
}
function Isi({ onTutup }: { onTutup: () => void }) {
  const dari = useAmbil('tutup-akun', layanan.bacaTutup);
  return <Ambil dari={dari}>{(semua) => (semua[0] ? <Usaha u={semua[0]} onTutup={onTutup} /> : <Akun />)}</Ambil>;
}
function Usaha({ u, onTutup }: { u: UsahaTutup; onTutup: () => void }) {
  const { muatUlang } = useRuang();
  const { sibuk, batal } = useBatalTutup();
  if (u.hapus_pada) return (
    <>
      <p><b>{u.nama}</b> lagi ditutup. Datanya dihapus {formatPanjang(u.hapus_pada)}. Sebelum itu kamu masih bisa lihat dan unduh catatannya.</p>
      <Button disabled={sibuk} onClick={async () => { if (await batal(u.id)) onTutup(); }}>Batal tutup</Button>
    </>
  );
  const kurang = [
    ...(u.kasir_buka ? [{ teks: u.kasir_buka > 1 ? `${u.kasir_buka} kasir masih buka. Tutup dulu semuanya.` : 'Kasirnya masih buka. Tutup dulu.', ke: '/kas', tombol: 'Buka Kas' }] : []),
    ...(u.ada_uang ? [{ teks: 'Masih ada uangmu di kami. Cairin saldonya atau tunggu uang baliknya beres.', ke: '/paket', tombol: 'Lihat Paket' }] : []),
  ];
  return (
    <>
      <p>Menutup akunmu berarti menutup <b>{u.nama}</b>. Begitu ditekan, ini yang terjadi:</p>
      <ul className="grid list-disc gap-2 pl-6">
        <li>Usahanya langsung berhenti, dan semua karyawan keluar.</li>
        <li>Tautan nota, menu meja, booking, dan layar dapur mati.</li>
        <li>Ada 30 hari buat berubah pikiran. Selama itu kamu masih bisa lihat dan unduh catatannya.</li>
        <li>Sesudah 30 hari, nama, nomor, alamat, dan foto dihapus. Catatan uangnya tinggal angka.</li>
        <li>Paketmu sampai {formatPanjang(u.bayar_sampai)}. Sisanya nggak otomatis dibalikin. <Link className="tautan" href="/paket">Cek uang balik</Link></li>
      </ul>
      {kurang.length ? kurang.map((k) => <div key={k.ke} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-krem py-4 pr-4 pl-6"><p className="min-w-0 flex-1 basis-52">{k.teks}</p><Button asChild variant="putih"><Link href={k.ke}>{k.tombol}</Link></Button></div>) : <>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-abu py-4 pr-4 pl-6"><p className="min-w-0 flex-1 basis-52">Simpan dulu catatanmu. Unduhnya ada di tiap laporan.</p><Button asChild variant="putih"><Link href="/laporan">Buka Laporan</Link></Button></div>
        <Formulir tombol="Tutup usaha ini" kirim={(d) => layanan.tutupAkun({ usaha_id: u.id, nama: d('nama'), kata_sandi: d('kata_sandi') })} onBeres={async () => { onTutup(); await muatUlang(); kabari('Usahanya ditutup. Masih bisa batal 30 hari'); }}>{(salah) => <>
          <Isian label={`Ketik ${u.nama}`} name="nama" autoComplete="off" salah={salah.nama} />
          <IsianSandi label="Kata sandimu" name="kata_sandi" autoComplete="current-password" salah={salah.kata_sandi} />
        </>}</Formulir>
      </>}
    </>
  );
}
function Akun() {
  const router = useRouter();
  return (
    <>
      <p>Akunmu langsung ditutup dan nggak bisa dibalikin. Nomormu dilepas, jadi bisa dipakai daftar lagi. Catatan kerjamu tetap ada di usaha tempat kamu kerja.</p>
      <Formulir tombol="Tutup akunku" kirim={(d) => layanan.tutupAkun({ usaha_id: null, nama: '', kata_sandi: d('kata_sandi') })} onBeres={() => void keluarAkun(router)}>{(salah) => <IsianSandi label="Kata sandimu" name="kata_sandi" autoComplete="current-password" salah={salah.kata_sandi} />}</Formulir>
    </>
  );
}
