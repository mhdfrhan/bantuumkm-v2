import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { CalendarCheckIcon, MessageCircleIcon, Share2Icon } from 'lucide-react-native';
import { alurCabang } from '@bantu/data/alur';
import { khas } from '@bantu/data/khas';
import { tautanWa } from '@bantu/data/nota';
import type { Barang, BookingCabang, Hasil, KabarBooking, MintaBooking } from '@bantu/data/tipe';
import { formatHariPanjang, formatJam, hariIniTeks } from '@bantu/data/waktu';
import { ALAMAT } from '@bantu/data/pengaturan';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianJam, IsianPilih, IsianTanggal } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Saklar } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { Duduk, TombolYakin } from './alat';
import { PilihHari } from './hari';
import { Ambil, useAmbil, useRuang } from './ruang';
import { bagikan } from './struk-nota';
import { TombolFitur } from './tombol-fitur';

const KOSONG: BookingCabang = { aturan: null, kode: null, tutup: [], isi: [] };
const TANYA = 30000;
const jamnya = (m: string) => `${formatHariPanjang(m)}, jam ${formatJam(m)}`;
const wa = (nomor: string, pesan: string) => void Linking.openURL(tautanWa(nomor, pesan)).catch(() => ingatkan('WA belum bisa dibuka dari HP ini.'));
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
  useEffect(() => { if (!terima) return; const t = setInterval(() => { if (AppState.currentState === 'active') ulangKini.current(); }, TANYA); return () => clearInterval(t); }, [terima]);
  if (!bisa) return null;
  const nunggu = dari.data?.isi.filter((m) => m.status === 'menunggu') ?? [];
  return <View>
    {nunggu.length > 0 ? <Tekan label={`${nunggu.length} booking nunggu dijawab`} onTekan={() => aturBuka(true)} style={{ borderRadius: 26, backgroundColor: W.peach, paddingHorizontal: 20, paddingVertical: 16 }}><Judul s={19}>{nunggu.length} booking nunggu dijawab</Judul><T>{nunggu[0]!.nama}, {jamnya(nunggu[0]!.mulai)}</T></Tekan>
      : <TombolFitur kunci="booking" teks="Booking online" Ikon={CalendarCheckIcon} onBuka={() => aturBuka(true)} />}
    <Panel buka={buka} onBuka={aturBuka} judul="Booking online" ket="Jamnya ditahan 2 jam sampai kamu jawab.">{buka && <Isi dari={dari} onMasuk={onMasuk} />}</Panel>
  </View>;
}
function Isi({ dari, onMasuk }: { dari: ReturnType<typeof useAmbil<BookingCabang>>; onMasuk: () => void }) {
  const { hak } = useRuang();
  const [lihat, aturLihat] = useState<{ m: MintaBooking; tolak: boolean } | 'atur' | 'tutup' | null>(null);
  const balik = <Tombol gaya="kedua" teks="Balik" onTekan={() => aturLihat(null)} />;
  const kelola = hak('jadwal') === 'kelola';
  return <Ambil dari={dari}>{(p) => {
    if (lihat === 'atur') return <><FormBooking p={p} onBeres={() => { dari.ulang(); aturLihat(null); }} />{balik}</>;
    if (lihat === 'tutup') return <><TutupHari p={p} onUbah={() => { dari.ulang(); onMasuk(); }} />{balik}</>;
    if (lihat) return <><Jawab {...lihat} onBeres={() => { aturLihat(null); dari.ulang(); onMasuk(); }} />{balik}</>;
    if (!p.aturan) return <>
      <Kotak alas="krem" r={24} p={18}><T>{kelola ? 'Atur dulu jam buka, layanan, dan berapa orang yang bisa dilayani bareng. Sesudah itu tautannya jadi.' : 'Belum diatur. Minta pemilik atau manajermu yang ngatur dulu, ya.'}</T></Kotak>
      {kelola && <Tombol u="besar" teks="Atur booking" onTekan={() => aturLihat('atur')} />}
    </>;
    const nunggu = p.isi.filter((m) => m.status === 'menunggu'), lama = p.isi.filter((m) => m.status !== 'menunggu');
    return <>
      {!p.aturan.buka && <Kotak alas="krem" r={24} p={18}><T>Lagi ditutup. Tautannya belum bisa dipakai pelanggan.</T></Kotak>}
      {nunggu.map((m) => <Kotak key={m.id} alas="krem" r={26} p={18} gap={10}>
        <Kotak baris antara gap={10}><Kotak isi><Judul s={20}>{m.nama}</Judul><T>{jamnya(m.mulai)}</T></Kotak><B s={20} angka>{rupiah(Number(m.total_kini ?? m.total))}</B></Kotak>
        <View><T>{m.layanan}</T>{!!m.catatan && <T>Catatan: {m.catatan}</T>}<T s={16}>Dikirim {kapan(m.waktu)}</T></View>
        {m.total_kini === null ? <B w="bahaya">Layanannya udah nggak dijual. Tolak dulu, terus kabari orangnya.</B> : m.total_kini !== m.total && <B>Harganya berubah. Pelanggan tadi lihat {rupiah(Number(m.total))}, jadi kabari dulu.</B>}
        <Kotak baris lipat gap={8}>{m.total_kini !== null && <Tombol teks="Terima" onTekan={() => aturLihat({ m, tolak: false })} />}<Tombol gaya="putih" teks="Tolak" onTekan={() => aturLihat({ m, tolak: true })} />{m.nomor_wa && <Tombol gaya="putih" Ikon={MessageCircleIcon} teks="WA" onTekan={() => wa(m.nomor_wa!, `Halo ${m.nama}, soal booking ${m.layanan} ${jamnya(m.mulai)}: `)} />}</Kotak>
      </Kotak>)}
      {!nunggu.length && <Kotak alas="abu" r={24} p={18}><T>Belum ada booking yang nunggu.</T></Kotak>}
      {p.kode && <TautanBooking kode={p.kode} />}
      {kelola && <View style={{ gap: 8 }}><Tombol gaya="kedua" teks="Tutup satu hari" onTekan={() => aturLihat('tutup')} /><Tombol gaya="kedua" teks="Atur booking" onTekan={() => aturLihat('atur')} /></View>}
      {lama.length > 0 && <View style={{ gap: 12 }}><B>Yang udah dijawab</B>{lama.map((m) => <View key={m.id} style={{ gap: 4 }}><Kotak baris antara gap={10}><Kotak isi><B>{m.nama}, {jamnya(m.mulai)}</B></Kotak><Lencana nada={m.status === 'diterima' ? 'aman' : 'penting'} teks={m.status === 'diterima' ? 'Diterima' : 'Ditolak'} /></Kotak><T s={16} w="sekunder">{m.layanan}. {m.pemutus}{m.alasan ? `: ${m.alasan}` : ''}</T></View>)}</View>}
    </>;
  }}</Ambil>;
}
function TautanBooking({ kode }: { kode: string }) {
  const { bisnis } = useRuang();
  const url = `${ALAMAT.dashboard}/booking#${kode}`;
  return <Kotak alas="biru" r={24} p={18} gap={10}><B>Tautan booking</B><T s={16}>{url}</T><Tombol gaya="putih" Ikon={Share2Icon} teks="Bagikan tautan" onTekan={() => void bagikan(`Booking ${bisnis.nama}`, `Mau ke ${bisnis.nama}? Pilih jamnya di sini: ${url}`)} /></Kotak>;
}
function Jawab({ m, tolak, onBeres }: { m: MintaBooking; tolak: boolean; onBeres: () => void }) {
  const { cabang, aktif, bisnis } = useRuang();
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const tempat = khas(bisnis.subkategori).tempat;
  const pilihan = (n: string[]) => [{ nilai: '', teks: 'Nanti aja' }, ...n.map((x) => ({ nilai: x, teks: x }))];
  return <><Kotak alas="abu" r={22} px={18} py={13}><B s={18}>{m.nama}, {m.layanan}</B><T>{jamnya(m.mulai)}</T></Kotak>
    {tolak ? <Formulir tombol="Tolak bookingnya" kirim={(d) => layanan.tolakBooking(cabang, m.id, d('alasan'))} onBeres={() => { kabari('Bookingnya ditolak'); onBeres(); }}>{(salah) => <Isian label="Alasannya" name="alasan" maks={160} contoh="Misalnya: kapsternya lagi libur" bantu="Pelanggannya baca ini di halaman booking." salah={salah.alasan} />}</Formulir>
      : <Formulir tombol={`Terima, ${rupiah(Number(m.total_kini))}`} kirim={(d) => layanan.terimaBooking(cabang, m.id, { total: m.total_kini!, petugas: aktif('petugas') ? d('petugas') || null : null, ruangan: aktif('ruangan') ? d('ruangan') : '' })} onBeres={() => { kabari(`${m.nama} masuk jadwal`); onBeres(); }}>{(salah) => <>
        {aktif('petugas') && <IsianPilih label="Siapa yang ngelayanin?" name="petugas" opsi={pilihan(orang.data ?? [])} salah={salah.petugas} />}
        {aktif('ruangan') && (tempat.length ? <IsianPilih label="Di mana?" name="ruangan" opsi={pilihan(tempat)} salah={salah.ruangan} /> : <Isian label="Di mana?" opsional name="ruangan" maks={60} salah={salah.ruangan} />)}
      </>}</Formulir>}</>;
}
function TutupHari({ p, onUbah }: { p: BookingCabang; onUbah: () => void }) {
  const { cabang } = useRuang();
  const [kabar, aturKabar] = useState<{ hari: string; isi: KabarBooking[] } | null>(null);
  if (kabar) return <>
    <Kotak alas="mint" r={24} p={18}><B s={18}>{formatHariPanjang(kabar.hari)} udah ditutup</B><T>{kabar.isi.length ? `Ada ${kabar.isi.length} orang yang perlu dikabari.` : 'Nggak ada jadwal di hari itu.'}</T></Kotak>
    {kabar.isi.map((k, n) => <Kotak key={n} alas="abu" r={24} p={16} gap={10}><View><B s={18}>{k.nama || 'Tanpa nama'}, jam {formatJam(k.mulai)}</B><T>{k.judul}</T></View>{!k.dibatalin && <B>Belum dibatalin karena udah bayar, udah datang, atau pakai paket. Beresin dari jadwalnya.</B>}{k.nomor_wa ? <Tombol gaya="putih" Ikon={MessageCircleIcon} teks="Kabari lewat WA" onTekan={() => wa(k.nomor_wa!, `Halo ${k.nama}, maaf, tanggal ${formatHariPanjang(k.mulai)} kami tutup. Jadwal ${k.judul} jam ${formatJam(k.mulai)} mau dipindah ke kapan?`)} /> : <T s={16} w="sekunder">Nomornya belum ada.</T>}</Kotak>)}
  </>;
  return <>
    <Kotak alas="krem" r={24} p={18}><T>Yang belum bayar langsung dibatalin. Yang udah bayar tetap ada, biar uangnya kamu beresin sendiri.</T></Kotak>
    <Formulir tombol="Tutup hari itu" kirim={async (d) => { const hari = d('hari'); const h = await layanan.tutupHari(cabang, { hari, tutup: true, alasan: d('alasan') }); return h.ok ? { ok: true as const, data: { hari, isi: h.data } } : h; }} onBeres={(h) => { aturKabar(h); onUbah(); }}>{(salah) => <>
      <IsianTanggal label="Hari apa?" name="hari" awal={hariIniTeks()} salah={salah.hari} />
      <Isian label="Alasannya" opsional name="alasan" maks={160} contoh="Misalnya: listriknya mati" bantu="Dibaca pelanggan yang bookingnya belum dijawab." salah={salah.alasan} />
    </>}</Formulir>
    {p.tutup.length > 0 && <View style={{ gap: 8 }}><B>Yang lagi ditutup</B>{p.tutup.map((h) => <Kotak key={h} baris antara alas="abu" r={22} p={10} gap={10}><Kotak isi style={{ paddingLeft: 8 }}><B>{formatHariPanjang(h)}</B></Kotak><Tombol gaya="putih" u="kecil" teks="Buka lagi" onTekan={async () => { const x = await layanan.tutupHari(cabang, { hari: h, tutup: false, alasan: '' }); if (x.ok) { kabari('Harinya dibuka lagi'); onUbah(); } else ingatkan(x.galat.pesan); }} /></Kotak>)}</View>}
  </>;
}

