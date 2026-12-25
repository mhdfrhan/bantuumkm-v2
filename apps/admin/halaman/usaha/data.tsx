'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari, desimal } from '@bantu/ui/components/alat';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { angkaBiasa } from '@bantu/data/hitung';
import { PEMILIK } from '@bantu/data/peran';
import { cariModul, cariSub, peta } from '@bantu/data/peta';
import type { Barang, Belanja, Bisnis, Cabang, CaraBayar, Halaman, Hasil, Karyawan, Kerjaan, KirimBarang, Layanan, Pelanggan, Pengeluaran, Sampah, Transaksi } from '@bantu/data/tipe';
import { Formulir, Saklar, Saring } from '@/komponen/alat';
import { Huruf } from '@/komponen/koleksi';
import { bukaDataUsaha, layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const URUTAN = [['barang', 'Barang'], ['nota', 'Nota'], ['kerjaan', 'Pesanan dan kerjaan'], ['pelanggan', 'Pelanggan'], ['karyawan', 'Karyawan'], ['belanja', 'Belanja'], ['keluar', 'Uang keluar'], ['usaha', 'Nama dan nota'], ['cabang', 'Cabang'], ['fitur', 'Fitur'], ['sampah', 'Sampah'], ['aktivitas', 'Aktivitas']] as const;
type Apa = (typeof URUTAN)[number][0];
type P = { D: Layanan; bisnis: Bisnis; cabang: string; modul: string[]; onUbah: () => void };

export function DataUsaha({ id, onUbah }: { id: string; onUbah: () => void }) {
  const dari = useAmbil(`data|${id}`, () => bukaDataUsaha(id));
  const D = useMemo(() => layanan.data(id), [id]);
  const [apa, aturApa] = useState<Apa>('barang');
  const [cabang, aturCabang] = useState<string | null>(null);
  const [usaha, aturUsaha] = useState<string | null>(null);
  return (
    <Ambil dari={dari}>{({ bisnis: semua, modul: semuaModul }) => {
      const bisnis = semua.find((x) => x.id === usaha) ?? semua[0]!;
      const modul = semuaModul[bisnis.id] ?? [];
      const c = bisnis.cabang.some((x) => x.id === cabang) ? cabang! : bisnis.cabang[0]!.id;
      const p: P = { D, bisnis, cabang: c, modul, onUbah: () => { dari.ulang(); onUbah(); } };
      const papan = modul.filter((m) => cariModul(m)?.alur || cariSubPapan(bisnis) === m);
      const opsi = URUTAN.filter(([k]) => k !== 'kerjaan' || papan.length).map(([nilai, teks]) => ({ nilai, teks }));
      return (
        <>
          <p className="mb-4 rounded-3xl bg-krem px-6 py-4">Yang kamu ubah di sini langsung kena ke usahanya. Pemiliknya bisa lihat namamu di catatan aktivitas.</p>
          {semua.length > 1 && <Saring label="Usaha" opsi={semua.map((x) => ({ nilai: x.id, teks: x.nama }))} nilai={bisnis.id} onUbah={(x) => { aturUsaha(x); aturCabang(null); }} />}
          <Saring label="Data" opsi={opsi} nilai={apa} onUbah={aturApa} />
          {bisnis.cabang.length > 1 && ['barang', 'nota', 'kerjaan', 'belanja', 'keluar'].includes(apa) && <Saring label="Cabang" opsi={bisnis.cabang.map((x) => ({ nilai: x.id, teks: x.nama }))} nilai={c} onUbah={aturCabang} />}
          <div key={`${bisnis.id}|${apa}|${c}`}>
            {apa === 'barang' && <DataBarang {...p} />}{apa === 'nota' && <DataNota {...p} />}{apa === 'kerjaan' && papan.map((m) => <DataKerjaan key={m} {...p} papan={m} />)}{apa === 'pelanggan' && <DataPelanggan {...p} />}{apa === 'karyawan' && <DataKaryawan {...p} />}
            {apa === 'belanja' && <DataBelanja {...p} />}{apa === 'usaha' && <DataNamaNota {...p} />}{apa === 'sampah' && <DataSampah {...p} />}
            {apa === 'keluar' && <DataKeluar {...p} />}{apa === 'cabang' && <DataCabang {...p} />}{apa === 'fitur' && <DataFitur {...p} />}{apa === 'aktivitas' && <DataAktivitas {...p} />}
          </div>
        </>
      );
    }}</Ambil>
  );
}
const cariSubPapan = (b: Bisnis) => peta.pola.find((p) => p.kunci === b.pola)?.papan;

/** Daftar dengan pencarian dan satu panel. Dipakai semua jenis data. */
function Senarai<T extends { id: string }>({ kunci, ambil, cari, baris, judul, isi, tambah, kosong }: { kunci: string; ambil: () => Promise<Hasil<Halaman<T>>>; cari: (x: T) => string; baris: (x: T) => { judul: ReactNode; ket?: ReactNode; kanan?: ReactNode; depan?: ReactNode }; judul?: (x: T | null) => string; isi?: (x: T | null, beres: (teks: string) => void) => ReactNode; tambah?: string; kosong: string }) {
  const dari = useAmbil(kunci, ambil);
  const [teks, aturTeks] = useState('');
  const [buka, aturBuka] = useState<{ x: T | null } | null>(null);
  const [tampil, aturTampil] = useState(false);
  const lihat = (x: T | null) => { aturBuka({ x }); aturTampil(true); };
  return (
    <Ambil dari={dari}>{({ isi: semua }) => {
      const t = teks.trim().toLowerCase();
      const cocok = semua.filter((x) => !t || cari(x).toLowerCase().includes(t));
      return (
        <>
          {(semua.length > 5 || tambah) && <Bilah>{semua.length > 5 ? <Cari nilai={teks} onUbah={aturTeks} teks="Cari" /> : <span className="flex-1" />}{tambah && <Button onClick={() => lihat(null)}><PlusIcon />{tambah}</Button>}</Bilah>}
          {cocok.length ? <Daftar>{cocok.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} {...baris(x)} onTekan={isi ? () => lihat(x) : undefined} />)}</Daftar> : <Keadaan gambar="label" judul={t ? 'Nggak ketemu' : 'Masih kosong'}>{t ? 'Coba kata lain.' : kosong}</Keadaan>}
          {isi && <Panel buka={tampil} onBuka={aturTampil} judul={judul!(buka?.x ?? null)}>{buka && <div key={buka.x?.id ?? 'baru'} className="grid gap-5">{isi(buka.x, (pesan) => { aturTampil(false); kabari(pesan); dari.ulang(); })}</div>}</Panel>}
        </>
      );
    }}</Ambil>
  );
}
/** Satu tombol yang langsung jalan. Kalau ditolak, sebabnya ditampilkan di tempatnya. */
function Langsung({ teks, kirim, onBeres, bahaya }: { teks: string; kirim: () => Promise<Hasil<unknown>>; onBeres: () => void; bahaya?: boolean }) {
  const { jalankan } = useAdmin();
  const [salah, aturSalah] = useState('');
  const [sibuk, aturSibuk] = useState(false);
  return <div><Button type="button" variant={bahaya ? 'ghost' : 'secondary'} className={bahaya ? 'w-full text-bahaya' : 'w-full'} disabled={sibuk} onClick={async () => { aturSibuk(true); const h = await jalankan(kirim); aturSibuk(false); if (h.ok) onBeres(); else aturSalah(h.galat.pesan); }}>{teks}</Button><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{salah}</p></div>;
}

