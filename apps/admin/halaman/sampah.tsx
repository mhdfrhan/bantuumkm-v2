'use client';
import { useState } from 'react';
import { kapan } from '@bantu/data/waktu';
import type { Koleksi, SampahAdmin } from '@bantu/data/tipe-admin';
import type { Hasil } from '@bantu/data/tipe';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { MENU_KOLEKSI } from '@bantu/data/admin-izin';
import { Judul, TombolYakin } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const NAMA: Partial<Record<Koleksi, string>> = { paket: 'Paket', tambahan: 'Fitur tambahan', perangkat: 'Perangkat', set: 'Set perangkat', promo: 'Kode promo', tanya: 'Tanya jawab', bahan: 'Bahan jawaban AI', poster: 'Poster', pengumuman: 'Pengumuman', insiden: 'Gangguan', peran: 'Peran', anggota: 'Orang di tim', kategori: 'Kelompok usaha', jenis: 'Jenis usaha', modul: 'Fitur' };
const sebut = (x: SampahAdmin) => `${NAMA[x.koleksi] ?? 'Lainnya'}${x.oleh && `, dihapus ${x.oleh}`}. ${kapan(x.waktu)}`;
/** Yang dihapus tim nunggu di sini. Uang dan catatan nggak pernah masuk sini, karena memang nggak bisa dihapus. */
export function HalamanSampah() {
  const { jalankan, boleh } = useAdmin();
  const dari = useAmbil('sampah', () => layanan.sampah());
  const [dibuka, aturDibuka] = useState<SampahAdmin | null>(null);
  const [tampil, aturTampil] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  async function kerjakan(f: () => Promise<Hasil<null>>, teks: string) {
    aturSibuk(true); aturGalat(null);
    const h = await jalankan(f);
    aturSibuk(false);
    if (!h.ok) { aturGalat(h.galat.pesan); return; }
    aturTampil(false); dari.ulang(); kabari(teks);
  }
  return (
    <>
      <Judul ket="Yang dihapus tim nunggu di sini. Pelanggan yang dihapus ada di menu Usaha.">Sampah</Judul>
      <Ambil dari={dari}>{(isi) => isi.length ? <Daftar>{isi.map((x, n) => <Baris key={`${x.koleksi}${x.id}`} n={Math.min(n, 12)} judul={x.nama} ket={sebut(x)} onTekan={() => { aturGalat(null); aturDibuka(x); aturTampil(true); }} />)}</Daftar> : <Keadaan gambar="dus" judul="Sampahnya kosong">Yang kamu hapus bakal muncul di sini, jadi salah hapus pun bisa dibalikin.</Keadaan>}</Ambil>
      <Panel buka={tampil} onBuka={aturTampil} tengah judul={dibuka?.nama ?? ''} ket={dibuka ? sebut(dibuka) : undefined}>{dibuka && <>
        {boleh(MENU_KOLEKSI[dibuka.koleksi], 'atur') ? <Button size="lg" disabled={sibuk} onClick={() => void kerjakan(() => layanan.pulihkan(dibuka.koleksi, dibuka.id), `${dibuka.nama} udah balik lagi`)}>{sibuk ? 'Sebentar' : 'Pulihkan'}</Button> : <p className="rounded-2xl bg-krem px-5 py-4">Peranmu cuma bisa lihat bagian ini.</p>}
        {dibuka.bisa_buang && <TombolYakin teks="Buang selamanya" yakin="Yakin? Ini nggak bisa dibalikin" disabled={sibuk} onYakin={() => kerjakan(() => layanan.buang(dibuka.koleksi, dibuka.id), `${dibuka.nama} dibuang selamanya`)} />}
        <GalatUmum pesan={galat} />
      </>}</Panel>
    </>
  );
}
