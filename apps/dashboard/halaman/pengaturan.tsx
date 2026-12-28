'use client';
import { useState } from 'react';
import Link from 'next/link';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { BARIS_ISIAN, Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Susun } from '@bantu/ui/components/susun';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { idBaru } from '@bantu/data/hitung';
import { PAPAN_DOKUMEN, kataLangganan } from '@bantu/data/langganan';
import { PEMILIK } from '@bantu/data/peran';
import { cariModul, cariSub, semuaSub } from '@bantu/data/peta';
import { jenisTampil } from '@bantu/data/sembunyi';
import { daftarWadah, khas } from '@bantu/data/khas';
import type { JamRamai, KelompokHarga } from '@bantu/data/tipe';
import { angkaSaja, Formulir, TombolYakin } from '@/komponen/alat';
import { AturBooking, useBisaBooking } from '@/komponen/booking';
import { AturDokumen } from '@/komponen/dokumen';
import { AturNota } from '@/komponen/atur-nota';
import { GalatUmum } from '@/komponen/galat-umum';
import { AturAlur } from '@/komponen/atur-alur';
import { PilihHari } from '@/komponen/hari';
import { contoh, layanan } from '@/komponen/layanan';
import { Akunku } from '@/komponen/akunku';
import { AturBiaya } from '@/komponen/biaya';
import { AturPoin } from '@/komponen/poin';
import { useAmbil, useRuang } from '@/komponen/ruang';

