import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { MessageCircleIcon, SendIcon, Share2Icon } from 'lucide-react-native';
import { rapikanWa } from '@bantu/data/hitung';
import { nomorOrang, pesanNota, tautanWa } from '@bantu/data/nota';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { Transaksi } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Kotak, T, Tombol } from '@/ui/dasar';
import { Naik } from '@/ui/gerak';
import { Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { TombolYakin } from './alat';
import { useAmbil, useRuang } from './ruang';

type Untuk = { jenis: 'dokumen'; nota: { id: string; kerjaan_id: string; nama: string; nomor: string; pelanggan: string | null } } | { jenis: 'transaksi'; nota: Transaksi } | { jenis: 'kerjaan'; nota: { id: string; nomor: string; pelanggan: string | null } };
type Props = Untuk & { onKirim: (judul: string, isi: string) => Promise<void>; /** Isi notanya dalam tulisan, buat yang belum sampai ke server. */ polos?: string; /** Buat tautan yang terlanjur nyasar ke orang lain. */ bisaMatiin?: boolean };

/** Nota atau status pesanan digital buat pelanggan. Halamannya di web, jadi pelanggan nggak perlu pasang aplikasi. */
export function KirimNota({ teks, ...sisa }: Props & { teks: string }) {
  const [buka, aturBuka] = useState(false);
  return <View style={{ gap: 10 }}>
    <Tombol gaya="kedua" Ikon={SendIcon} teks={teks} onTekan={() => aturBuka(!buka)} />
    {buka && <IsiKirim {...sisa} onMati={() => aturBuka(false)} />}
  </View>;
}

export function IsiKirim({ jenis, nota, onKirim, polos, bisaMatiin, onMati }: Props & { onMati: () => void }) {
  const { cabang, bisnis, hak } = useRuang();
  const [siap, aturSiap] = useState<{ kode?: string; nomor?: string; galat?: string } | null>(null);
  const [putaran, putar] = useState(0);
  useEffect(() => {
    if (polos) return;
    let hidup = true;
    (jenis === 'dokumen' ? layanan.bagikanDokumen(cabang, (nota as { kerjaan_id: string }).kerjaan_id, nota.id) : layanan.bagikanNota(cabang, jenis, nota.id)).then((h) => (h.ok ? h.data : { galat: h.galat.pesan }), () => ({ galat: 'Koneksinya lagi bermasalah. Coba lagi, ya.' })).then((h) => { if (hidup) aturSiap(h); });
    return () => { hidup = false; };
  }, [cabang, jenis, nota, polos, putaran]);
  const [ketik, aturKetik] = useState<string | null>(null);
  const [salah, aturSalah] = useState<string>();
  const lihatOrang = hak('pelanggan') !== null;
  const kenal = useAmbil(`kenal|${bisnis.id}`, async () => (lihatOrang ? layanan.pelanggan(bisnis.id) : { ok: true as const, data: { isi: [], berikutnya: null } }));
  const nomor = ketik ?? siap?.nomor ?? nomorOrang(kenal.data?.isi ?? [], { id: 'pelanggan_id' in nota ? nota.pelanggan_id : null, nama: nota.pelanggan });
  const pesan = polos ?? (siap?.kode ? pesanNota(bisnis.nama, jenis === 'transaksi' ? { jenis, nota: nota as Transaksi } : jenis === 'dokumen' ? { jenis, nomor: nota.nomor, nama: (nota as { nama: string }).nama } : { jenis, nomor: nota.nomor }, `${ALAMAT.dashboard}/${jenis === 'dokumen' ? 'dokumen' : 'nota'}#${siap.kode}`) : null);
  const kirim = () => {
    const rapi = rapikanWa(nomor);
    if (!pesan) return;
    if (nomor.trim() && !rapi) { aturSalah('Nomornya belum pas. Contohnya 0812 3456 7890.'); return; }
    Linking.openURL(tautanWa(rapi, pesan)).catch(() => ingatkan('WA belum bisa dibuka dari HP ini.'));
  };
  const matiin = async () => {
    const h = await (jenis === 'dokumen' ? layanan.cabutDokumen(cabang, (nota as { kerjaan_id: string }).kerjaan_id, nota.id) : layanan.cabutNota(cabang, jenis, nota.id));
    if (h.ok) { kabari('Tautan lamanya udah mati'); onMati(); } else ingatkan(h.galat.pesan);
  };
  return (
    <Naik><Kotak alas="biru" r={24} p={16} gap={12}>
      {jenis === 'kerjaan' && <T>Pelangganmu dapat tautan buat lihat nota dan pesanannya udah sampai mana. {siap?.nomor ? 'Yang pesan dari toko online udah bisa lihat dari halaman pesanannya sendiri, jadi ini boleh dilewati.' : ''}</T>}
      <Isian label="Nomor WA pelanggan" jenis="tel" contoh="0812 3456 7890" maks={20} nilai={nomor} salah={salah} onUbah={(t) => { aturKetik(t); aturSalah(undefined); }} bantu="Boleh kosong, nanti pilih kontaknya di WA." />
      {siap?.galat ? <><T b w="bahaya">{siap.galat}</T><Tombol gaya="putih" teks="Coba lagi" onTekan={() => { aturSiap(null); putar(putaran + 1); }} /></>
        : <><Tombol u="besar" Ikon={MessageCircleIcon} mati={!pesan} teks={pesan ? 'Kirim lewat WA' : 'Nyiapin tautannya'} onTekan={kirim} />{!!pesan && <Tombol gaya="putih" Ikon={Share2Icon} teks="Kirim ke lain" onTekan={() => void onKirim(`${jenis === 'dokumen' ? (nota as { nama: string }).nama : 'Nota'} ${bisnis.nama}`, pesan)} />}{bisaMatiin && !polos && !!pesan && <TombolYakin gaya="putih" teks="Matiin tautan" yakin="Yakin? Yang udah kekirim mati" onYakin={matiin} />}</>}
    </Kotak></Naik>
  );
}
