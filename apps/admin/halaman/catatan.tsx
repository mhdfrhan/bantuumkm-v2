'use client';
import { useState } from 'react';
import { Bilah, Cari } from '@bantu/ui/components/alat';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { kabari } from '@bantu/ui/components/kabar';
import { Tabel } from '@bantu/ui/components/tabel';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { MENU_ADMIN } from '@bantu/data/admin-izin';
import type { Antrean, Catatan, MenuAdmin } from '@bantu/data/tipe-admin';
import { Bagian, Judul, Saring, TombolUnduh, useBagian } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

export function HalamanCatatan() {
  const antre = useAmbil('antrean', () => layanan.antrean());
  const semua = [{ kunci: 'riwayat', nama: 'Riwayat' }, { kunci: 'menunggu', nama: 'Menunggu', jumlah: antre.data?.length }];
  const kini = useBagian(semua);
  return (
    <>
      <Judul ket="Semua yang tim lakukan tercatat di sini dan nggak bisa dihapus.">Catatan</Judul>
      <Bagian semua={semua} kini={kini} />
      {kini === 'riwayat' ? <Riwayat /> : <Ambil dari={antre}>{(isi) => <Menunggu isi={isi} ulang={antre.ulang} />}</Ambil>}
    </>
  );
}
function Riwayat() {
  const dari = useAmbil('catatan', () => layanan.catatan());
  const [menu, aturMenu] = useState<MenuAdmin | 'semua'>('semua');
  const [teks, aturTeks] = useState('');
  const [tampil, aturTampil] = useState(50);
  const [buka, aturBuka] = useState<Catatan | null>(null);
  return (
    <Ambil dari={dari}>{(semua) => {
      const t = teks.trim().toLowerCase();
      const isi = semua.filter((c) => (menu === 'semua' || c.menu === menu) && (!t || `${c.teks} ${c.oleh} ${c.alasan}`.toLowerCase().includes(t)));
      const ada = MENU_ADMIN.filter((m) => semua.some((c) => c.menu === m.kunci));
      return (
        <>
          <Bilah><Cari nilai={teks} onUbah={aturTeks} teks="Siapa atau apa" /><TombolUnduh apa="catatan" baris={() => [['Waktu', 'Siapa', 'Menu', 'Apa', 'Alasan'], ...isi.map((c) => [c.waktu, c.oleh, c.menu, c.teks, c.alasan])]} /></Bilah>
          {ada.length > 1 && <Saring label="Menu" nilai={menu} onUbah={aturMenu} opsi={[{ nilai: 'semua', teks: 'Semua' }, ...ada.map((m) => ({ nilai: m.kunci, teks: m.nama }))]} />}
          {isi.length ? <Tabel label="Riwayat perubahan" isi={isi.slice(0, tampil)} onTekan={aturBuka} kolom={[{ judul: 'Apa yang diubah', isi: (c) => c.teks }, { judul: 'Siapa', isi: (c) => c.oleh, lebar: 'w-1/5' }, { judul: 'Kapan', isi: (c) => <span className="text-sekunder">{kapan(c.waktu)}</span>, lebar: 'w-44' }, { judul: 'Alasannya', isi: (c) => c.alasan, lebar: 'w-1/4' }]} /> : <Keadaan gambar="label" judul="Belum ada catatan">Begitu ada yang diubah, munculnya di sini.</Keadaan>}
          {isi.length > tampil && <Button variant="secondary" className="mt-4 w-full" onClick={() => aturTampil((x) => x + 50)}>Lihat lebih lama</Button>}
          <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul="Rincian perubahan">{buka && <Rincian key={buka.id} c={buka} onBeres={() => { aturBuka(null); dari.ulang(); }} />}</Panel>
        </>
      );
    }}</Ambil>
  );
}
const NAMA: Record<string, string> = { rilis: 'Rilis', peserta: 'Peserta uji coba', lingkup: 'Berlaku buat', isi: 'Isi', butuh: 'Syarat', letak: 'Letak menu', hasil: 'Yang didapat', berhenti: 'Kalau berhenti', sampai: 'Aktif sampai', tahan: 'Ditahan', lepas: 'Dilepas', resi: 'Nomor resi', seri: 'Nomor seri', cocok: 'Cocok sama', garansi_bulan: 'Garansi bulan', berseri: 'Pakai nomor seri', jangkar: 'Tanggal tagih', disarankan: 'Fitur yang ditawarin', nilai: 'Isi', harga: 'Harga', nama: 'Nama', alur: 'Urutan kerja', menu_utama: 'Menu utama', modul_tambahan: 'Fitur langsung nyala', modul_opsional: 'Fitur pilihan', hak: 'Akses', khusus: 'Izin khusus', nyala: 'Nyala', dijual: 'Dijual', tampil: 'Tampil', kata_kunci: 'Kata kunci', pola: 'Cara kerja', kategori: 'Kelompok', nomor_wa: 'Nomor WA', harga_per: 'Dijual per', kunci_diganti: 'Kunci diganti', harga_kelompok: 'Harga kelompok', berakhir: 'Aktif sampai', jatuh_tempo: 'Jatuh tempo', batas: 'Jatah khusus' };
const judul = (k: string) => NAMA[k] ?? (k.charAt(0).toUpperCase() + k.slice(1)).replaceAll('_', ' ');
const tulis = (x: unknown): string => (x === null || x === undefined || x === '' || (Array.isArray(x) && !x.length) ? 'Kosong' : x === true ? 'Ya' : x === false ? 'Tidak' : Array.isArray(x) ? x.map(tulis).join(', ') : typeof x === 'object' ? Object.entries(x).filter(([k]) => k !== 'id').map(([k, v]) => `${judul(k)}: ${tulis(v)}`).join(', ') : String(x));
function Rincian({ c, onBeres }: { c: Catatan; onBeres: () => void }) {
  const { jalankan, boleh } = useAdmin();
  const [galat, aturGalat] = useState<{ kode: string; pesan: string } | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [a, b] = [c.sebelum as Record<string, unknown> | null, c.sesudah as Record<string, unknown> | null];
  const beda = [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].filter((k) => k !== 'id' && JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]));
  const balik = async (paksa: boolean) => { aturSibuk(true); const h = await jalankan(() => layanan.kembalikan(c.id, paksa)); aturSibuk(false); if (h.ok) { kabari('Udah dibalikin'); onBeres(); } else aturGalat(h.galat); };
  return (
    <>
      <div><p className="text-lg font-bold">{c.teks}</p><p className="text-sekunder">{c.oleh}, {kapan(c.waktu)}</p>{c.alasan && <p className="pt-1">Alasannya: {c.alasan}</p>}</div>
      {beda.length > 0 && <dl className="grid gap-2">{beda.map((k) => <div key={k} className="rounded-3xl bg-abu p-5 [overflow-wrap:anywhere]"><dt className="font-bold">{judul(k)}</dt>{a && <dd className="pt-1 text-sekunder"><span className="sr-only">Sebelumnya </span><s>{tulis(a[k])}</s></dd>}{b && <dd className="pt-1"><span className="sr-only">Jadi </span>{tulis(b[k])}</dd>}</div>)}</dl>}
      <p role="alert" className="font-bold not-empty:rounded-2xl not-empty:bg-peach not-empty:px-5 not-empty:py-4">{galat?.pesan}</p>
      {c.bisa_balik && boleh(c.menu, 'ubah') && (galat?.kode === 'sudah_berubah' ? <Button size="lg" variant="destructive" disabled={sibuk} onClick={() => balik(true)}>Tetap balikin</Button> : <Button size="lg" disabled={sibuk} onClick={() => balik(false)}>Balikin ke sebelumnya</Button>)}
    </>
  );
}
function Menunggu({ isi, ulang }: { isi: Antrean[]; ulang: () => void }) {
  const { jalankan, sesi } = useAdmin();
  const [sibuk, aturSibuk] = useState(false);
  const putus = async (q: Antrean, setuju: boolean) => { aturSibuk(true); const h = await jalankan(() => layanan.putuskan(q.id, setuju)); aturSibuk(false); kabari(h.ok ? (setuju ? 'Udah disetujui' : 'Udah dibatalin') : h.galat.pesan); ulang(); };
  if (!isi.length) return <Keadaan gambar="kopi" judul="Nggak ada yang nunggu">Perubahan yang dijadwalkan atau perlu disetujui bakal muncul di sini.</Keadaan>;
  return <Daftar>{isi.map((q, n) => <Baris key={q.id} n={n} judul={q.teks} ket={`${q.oleh}, ${kapan(q.dibuat)}${q.mulai ? `. Mulai ${kapan(q.mulai)}` : ''}`} kanan={<Lencana nada="tunggu">{q.menunggu === 'setuju' ? 'Perlu disetujui' : 'Terjadwal'}</Lencana>}
    bawah={<div className="flex flex-wrap gap-2">{q.menunggu === 'setuju' && (q.oleh_id === sesi.anggota.id ? <p className="self-center text-base text-sekunder">Harus disetujui orang lain.</p> : <Button size="sm" disabled={sibuk} onClick={() => putus(q, true)}>Setujui</Button>)}<Button size="sm" variant="ghost" disabled={sibuk} onClick={() => putus(q, false)}>{q.oleh_id === sesi.anggota.id ? 'Batalin' : 'Tolak'}</Button></div>} />)}</Daftar>;
}
