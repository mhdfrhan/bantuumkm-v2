'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import type { BarisUsaha, KirimTagihan, Siklus, TagihanAdmin } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, Saklar, Saring, TombolUnduh, TombolYakin, useBagian } from '@/komponen/alat';
import { DARI_SERVER, layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';
import { BagianPendapatan } from './pendapatan';
import { PilihFitur, type NilaiFitur } from './tambahan/bagian';
import { perluCek, StatusTagihan, telat } from './tagihan-bagian';
import { BagianPencairan, BagianUangBalik } from './uang-balik';
import { BagianUntung } from './untung';
import { BagianPengeluaran } from './pengeluaran';
import { BagianCaraBayar } from './cara-bayar';
import { SIKLUS } from './usaha/status';

const BAGIAN = [{ kunci: 'daftar', nama: 'Tagihan' }, { kunci: 'balik', nama: 'Uang balik' }, { kunci: 'pencairan', nama: 'Pencairan' }, { kunci: 'pendapatan', nama: 'Pendapatan' }, { kunci: 'untung', nama: 'Untung' }, { kunci: 'pengeluaran', nama: 'Pengeluaran' }, { kunci: 'cara', nama: 'Cara bayar' }];
export function HalamanTagihan() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Uang dari pelanggan BantuUMKM. Uang jualan mereka nggak pernah masuk ke sini.">Tagihan</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'daftar' ? <DaftarTagihan /> : kini === 'balik' ? <BagianUangBalik /> : kini === 'pencairan' ? <BagianPencairan /> : kini === 'untung' ? <BagianUntung /> : kini === 'pengeluaran' ? <BagianPengeluaran /> : kini === 'cara' ? <BagianCaraBayar /> : <BagianPendapatan />}
    </>
  );
}
function DaftarTagihan() {
  const { boleh } = useAdmin();
  const cariAlamat = useSearchParams();
  const dari = useKoleksi('tagihan');
  const usaha = useAmbil('usaha', () => layanan.daftarUsaha()).data ?? [];
  const [status, aturStatus] = useState<'semua' | 'belum' | 'cek' | 'telat' | 'lunas' | 'batal'>('semua');
  const [teks, aturTeks] = useState('');
  const [buka, aturBuka] = useState<string | null>(cariAlamat.get('buka'));
  const [baru, aturBaru] = useState(cariAlamat.has('usaha') && boleh('tagihan', 'ubah'));
  const nama = (id: string) => usaha.find((u) => u.id === id)?.profil.nama ?? 'Usaha';
  return (
    <>
      <Ambil dari={dari}>{(semua) => {
        const t = teks.trim().toLowerCase();
        const isi = semua.filter((x) => (status === 'semua' || (status === 'cek' ? perluCek(x) : status === 'telat' ? telat(x) : x.status === status)) && (!t || `${x.nomor} ${nama(x.usaha_id)}`.toLowerCase().includes(t)));
        const dibuka = semua.find((x) => x.id === buka);
        return (
          <>
            <Bilah>
              <Cari nilai={teks} onUbah={aturTeks} teks="Nomor atau nama usaha" />
              <TombolUnduh apa="tagihan" baris={() => [['Nomor', 'Usaha', 'Terbit', 'Jatuh tempo', 'Total', 'Biaya dibayar pelanggan', 'Biaya yang kita tanggung', 'Biaya perkiraan', 'Status', 'Uang balik'], ...isi.map((x) => [x.nomor, nama(x.usaha_id), x.terbit.slice(0, 10), x.jatuh_tempo, x.total, x.bayar?.biaya ?? '0', x.bayar?.ditanggung ?? '0', x.bayar?.perkiraan ? 'ya' : '', x.status, x.balik?.status ?? ''])]} />
              {boleh('tagihan', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Bikin tagihan</Button>}
            </Bilah>
            <Saring label="Status tagihan" nilai={status} onUbah={aturStatus} opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'belum', teks: 'Belum dibayar' }, ...(semua.some(perluCek) || status === 'cek' ? [{ nilai: 'cek' as const, teks: `Perlu dicek (${semua.filter(perluCek).length})` }] : []), { nilai: 'telat', teks: 'Telat' }, { nilai: 'lunas', teks: 'Lunas' }, { nilai: 'batal', teks: 'Batal' }]} />
            {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} judul={nama(x.usaha_id)} ket={`${x.nomor}, ${x.baris[0]!.nama}`} kanan={<><b>{rupiah(Number(x.total))}</b><StatusTagihan t={x} /></>} />)}</Daftar> : <Keadaan gambar="koin" judul="Nggak ada tagihan">Nggak ada yang cocok sama pilihanmu.</Keadaan>}
            <Panel buka={!!dibuka} onBuka={() => aturBuka(null)} judul={dibuka ? `Tagihan ${dibuka.nomor}` : 'Tagihan'}>{dibuka && <Isi key={dibuka.id} t={dibuka} nama={nama(dibuka.usaha_id)} balik={semua.filter((x) => x.lawan === dibuka.id)} onBuka={aturBuka} onBeres={(p) => { aturBuka(null); kabari(p); dari.ulang(); }} />}</Panel>
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={aturBaru} judul="Bikin tagihan">{baru && usaha.length > 0 && <Baru usaha={usaha} awal={{ usaha: cariAlamat.get('usaha') ?? '', jenis: (['tambahan', 'khusus'] as const).find((x) => x === cariAlamat.get('jenis')) ?? 'paket', fitur: cariAlamat.get('fitur') ?? '', punya: cariAlamat.get('punya') }} onBeres={(t) => { aturBaru(false); kabari(`Tagihan ${t.nomor} udah jadi`); dari.ulang(); }} />}</Panel>
    </>
  );
}
function Isi({ t, nama, balik: sudah, onBuka, onBeres }: { t: TagihanAdmin; nama: string; balik: TagihanAdmin[]; onBuka: (id: string) => void; onBeres: (pesan: string) => void }) {
  const { boleh } = useAdmin();
  const [batal, aturBatal] = useState(false);
  const [cabut, aturCabut] = useState(true);
  const [barang, aturBarang] = useState(false);
  const bisa = boleh('tagihan', 'ubah');
  /* Uang keluar cuma boleh diurus yang punya izin atur. */
  const atur = boleh('tagihan', 'atur');
  const lunas = t.status === 'lunas';
  const lebih = Number(t.lebih ?? 0);
  const sisa = Number(t.sisa ?? (sudah.length ? 0 : t.total));
  const biaya = Number(t.bayar?.biaya ?? 0);
  const potong = Number(t.bayar?.ditanggung ?? 0);
  return (
    <>
      <div className="flex items-center justify-between gap-3"><b className="text-lg">{nama}</b><StatusTagihan t={t} /></div>
      <dl className="grid gap-3 rounded-3xl bg-abu p-5">
        {t.baris.map((b, n) => <div key={n} className="flex justify-between gap-4"><dt>{b.nama}</dt><dd className="font-bold tabular-nums">{rupiah(Number(b.jumlah))}</dd></div>)}
        <div className="flex justify-between gap-4 border-t-2 border-white pt-3 text-lg font-extrabold"><dt>{t.lawan ? 'Dibalikin' : potong > 0 ? 'Dibayar pelanggan' : 'Yang kita terima'}</dt><dd className="tabular-nums">{rupiah(Number(t.total))}</dd></div>
        {potong > 0 && <><div className="flex justify-between gap-4 text-sekunder"><dt>Biaya {t.bayar!.nama}, kita yang nanggung{t.bayar!.perkiraan && ' (perkiraan)'}{lebih > 0 && ', dari semua pembayaran'}</dt><dd className="tabular-nums">{rupiah(-potong)}</dd></div><div className="flex justify-between gap-4 font-bold"><dt>Yang masuk ke kita</dt><dd className="tabular-nums">{rupiah(Number(t.total) + lebih - potong)}</dd></div></>}
        {biaya > 0 && <><div className="flex justify-between gap-4 text-sekunder"><dt>Biaya {t.bayar!.nama}, dibayar pelanggan</dt><dd className="tabular-nums">{rupiah(biaya)}</dd></div><div className="flex justify-between gap-4 text-sekunder"><dt>Total yang dibayar pelanggan</dt><dd className="tabular-nums">{rupiah(Number(t.total) + biaya)}</dd></div></>}
      </dl>
      <p className="text-sekunder">Terbit {formatPanjang(t.terbit)}. {t.lawan ? '' : t.dibayar ? `Dibayar ${kapan(t.dibayar.waktu)} lewat ${t.dibayar.cara}, dicatat ${t.dibayar.oleh}.` : `Jatuh tempo ${formatPanjang(t.jatuh_tempo)}.`}{t.batal && ` Alasannya: ${t.batal.alasan}`}</p>
      {t.ditahan && <section aria-label="Uang ditahan" className="grid gap-4 rounded-3xl bg-peach p-5"><p><b className="block">Uangnya udah masuk, tapi belum kepasang</b>{t.ditahan}</p>{bisa && <Formulir tombol="Hitung ulang dan pasang" kirim={() => layanan.pasangUlang(t.id)} onBeres={() => onBeres('Udah kepasang, pelanggannya bisa langsung pakai')}>{() => <p className="text-base">Kalau masih nggak cocok, balikin uangnya lewat tombol di bawah.</p>}</Formulir>}</section>}
      {lebih > 0 && <section aria-label="Kebayar dobel" className="rounded-3xl bg-peach p-5"><b className="block">Kebayar dobel {rupiah(lebih)}</b>Uang ini nggak dihitung jadi omset. Balikin ke pelanggannya, ya.</section>}
      {t.titipan && <p className="rounded-3xl bg-krem p-5"><b className="block">Uang titipan</b>Modulnya belum jalan, jadi belum dihitung pemasukan.</p>}
      {t.ajuan && <Button asChild variant="secondary"><Link href={`/tagihan?bagian=balik&buka=${t.ajuan.id}`}>Lihat pengajuan uang baliknya</Link></Button>}
      {t.balik && !t.ajuan && <UangBalik t={t} bisa={atur} onBeres={onBeres} />}
      {t.bayar && !t.lawan && <Online t={t} bisa={bisa} onBeres={() => onBeres('Uangnya udah masuk, tagihannya lunas')} />}
      {bisa && t.status === 'belum' && !batal && <Formulir tombol="Tandai udah dibayar" kirim={(d) => layanan.lunasi(t.id, d('cara'))} onBeres={() => onBeres({ khusus: 'Lunas, paket Khususnya jalan', paket: 'Lunas, langganannya ikut diperbarui', tambahan: 'Lunas, fiturnya udah dikasih', perangkat: 'Lunas, pesanannya bisa disiapin', lain: 'Udah lunas' }[t.dapat.jenis])}>{(s) => <IsianPilih label="Uangnya masuk lewat" name="cara" salah={s.cara} bantu="Cek dulu uangnya beneran udah masuk."><option>Transfer bank</option><option>QRIS</option><option>Lainnya</option></IsianPilih>}</Formulir>}
      {sudah.length > 0 && <section aria-label="Uang yang dibalikin"><h3 className="pb-1 font-bold">Uang yang dibalikin</h3><Daftar className="bg-abu">{sudah.map((x) => <Baris key={x.id} onTekan={() => onBuka(x.id)} judul={rupiah(-Number(x.total))} ket={x.nomor} kanan={<StatusTagihan t={x} />} />)}</Daftar></section>}
      {(lunas ? atur && !t.ajuan : bisa) && !t.lawan && t.status !== 'batal' && (!lunas || sisa > 0) && (batal ? (
        <Formulir tombol={lunas ? 'Catat uang balik' : 'Batalin tagihan'} ragam="destructive" kirim={(d) => layanan.batalkanTagihan(t.id, d('alasan'), t.dapat.jenis === 'tambahan' || t.dapat.jenis === 'paket' || t.dapat.jenis === 'khusus' ? cabut : barang, lunas ? angkaSaja(d('jumlah')) : '')} onBeres={() => onBeres(lunas ? 'Udah dicatat. Sekarang kirim uangnya, terus isi buktinya' : 'Tagihannya batal')}>{(s) => <>
          <p className="rounded-2xl bg-krem px-5 py-4">{lunas ? 'Ini baru catatannya. Habis itu kamu transfer sendiri, lalu isi nomor buktinya. Pelanggan baru dibilang udah dikirim sesudah ada buktinya.' : `Tagihannya nggak bisa dibayar lagi.${t.dapat.jenis === 'perangkat' ? ' Pesanannya ikut batal.' : ''}`}</p>
          {lunas && <Isian label="Berapa yang dibalikin?" name="jumlah" inputMode="numeric" defaultValue={String(lebih || sisa)} salah={s.jumlah} bantu={`Paling banyak ${rupiah(sisa)}.${biaya + potong > 0 ? ` Biaya ${t.bayar!.nama} ${rupiah(biaya + potong)} nggak ikut balik.` : ''}`} />}
          {lunas && lebih === 0 && ['tambahan', 'paket', 'khusus'].includes(t.dapat.jenis) && <Saklar nama={t.dapat.jenis === 'tambahan' ? 'Tarik juga fiturnya' : 'Tarik juga paketnya'} ket="Cuma berlaku kalau uangnya dibalikin semua." nyala={cabut} onUbah={aturCabut} />}
          {lunas && t.dapat.jenis === 'perangkat' && <div><Saklar nama="Barangnya udah balik ke kamu" ket="Nyalain kalau barangnya terlanjur dikirim. Stoknya ikut balik." nyala={barang} onUbah={aturBarang} /><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{s.cabut}</p></div>}
          <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
        </>}</Formulir>
      ) : <Button variant="ghost" className="text-bahaya" onClick={() => aturBatal(true)}>{lunas ? 'Balikin uangnya' : 'Batalin tagihan'}</Button>)}
    </>
  );
}
/** Uang balik punya dua langkah: diputusin, lalu dikirim. Tanpa nomor bukti nggak pernah dibilang udah dikirim. */
function UangBalik({ t, bisa, onBeres }: { t: TagihanAdmin; bisa: boolean; onBeres: (pesan: string) => void }) {
  const { jalankan } = useAdmin();
  const b = t.balik!;
  const pindah = async (kerja: () => ReturnType<typeof layanan.ulangUangBalik>, pesan: string) => { const h = await jalankan(kerja); if (h.ok) onBeres(pesan); else ingatkan(h.galat.pesan); };
  if (b.status === 'dikirim') return (
    <section aria-label="Uang balik" className="grid gap-3 rounded-3xl bg-mint p-5">
      <p><b className="block">Udah dikirim lewat {b.cara}</b>Bukti {b.bukti}{b.waktu && `, ${kapan(b.waktu)}`}{b.oleh && `, dicatat ${b.oleh}`}.</p>
      {bisa && <TombolYakin className="justify-self-start px-0" teks="Transfernya gagal?" yakin="Ya, harus dikirim lagi" onYakin={() => pindah(() => layanan.ulangUangBalik(b.id), 'Balik ke daftar yang perlu dikirim')} />}
    </section>
  );
  return (
    <section aria-label="Uang balik" className="grid gap-4 rounded-3xl bg-krem p-5">
      <p><b className="block">Kirim {rupiah(-Number(t.total))} ke pelanggannya</b>Pelanggan udah dikabarin uangnya lagi disiapin.</p>
      {bisa && <Button asChild variant="putih"><Link href="/tagihan?bagian=balik">Buka di Uang balik</Link></Button>}
      {bisa && <TombolYakin teks="Nggak jadi dibalikin" yakin="Ya, nggak jadi" onYakin={() => pindah(() => layanan.batalUangBalik(b.id), 'Uang baliknya dibatalin')} />}
    </section>
  );
}
const KEADAAN = { menunggu: 'Nunggu pelanggan bayar', ditinjau: 'Ditahan buat dicek', berhasil: 'Uangnya udah masuk', gagal: 'Gagal atau lewat waktu' } as const;
function Online({ t, bisa, onBeres }: { t: TagihanAdmin; bisa: boolean; onBeres: () => void }) {
  const b = t.bayar!;
  const cek = t.status === 'belum' && b.status !== 'gagal';
  return (
    <section aria-label={`Pembayaran ${b.nama}`} className="grid gap-4 rounded-3xl bg-biru p-5">
      <p><b className="block">{b.nama}: {KEADAAN[b.status]}</b>{[b.cara, kapan(b.waktu)].filter(Boolean).join(', ')}<span className="block pt-1 text-base wrap-anywhere text-sekunder">Nomor {b.nomor}</span></p>
      {cek && DARI_SERVER && !b.bisa_dicek && <p className="text-base">Kalau udah dibayar, tagihannya lunas sendiri. Kalau kabarnya nggak sampai, cocokin nomornya di halaman {b.nama}, terus tandai udah dibayar di bawah.</p>}
      {cek && (b.bisa_dicek || !DARI_SERVER) && bisa && <Formulir tombol={`Cek ke ${b.nama}`} ragam="secondary" kirim={() => layanan.cekBayar(t.id)} onBeres={onBeres}>{() => (DARI_SERVER ? null : <p className="text-base">Masih simulasi, jadi jawabannya selalu udah masuk.</p>)}</Formulir>}
    </section>
  );
}
function Baru({ usaha, awal, onBeres }: { usaha: BarisUsaha[]; awal: { usaha: string; jenis: 'paket' | 'tambahan' | 'khusus'; fitur: string; punya: string | null }; onBeres: (t: TagihanAdmin) => void }) {
  const paket = usePilihan('paket');
  const tambahan = usePilihan('tambahan');
  const khusus = usePilihan('khusus').filter((k) => k.status === 'menunggu' || k.status === 'siap' || k.status === 'jalan');
  const [jenis, aturJenis] = useState<KirimTagihan['jenis']>(awal.jenis);
  const [pilih, aturPilih] = useState(awal.usaha);
  const [fitur, aturFitur] = useState<NilaiFitur>({ tambahan: awal.fitur, cabang: [], jumlah: '1' });
  /* Cuma berlaku selama usaha dan fiturnya masih sama dengan yang mau diperpanjang. */
  const punya = awal.punya && pilih === awal.usaha && fitur.tambahan === awal.fitur ? awal.punya : null;
  const punyaKhusus = khusus.find((k) => k.usaha_id === pilih);
  const [tempo] = useState(() => new Date(Date.now() + 7 * 86400000).toLocaleDateString('sv'));
  return (
    <Formulir tombol="Bikin tagihan" onBeres={onBeres} kirim={(d) => { const umum = { usaha_id: d('usaha_id'), jatuh_tempo: d('jatuh_tempo'), promo: d('promo') }; return layanan.terbitkan(jenis === 'paket' ? { ...umum, jenis, paket: d('paket'), siklus: d('siklus') as Siklus } : jenis === 'khusus' ? { ...umum, jenis, khusus: punyaKhusus?.id ?? '' } : jenis === 'tambahan' ? { ...umum, jenis, tambahan: fitur.tambahan, cabang: fitur.cabang, jumlah: Number(fitur.jumlah), punya } : { ...umum, jenis, nama: d('nama'), jumlah: angkaSaja(d('jumlah')) }); }}>{(s) => <>
      <IsianPilih label="Buat usaha" name="usaha_id" value={pilih} onChange={(e) => { aturPilih(e.target.value); aturFitur({ ...fitur, cabang: [] }); }} salah={s.usaha_id}><option value="" disabled>Pilih dulu</option>{usaha.filter((u) => u.status !== 'terhapus').map((u) => <option key={u.id} value={u.id}>{u.profil.nama}</option>)}</IsianPilih>
      <Pilihan nama="jenis" label="Tagihan apa?" nilai={jenis} onUbah={aturJenis} opsi={[{ nilai: 'paket', teks: 'Paket' }, { nilai: 'khusus', teks: 'Khusus' }, { nilai: 'tambahan', teks: 'Tambahan' }, { nilai: 'lain', teks: 'Lainnya' }]} className="grid-cols-2" />
      {jenis === 'paket' && <><IsianPilih key={`p${paket.length}`} label="Paket" name="paket" salah={s.paket}>{paket.map((p) => <option key={p.id} value={p.id}>{p.nama}, mulai {rupiah(Number(p.harga['1']))}</option>)}</IsianPilih><IsianPilih label="Buat berapa lama?" name="siklus">{SIKLUS.map((x) => <option key={x.nilai} value={x.nilai}>{x.teks}</option>)}</IsianPilih></>}
      {jenis === 'khusus' && <div className="rounded-2xl bg-krem px-5 py-4">{punyaKhusus ? <p><b>{punyaKhusus.nama}</b> buat sebulan, {rupiah(Number(punyaKhusus.sewa))}.</p> : <p>Usaha ini belum punya modul khusus yang disetujui.</p>}{s.khusus && punyaKhusus && <p role="alert" className="font-bold text-bahaya">{s.khusus}</p>}</div>}
      {jenis === 'tambahan' && (punya ? <p className="rounded-2xl bg-krem px-5 py-4">Perpanjang <b>{tambahan.find((t) => t.id === fitur.tambahan)?.nama}</b> sebulan lagi, {rupiah(Number(tambahan.find((t) => t.id === fitur.tambahan)?.harga ?? 0))}. {s.tambahan && <span role="alert" className="font-bold text-bahaya">{s.tambahan}</span>}</p> : <PilihFitur semua={tambahan} usaha={usaha.find((u) => u.id === pilih)} nilai={fitur} onUbah={aturFitur} salah={s} />)}
      {jenis === 'lain' && <><Isian label="Buat apa?" name="nama" maxLength={80} salah={s.nama} /><Isian label="Jumlahnya" name="jumlah" inputMode="numeric" salah={s.jumlah} /></>}
      <Isian label="Jatuh tempo" name="jatuh_tempo" type="date" defaultValue={tempo} salah={s.jatuh_tempo} />
      <Isian label="Kode promo" opsional name="promo" autoCapitalize="characters" autoComplete="off" maxLength={20} salah={s.promo} />
    </>}</Formulir>
  );
}
