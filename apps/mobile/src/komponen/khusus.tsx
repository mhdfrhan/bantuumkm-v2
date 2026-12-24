import { useState } from 'react';
import { View } from 'react-native';
import { KHUSUS } from '@bantu/data/langganan';
import type { Bantuan, Pembayaran, StatusKhusus } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Lencana, Memuat } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { GalatUmum } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { Isi } from './beli-paket';
import { useAmbil, useRuang } from './ruang';

const STATUS: Record<StatusKhusus, [string, 'aman' | 'tunggu' | 'biasa']> = { ditawarkan: ['Nunggu kamu', 'tunggu'], dibuat: ['Lagi dibikinin', 'tunggu'], siap: ['Udah siap', 'aman'], jalan: ['Lagi kepakai', 'aman'], ditolak: ['Belum cocok', 'biasa'] };

/** Tawaran modul khusus di dalam obrolannya. Uangnya baru diminta setelah modulnya siap. */
export function TawaranModul({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis, muatUlang, sesi: { langganan } } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [bayar, aturBayar] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const k = t.tawaran;
  /* Udah dibayar tapi paket lamanya belum habis. */
  const nunggu = k?.status === 'jalan' && langganan.paket !== KHUSUS;
  const jawab = async (setuju: boolean) => { aturSibuk(true); aturGalat(null); const h = await layanan.jawabKhusus(bisnis.id, t.id, setuju); aturSibuk(false); if (!h.ok) { aturGalat(h.galat.pesan); return; } onUbah(); kabari(setuju ? 'Sip, langsung kami kerjain' : 'Udah kami catat'); };
  /* Khusus versi percobaan: pura-pura jadi tim BantuUMKM. */
  const simulasi = !k || k.status === 'dibuat' || k.status === 'ditolak' ? <Kotak alas="krem" r={24} p={18} gap={12}><T>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</T><Tombol gaya="putih" teks={k?.status === 'dibuat' ? 'Anggap udah siap' : 'Lihat contoh tawaran'} luar={{ alignSelf: 'flex-start' }} onTekan={() => { contoh.majukanKhusus(bisnis.id, t.id); onUbah(); }} /></Kotak> : null;
  if (!k) return simulasi;
  if (bayar) return <BeliKhusus tiket={t.id} onBeres={async () => { aturBayar(false); await muatUlang(); onUbah(); kabari('Paket Khusus udah dibayar'); }} />;
  return <>
    <Kotak alas="biru" r={28} p={20} gap={16}>
      <Kotak baris antara lipat gap={10}><Judul s={21} style={{ flexShrink: 1 }}>{k.nama}</Judul><Lencana nada={STATUS[k.status][1]} teks={nunggu ? 'Udah dibayar' : STATUS[k.status][0]} /></Kotak>
      <View><T x s={32} angka>{rupiah(Number(k.sewa))}</T><T>per bulan, disewa</T></View>
      <View style={{ gap: 11 }}>{[...k.isi, `${k.cabang} cabang, sampai ${k.karyawan} karyawan`].map((x) => <Isi key={x} teks={x} />)}</View>
      {k.status === 'ditawarkan' && <><T>Setuju dulu, bayarnya nanti waktu modulnya udah siap.</T><Kotak baris lipat gap={8}><Tombol teks="Setuju, bikinin" mati={sibuk} onTekan={() => void jawab(true)} /><Tombol gaya="putih" teks="Belum cocok" mati={sibuk} onTekan={() => void jawab(false)} /></Kotak></>}
      {k.status === 'siap' && <Tombol teks="Bayar bulan pertama" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturBayar(true)} />}
    </Kotak>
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
    {h ? <><RincianBayar baris={h.baris} total={h.total} label="Bayar hari ini" /><T w="sekunder">{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.{!h.langsung && ' Paketmu yang sekarang masih panjang, jadi dihabisin dulu. Mau lebih cepat? Kabarin kami di obrolannya.'}</T></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar untuk={{ jenis: 'khusus', tiket }} total={h?.total} berlaku={h?.berlaku} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}
