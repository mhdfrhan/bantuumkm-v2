'use client';
import { useEffect, useRef, useState } from 'react';
import { CalendarCheckIcon, CopyIcon, MessageCircleIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import { urut } from '@bantu/ui/lib/urut';
import { alurCabang } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import { tautanWa } from '@bantu/data/nota';
import type { AturanBooking, Barang, BookingCabang, Hasil, KabarBooking, MintaBooking } from '@bantu/data/tipe';
import { formatHariPanjang, formatJam, hariIniTeks } from '@bantu/data/waktu';
import { Formulir, kapan, TombolYakin } from './alat';
import { PilihHari } from './hari';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';
import { TombolFitur } from './tombol-fitur';

const KOSONG: BookingCabang = { aturan: null, kode: null, tutup: [], isi: [] };
const TANYA = 30000;
const jamnya = (m: string) => `${formatHariPanjang(m)}, jam ${formatJam(m)}`;
/** Antrean, kelas, dan paket kunjungan nggak lewat booking online. */
export function useBisaBooking() {
  const { bisnis, cabang, aktif, boleh, hak } = useRuang();
  const alur = alurCabang(bisnis, cabang);
  return bisnis.pola === 'booking' && aktif('jadwal') && boleh('jadwal') && hak('jadwal') !== 'sendiri' && (!alur.length || alur.some((a) => a.papan === 'jadwal' && !a.langsung && !a.kelas && !a.paket));
}

/** Tombol di atas Jadwal. Kalau ada yang nunggu dijawab, tulisannya jadi jumlahnya. */
export function PermintaanBooking({ onMasuk }: { onMasuk: () => void }) {
  const { cabang, kunciPaket } = useRuang();
  const bisa = useBisaBooking();
  const jalan = bisa && !kunciPaket('booking');
  const dari = useAmbil(`booking|${cabang}|${jalan}`, async (): Promise<Hasil<BookingCabang>> => (jalan ? layanan.booking(cabang) : { ok: true, data: KOSONG }));
  const [buka, aturBuka] = useState(false);
  const ulangKini = useRef(dari.ulang); ulangKini.current = dari.ulang;
  const terima = !!dari.data?.aturan?.buka;
  useEffect(() => { if (!terima) return; const t = setInterval(() => { if (document.visibilityState === 'visible') ulangKini.current(); }, TANYA); return () => clearInterval(t); }, [terima]);
  if (!bisa) return null;
  const nunggu = dari.data?.isi.filter((m) => m.status === 'menunggu') ?? [];
  return <>
    {nunggu.length > 0 ? <button type="button" onClick={() => aturBuka(true)} className="mb-5 flex min-h-20 w-full animate-naik items-center justify-between gap-4 rounded-[2rem] bg-peach px-7 py-5 text-left transition-[scale] ease-pegas active:scale-[0.98]"><span><b className="block text-xl font-extrabold tracking-[-0.03em]">{nunggu.length} booking nunggu dijawab</b>{nunggu[0]!.nama}, {jamnya(nunggu[0]!.mulai)}</span><span className="font-bold">Cek</span></button>
      : <div className="mb-4"><TombolFitur kunci="booking" teks="Booking online" ikon={<CalendarCheckIcon />} onBuka={() => aturBuka(true)} /></div>}
    <Panel buka={buka} onBuka={aturBuka} judul="Booking online" ket="Jamnya ditahan 2 jam sampai kamu jawab.">{buka && <Isi dari={dari} onMasuk={onMasuk} />}</Panel>
  </>;
}
type Dari = ReturnType<typeof useAmbil<BookingCabang>>;
function Isi({ dari, onMasuk }: { dari: Dari; onMasuk: () => void }) {
  const { hak } = useRuang();
  const [lihat, aturLihat] = useState<{ m: MintaBooking; tolak: boolean } | 'atur' | 'tutup' | null>(null);
  const balik = <Button variant="secondary" onClick={() => aturLihat(null)}>Balik</Button>;
  const kelola = hak('jadwal') === 'kelola';
  return <Ambil dari={dari}>{(p) => {
    if (lihat === 'atur') return <><FormBooking p={p} onBeres={() => { dari.ulang(); aturLihat(null); }} />{balik}</>;
    if (lihat === 'tutup') return <><TutupHari p={p} onUbah={() => { dari.ulang(); onMasuk(); }} />{balik}</>;
    if (lihat) return <><Jawab {...lihat} onBeres={() => { aturLihat(null); dari.ulang(); onMasuk(); }} />{balik}</>;
    if (!p.aturan) return <>
      <p className="rounded-3xl bg-krem px-6 py-5">{kelola ? 'Atur dulu jam buka, layanan, dan berapa orang yang bisa dilayani bareng. Sesudah itu tautannya jadi.' : 'Belum diatur. Minta pemilik atau manajermu yang ngatur dulu, ya.'}</p>
      {kelola && <Button size="lg" onClick={() => aturLihat('atur')}>Atur booking</Button>}
    </>;
    const nunggu = p.isi.filter((m) => m.status === 'menunggu'), lama = p.isi.filter((m) => m.status !== 'menunggu');
    return <>
      {!p.aturan.buka && <p className="rounded-3xl bg-krem px-6 py-5">Lagi ditutup. Tautannya belum bisa dipakai pelanggan.</p>}
      {nunggu.map((m) => <section key={m.id} className="grid gap-3 rounded-3xl bg-krem p-5">
        <div className="flex items-start justify-between gap-3"><span><b className="block text-xl font-extrabold tracking-[-0.03em]">{m.nama}</b>{jamnya(m.mulai)}</span><b className="text-xl tabular-nums">{rupiah(Number(m.total_kini ?? m.total))}</b></div>
        <p>{m.layanan}{m.catatan && <span className="block">Catatan: {m.catatan}</span>}<span className="block text-base">Dikirim {kapan(m.waktu)}</span></p>
        {m.total_kini === null ? <p className="font-bold text-bahaya">Layanannya udah nggak dijual. Tolak dulu, terus kabari orangnya.</p> : m.total_kini !== m.total && <p className="font-bold">Harganya berubah. Pelanggan tadi lihat {rupiah(Number(m.total))}, jadi kabari dulu.</p>}
        <div className="flex flex-wrap gap-2">{m.total_kini !== null && <Button onClick={() => aturLihat({ m, tolak: false })}>Terima</Button>}<Button variant="putih" onClick={() => aturLihat({ m, tolak: true })}>Tolak</Button>{m.nomor_wa && <Button asChild variant="putih"><a href={tautanWa(m.nomor_wa, `Halo ${m.nama}, soal booking ${m.layanan} ${jamnya(m.mulai)}: `)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />WA</a></Button>}</div>
      </section>)}
      {!nunggu.length && <p className="rounded-3xl bg-abu px-6 py-5">Belum ada booking yang nunggu.</p>}
      {p.kode && <Tautan kode={p.kode} />}
      {kelola && <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => aturLihat('tutup')}>Tutup satu hari</Button><Button variant="secondary" onClick={() => aturLihat('atur')}>Atur booking</Button></div>}
      {lama.length > 0 && <section><h3 className="pb-2 font-bold">Yang udah dijawab</h3><Daftar className="p-0! sm:p-0!">{lama.map((m, n) => <Baris key={m.id} n={n} ringkas judul={`${m.nama}, ${jamnya(m.mulai)}`} ket={`${m.layanan}. ${m.pemutus}${m.alasan ? `: ${m.alasan}` : ''}`} kanan={<Lencana nada={m.status === 'diterima' ? 'aman' : 'penting'}>{m.status === 'diterima' ? 'Diterima' : 'Ditolak'}</Lencana>} />)}</Daftar></section>}
    </>;
  }}</Ambil>;
}
function Tautan({ kode }: { kode: string }) {
  const { bisnis } = useRuang();
  const url = `${location.origin}/booking#${kode}`;
  return <section className="grid gap-3 rounded-3xl bg-biru p-5"><b>Tautan booking</b><p className="text-base break-all">{url}</p><div className="flex flex-wrap gap-2">
    <Button variant="putih" onClick={() => void navigator.clipboard.writeText(url).then(() => kabari('Tautannya udah disalin'), () => ingatkan('Belum bisa disalin dari browser ini.'))}><CopyIcon />Salin</Button>
    <Button asChild variant="putih"><a href={tautanWa(null, `Mau ke ${bisnis.nama}? Pilih jamnya di sini: ${url}`)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />Bagikan lewat WA</a></Button></div></section>;
}
function Jawab({ m, tolak, onBeres }: { m: MintaBooking; tolak: boolean; onBeres: () => void }) {
  const { cabang, aktif, bisnis } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const tempat = khas(bisnis.subkategori).tempat;
  return <><p className="rounded-3xl bg-abu px-5 py-4"><b className="block text-lg">{m.nama}, {m.layanan}</b>{jamnya(m.mulai)}</p>
    {tolak ? <Formulir tombol="Tolak bookingnya" kirim={(d) => layanan.tolakBooking(cabang, m.id, d('alasan'))} onBeres={() => { kabari('Bookingnya ditolak'); onBeres(); }}>{(salah) => <Isian label="Alasannya" name="alasan" maxLength={160} autoComplete="off" placeholder="Misalnya: kapsternya lagi libur" bantu="Pelanggannya baca ini di halaman booking." salah={salah.alasan} />}</Formulir>
      : <Formulir tombol={`Terima, ${rupiah(Number(m.total_kini))}`} kirim={(d) => layanan.terimaBooking(cabang, m.id, { total: m.total_kini!, petugas: aktif('petugas') ? d('petugas') || null : null, ruangan: aktif('ruangan') ? d('ruangan') : '' })} onBeres={() => { kabari(`${m.nama} masuk jadwal`); onBeres(); }}>{(salah) => <>
        {aktif('petugas') && <IsianPilih label="Siapa yang ngelayanin?" name="petugas" defaultValue="" salah={salah.petugas}><option value="">Nanti aja</option>{(orang.data ?? []).map((n) => <option key={n}>{n}</option>)}</IsianPilih>}
        {aktif('ruangan') && (tempat.length ? <IsianPilih label="Di mana?" name="ruangan" defaultValue="" salah={salah.ruangan}><option value="">Nanti aja</option>{tempat.map((n) => <option key={n}>{n}</option>)}</IsianPilih> : <Isian label="Di mana?" opsional name="ruangan" maxLength={60} autoComplete="off" salah={salah.ruangan} />)}
      </>}</Formulir>}</>;
}
function TutupHari({ p, onUbah }: { p: BookingCabang; onUbah: () => void }) {
  const { cabang } = useRuang();
  const [kabar, aturKabar] = useState<{ hari: string; isi: KabarBooking[] } | null>(null);
  if (kabar) return <>
    <p className="rounded-3xl bg-mint px-6 py-5"><b className="block text-lg">{formatHariPanjang(kabar.hari)} udah ditutup</b>{kabar.isi.length ? `Ada ${kabar.isi.length} orang yang perlu dikabari.` : 'Nggak ada jadwal di hari itu.'}</p>
    {kabar.isi.length > 0 && <ul className="grid gap-2">{kabar.isi.map((k, n) => <li key={n} className="grid gap-2 rounded-3xl bg-abu p-5"><span><b className="block text-lg">{k.nama || 'Tanpa nama'}, jam {formatJam(k.mulai)}</b>{k.judul}</span>{!k.dibatalin && <p className="font-bold">Belum dibatalin karena udah bayar, udah datang, atau pakai paket. Beresin dari jadwalnya.</p>}{k.nomor_wa ? <Button asChild variant="putih"><a href={tautanWa(k.nomor_wa, `Halo ${k.nama}, maaf, tanggal ${formatHariPanjang(k.mulai)} kami tutup. Jadwal ${k.judul} jam ${formatJam(k.mulai)} mau dipindah ke kapan?`)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />Kabari lewat WA</a></Button> : <p className="text-base text-sekunder">Nomornya belum ada.</p>}</li>)}</ul>}
  </>;
  return <>
    <p className="rounded-3xl bg-krem px-6 py-5">Yang belum bayar langsung dibatalin. Yang udah bayar tetap ada, biar uangnya kamu beresin sendiri.</p>
    <Formulir tombol="Tutup hari itu" kirim={async (d) => { const hari = d('hari'); const h = await layanan.tutupHari(cabang, { hari, tutup: true, alasan: d('alasan') }); return h.ok ? { ok: true as const, data: { hari, isi: h.data } } : h; }} onBeres={(h) => { aturKabar(h); onUbah(); }}>{(salah) => <>
      <Isian label="Hari apa?" name="hari" type="date" min={hariIniTeks()} defaultValue={hariIniTeks()} salah={salah.hari} />
      <Isian label="Alasannya" opsional name="alasan" maxLength={160} autoComplete="off" placeholder="Misalnya: listriknya mati" bantu="Dibaca pelanggan yang bookingnya belum dijawab." salah={salah.alasan} />
    </>}</Formulir>
    {p.tutup.length > 0 && <section><h3 className="pb-2 font-bold">Yang lagi ditutup</h3><ul className="grid gap-2">{p.tutup.map((h) => <li key={h} className="flex items-center justify-between gap-3 rounded-3xl bg-abu py-2 pr-2 pl-5"><b>{formatHariPanjang(h)}</b><Button variant="putih" onClick={async () => { const x = await layanan.tutupHari(cabang, { hari: h, tutup: false, alasan: '' }); if (x.ok) { kabari('Harinya dibuka lagi'); onUbah(); } else ingatkan(x.galat.pesan); }}>Buka lagi</Button></li>)}</ul></section>}
  </>;
}

/** Kartu di Pengaturan, isinya sama dengan tombol Atur booking di Jadwal. */
export function AturBooking() {
  const { cabang, bisnis } = useRuang();
  const dari = useAmbil(`booking|${cabang}|true`, () => layanan.booking(cabang));
  const nama = bisnis.cabang.find((c) => c.id === cabang)?.nama;
  return <section className="grid animate-naik gap-5 rounded-[2rem] bg-white p-7 sm:p-9" style={urut(4)}><div><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Booking online</h2><p className="pt-1 text-sekunder">Pelanggan pilih jam kosong sendiri{bisnis.cabang.length > 1 ? `. Ini buat ${nama}` : ''}.</p></div>
    <Ambil dari={dari}>{(p) => <><FormBooking key={p.aturan?.versi ?? 0} p={p} onBeres={dari.ulang} />{p.kode && <Tautan kode={p.kode} />}</>}</Ambil></section>;
}
const jasaDari = (isi: Barang[]) => isi.filter((b) => !b.arsip && b.jenis === 'jasa').flatMap((b) => b.satuan.map((s) => ({ kunci: `${b.id}|${s.id}`, barang_id: b.id, satuan_id: s.id, nama: b.satuan.length > 1 ? `${b.nama}, ${s.nama}` : b.nama, harga: s.harga })));
function FormBooking({ p, onBeres }: { p: BookingCabang; onBeres: () => void }) {
  const { cabang, bisnis } = useRuang();
  const a = p.aturan, jam = bisnis.cabang.find((c) => c.id === cabang)?.jam;
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [buka, aturBuka] = useState(a?.buka ?? true);
  const [hari, aturHari] = useState(a?.hari ?? [1, 2, 3, 4, 5, 6]);
  const [menit, aturMenit] = useState<Record<string, string>>(() => Object.fromEntries((a?.layanan ?? []).map((l) => [`${l.barang_id}|${l.satuan_id}`, String(l.menit)])));
  const angka = (n: string) => (/^\d{1,4}$/.test(n) ? Number(n) : -1);
  const kirim = (d: (n: string) => string) => {
    const pilihan = jasaDari(katalog.data?.isi ?? []).filter((x) => x.kunci in menit);
    const isi: AturanBooking = { buka, hari, mulai: d('mulai'), selesai: d('selesai'), bareng: angka(d('bareng')), mepet: angka(d('mepet')), jauh: angka(d('jauh')), aturan: d('aturan'), layanan: pilihan.map((x) => ({ barang_id: x.barang_id, satuan_id: x.satuan_id, menit: angka(menit[x.kunci]!) })), versi: a?.versi ?? 0 };
    return layanan.aturBooking(cabang, isi);
  };
  return <Ambil dari={katalog}>{({ isi }) => {
    const jasa = jasaDari(isi);
    if (!jasa.length) return <p className="rounded-3xl bg-krem px-6 py-5">Belum ada jasa di Katalog. Tambah dulu layananmu, baru bisa dibuka buat booking.</p>;
    return <>
      <Formulir tombol="Simpan" kirim={kirim} onBeres={() => { kabari(buka ? 'Booking online dibuka' : 'Booking online ditutup'); onBeres(); }}>{(salah) => <>
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><b>Terima booking</b><Switch checked={buka} onCheckedChange={aturBuka} /></label>
        <PilihHari label="Hari apa aja?" nilai={hari} onUbah={aturHari} />
        <div className="grid grid-cols-2 gap-3"><Isian label="Dari jam" name="mulai" type="time" defaultValue={a?.mulai ?? jam?.buka ?? '09:00'} /><Isian label="Sampai jam" name="selesai" type="time" defaultValue={a?.selesai ?? (jam && jam.tutup > jam.buka ? jam.tutup : '17:00')} /></div>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.mulai}</p>
        <fieldset className="grid gap-2"><legend className="pb-2 font-bold">Layanan yang bisa dibooking</legend>{jasa.map((x) => <div key={x.kunci} className="grid gap-2"><Centang nyala={x.kunci in menit} onUbah={(ya) => aturMenit(ya ? { ...menit, [x.kunci]: '30' } : Object.fromEntries(Object.entries(menit).filter(([k]) => k !== x.kunci)))} ket={rupiah(Number(x.harga))}>{x.nama}</Centang>{x.kunci in menit && <Isian label={`Lama ${x.nama}, menit`} inputMode="numeric" autoComplete="off" maxLength={3} value={menit[x.kunci]} onChange={(e) => aturMenit({ ...menit, [x.kunci]: e.target.value.replace(/\D/g, '') })} className="pl-4" />}</div>)}<p role="alert" className="font-bold text-bahaya empty:hidden">{salah.layanan}</p></fieldset>
        <Isian label="Bisa ngelayanin berapa orang bareng?" name="bareng" inputMode="numeric" autoComplete="off" maxLength={2} defaultValue={a?.bareng ?? 1} bantu="Misalnya 2 kalau kapsternya dua." salah={salah.bareng} />
        <div className="grid items-start gap-3 sm:grid-cols-2"><Isian label="Paling mepet, jam sebelumnya" name="mepet" inputMode="numeric" autoComplete="off" maxLength={2} defaultValue={a?.mepet ?? 2} salah={salah.mepet} /><Isian label="Paling jauh, hari ke depan" name="jauh" inputMode="numeric" autoComplete="off" maxLength={2} defaultValue={a?.jauh ?? 14} salah={salah.jauh} /></div>
        <IsianPanjang label="Aturanmu" opsional name="aturan" maxLength={300} defaultValue={a?.aturan} placeholder="Misalnya: telat lebih dari 15 menit, jamnya dilepas." bantu="Dibaca pelanggan sebelum kirim booking." salah={salah.aturan} />
      </>}</Formulir>
      {p.kode && <TombolYakin teks="Ganti tautan" yakin="Yakin? Tautan yang lama langsung mati" onYakin={async () => { const h = await layanan.gantiTautanBooking(cabang); if (h.ok) { kabari('Tautannya diganti'); onBeres(); } else ingatkan(h.galat.pesan); }} />}
    </>;
  }}</Ambil>;
}
