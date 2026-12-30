'use client';
import { useSearchParams } from 'next/navigation';
import { kapan } from '@bantu/data/waktu';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import type { Sambungan, Setelan } from '@bantu/data/tipe-admin';
import { Bagian, Judul, Saklar, useBagian } from '@/komponen/alat';
import { DARI_SERVER } from '@/komponen/layanan';
import { KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { NomorWa } from './nomor-wa';

const BAGIAN = [{ kunci: 'pengaturan', nama: 'Pengaturan' }, { kunci: 'wa', nama: 'Nomor WA' }, { kunci: 'obrolan', nama: 'WA obrolan' }, { kunci: 'sambungan', nama: 'Sambungan luar' }];
export function HalamanSistem() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Aturan yang berlaku buat semua usaha.">Pengaturan sistem</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'pengaturan' ? <Pengaturan /> : kini === 'wa' ? <NomorWa /> : kini === 'obrolan' ? <NomorWa key="obrolan" nomor="obrolan" /> : <SemuaSambungan />}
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
/** Yang kuncinya beneran dipakai server dari sini. Sama dengan `wired` di server. */
const BISA_DARI_SINI = new Set(['ai']);
const STATUS = { mati: ['Mati', 'biasa'], uji: ['Uji coba', 'tunggu'], nyala: ['Nyala', 'aman'] } as const;
function SemuaSambungan() {
  const kolom: Kolom<Sambungan>[] = [
    { n: 'guna', gambar: (x) => <div className="rounded-3xl bg-abu p-5"><p>{x.guna}</p><p className="pt-2 text-base text-sekunder">Kalau lagi gangguan: {x.cadangan}</p></div> },
    { n: 'penyedia', gambar: (x, ubah, s) => <IsianPilih label="Penyedia" name="penyedia" value={x.penyedia} salah={s.penyedia} onChange={(e) => ubah({ penyedia: e.target.value })}><option value="">Belum dipilih</option>{x.calon.map((c) => <option key={c}>{c}</option>)}</IsianPilih> },
    { n: 'kunci', bila: (x) => BISA_DARI_SINI.has(x.id), gambar: (x, ubah, s) => <Isian label={x.kunci_diganti ? 'Ganti kuncinya' : 'Kunci dari penyedianya'} opsional={!!x.kunci_diganti} name="kunci" type="password" autoComplete="off" spellCheck={false} salah={s.kunci} bantu={`${x.kunci_diganti && x.kunci_diganti !== 'ya' ? `Udah kepasang, terakhir diganti ${kapan(x.kunci_diganti)}. ` : ''}${DARI_SERVER ? 'Disimpan terkunci di server dan nggak pernah ditampilin lagi.' : 'Versi percobaan: jangan isi kunci asli, isinya nggak disimpan.'}`} onChange={(e) => ubah((DARI_SERVER ? { kunci: e.target.value.trim() || undefined } : { kunci_diganti: e.target.value ? 'ya' : x.kunci_diganti }) as Partial<Sambungan>)} /> },
    { n: 'status', bila: (x) => BISA_DARI_SINI.has(x.id), label: 'Status', jenis: 'pilih', opsi: [{ nilai: 'mati', teks: 'Mati' }, { nilai: 'uji', teks: 'Uji coba' }, { nilai: 'nyala', teks: 'Nyala' }] },
    { n: 'lewat', bila: (x) => !BISA_DARI_SINI.has(x.id), gambar: () => <p className="rounded-2xl bg-krem px-5 py-4">Yang ini kuncinya dipasang di pengaturan server, bukan dari layar ini.</p> },
  ];
  return <KelolaKoleksi koleksi="sambungan" kosong={{}} kolom={() => kolom} cari={(s) => `${s.nama} ${s.guna}`} baris={(s) => ({ judul: s.nama, ket: s.penyedia || s.guna, kanan: <Lencana nada={STATUS[s.status][1]}>{STATUS[s.status][0]}</Lencana> })} />;
}
