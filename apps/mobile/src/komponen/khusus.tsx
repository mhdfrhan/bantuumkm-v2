import { useState } from 'react';
import { View } from 'react-native';
import { KHUSUS } from '@bantu/data/langganan';
import type { Bantuan, Pembayaran, StatusKhusus } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Lencana, Memuat } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, GalatUmum, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { TombolYakin } from './alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { Isi } from './beli-paket';
import { useAmbil, useRuang } from './ruang';

const STATUS: Record<StatusKhusus, [string, 'aman' | 'tunggu' | 'biasa']> = { ditawarkan: ['Nunggu kamu', 'tunggu'], dibuat: ['Lagi dibikinin', 'tunggu'], siap: ['Udah siap', 'aman'], jalan: ['Lagi kepakai', 'aman'], ditolak: ['Belum cocok', 'biasa'], menunggu: ['Nunggu dibayar', 'tunggu'], dicoba: ['Bisa kamu coba', 'aman'], gagal: ['Nggak dilanjutin', 'biasa'] };

/** Tawaran modul khusus di dalam obrolannya. Bulan pertama dibayar waktu setuju, masanya baru jalan waktu modulnya udah pas. */
export function TawaranModul({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis, muatUlang, sesi: { langganan } } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [bayar, aturBayar] = useState(false);
  const [kurang, aturKurang] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const k = t.tawaran;
  /* Udah dibayar tapi paket lamanya belum habis. */
  const nunggu = k?.status === 'jalan' && langganan.paket !== KHUSUS;
  const jawab = async (setuju: boolean) => { aturSibuk(true); aturGalat(null); const h = await layanan.jawabKhusus(bisnis.id, t.id, setuju); aturSibuk(false); if (!h.ok) { aturGalat(h.galat.pesan); return; } onUbah(); kabari(setuju ? 'Tinggal bayar bulan pertama' : 'Udah kami catat'); if (setuju && k?.bayar_dulu) aturBayar(true); };
  const langkah = async (apa: 'pas' | 'batal', pesan: string) => { const h = await layanan.langkahKhusus(bisnis.id, t.id, { apa }); if (!h.ok) { ingatkan(h.galat.pesan); onUbah(); return; } await muatUlang(); onUbah(); kabari(pesan); };
  /* Khusus versi percobaan: pura-pura jadi tim BantuUMKM. */
  const simulasi = contoh && (!k || k.status === 'dibuat' || k.status === 'ditolak') ? <Kotak alas="krem" r={24} p={18} gap={12}><T>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</T><Tombol gaya="putih" teks={k?.status === 'dibuat' ? 'Anggap udah jadi' : 'Lihat contoh tawaran'} luar={{ alignSelf: 'flex-start' }} onTekan={() => { contoh?.majukanKhusus(bisnis.id, t.id); onUbah(); }} /></Kotak> : null;
  if (!k) return simulasi;
  if (bayar) return <BeliKhusus tiket={t.id} onBeres={async () => { aturBayar(false); await muatUlang(); onUbah(); kabari(k.status === 'menunggu' ? 'Udah dibayar, langsung kami bikin' : 'Paket Khusus udah dibayar'); }} />;
  const dibikin = k.bayar_dulu && ['dibuat', 'dicoba'].includes(k.status);
  return <>
    <Kotak alas="biru" r={28} p={20} gap={16}>
      <Kotak baris antara lipat gap={10}><Judul s={21} style={{ flexShrink: 1 }}>{k.nama}</Judul><Lencana nada={STATUS[k.status][1]} teks={nunggu ? 'Udah dibayar' : STATUS[k.status][0]} /></Kotak>
      <View><T x s={32} angka>{rupiah(Number(k.sewa))}</T><T>per bulan, disewa</T></View>
      {!!k.alur && <T>{k.alur}</T>}
      {dibikin && <B>{k.jadi.length} dari {k.isi.length} udah jadi</B>}
      <View style={{ gap: 11 }}>{[...k.isi, `${k.cabang} cabang, sampai ${k.karyawan} karyawan`].map((x, n) => (!dibikin || n >= k.isi.length || k.jadi.includes(n) ? <Isi key={x} teks={x} /> : <Kotak key={x} baris gap={12} accessible accessibilityLabel={`${x}, belum jadi`}><Kotak alas="putih" r={12} style={{ width: 24, height: 24 }} /><T style={{ flex: 1 }}>{x}</T></Kotak>))}</View>
      {k.tidak_termasuk.length > 0 && <View><B>Nggak termasuk</B><T>{k.tidak_termasuk.join(', ')}</T></View>}
      {!!k.tanggal_jadi && ['ditawarkan', 'menunggu', 'dibuat'].includes(k.status) && <View><B>Jadinya {formatPanjang(k.tanggal_jadi)}</B><T>Kalau lewat, kamu boleh minta uangnya balik penuh.</T></View>}
      {!!k.kabar && dibikin && <Kotak alas="putih" r={16} px={18} py={13}><T s={16} w="sekunder">Kabar terakhir{k.kabar_pada ? `, ${formatPanjang(k.kabar_pada)}` : ''}</T><T>{k.kabar}</T></Kotak>}
      {k.status === 'ditawarkan' && k.lewat && <T>Tawarannya udah lewat waktunya. Minta yang baru di obrolan ini, ya.</T>}
      {k.status === 'ditawarkan' && !k.lewat && <><T>{k.bayar_dulu ? `Setuju berarti bayar bulan pertama sekarang. Masanya baru dihitung waktu modulnya udah pas.${k.min_bulan > 1 ? ` Sewanya paling sebentar ${k.min_bulan} bulan.` : ''}` : 'Setuju dulu, bayarnya nanti waktu modulnya udah siap.'}</T>{!!k.berlaku && <T s={16} w="sekunder">Berlaku sampai {formatPanjang(k.berlaku)}.</T>}<Kotak baris lipat gap={8}><Tombol teks="Setuju, bikinin" mati={sibuk} onTekan={() => void jawab(true)} /><Tombol gaya="putih" teks="Belum cocok" mati={sibuk} onTekan={() => void jawab(false)} /></Kotak></>}
      {(k.status === 'siap' || k.status === 'menunggu') && <Tombol teks="Bayar bulan pertama" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturBayar(true)} />}
      {k.status === 'dicoba' && !kurang && <><T>Coba dulu{k.dicoba_sampai ? ` sampai ${formatPanjang(k.dicoba_sampai)}` : ''}. Kalau nggak ada kabar, kami anggap udah pas.</T><Kotak baris lipat gap={8}><Tombol teks="Udah pas" onTekan={() => void langkah('pas', 'Paket Khusus udah jalan')} /><Tombol gaya="putih" teks="Belum pas" onTekan={() => aturKurang(true)} /></Kotak></>}
      {k.status === 'gagal' && !!k.titipan && <T>Uangmu kami balikin penuh. Lihat jalannya di Paket dan tagihan, bagian Uang balik.</T>}
    </Kotak>
    {k.status === 'dicoba' && kurang && <><Formulir<Bantuan> tombol="Kirim" onBeres={() => { aturKurang(false); onUbah(); kabari('Kami betulin dulu, ya'); }} kirim={(d) => layanan.langkahKhusus(bisnis.id, t.id, { apa: 'belum_pas', catatan: d('catatan') })}>{(salah) => <Isian panjang label="Yang belum pas apa?" name="catatan" maks={500} salah={salah.catatan} />}</Formulir><Tombol gaya="polos" teks="Kembali" onTekan={() => aturKurang(false)} /></>}
    {k.status === 'menunggu' && <TombolYakin teks="Nggak jadi" yakin="Yakin? Tekan lagi" onYakin={() => langkah('batal', 'Udah kami catat')} />}
    <GalatUmum pesan={galat} />
    {simulasi}
  </>;
}

/** Bayar sewa sebulan, buat mulai atau perpanjang. */
export function BeliKhusus({ tiket, onBeres }: { tiket: string; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const dari = useAmbil(`tawar-khusus|${tiket}`, () => layanan.tawarKhusus(bisnis.id, tiket));
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); dari.ulang(); }} />;
  const h = dari.data;
  return <>
    {h ? <><RincianBayar isi={h} label="Bayar hari ini" /><T w="sekunder">{h.titipan ? 'Uangnya kami pegang dulu. Masa sebulannya baru dihitung waktu modulnya udah pas, dan sisa paketmu sekarang jadi tambahan hari.' : <>{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.{!h.langsung && ' Paketmu yang sekarang masih panjang, jadi dihabisin dulu. Mau lebih cepat? Kabarin kami di obrolannya.'}</>}</T></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar untuk={{ jenis: 'khusus', tiket }} tawaran={h} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}