/** Kartu di Pengaturan, isinya sama dengan tombol Atur booking di Jadwal. */
export function AturBooking() {
  const { cabang, bisnis } = useRuang();
  const dari = useAmbil(`booking|${cabang}|true`, () => layanan.booking(cabang));
  return <Kartu n={2} judul="Booking online"><T w="sekunder">Pelanggan pilih jam kosong sendiri{bisnis.cabang.length > 1 ? `. Ini buat ${bisnis.cabang.find((c) => c.id === cabang)?.nama}` : ''}.</T>
    <Ambil dari={dari}>{(p) => <View style={{ gap: 16 }}><FormBooking key={p.aturan?.versi ?? 0} p={p} onBeres={dari.ulang} />{p.kode && <TautanBooking kode={p.kode} />}</View>}</Ambil></Kartu>;
}
const jasaDari = (isi: Barang[]) => isi.filter((b) => !b.arsip && b.jenis === 'jasa').flatMap((b) => b.satuan.map((s) => ({ kunci: `${b.id}|${s.id}`, barang_id: b.id, satuan_id: s.id, nama: b.satuan.length > 1 ? `${b.nama}, ${s.nama}` : b.nama, harga: s.harga })));
function FormBooking({ p, onBeres }: { p: BookingCabang; onBeres: () => void }) {
  const { cabang, bisnis } = useRuang();
  const a = p.aturan, jam = bisnis.cabang.find((c) => c.id === cabang)?.jam;
  const katalog = useAmbil(`pilih|${cabang}`, () => layanan.barang(cabang, ''));
  const [buka, aturBuka] = useState(a?.buka ?? true);
  const [hari, aturHari] = useState(a?.hari ?? [1, 2, 3, 4, 5, 6]);
  const [mulai, aturMulai] = useState(a?.mulai ?? jam?.buka ?? '09:00');
  const [selesai, aturSelesai] = useState(a?.selesai ?? (jam && jam.tutup > jam.buka ? jam.tutup : '17:00'));
  const [menit, aturMenit] = useState<Record<string, string>>(() => Object.fromEntries((a?.layanan ?? []).map((l) => [`${l.barang_id}|${l.satuan_id}`, String(l.menit)])));
  const angka = (n: string) => (/^\d{1,4}$/.test(n) ? Number(n) : -1);
  return <Ambil dari={katalog}>{({ isi }) => {
    const jasa = jasaDari(isi);
    if (!jasa.length) return <Kotak alas="krem" r={24} p={18}><T>Belum ada jasa di Katalog. Tambah dulu layananmu, baru bisa dibuka buat booking.</T></Kotak>;
    return <>
      <Formulir tombol="Simpan" kirim={(d) => layanan.aturBooking(cabang, { buka, hari, mulai, selesai, bareng: angka(d('bareng')), mepet: angka(d('mepet')), jauh: angka(d('jauh')), aturan: d('aturan'), layanan: jasa.filter((x) => x.kunci in menit).map((x) => ({ barang_id: x.barang_id, satuan_id: x.satuan_id, menit: angka(menit[x.kunci]!) })), versi: a?.versi ?? 0 })} onBeres={() => { kabari(buka ? 'Booking online dibuka' : 'Booking online ditutup'); onBeres(); }}>{(salah) => <>
        <Saklar judul="Terima booking" nyala={buka} onUbah={aturBuka} />
        <PilihHari label="Hari apa aja?" nilai={hari} onUbah={aturHari} />
        <Duduk><IsianJam label="Dari jam" nilai={mulai} onUbah={aturMulai} /><IsianJam label="Sampai jam" nilai={selesai} onUbah={aturSelesai} /></Duduk><Galat>{salah.mulai}</Galat>
        <View style={{ gap: 8 }}><B>Layanan yang bisa dibooking</B>{jasa.map((x) => <View key={x.kunci} style={{ gap: 8 }}><Centang judul={x.nama} ket={rupiah(Number(x.harga))} nyala={x.kunci in menit} onUbah={(ya) => aturMenit(ya ? { ...menit, [x.kunci]: '30' } : Object.fromEntries(Object.entries(menit).filter(([k]) => k !== x.kunci)))} />{x.kunci in menit && <Isian label={`Lama ${x.nama}, menit`} jenis="angka" maks={3} nilai={menit[x.kunci]} onUbah={(n) => aturMenit({ ...menit, [x.kunci]: n.replace(/\D/g, '') })} />}</View>)}<Galat>{salah.layanan}</Galat></View>
        <Isian label="Bisa ngelayanin berapa orang bareng?" name="bareng" jenis="angka" maks={2} awal={String(a?.bareng ?? 1)} bantu="Misalnya 2 kalau kapsternya dua." salah={salah.bareng} />
        <Isian label="Paling mepet, jam sebelumnya" name="mepet" jenis="angka" maks={2} awal={String(a?.mepet ?? 2)} salah={salah.mepet} />
        <Isian label="Paling jauh, hari ke depan" name="jauh" jenis="angka" maks={2} awal={String(a?.jauh ?? 14)} salah={salah.jauh} />
        <Isian label="Aturanmu" opsional panjang name="aturan" maks={300} awal={a?.aturan ?? ''} contoh="Misalnya: telat lebih dari 15 menit, jamnya dilepas." bantu="Dibaca pelanggan sebelum kirim booking." salah={salah.aturan} />
      </>}</Formulir>
      {p.kode && <TombolYakin teks="Ganti tautan" yakin="Yakin? Tautan yang lama langsung mati" onYakin={async () => { const h = await layanan.gantiTautanBooking(cabang); if (h.ok) { kabari('Tautannya diganti'); onBeres(); } else ingatkan(h.galat.pesan); }} />}
    </>;
  }}</Ambil>;
}
