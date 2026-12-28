import { useState } from 'react';
import { View } from 'react-native';
import { QrCodeIcon } from 'lucide-react-native';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { Hasil, KodeMeja, MintaMeja, PermintaanMeja as PermintaanMejaIni } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { useKodeQr } from '@/ui/kode-qr';
import { Panel } from '@/ui/panel';
import { Saklar } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { Ambil, useAmbil, useKabar, useRuang } from './ruang';
import { TombolYakin } from './alat';
import { bagikan } from './struk-nota';
import { TombolFitur } from './tombol-fitur';
import { bolehCatatMakan } from '@bantu/data/meja';

const isiMinta = (m: MintaMeja) => m.baris.map((b) => `${b.nama} ${b.jumlah}${b.catatan ? ` (${b.catatan})` : ''}`).join(', ');

/** Tombol di denah dan kasir. Kalau ada yang nunggu, tulisannya jadi jumlahnya. */
export function PermintaanMeja({ onMasuk, jarak }: { onMasuk: () => void; /** Dipakai di atas etalase, yang nggak punya jarak sendiri. */ jarak?: boolean }) {
  const { cabang, bisnis, aktif, boleh, hak, kunciPaket } = useRuang();
  const bisa = aktif('meja') && (bolehCatatMakan(bisnis.pola, hak) || boleh('pesanan'));
  const jalan = bisa && !kunciPaket('pesan_meja');
  const dari = useAmbil(`minta-meja|${cabang}|${jalan}`, async (): Promise<Hasil<PermintaanMejaIni>> => (jalan ? layanan.permintaanMeja(cabang) : { ok: true, data: { buka: false, siap: false, isi: [] } }));
  const [buka, aturBuka] = useState(false);
  const terima = !!dari.data?.buka;
  useKabar('meja', dari.ulang, terima);
  if (!bisa) return null;
  const nunggu = dari.data?.isi.filter((m) => m.status === 'menunggu') ?? [];
  return <View style={jarak ? { paddingBottom: 12 } : undefined}>
    {nunggu.length > 0 ? <Tekan label={`${nunggu.length} pesanan nunggu diterima`} onTekan={() => aturBuka(true)} style={{ borderRadius: 26, backgroundColor: W.peach, paddingHorizontal: 20, paddingVertical: 16 }}><Judul s={19}>{nunggu.length} pesanan nunggu diterima</Judul><T>Dari meja {[...new Set(nunggu.map((m) => m.meja))].join(', ')}</T></Tekan>
      : <TombolFitur kunci="pesan_meja" teks="Pesan dari meja" Ikon={QrCodeIcon} onBuka={() => aturBuka(true)} />}
    <Panel buka={buka} onBuka={aturBuka} judul="Pesan dari meja" ket="Pembeli scan QR di mejanya. Belum masuk dapur sebelum kamu terima.">{buka && <Isi dari={dari} onMasuk={onMasuk} />}</Panel>
  </View>;
}
function Isi({ dari, onMasuk }: { dari: ReturnType<typeof useAmbil<PermintaanMejaIni>>; onMasuk: () => void }) {
  const { cabang, boleh, hak } = useRuang();
  const atur = boleh('kasir') && hak('kasir') !== 'sendiri';
  const [qr, aturQr] = useState(false);
  const [tolak, aturTolak] = useState<MintaMeja | null>(null);
  const [sibuk, aturSibuk] = useState<string | null>(null);
  if (qr) return <><QrMeja onBeres={dari.ulang} /><Tombol gaya="kedua" teks="Balik" onTekan={() => aturQr(false)} /></>;
  if (tolak) return <><Kotak alas="abu" r={22} px={18} py={13}><B>Meja {tolak.meja}</B><T>{isiMinta(tolak)}</T></Kotak><Formulir tombol="Tolak pesanannya" kirim={(d) => layanan.tolakMeja(cabang, tolak.id, d('alasan'))} onBeres={() => { aturTolak(null); dari.ulang(); kabari('Pesanannya ditolak'); }}>{(salah) => <Isian label="Alasannya" name="alasan" maks={160} contoh="Misalnya: dapurnya udah tutup" bantu="Pembelinya baca ini di HP-nya." salah={salah.alasan} />}</Formulir><Tombol gaya="kedua" teks="Balik" onTekan={() => aturTolak(null)} /></>;
  const terima = async (m: MintaMeja) => { aturSibuk(m.id); const h = await layanan.terimaMeja(cabang, m.id, m.total_kini!); aturSibuk(null); dari.ulang(); if (!h.ok) { ingatkan(h.galat.pesan); return; } onMasuk(); kabari(h.data.ke === 'dapur' ? `Meja ${m.meja} masuk dapur` : `Meja ${m.meja} ada di keranjang tersimpan, tinggal dibayar`); };
  return <Ambil dari={dari}>{(p) => {
    const nunggu = p.isi.filter((m) => m.status === 'menunggu'), lama = p.isi.filter((m) => m.status !== 'menunggu');
    return <>
      {p.siap ? <Saklar judul="Terima pesanan dari meja" ket={p.buka ? 'Pembeli bisa pesan sekarang.' : 'Lagi ditutup. QR-nya nggak bisa dipakai pesan.'} nyala={p.buka} onUbah={async (ya) => { const h = await layanan.bukaPesanMeja(cabang, ya); if (!h.ok) ingatkan(h.galat.pesan); dari.ulang(); }} />
        : <Kotak alas="krem" r={24} p={18}><T>{atur ? 'Bikin dulu QR buat tiap meja, terus tempel. Sesudah itu baru bisa dibuka.' : 'QR mejanya belum ada. Minta pemilik atau manajermu bikin dulu, ya.'}</T></Kotak>}
      {atur && <Tombol gaya={p.siap ? 'kedua' : 'utama'} Ikon={QrCodeIcon} teks={p.siap ? 'QR meja' : 'Bikin QR meja'} onTekan={() => aturQr(true)} />}
      {nunggu.map((m) => <Kotak key={m.id} alas="krem" r={26} p={18} gap={10}>
        <Kotak baris antara gap={10}><Kotak isi><Judul s={20}>Meja {m.meja}{m.area ? `, ${m.area}` : ''}</Judul><T s={16}>{kapan(m.waktu)}</T></Kotak><B s={20} angka>{rupiah(Number(m.total_kini ?? m.total))}</B></Kotak>
        {m.baris.map((b, n) => <View key={n}><T><T b>{b.jumlah}</T> {b.nama}</T>{!!b.catatan && <T s={16}>{b.catatan}</T>}</View>)}
        {m.total_kini === null ? <B w="bahaya">Ada menunya yang udah nggak dijual. Tolak dulu, terus kasih tahu pembelinya.</B> : m.total_kini !== m.total && <B>Harganya berubah. Pembeli tadi lihat {rupiah(Number(m.total))}, jadi kasih tahu dulu.</B>}
        <Kotak baris gap={8}>{m.total_kini !== null && <Tombol teks="Terima" mati={!!sibuk} onTekan={() => void terima(m)} />}<Tombol gaya="putih" teks="Tolak" mati={!!sibuk} onTekan={() => aturTolak(m)} /></Kotak></Kotak>)}
      {p.siap && !nunggu.length && <Kotak alas="abu" r={24} p={18}><T>Belum ada pesanan yang nunggu.</T></Kotak>}
      {lama.length > 0 && <View style={{ gap: 12 }}><B>Yang udah dijawab hari ini</B>{lama.map((m) => <View key={m.id} style={{ gap: 4 }}><Kotak baris antara gap={10}><Kotak isi><B>Meja {m.meja}, {rupiah(Number(m.total))}</B></Kotak><Lencana nada={m.status === 'diterima' ? 'aman' : 'penting'} teks={m.status === 'diterima' ? 'Diterima' : 'Ditolak'} /></Kotak><T s={16} w="sekunder">{isiMinta(m)}. {m.pemutus}{m.alasan ? `: ${m.alasan}` : ''}</T></View>)}</View>}
    </>;
  }}</Ambil>;
}
/** QR tiap meja. Mencetak lembar berisi enam lebih enak dari komputer, jadi di HP gambarnya dibagikan satu per satu. */
function QrMeja({ onBeres }: { onBeres: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`kode-meja|${cabang}`, () => layanan.kodeMeja(cabang));
  const [pilih, aturPilih] = useState<number | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const ganti = async (meja: number[], pesan: string) => { aturSibuk(true); const h = await layanan.gantiKodeMeja(cabang, meja); aturSibuk(false); if (!h.ok) { ingatkan(h.galat.pesan); return; } dari.ulang(); onBeres(); kabari(pesan); };
  return <Ambil dari={dari}>{(isi) => {
    const kurang = isi.filter((x) => !x.kode), ada = isi.filter((x): x is KodeMeja & { kode: string } => !!x.kode);
    const satu = ada.find((x) => x.meja === pilih);
    if (satu) return <><SatuQr key={satu.kode} meja={satu.meja} alamat={`${ALAMAT.dashboard}/meja#${satu.kode}`} /><TombolYakin teks="Ganti QR meja ini" yakin="Yakin? QR yang ditempel mati" onYakin={() => ganti([satu.meja], `QR meja ${satu.meja} diganti. Cetak lagi, ya`)} /><Tombol gaya="kedua" teks="Semua meja" onTekan={() => aturPilih(null)} /></>;
    return <>
      {kurang.length > 0 && <Tombol u="besar" mati={sibuk} teks={`Bikin QR buat ${kurang.length} meja`} onTekan={() => void ganti(kurang.map((x) => x.meja), 'QR-nya udah jadi')} />}
      {ada.length > 0 && <>
        <T>Tekan mejanya buat lihat, bagikan, atau ganti QR-nya. Mau cetak semuanya sekaligus? Buka menu ini di komputer.</T>
        <Kotak baris lipat gap={8}>{ada.map((x) => <Tekan key={x.meja} label={`QR meja ${x.meja}`} onTekan={() => aturPilih(x.meja)} style={{ minWidth: 72, height: 62, borderRadius: 18, backgroundColor: W.abu, alignItems: 'center', justifyContent: 'center' }}><T x s={21}>{x.meja}</T></Tekan>)}</Kotak>
        <TombolYakin teks="Ganti semua QR" yakin="Yakin? Semua yang ditempel mati" onYakin={() => ganti(isi.map((x) => x.meja), 'Semua QR diganti. Cetak lagi, ya')} />
      </>}
    </>;
  }}</Ambil>;
}
function SatuQr({ meja, alamat }: { meja: number; alamat: string }) {
  const { bisnis } = useRuang();
  const qr = useKodeQr(alamat);
  return <>
    <Kotak tengah alas="abu" r={28} p={20} gap={12}><Judul s={26}>Meja {meja}</Judul>{qr.gambar(230, `QR pesan dari meja ${meja}`)}</Kotak>
    <Tombol u="besar" teks="Bagikan gambarnya" onTekan={async () => { if (!(await qr.simpan(`qr-meja-${meja}`))) ingatkan('Gambarnya belum bisa dibagikan dari sini. Bagikan tautannya aja.'); }} />
    <Tombol gaya="kedua" teks="Bagikan tautannya" onTekan={() => void bagikan(`Meja ${meja} ${bisnis.nama}`, alamat)} />
  </>;
}
