'use client';
import { useSearchParams } from 'next/navigation';
import { kapan } from '@bantu/ui/components/alat';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import type { Sambungan, Setelan } from '@bantu/data/tipe-admin';
import { Bagian, Judul, Saklar, useBagian } from '@/komponen/alat';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';

const BAGIAN = [{ kunci: 'pengaturan', nama: 'Pengaturan' }, { kunci: 'sambungan', nama: 'Sambungan luar' }];
export function HalamanSistem() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Aturan yang berlaku buat semua usaha.">Pengaturan sistem</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'pengaturan' ? <Pengaturan /> : <SemuaSambungan />}
    </>
  );
}
const baca = (s: Setelan, n = s.nilai) => (s.jenis === 'saklar' ? (n === 'ya' ? 'Nyala' : 'Mati') : s.jenis === 'pilih' ? s.opsi?.find((o) => o.nilai === n)?.teks ?? n : s.akhiran === '%' ? `${n}%` : [n || 'Belum diisi', s.akhiran].filter(Boolean).join(' '));
function Pengaturan() {
  const cari = useSearchParams().get('cari') ?? '';
  const kolom: Kolom<Setelan>[] = [{ n: 'nilai', gambar: (x, ubah, salah) => <div className="grid gap-3">
    {x.jenis === 'saklar' ? <><Saklar nama="Nyala" ket={x.keterangan} nyala={x.nilai === 'ya'} onUbah={(ya) => ubah({ nilai: ya ? 'ya' : 'tidak' })} /><p role="alert" className="font-bold text-bahaya">{salah.nilai}</p></>
      : x.jenis === 'pilih' ? <IsianPilih label={x.nama} bantu={x.keterangan} name="nilai" value={x.nilai} onChange={(e) => ubah({ nilai: e.target.value })} salah={salah.nilai}>{x.opsi?.map((o) => <option key={o.nilai} value={o.nilai}>{o.teks}</option>)}</IsianPilih>
        : <Isian label={x.akhiran ? `${x.nama} (${x.akhiran})` : x.nama} bantu={x.keterangan} name="nilai" autoComplete="off" inputMode={x.jenis === 'angka' ? 'numeric' : undefined} maxLength={x.jenis === 'teks' ? x.maks : 9} value={x.nilai} onChange={(e) => ubah({ nilai: x.jenis === 'angka' ? e.target.value.replace(/\D/g, '') : e.target.value })} salah={salah.nilai} />}
    <p className="text-base text-sekunder">Bawaannya: {baca(x, x.awal)}.{x.nilai !== x.awal && <> <button type="button" className="min-h-11 font-bold text-hijau underline underline-offset-4" onClick={() => ubah({ nilai: x.awal })}>Pakai bawaan</button></>}</p>
  </div> }];
  return <KelolaKoleksi key={cari} koleksi="sistem" awalCari={cari} jadwal kosong={{}} kolom={() => kolom} cari={(s) => `${s.nama} ${s.keterangan} ${s.kelompok}`} kelompok={(s) => s.kelompok} baris={(s) => ({ judul: s.nama, ket: s.keterangan, kanan: <b className="max-w-40 truncate sm:max-w-64">{baca(s)}</b> })} />;
}
const STATUS = { mati: ['Mati', 'biasa'], uji: ['Uji coba', 'tunggu'], nyala: ['Nyala', 'aman'] } as const;
function SemuaSambungan() {
  const kolom: Kolom<Sambungan>[] = [
    { n: 'guna', gambar: (x) => <div className="rounded-3xl bg-abu p-5"><p>{x.guna}</p><p className="pt-2 text-base text-sekunder">Kalau lagi gangguan: {x.cadangan}</p></div> },
    { n: 'penyedia', gambar: (x, ubah, s) => <IsianPilih label="Penyedia" name="penyedia" value={x.penyedia} salah={s.penyedia} onChange={(e) => ubah({ penyedia: e.target.value })}><option value="">Belum dipilih</option>{x.calon.map((c) => <option key={c}>{c}</option>)}</IsianPilih> },
    { n: 'kunci_diganti', gambar: (x, ubah) => <div className="grid gap-3"><Saklar nama={x.kunci_diganti && x.kunci_diganti !== 'ya' ? 'Tandai kuncinya baru diganti' : 'Tandai kuncinya udah dipasang'} ket={x.kunci_diganti && x.kunci_diganti !== 'ya' ? `Terakhir diganti ${kapan(x.kunci_diganti)}` : 'Belum pernah dipasang'} nyala={x.kunci_diganti === 'ya'} onUbah={(ya) => ubah({ kunci_diganti: ya ? 'ya' : null })} /><p className="rounded-2xl bg-krem px-5 py-4 text-base">Tempat isi kuncinya baru dibuka setelah server tersambung. Jangan tulis kunci asli di mana pun di versi percobaan ini.</p></div> },
    { n: 'status', label: 'Status', jenis: 'pilih', opsi: [{ nilai: 'mati', teks: 'Mati' }, { nilai: 'uji', teks: 'Uji coba' }, { nilai: 'nyala', teks: 'Nyala' }] },
  ];
  return <><p className="mb-4 rounded-3xl bg-krem px-6 py-4">Belum ada layanan luar yang beneran tersambung. Yang kamu atur di sini baru catatannya.</p><KelolaKoleksi koleksi="sambungan" kosong={{}} kolom={() => kolom} cari={(s) => `${s.nama} ${s.guna}`} baris={(s) => ({ judul: s.nama, ket: s.penyedia || s.guna, kanan: <Lencana nada={STATUS[s.status][1]}>{STATUS[s.status][0]}</Lencana> })} /></>;
}
