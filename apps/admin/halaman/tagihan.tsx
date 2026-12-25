'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import type { BarisUsaha, KirimTagihan, Siklus, TagihanAdmin } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, Saklar, Saring, TombolUnduh, useBagian } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';
import { BagianPendapatan } from './pendapatan';
import { PilihFitur, type NilaiFitur } from './tambahan/bagian';
import { perluCek, StatusTagihan, telat } from './tagihan-bagian';
import { SIKLUS } from './usaha/status';

const BAGIAN = [{ kunci: 'daftar', nama: 'Tagihan' }, { kunci: 'pendapatan', nama: 'Pendapatan' }];
export function HalamanTagihan() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Uang dari pelanggan BantuUMKM. Uang jualan mereka nggak pernah masuk ke sini.">Tagihan</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'daftar' ? <DaftarTagihan /> : <BagianPendapatan />}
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
              <TombolUnduh apa="tagihan" baris={() => [['Nomor', 'Usaha', 'Terbit', 'Jatuh tempo', 'Total', 'Status'], ...isi.map((x) => [x.nomor, nama(x.usaha_id), x.terbit.slice(0, 10), x.jatuh_tempo, x.total, x.status])]} />
              {boleh('tagihan', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Bikin tagihan</Button>}
            </Bilah>
            <Saring label="Status tagihan" nilai={status} onUbah={aturStatus} opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'belum', teks: 'Belum dibayar' }, ...(semua.some(perluCek) || status === 'cek' ? [{ nilai: 'cek' as const, teks: `Perlu dicek (${semua.filter(perluCek).length})` }] : []), { nilai: 'telat', teks: 'Telat' }, { nilai: 'lunas', teks: 'Lunas' }, { nilai: 'batal', teks: 'Batal' }]} />
            {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} judul={nama(x.usaha_id)} ket={`${x.nomor}, ${x.baris[0]!.nama}`} kanan={<><b>{rupiah(Number(x.total))}</b><StatusTagihan t={x} /></>} />)}</Daftar> : <Keadaan gambar="koin" judul="Nggak ada tagihan">Nggak ada yang cocok sama pilihanmu.</Keadaan>}
            <Panel buka={!!dibuka} onBuka={() => aturBuka(null)} judul={dibuka ? `Tagihan ${dibuka.nomor}` : 'Tagihan'}>{dibuka && <Isi t={dibuka} nama={nama(dibuka.usaha_id)} sudahBalik={semua.some((x) => x.lawan === dibuka.id)} onBeres={(p) => { aturBuka(null); kabari(p); dari.ulang(); }} />}</Panel>
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={aturBaru} judul="Bikin tagihan">{baru && usaha.length > 0 && <Baru usaha={usaha} awal={{ usaha: cariAlamat.get('usaha') ?? '', jenis: (['tambahan', 'khusus'] as const).find((x) => x === cariAlamat.get('jenis')) ?? 'paket', fitur: cariAlamat.get('fitur') ?? '', punya: cariAlamat.get('punya') }} onBeres={(t) => { aturBaru(false); kabari(`Tagihan ${t.nomor} udah jadi`); dari.ulang(); }} />}</Panel>
    </>
  );
}
function Isi({ t, nama, sudahBalik, onBeres }: { t: TagihanAdmin; nama: string; sudahBalik: boolean; onBeres: (pesan: string) => void }) {
  const { boleh } = useAdmin();
  const [batal, aturBatal] = useState(false);
  const [cabut, aturCabut] = useState(true);
  const [balik, aturBalik] = useState(false);
  const bisa = boleh('tagihan', 'ubah');
  return (
    <>
      <div className="flex items-center justify-between gap-3"><b className="text-lg">{nama}</b><StatusTagihan t={t} /></div>
      <dl className="grid gap-3 rounded-3xl bg-abu p-5">{t.baris.map((b, n) => <div key={n} className="flex justify-between gap-4"><dt>{b.nama}</dt><dd className="font-bold tabular-nums">{rupiah(Number(b.jumlah))}</dd></div>)}<div className="flex justify-between gap-4 border-t-2 border-white pt-3 text-lg font-extrabold"><dt>Total</dt><dd className="tabular-nums">{rupiah(Number(t.total))}</dd></div></dl>
      <p className="text-sekunder">Terbit {formatPanjang(t.terbit)}. {t.dibayar ? `${t.lawan ? 'Dibalikin' : 'Dibayar'} ${kapan(t.dibayar.waktu)} lewat ${t.dibayar.cara}, dicatat ${t.dibayar.oleh}.` : `Jatuh tempo ${formatPanjang(t.jatuh_tempo)}.`}{t.batal && ` Alasannya: ${t.batal.alasan}`}</p>
      {t.bayar && <Midtrans t={t} bisa={bisa} onBeres={() => onBeres('Uangnya udah masuk, tagihannya lunas')} />}
      {bisa && t.status === 'belum' && !batal && <Formulir tombol="Tandai udah dibayar" kirim={(d) => layanan.lunasi(t.id, d('cara'))} onBeres={() => onBeres({ khusus: 'Lunas, paket Khususnya jalan', paket: 'Lunas, langganannya ikut diperbarui', tambahan: 'Lunas, fiturnya udah dikasih', perangkat: 'Lunas, pesanannya bisa disiapin', lain: 'Udah lunas' }[t.dapat.jenis])}>{(s) => <IsianPilih label="Uangnya masuk lewat" name="cara" salah={s.cara} bantu="Cek dulu uangnya beneran udah masuk."><option>Transfer bank</option><option>QRIS</option><option>Lainnya</option></IsianPilih>}</Formulir>}
      {bisa && !t.lawan && t.status !== 'batal' && !sudahBalik && (batal ? <Formulir tombol={t.status === 'lunas' ? 'Catat uang balik' : 'Batalin tagihan'} ragam="destructive" kirim={(d) => layanan.batalkanTagihan(t.id, d('alasan'), t.dapat.jenis === 'tambahan' ? cabut : balik)} onBeres={() => onBeres(t.status === 'lunas' ? 'Uang balik udah dicatat' : 'Tagihannya batal')}>{(s) => <><p className="rounded-2xl bg-krem px-5 py-4">{t.status === 'lunas' ? `Tagihan aslinya tetap ada, terus dibikin catatan lawannya. Uangnya ${t.dibayar?.cara.startsWith('Midtrans') ? 'dibalikin dari halaman Midtrans' : 'kamu kirim sendiri'}.${t.dapat.jenis === 'paket' || t.dapat.jenis === 'khusus' ? ' Masa aktif paketnya diatur dari halaman usahanya.' : t.dapat.jenis === 'perangkat' ? ' Stoknya balik lagi.' : ''}` : `Tagihannya nggak bisa dibayar lagi.${t.dapat.jenis === 'perangkat' ? ' Pesanannya ikut batal.' : ''}`}</p>{t.status === 'lunas' && t.dapat.jenis === 'tambahan' && <Saklar nama="Tarik juga fiturnya" ket="Masa aktifnya mundur sebulan, atau sisa kreditnya diambil." nyala={cabut} onUbah={aturCabut} />}{t.status === 'lunas' && t.dapat.jenis === 'perangkat' && <div><Saklar nama="Barangnya udah balik ke kamu" ket="Nyalain kalau barangnya terlanjur dikirim." nyala={balik} onUbah={aturBalik} /><p role="alert" className="font-bold text-bahaya not-empty:pt-2">{s.cabut}</p></div>}<IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} /></>}</Formulir> : <Button variant="ghost" className="text-bahaya" onClick={() => aturBatal(true)}>{t.status === 'lunas' ? 'Balikin uangnya' : 'Batalin tagihan'}</Button>)}
      {sudahBalik && <p className="rounded-2xl bg-krem px-5 py-4">Uangnya udah pernah dibalikin.</p>}
    </>
  );
}
const MIDTRANS = { menunggu: 'Nunggu pelanggan bayar', ditinjau: 'Ditahan buat dicek', berhasil: 'Berhasil', gagal: 'Gagal atau lewat waktu' } as const;
function Midtrans({ t, bisa, onBeres }: { t: TagihanAdmin; bisa: boolean; onBeres: () => void }) {
  const b = t.bayar!;
  const cek = t.status === 'belum' && b.status !== 'gagal';
  return (
    <section aria-label="Pembayaran Midtrans" className="grid gap-4 rounded-3xl bg-biru p-5">
      <p><b className="block">Midtrans: {MIDTRANS[b.status]}</b>{b.cara}, {kapan(b.waktu)}</p>
      {cek && b.status === 'ditinjau' && <p>Midtrans curiga sama pembayaran ini. Lihat dulu di halaman Midtrans, terus cek lagi dari sini.</p>}
      {cek && bisa && <Formulir tombol="Cek ke Midtrans" ragam="secondary" kirim={() => layanan.cekBayar(t.id)} onBeres={onBeres}>{() => <p className="text-base">Masih simulasi, jadi jawabannya selalu udah masuk.</p>}</Formulir>}
    </section>
  );
}
function Baru({ usaha, awal, onBeres }: { usaha: BarisUsaha[]; awal: { usaha: string; jenis: 'paket' | 'tambahan' | 'khusus'; fitur: string; punya: string | null }; onBeres: (t: TagihanAdmin) => void }) {
  const paket = usePilihan('paket');
  const tambahan = usePilihan('tambahan');
  const khusus = usePilihan('khusus').filter((k) => k.status === 'siap' || k.status === 'jalan');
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
      {jenis === 'khusus' && <div className="rounded-2xl bg-krem px-5 py-4">{punyaKhusus ? <p><b>{punyaKhusus.nama}</b> buat sebulan, {rupiah(Number(punyaKhusus.sewa))}.</p> : <p>Usaha ini belum punya modul khusus yang siap.</p>}{s.khusus && punyaKhusus && <p role="alert" className="font-bold text-bahaya">{s.khusus}</p>}</div>}
      {jenis === 'tambahan' && (punya ? <p className="rounded-2xl bg-krem px-5 py-4">Perpanjang <b>{tambahan.find((t) => t.id === fitur.tambahan)?.nama}</b> sebulan lagi, {rupiah(Number(tambahan.find((t) => t.id === fitur.tambahan)?.harga ?? 0))}. {s.tambahan && <span role="alert" className="font-bold text-bahaya">{s.tambahan}</span>}</p> : <PilihFitur semua={tambahan} usaha={usaha.find((u) => u.id === pilih)} nilai={fitur} onUbah={aturFitur} salah={s} />)}
      {jenis === 'lain' && <><Isian label="Buat apa?" name="nama" maxLength={80} salah={s.nama} /><Isian label="Jumlahnya" name="jumlah" inputMode="numeric" salah={s.jumlah} /></>}
      <Isian label="Jatuh tempo" name="jatuh_tempo" type="date" defaultValue={tempo} salah={s.jatuh_tempo} />
      <Isian label="Kode promo" opsional name="promo" autoCapitalize="characters" autoComplete="off" maxLength={20} salah={s.promo} />
    </>}</Formulir>
  );
}