/** Semua isian barang dibawa lagi, supaya yang tidak tampil di sini tidak ikut hilang. */
const kirimUlang = (b: Barang): Omit<KirimBarang, 'stok' | 'varian'> => ({
  jenis: b.jenis, nama: b.nama, satuan_dasar: b.satuan_dasar, harga: b.satuan.find((s) => s.faktor === '1')?.harga ?? '0', kelompok: b.kelompok, modal: b.modal ?? null, batas_menipis: b.batas_menipis, satuan_lain: b.satuan.filter((s) => s.faktor !== '1').map((s) => ({ nama: s.nama, faktor: s.faktor, harga: s.harga })),
  grosir: b.grosir, minimum: b.minimum, kedaluwarsa: b.kedaluwarsa, resep: b.resep, promo: b.promo, harga_kelompok: b.harga_kelompok, isi_paket: b.isi_paket, hpp: b.hpp ? { biaya: b.hpp.biaya, susut: b.hpp.susut, hasil: b.hpp.hasil } : null,
});
function DataBarang({ D, cabang }: P) {
  return <Senarai<Barang> kunci={`d|barang|${cabang}`} ambil={() => D.barang(cabang, '')} kosong="Usaha ini belum masukin barang." tambah="Tambah barang" cari={(b) => `${b.nama} ${b.kelompok ?? ''}`} judul={(b) => b?.nama ?? 'Barang baru'}
    baris={(b) => ({ judul: b.nama, ket: [b.kelompok, b.stok !== null && `Sisa ${angkaBiasa(b.stok)} ${b.satuan_dasar}`].filter(Boolean).join(', '), kanan: b.arsip ? <Lencana>Disimpan</Lencana> : <b>{rupiah(Number(b.satuan[0]?.harga ?? 0))}</b>, depan: <Huruf teks={b.nama} mati={b.arsip} /> })}
    isi={(b, beres) => !b ? <Formulir tombol="Tambah" kirim={(d) => D.tambahBarang(cabang, { jenis: 'barang', nama: d('nama'), satuan_dasar: d('satuan'), harga: angkaSaja(d('harga')), stok: desimal(d('stok')) || null, kelompok: d('kelompok') || null })} onBeres={() => beres('Barangnya udah masuk')}>{(s) => <><Isian label="Nama" name="nama" maxLength={80} salah={s.nama} /><Isian label="Dijual per" name="satuan" placeholder="pcs, kg, meter" maxLength={20} salah={s.satuan_dasar} /><Isian label="Harga" name="harga" inputMode="numeric" salah={s.harga} /><Isian label="Stok" opsional name="stok" inputMode="decimal" salah={s.stok} /><Isian label="Kelompok" opsional name="kelompok" maxLength={40} /></>}</Formulir>
      : b.arsip ? <Langsung teks="Balikin ke daftar" kirim={() => D.pulihkanBarang(cabang, b.id)} onBeres={() => beres('Barangnya balik lagi')} /> : <>
      <Formulir tombol="Simpan" kirim={(d) => D.ubahBarang(cabang, b.id, { ...kirimUlang(b), nama: d('nama'), kelompok: d('kelompok') || null, harga: angkaSaja(d('harga')), satuan_lain: b.satuan.filter((s) => s.faktor !== '1').map((s) => ({ nama: s.nama, faktor: s.faktor, harga: angkaSaja(d(`harga_${s.id}`)) })) })} onBeres={() => beres('Udah dibenerin')}>{(s) => <>
        <Isian label="Nama" name="nama" defaultValue={b.nama} maxLength={80} salah={s.nama} /><Isian label="Kelompok" opsional name="kelompok" defaultValue={b.kelompok ?? ''} maxLength={40} />
        {b.satuan.map((x) => <Isian key={x.id} label={`Harga per ${x.nama}`} name={x.faktor === '1' ? 'harga' : `harga_${x.id}`} inputMode="numeric" defaultValue={x.harga} salah={x.faktor === '1' ? s.harga : undefined} />)}
      </>}</Formulir>
      {b.stok !== null && <section aria-label="Stok" className="border-t-2 border-abu pt-5"><Formulir tombol="Betulin stok" ragam="secondary" kirim={(d) => D.ubahStok(cabang, b.id, desimal(d('stok')), d('alasan'))} onBeres={() => beres('Stoknya udah pas')}>{(s) => <><Isian label={`Stok sebenarnya (${b.satuan_dasar})`} name="stok" inputMode="decimal" defaultValue={b.stok!.replace('.', ',')} salah={s.stok} /><Isian label="Kenapa beda?" name="alasan" maxLength={120} salah={s.alasan} /></>}</Formulir></section>}
      <Langsung bahaya teks="Hapus barang" kirim={() => D.hapusBarang(cabang, b.id)} onBeres={() => beres('Barangnya dihapus')} />
    </>} />;
}
function DataNota({ D, cabang }: P) {
  return <Senarai<Transaksi> kunci={`d|nota|${cabang}`} ambil={() => D.transaksi(cabang)} kosong="Belum ada penjualan." cari={(t) => `${t.nomor} ${t.ringkas} ${t.pelanggan ?? ''} ${t.oleh}`} judul={(t) => `Nota ${t?.nomor}`}
    baris={(t) => ({ judul: t.ringkas || t.nomor, ket: `${t.nomor}, ${kapan(t.waktu)}, ${t.oleh}`, kanan: <><b>{rupiah(Number(t.total))}</b>{t.status === 'dikembalikan' && <Lencana nada="tunggu">Dibalikin</Lencana>}</> })}
    isi={(x, beres) => { const t = x!; return <>
      <dl className="grid gap-3 rounded-3xl bg-abu p-5">{!t.baris.length && <div><dt>{t.ringkas}</dt></div>}{t.baris.map((b, n) => <div key={n} className="flex justify-between gap-4"><dt>{b.nama}<span className="block text-base text-sekunder">{angkaBiasa(b.jumlah)} {b.satuan}</span></dt><dd className="font-bold tabular-nums">{rupiah(Number(b.total))}</dd></div>)}<div className="flex justify-between gap-4 border-t-2 border-white pt-3 text-lg font-extrabold"><dt>Total</dt><dd className="tabular-nums">{rupiah(Number(t.total))}</dd></div></dl>
      {t.jenis === 'jual' && t.status !== 'dikembalikan' ? <Formulir tombol="Balikin semuanya" kirim={(d) => D.kembalikan(cabang, t.id, { baris: null, layak: d('layak') === 'ya', alasan: d('alasan'), cara: d('cara') as CaraBayar })} onBeres={() => beres('Notanya udah dibalikin')}>{(s) => <><p className="text-sekunder">Nota nggak bisa dihapus. Kalau salah, dibalikin supaya hitungan uang dan stoknya tetap pas.</p><IsianPilih label="Uangnya balik lewat" name="cara" defaultValue={t.cara_bayar === 'nanti' ? 'tunai' : t.cara_bayar}><option value="tunai">Tunai</option><option value="qris">QRIS</option><option value="transfer">Transfer</option></IsianPilih><IsianPilih label="Barangnya" name="layak"><option value="ya">Masuk stok lagi</option><option value="tidak">Rusak, jangan masuk stok</option></IsianPilih><IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} /></>}</Formulir> : <p className="rounded-2xl bg-krem px-5 py-4">Yang ini nggak bisa dibalikin lagi.</p>}
    </>; }} />;
}
function DataKerjaan({ D, cabang, papan }: P & { papan: string }) {
  return <section className="mb-5"><h2 className="px-3 pb-2 text-lg font-extrabold">{cariModul(papan)?.nama}</h2><Senarai<Kerjaan> kunci={`d|kerja|${cabang}|${papan}`} ambil={() => D.kerjaan(cabang, papan)} kosong="Belum ada isinya." cari={(k) => `${k.nomor} ${k.judul} ${k.pelanggan ?? ''}`} judul={(k) => k?.judul ?? ''}
    baris={(k) => ({ judul: k.judul, ket: [k.nomor, k.pelanggan].filter(Boolean).join(', '), kanan: <><b>{rupiah(Number(k.total))}</b><Lencana nada={k.dibatalkan ? 'penting' : 'biasa'}>{k.dibatalkan ? 'Batal' : k.tahap}</Lencana></> })}
    isi={(x, beres) => { const k = x!; return <>
      <dl className="grid gap-2 rounded-3xl bg-abu p-5">{[['Sampai mana', k.tahap], ['Total', rupiah(Number(k.total))], ['Udah dibayar', rupiah(Number(k.dibayar))], ['Petugas', k.petugas ?? 'Belum ada']].map(([a, b]) => <div key={a} className="flex justify-between gap-4"><dt className="text-sekunder">{a}</dt><dd className="text-right font-bold">{b}</dd></div>)}</dl>
      {k.dibatalkan ? <p className="rounded-2xl bg-krem px-5 py-4">Dibatalin {k.dibatalkan.oleh}. {k.dibatalkan.alasan}</p> : <Formulir tombol="Batalin" kirim={(d) => D.batalkanKerjaan(cabang, k.id, { alasan: d('alasan'), uang_kembali: Number(k.dibayar) ? (d('cara') as CaraBayar) : null })} onBeres={() => beres('Udah dibatalin')}>{(s) => <>{Number(k.dibayar) > 0 && <IsianPilih label="Uangnya balik lewat" name="cara"><option value="tunai">Tunai</option><option value="qris">QRIS</option><option value="transfer">Transfer</option></IsianPilih>}<IsianPanjang label="Kenapa dibatalin?" name="alasan" maxLength={200} salah={s.alasan} /></>}</Formulir>}
    </>; }} /></section>;
}
function DataPelanggan({ D, bisnis }: P) {
  return <Senarai<Pelanggan> kunci={`d|pelanggan|${bisnis.id}`} ambil={() => D.pelanggan(bisnis.id)} kosong="Belum ada pelanggan." tambah="Tambah pelanggan" cari={(p) => `${p.nama} ${p.nomor_wa ?? ''}`} judul={(p) => p?.nama ?? 'Pelanggan baru'} baris={(p) => ({ judul: p.nama, ket: p.nomor_wa ?? 'Belum ada nomor', kanan: Number(p.belum_bayar) > 0 ? <b>Utang {rupiah(Number(p.belum_bayar))}</b> : undefined, depan: <Huruf teks={p.nama} /> })}
    isi={(p, beres) => <>
      <Formulir tombol="Simpan" kirim={(d) => { const isi = { nama: d('nama'), nomor_wa: d('nomor_wa') || null, batas: angkaSaja(d('batas')) || null, kelompok: p?.kelompok ?? null, alamat: d('alamat'), catatan: d('catatan') }; return p ? D.ubahPelanggan(bisnis.id, p.id, isi) : D.tambahPelanggan(bisnis.id, isi); }} onBeres={() => beres('Udah disimpan')}>{(s) => <><Isian label="Nama" name="nama" defaultValue={p?.nama} maxLength={80} salah={s.nama} /><Isian label="Nomor WA" opsional name="nomor_wa" type="tel" defaultValue={p?.nomor_wa ?? ''} salah={s.nomor_wa} /><Isian label="Batas utang" opsional name="batas" inputMode="numeric" defaultValue={p?.batas ?? ''} salah={s.batas} /><Isian label="Alamat" opsional name="alamat" defaultValue={p?.alamat} maxLength={200} /><Isian label="Catatan" opsional name="catatan" defaultValue={p?.catatan} maxLength={200} /></>}</Formulir>
      {p && <Langsung bahaya teks="Hapus pelanggan" kirim={() => D.hapusPelanggan(bisnis.id, p.id)} onBeres={() => beres('Pelanggannya dihapus')} />}
    </>} />;
}
function DataKaryawan({ D, bisnis, onUbah }: P) {
  const peran = (useAmbil(`d|peran|${bisnis.id}`, () => D.daftarPeran(bisnis.id)).data?.isi ?? []).filter((p) => p.id !== PEMILIK);
  return <Senarai<Karyawan> kunci={`d|karyawan|${bisnis.id}`} ambil={() => D.karyawan(bisnis.id)} kosong="Belum ada karyawan." tambah="Tambah karyawan" cari={(k) => `${k.nama} ${k.jabatan}`} judul={(k) => k?.nama ?? 'Karyawan baru'} baris={(k) => ({ judul: k.nama, ket: `${k.jabatan}, ${k.cabang}`, kanan: k.aktif ? undefined : <Lencana>Nggak aktif</Lencana>, depan: <Huruf teks={k.nama} mati={!k.aktif} /> })}
    isi={(k, beres) => <IsiKaryawan key={k?.id} {...{ D, bisnis, k, peran }} beres={(t) => { beres(t); onUbah(); }} />} />;
}
function IsiKaryawan({ D, bisnis, k, peran, beres }: { D: Layanan; bisnis: Bisnis; k: Karyawan | null; peran: { id: string; nama: string }[]; beres: (t: string) => void }) {
  const [aktif, aturAktif] = useState(k?.aktif ?? true);
  const cabangAwal = bisnis.cabang.find((c) => c.nama === k?.cabang)?.id ?? bisnis.cabang[0]!.id;
  return <>
    <Formulir tombol="Simpan" onBeres={() => beres('Udah disimpan')} kirim={async (d) => {
      if (!k) return D.tambahKaryawan(bisnis.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), jabatan: d('jabatan'), peran: d('peran'), cabang_id: d('cabang_id') });
      const h = await D.ubahKaryawan(bisnis.id, k.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), cabang_id: d('cabang_id'), aktif, jam: k.jam ?? null });
      return h.ok && d('peran') !== k.peran ? D.gantiPeranKaryawan(bisnis.id, k.id, d('peran')) : h;
    }}>{(s) => <>
      <Isian label="Nama" name="nama" defaultValue={k?.nama} maxLength={60} salah={s.nama} /><Isian label="Nomor WA" name="nomor_wa" type="tel" defaultValue={k?.nomor_wa ?? ''} salah={s.nomor_wa} />{!k && <Isian label="Jabatan" name="jabatan" maxLength={40} salah={s.jabatan} />}
      <IsianPilih key={peran.length} label="Peran" name="peran" defaultValue={k?.peran} salah={s.peran}>{peran.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih>
      <IsianPilih label="Cabang" name="cabang_id" defaultValue={cabangAwal} salah={s.cabang_id}>{bisnis.cabang.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</IsianPilih>
      {k && <Saklar nama="Bisa masuk" ket="Matiin kalau udah nggak kerja di sana." nyala={aktif} onUbah={aturAktif} />}
    </>}</Formulir>
    {k && <Langsung teks="Hapus PIN absennya" kirim={() => D.hapusPinAbsen(bisnis.id, k.id)} onBeres={() => beres('PIN-nya dihapus. Orangnya bikin yang baru waktu absen.')} />}
    {k && <Langsung bahaya teks="Hapus karyawan" kirim={() => D.hapusKaryawan(bisnis.id, k.id)} onBeres={() => beres('Karyawannya dihapus')} />}
  </>;
}
function DataKeluar({ D, cabang }: P) {
  return <Senarai<Pengeluaran> kunci={`d|keluar|${cabang}`} ambil={() => D.pengeluaran(cabang)} kosong="Belum ada uang keluar." cari={(p) => `${p.untuk} ${p.kelompok}`} judul={(p) => p?.untuk ?? ''} baris={(p) => ({ judul: p.untuk, ket: `${p.kelompok}, ${kapan(p.waktu)}, ${p.oleh}`, kanan: <><b>{rupiah(Number(p.jumlah))}</b>{p.dibatalkan && <Lencana>Batal</Lencana>}</> })}
    isi={(p, beres) => p!.dibatalkan ? <p className="rounded-2xl bg-krem px-5 py-4">Udah dibatalin. {p!.dibatalkan}</p> : <Formulir tombol="Batalin catatan ini" kirim={(d) => D.batalkanPengeluaran(cabang, p!.id, d('alasan'))} onBeres={() => beres('Udah dibatalin')}>{(s) => <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />}</Formulir>} />;
}
function DataCabang({ D, bisnis, onUbah }: P) {
  return <Senarai<Cabang> key={JSON.stringify(bisnis.cabang)} kunci={`d|cabang|${bisnis.id}`} ambil={async () => ({ ok: true, data: { isi: bisnis.cabang, berikutnya: null } })} kosong="" tambah="Tambah cabang" cari={(c) => c.nama} judul={(c) => c?.nama ?? 'Cabang baru'} baris={(c) => ({ judul: c.nama, ket: c.jam ? `Buka ${c.jam.buka} sampai ${c.jam.tutup}` : 'Jam bukanya belum diisi', depan: <Huruf teks={c.nama} /> })}
    isi={(c, beres) => { const jadi = (t: string) => { beres(t); onUbah(); }; return <>
      <Formulir tombol="Simpan" kirim={(d) => (c ? D.ubahCabang(bisnis.id, c.id, d('nama')) : D.tambahCabang(bisnis.id, { nama: d('nama'), salin: d('salin') || null }))} onBeres={() => jadi('Udah disimpan')}>{(s) => <><Isian label="Nama cabang" name="nama" defaultValue={c?.nama} maxLength={60} salah={s.nama} />{!c && <IsianPilih label="Salin barang dari" name="salin"><option value="">Mulai kosong</option>{bisnis.cabang.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</IsianPilih>}</>}</Formulir>
      {c && bisnis.cabang.length > 1 && <Langsung bahaya teks="Hapus cabang" kirim={() => D.hapusCabang(bisnis.id, c.id)} onBeres={() => jadi('Cabangnya dihapus')} />}
    </>; }} />;
}
const STATUS_BELANJA = { dipesan: ['Belum datang', 'tunggu'], sebagian: ['Datang sebagian', 'tunggu'], diterima: ['Udah datang', 'aman'], dibatalkan: ['Batal', 'biasa'] } as const;
function DataBelanja({ D, cabang }: P) {
  return <Senarai<Belanja> kunci={`d|belanja|${cabang}`} ambil={() => D.belanja(cabang)} kosong="Belum pernah nyatat belanja." cari={(b) => `${b.dari} ${b.ringkas}`} judul={(b) => `Belanja dari ${b?.dari}`}
    baris={(b) => ({ judul: b.ringkas, ket: `${b.dari}, ${kapan(b.waktu)}`, kanan: <><b>{rupiah(Number(b.total))}</b><Lencana nada={STATUS_BELANJA[b.status][1]}>{STATUS_BELANJA[b.status][0]}</Lencana></> })}
    isi={(x, beres) => { const b = x!; const bayar = (b.bayar ?? []).reduce((n, y) => n + Number(y.jumlah), 0); return <>
      <dl className="grid gap-3 rounded-3xl bg-abu p-5">{b.baris.map((y, n) => <div key={n} className="flex justify-between gap-4"><dt>{y.nama}<span className="block text-base text-sekunder">{angkaBiasa(y.jumlah)} {y.satuan}{y.datang !== undefined && `, datang ${angkaBiasa(y.datang)}`}</span></dt><dd className="font-bold tabular-nums">{rupiah(Number(y.total))}</dd></div>)}<div className="flex justify-between gap-4 pt-1 text-lg font-extrabold"><dt>Total</dt><dd className="tabular-nums">{rupiah(Number(b.total))}</dd></div></dl>
      {b.status === 'dipesan' || b.status === 'sebagian' ? <Formulir tombol="Batalin sisanya" kirim={(d) => D.batalkanBelanja(cabang, b.id, bayar ? (d('cara') as CaraBayar) : undefined)} onBeres={() => beres('Belanjanya dibatalin')}>{() => <><p className="text-sekunder">Yang udah datang tetap di stok. Yang batal cuma yang belum datang.</p>{bayar > 0 && <IsianPilih label="Uangnya balik lewat" name="cara"><option value="tunai">Tunai</option><option value="qris">QRIS</option><option value="transfer">Transfer</option></IsianPilih>}</>}</Formulir> : <p className="rounded-2xl bg-krem px-5 py-4">{b.status === 'diterima' ? 'Barangnya udah masuk stok. Kalau jumlahnya salah, betulin stoknya di bagian Barang.' : 'Udah dibatalin.'}</p>}
    </>; }} />;
}
/** Nama usaha, alamat, dan kalimat di notanya. Gaya notanya nggak disentuh. */
function DataNamaNota({ D, bisnis, onUbah }: P) {
  const n = bisnis.nota;
  return <section aria-label="Nama dan nota" className="max-w-2xl rounded-[2rem] bg-white p-6 sm:p-8"><Formulir tombol="Simpan" kirim={(d) => D.ubahBisnis(bisnis.id, { nama: d('nama'), nota: { ...n, alamat: d('alamat'), telepon: d('telepon'), penutup: d('penutup') } })} onBeres={() => { kabari('Udah disimpan'); onUbah(); }}>{(s) => <>
    <Isian label="Nama usaha" name="nama" defaultValue={bisnis.nama} maxLength={80} salah={s.nama} /><IsianPanjang label="Alamat di nota" opsional name="alamat" defaultValue={n.alamat} maxLength={160} salah={s.alamat} />
    <Isian label="Nomor di nota" opsional name="telepon" type="tel" defaultValue={n.telepon} maxLength={20} salah={s.telepon} /><Isian label="Ucapan penutup" opsional name="penutup" defaultValue={n.penutup} maxLength={120} salah={s.penutup} />
  </>}</Formulir></section>;
}
const NAMA_SAMPAH: Record<Sampah['jenis'], string> = { karyawan: 'Karyawan', peran: 'Peran', cabang: 'Cabang', barang: 'Barang', pelanggan: 'Pelanggan', pemasok: 'Pemasok', rutin: 'Biaya rutin', tahanan: 'Keranjang', kerjaan: 'Pesanan', kelas: 'Kelas' };
/** Buat pelanggan yang nggak sengaja ngehapus. Yang buang selamanya cuma pemiliknya sendiri. */
function DataSampah({ D, bisnis, onUbah }: P) {
  return <Senarai<Sampah> kunci={`d|sampah|${bisnis.id}`} ambil={async () => { const h = await D.sampah(bisnis.id); return h.ok ? { ok: true, data: { isi: h.data, berikutnya: null } } : h; }} kosong="Yang dihapus pemiliknya bakal muncul di sini." cari={(x) => `${x.nama} ${NAMA_SAMPAH[x.jenis]}`} judul={(x) => x?.nama ?? ''}
    baris={(x) => ({ judul: x.nama, ket: `${NAMA_SAMPAH[x.jenis]}${x.oleh && `, dihapus ${x.oleh}`}, ${kapan(x.dihapus)}` })}
    isi={(x, beres) => <Langsung teks="Pulihkan" kirim={() => D.pulihkan(bisnis.id, x!.jenis, x!.id)} onBeres={() => { beres(`${x!.nama} udah balik lagi`); onUbah(); }} />} />;
}
function DataFitur({ D, bisnis, modul, onUbah }: P) {
  const { jalankan } = useAdmin();
  const [sibuk, aturSibuk] = useState<string | null>(null);
  const j = cariSub(bisnis.subkategori);
  const semua = [...new Set([...(j?.modul_tambahan ?? []), ...(j?.modul_opsional ?? [])])];
  if (!semua.length) return <Keadaan gambar="label" judul="Nggak ada fitur pilihan">Jenis usaha ini cuma pakai fitur bawaannya.</Keadaan>;
  return <ul className="grid gap-2.5 rounded-[2rem] bg-white p-4 sm:p-6 md:grid-cols-2">{semua.map((m) => <li key={m}><Saklar nama={cariModul(m)?.nama ?? m} ket={cariModul(m)?.guna} nyala={modul.includes(m)} disabled={sibuk !== null} onUbah={async (ya) => { aturSibuk(m); const h = await jalankan(() => D.aturFitur(bisnis.id, m, ya)); aturSibuk(null); kabari(h.ok ? (ya ? 'Fiturnya nyala' : 'Fiturnya mati') : h.galat.pesan); if (h.ok) onUbah(); }} /></li>)}</ul>;
}
function DataAktivitas({ D, bisnis }: P) { return <Senarai kunci={`d|aktivitas|${bisnis.id}`} ambil={() => D.aktivitas(bisnis.id)} kosong="Belum ada yang tercatat." cari={(a) => `${a.oleh} ${a.teks}`} baris={(a) => ({ judul: a.teks, ket: `${a.oleh}, ${kapan(a.waktu)}` })} />; }