const CARA_SALES = [{ nilai: 'usaha', teks: 'Usaha' }, { nilai: 'bagi', teks: 'Dibagi' }, { nilai: 'sales', teks: 'Sales' }] as const;
/** Kelompok harga dan aturan tambahan harga dari sales, disimpan sekaligus. */
function AturHarga() {
  const { bisnis, muatUlang } = useRuang();
  const [kelompok, aturKelompok] = useState<KelompokHarga[]>(bisnis.kelompok_harga ?? []);
  const [cara, aturCara] = useState(bisnis.sales?.cara ?? 'usaha');
  const ubah = (n: number, isi: Partial<KelompokHarga>) => aturKelompok(kelompok.map((x, i) => (i === n ? { ...x, ...isi } : x)));
  const hilang = (bisnis.kelompok_harga ?? []).filter((k) => !kelompok.some((x) => x.id === k.id));
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(3)}>
      <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Harga khusus</h2><p className="pt-1 pb-5 text-sekunder">Bikin kelompoknya di sini, harganya diisi di tiap barang.</p>
      <Formulir tombol="Simpan harga khusus" kirim={(d) => layanan.aturHarga(bisnis.id, { kelompok, sales: { cara, persen: cara === 'bagi' ? Number(d('persen') || 'x') : bisnis.sales?.persen ?? 50 } })} onBeres={async (b) => { aturKelompok(b.kelompok_harga ?? []); await muatUlang(); kabari('Harga khususnya disimpan'); }}>
        {(salah) => <>
          <fieldset className="min-w-0"><legend className="pb-2 font-bold">Kelompok harga</legend>
            <ul className="grid gap-2">{kelompok.map((k, n) => <li key={k.id} className="grid grid-cols-[1fr_3rem] gap-2 rounded-3xl bg-abu p-3"><input aria-label={`Nama kelompok ${n + 1}`} placeholder="Langganan" maxLength={30} value={k.nama} onChange={(e) => ubah(n, { nama: e.target.value })} className="h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau" /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus kelompok ${n + 1}`} onClick={() => aturKelompok(kelompok.filter((_, i) => i !== n))}><Trash2Icon /></Button><select aria-label={`Dipakai buat, kelompok ${n + 1}`} value={k.asal ? 'aplikasi' : 'orang'} onChange={(e) => ubah(n, { asal: e.target.value === 'aplikasi' })} className="col-span-2 h-12 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau"><option value="orang">Buat pelanggan tertentu</option><option value="aplikasi">Buat aplikasi pesan antar</option></select></li>)}</ul>
            <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => aturKelompok([...kelompok, { id: idBaru(), nama: '', asal: false }])}><PlusIcon />Tambah kelompok</Button>
            {hilang.length > 0 && <p className="mt-3 rounded-2xl bg-peach px-5 py-4">Harga {hilang.map((k) => k.nama).join(', ')} di semua barang ikut dilepas waktu disimpan.</p>}
            <p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah.kelompok}</p></fieldset>
          <Pilihan nama="cara_sales" label="Kalau sales jual lebih mahal, selisihnya buat siapa?" opsi={CARA_SALES} nilai={cara} onUbah={aturCara} className="grid-cols-3" />
          {cara === 'bagi' && <Isian label="Bagian sales" name="persen" inputMode="numeric" defaultValue={String(bisnis.sales?.persen ?? 50)} bantu="Dalam persen. Sisanya buat usaha." salah={salah.persen} />}
          {cara !== 'usaha' && <p className="text-base text-sekunder">Haknya baru jadi milik sales setelah pembelinya bayar. Aturan baru cuma berlaku buat nota berikutnya.</p>}
        </>}
      </Formulir>
    </section>
  );
}
const KOLOM = 'h-12 min-w-0 rounded-xl border-2 border-transparent bg-white px-3 font-bold focus:border-hijau';
/** Harga yang nambah sendiri di jam sibuk, misalnya lapangan malam hari. */
function AturRamai() {
  const { bisnis, muatUlang } = useRuang();
  const [isi, aturIsi] = useState<JamRamai[]>(bisnis.jam_ramai ?? []);
  const ubah = (n: number, baru: Partial<JamRamai>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Tarif jam ramai</h2><p className="pt-1 pb-5 text-sekunder">Harganya nambah sendiri di jam ini. Kalau pesanannya cuma kena sebagian, yang nambah juga sebagian.</p>
      <Formulir tombol="Simpan jam ramai" kirim={() => layanan.aturJamRamai(bisnis.id, isi)} onBeres={async () => { await muatUlang(); kabari('Jam ramainya disimpan'); }}>{(salah) => <>
        <ul className="grid gap-3">{isi.map((x, n) => <li key={n} className="grid gap-3 rounded-3xl bg-abu p-4">
          <PilihHari label={`Hari ramai ${n + 1}`} nilai={x.hari} onUbah={(hari) => ubah(n, { hari })} />
          <div className="grid grid-cols-2 gap-2"><label className="grid gap-1">Dari<input type="time" value={x.mulai} onChange={(e) => ubah(n, { mulai: e.target.value })} className={KOLOM} /></label><label className="grid gap-1">Sampai<input type="time" value={x.selesai} onChange={(e) => ubah(n, { selesai: e.target.value })} className={KOLOM} /></label></div>
          <div className="grid grid-cols-[7rem_1fr_3rem] gap-2"><select aria-label={`Cara nambah ${n + 1}`} value={x.jenis} onChange={(e) => ubah(n, { jenis: e.target.value as JamRamai['jenis'], nilai: '' })} className={KOLOM}><option value="rupiah">Rupiah</option><option value="persen">Persen</option></select><input aria-label={`Tambahan harga ${n + 1}`} inputMode="numeric" placeholder={x.jenis === 'persen' ? '20' : 'Rp0'} value={x.nilai && x.jenis === 'rupiah' ? rupiah(Number(x.nilai)) : x.nilai} onChange={(e) => ubah(n, { nilai: angkaSaja(e.target.value).slice(0, 9) })} className={KOLOM} /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus jam ramai ${n + 1}`} onClick={() => aturIsi(isi.filter((_, i) => i !== n))}><Trash2Icon /></Button></div>
          <p role="alert" className="font-bold text-bahaya empty:hidden">{salah[`ramai.${n}`]}</p></li>)}</ul>
        <Button type="button" variant="secondary" size="sm" className="w-fit" onClick={() => aturIsi([...isi, { hari: [1, 2, 3, 4, 5], mulai: '17:00', selesai: '22:00', jenis: 'rupiah', nilai: '' }])}><PlusIcon />Tambah jam ramai</Button><p role="alert" className="font-bold text-bahaya empty:hidden">{salah.ramai}</p></>}</Formulir>
    </section>
  );
}
function AturWadah() {
  const { bisnis, muatUlang } = useRuang();
  const [isi, aturIsi] = useState(() => daftarWadah(bisnis));
  const ubah = (n: number, baru: Partial<{ nama: string; jaminan: string }>) => aturIsi(isi.map((x, i) => (i === n ? { ...x, ...baru } : x)));
  return (
    <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Wadah titipan</h2><p className="pt-1 pb-5 text-sekunder">Yang dibawa pelanggan dan harus balik. Jaminannya buat satu buah, dan masih bisa diganti waktu dicatat.</p>
      <Formulir tombol="Simpan wadah" kirim={() => layanan.aturWadah(bisnis.id, isi)} onBeres={async () => { await muatUlang(); kabari('Wadahnya disimpan'); }}>{(salah) => <>
        <ul className="grid gap-2">{isi.map((x, n) => <li key={n} className={BARIS_ISIAN}><input aria-label={`Nama wadah ${n + 1}`} placeholder="Galon" maxLength={30} value={x.nama} onChange={(e) => ubah(n, { nama: e.target.value })} className={KOLOM} /><input aria-label={`Jaminan wadah ${n + 1}`} placeholder="Rp0" inputMode="numeric" value={Number(x.jaminan) ? rupiah(Number(x.jaminan)) : ''} onChange={(e) => ubah(n, { jaminan: angkaSaja(e.target.value).slice(0, 9) })} className={KOLOM} /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Hapus wadah ${n + 1}`} onClick={() => aturIsi(isi.filter((_, i) => i !== n))}><Trash2Icon /></Button></li>)}</ul>
        <Button type="button" variant="secondary" size="sm" className="w-fit" onClick={() => aturIsi([...isi, { nama: '', jaminan: '0' }])}><PlusIcon />Tambah wadah</Button><p role="alert" className="font-bold text-bahaya empty:hidden">{salah.wadah}</p></>}</Formulir>
    </section>
  );
}
export default function Pengaturan() {
  const { sesi, bisnis, peran, modul, aktif, kunciPaket, muatUlang } = useRuang();
  const [ubah, aturUbah] = useState(false);
  const [jenis, aturJenis] = useState(false);
  const [biaya, aturBiaya] = useState(false), [nota, aturNota] = useState(false);
  const [dariContoh] = useState(() => !!contoh && contoh.dibuka() !== null);
  const pemilik = peran === PEMILIK;
  const jadwal = aktif('jadwal');
  const bisaBooking = useBisaBooking();
  const { pengguna, langganan } = sesi;
  const status = kataLangganan(langganan);
  const profil: [string, string][] = [['Nama usaha', bisnis.nama], ['Jenis usaha', cariSub(bisnis.subkategori)?.nama ?? ''], ['Masuk sebagai', `${pengguna.nama}, ${sesi.penugasan[0]!.jabatan}`], ['Alamat di nota', bisnis.nota.alamat || 'Belum diisi'], ['Ucapan di nota', bisnis.nota.penutup || 'Belum diisi'], ['Nomor WA', pengguna.nomor_wa], ['Email', pengguna.email ?? 'Belum diisi']];
  return (
    <Susun mulai="lg">
      <section id="paket" className="animate-naik rounded-[2rem] bg-krem p-7 sm:p-9">
        <h2>Paket {langganan.paket}</h2><p className="text-[clamp(2.25rem,5vw,3.5rem)] leading-tight font-extrabold tracking-[-0.05em]">{status.judul}</p><p className="pt-1">{status.ket}</p>
        {pemilik && <Button asChild variant="putih" className="mt-5"><Link href="/paket">Paket dan tagihan</Link></Button>}
      </section>
      <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(1)}><h2 className="pb-2 text-2xl font-extrabold tracking-[-0.035em]">Keamanan akun</h2><Akunku /></section>
      <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(2)}>
        <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Profil usaha</h2>
        <dl className="mt-3">{profil.map(([l, n]) => <div key={l} className="flex min-h-13 flex-wrap items-center justify-between gap-x-6 border-b-2 border-abu py-2 last:border-0"><dt className="text-sekunder">{l}</dt><dd className="min-w-0 font-bold break-words">{n}</dd></div>)}</dl>
        {pemilik && <div className="mt-4 flex flex-wrap gap-2"><Button variant="secondary" onClick={() => aturUbah(true)}>Ganti nama usaha</Button><Button variant="secondary" onClick={() => aturNota(true)}>Atur nota</Button><Button variant="secondary" onClick={() => aturBiaya(true)}>Biaya di nota</Button><Button variant="ghost" onClick={() => aturJenis(true)}>Ganti jenis usaha</Button></div>}
      </section>
      <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(3)}>
        <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Menu yang aktif</h2><p className="pt-1 text-sekunder">Disusun dari jenis usahamu.</p>
        <ul className="mt-5 flex flex-wrap gap-2">{modul.filter((m) => cariModul(m.kunci)!.halaman).map((m, n) => <li key={m.kunci} style={urut(n)} className="animate-lompat rounded-xl bg-mint px-3.5 py-2 text-base font-bold">{cariModul(m.kunci)!.nama}</li>)}</ul>
        {pemilik && <Button asChild variant="secondary" className="mt-5"><Link href="/fitur">Atur fitur</Link></Button>}
      </section>
      {pemilik && <AturAlur />}
      {pemilik && <AturHarga />}
      {pemilik && kunciPaket('dokumen') === null && PAPAN_DOKUMEN.some((m) => aktif(m)) && <AturDokumen />}
      {pemilik && bisaBooking && kunciPaket('booking') === null && <AturBooking />}
      {pemilik && aktif('poin') && <AturPoin />}
      {pemilik && jadwal && <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Jeda antar janji</h2><p className="pt-1 pb-5 text-sekunder">Waktu buat beres-beres sebelum yang berikutnya. Janji yang terlalu mepet bakal ditolak.</p><Formulir tombol="Simpan jeda" kirim={(d) => layanan.aturJeda(bisnis.id, Number(d('jeda') || 'x'))} onBeres={async () => { await muatUlang(); kabari('Jedanya disimpan'); }}>{(salah) => <Isian label="Berapa menit?" name="jeda" inputMode="numeric" defaultValue={String(bisnis.jeda ?? 0)} salah={salah.jeda} />}</Formulir></section>}
      {pemilik && jadwal && !khas(bisnis.subkategori).kelas && <AturRamai />}
      {pemilik && (khas(bisnis.subkategori).wadah.length > 0 || !!bisnis.wadah?.length) && <AturWadah />}
      {/* Alat uji coba, nggak ada kalau datanya dari server. */}
      {contoh && <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}>
        <h2 className="text-2xl font-extrabold tracking-[-0.035em]">Data di browser ini</h2><p className="max-w-[64ch] pt-2 text-sekunder">Selama masa uji coba, semua yang kamu catat cuma tersimpan di browser ini. Orang lain nggak bisa lihat, dan datanya hilang kalau kamu hapus data browser.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {dariContoh && <TombolYakin teks="Balikin data contoh" yakin="Yakin? Perubahanmu di sini hilang" onYakin={() => { if (contoh?.ulangi()) location.assign('/ringkasan'); else ingatkan('Belum bisa dibalikin. Coba lagi, ya.'); }} />}
          <TombolYakin teks="Hapus semua data" yakin="Yakin? Semua usaha di browser ini hilang" onYakin={() => { contoh?.hapusSemua(); location.assign('/masuk'); }} />
        </div>
      </section>}
      <Panel buka={ubah} onBuka={aturUbah} judul="Ganti nama usaha" tengah>
        <Formulir tombol="Simpan" kirim={(d) => layanan.ubahBisnis(bisnis.id, { nama: d('nama'), nota: { alamat: bisnis.nota.alamat, telepon: bisnis.nota.telepon, penutup: bisnis.nota.penutup } })} onBeres={async () => { aturUbah(false); await muatUlang(); kabari('Udah disimpan'); }}>
          {(salah) => <>
            <Isian label="Nama usaha" name="nama" maxLength={80} defaultValue={bisnis.nama} salah={salah.nama} />
          </>}
        </Formulir>
      </Panel>
      <Panel buka={nota} onBuka={aturNota} judul="Atur nota" ket="Kepakai di nota cetak dan nota digital." luas>{nota && <AturNota onBeres={async () => { aturNota(false); await muatUlang(); }} />}</Panel>
      <Panel buka={biaya} onBuka={aturBiaya} judul="Biaya di nota" ket="Berlaku buat nota berikutnya. Semuanya boleh dikosongin.">{biaya && <AturBiaya onBeres={async () => { aturBiaya(false); await muatUlang(); }} />}</Panel>
      <Panel buka={jenis} onBuka={aturJenis} judul="Ganti jenis usaha" ket="Catatan lamamu nggak ada yang hilang.">{jenis && <GantiJenis onBeres={async (nama) => { aturJenis(false); await muatUlang(); kabari(`Menunya udah ngikutin ${nama}`); }} />}</Panel>
    </Susun>
  );
}

/** Lihat dulu yang berubah, baru pindah. */
function GantiJenis({ onBeres }: { onBeres: (nama: string) => Promise<void> }) {
  const { bisnis } = useRuang();
  const [cari, aturCari] = useState('');
  const [pilih, aturPilih] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const dari = useAmbil(`jenis|${pilih}`, () => layanan.pratinjauJenis(bisnis.id, pilih ?? bisnis.subkategori!));
  const kata = cari.trim().toLowerCase();
  const daftar = semuaSub.filter((s) => s.kunci !== bisnis.subkategori && jenisTampil(s) && (kata ? [s.nama, ...s.kata_kunci].some((x) => x.toLowerCase().includes(kata)) : s.pola === bisnis.pola)).slice(0, 12);
  if (!pilih) return <>
    <Isian label="Usahamu sekarang apa?" type="search" value={cari} onChange={(e) => aturCari(e.target.value)} placeholder="Cari, misalnya: ayam geprek" />
    <Daftar className="p-0 sm:p-0">{daftar.map((s, n) => <Baris key={s.kunci} n={n} judul={s.nama} ket={s.kata_kunci.slice(0, 3).join(', ')} onTekan={() => aturPilih(s.kunci)} />)}</Daftar>
    {!daftar.length && <p>Belum ketemu. Coba kata lain, atau <Link href="/bantuan" className="font-bold underline underline-offset-4">tanya tim kami</Link>.</p>}
  </>;
  const nama = cariSub(pilih)!.nama;
  const d = dari.data;
  const ganti = async () => { aturSibuk(true); aturGalat(null); const h = await layanan.gantiJenis(bisnis.id, pilih); aturSibuk(false); if (h.ok) await onBeres(nama); else aturGalat(h.galat.pesan); };
  return <>
    <p className="text-3xl font-extrabold tracking-[-0.04em]">{nama}</p>
    {!d ? <Memuat /> : d.halangan ? <><p className="rounded-2xl bg-peach px-5 py-4">{d.halangan}</p>{d.bantuan && <Button asChild size="lg"><Link href="/bantuan">Minta dibantu tim</Link></Button>}</> : <>
      {([['Menu baru', d.masuk, 'bg-mint'], ['Nggak muncul lagi', d.hilang, 'bg-krem'], ['Fitur tambahan yang nggak kepakai', d.berhenti, 'bg-peach']] as const).filter(([, x]) => x.length).map(([t, x, w]) => <div key={t}><b>{t}</b><ul className="mt-2 flex flex-wrap gap-2">{x.map((m) => <li key={m} className={`rounded-xl px-3.5 py-2 font-bold ${w}`}>{cariModul(m)?.nama ?? m}</li>)}</ul></div>)}
      {!d.masuk.length && !d.hilang.length && <p>Menunya sama aja, cuma pilihan awalnya yang ngikutin.</p>}
      <GalatUmum pesan={galat} />
      <Button size="lg" disabled={sibuk} onClick={() => void ganti()}>{sibuk ? 'Lagi disusun' : 'Ganti sekarang'}</Button>
    </>}
    <Button variant="ghost" onClick={() => aturPilih(null)}>Pilih yang lain</Button>
  </>;
}
