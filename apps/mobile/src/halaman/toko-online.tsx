import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useGlobalSearchParams, useRouter } from 'expo-router';
import { ArrowUpRightIcon, QrCodeIcon, Share2Icon } from 'lucide-react-native';
import { DI_INFO_TOKO, gantiTemplate, habisToko, ketBuka, namaTujuan, STATUS_TOKO } from '@bantu/data/toko';
import type { TokoKu } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { ContohFitur } from '@/komponen/contoh-fitur';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { Ambil, Terputus, useAmbil, useKabar, useRuang } from '@/komponen/ruang';
import { bagikan } from '@/komponen/struk-nota';
import { Barang } from '@/komponen/toko/barang';
import { DaftarChat } from '@/komponen/toko/chat';
import { FormAlamat, Info } from '@/komponen/toko/info';
import { DaftarPesanan } from '@/komponen/toko/pesanan';
import { useRancangan } from '@/komponen/toko/rancangan';
import { PilihTemplate, Tampilan } from '@/komponen/toko/tampilan';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { ingatkan, kabari } from '@/ui/kabar';
import { KartuQr } from '@/komponen/kartu-qr';
import { Panel } from '@/ui/panel';
import { Keping, Saklar } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';

/** Toko online: pesanan dan chat pembeli, barang yang tampil, dan rupa halamannya. */
export default function TokoOnline() {
  const { cabang } = useRuang();
  const dari = useAmbil(`toko|${cabang}`, () => layanan.toko(cabang));
  const putus = useKabar('toko', dari.ulang);
  useKabar('chat', dari.ulang);
  /* Habis milih template, layarnya mulai lagi dari atas. */
  return <Halaman key={String(dari.data?.status === 'unmade')}>{putus && <Terputus />}<Ambil dari={dari}>{(t) => !t.here ? <Keadaan gambar="toko" judul={`Tokonya diurus dari ${t.outlet}`}>Pindah ke cabang itu dulu. Barang, pesanan, dan chatnya ikut cabang itu.</Keadaan>
    : t.status === 'unmade' ? <Mulai t={t} onBeres={(x) => dari.ubah(() => x)} /> : <Isi key={cabang} t={t} onToko={(x) => dari.ubah(() => x)} onUlang={dari.ulang} />}</Ambil></Halaman>;
}
function Mulai({ t, onBeres }: { t: TokoKu; onBeres: (t: TokoKu) => void }) {
  const { cabang, hak } = useRuang();
  const { isi } = useLayar();
  const [sibuk, aturSibuk] = useState(false);
  if (hak('toko_online') !== 'kelola') return <Keadaan gambar="toko" judul="Tokonya belum dibuat">Yang bisa bikin cuma yang ngelola toko online.</Keadaan>;
  return (
    <Kartu judul="Pilih rupa tokomu">
      <T w="sekunder">Nggak usah lama-lama. Warna, foto, dan susunannya bisa diubah kapan aja, dan belum ada yang bisa lihat sebelum kamu terbitkan.</T>
      <PilihTemplate kolom={isi >= 1000 ? 5 : isi >= 600 ? 3 : 2} sibuk={sibuk} onPilih={async (k) => { aturSibuk(true); const h = await layanan.simpanToko(cabang, t.version, gantiTemplate(t.draft, k)); aturSibuk(false); if (h.ok) { onBeres(h.data); kabari('Tokonya udah jadi. Lanjut pilih barangnya'); } else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); }} />
    </Kartu>
  );
}
const TAB = [['pesanan', 'Pesanan'], ['chat', 'Chat'], ['barang', 'Barang'], ['tampilan', 'Tampilan'], ['info', 'Info toko']] as const;
type Tab = (typeof TAB)[number][0];
function Isi({ t, onToko, onUlang }: { t: TokoKu; onToko: (t: TokoKu) => void; onUlang: () => void }) {
  const { cabang, hak, urusan } = useRuang();
  const router = useRouter();
  const { tepi } = useLayar();
  const atur = hak('toko_online') === 'kelola';
  /* Dari Beranda bisa langsung ke Chat atau Pesanan. */
  const { bagian: minta, chat, saat } = useGlobalSearchParams<{ bagian?: string; chat?: string; saat?: string }>();
  const [tab, aturTab] = useState<Tab>(minta === 'chat' || minta === 'pesanan' ? minta : t.live && t.addon ? 'pesanan' : atur ? (t.shown ? 'tampilan' : 'barang') : 'pesanan');
  /* Notifikasi yang ditekan waktu halaman ini sudah kebuka tetap pindah ke bagiannya. */
  const [lalu, aturLalu] = useState(saat);
  if (saat !== lalu) { aturLalu(saat); if (minta === 'chat' || minta === 'pesanan') aturTab(minta); }
  const r = useRancangan(t);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [sibuk, aturSibuk] = useState<'simpan' | 'terbit' | null>(null);
  const [alamat, aturAlamat] = useState(false);
  async function simpan(): Promise<TokoKu | null> {
    if (!r.kotor) return t;
    aturSalah({});
    const h = await layanan.simpanToko(cabang, t.version, r.isi);
    if (h.ok) { r.tersimpan(h.data); onToko(h.data); return h.data; }
    aturSalah(h.galat.isian);
    const [k, pesan] = Object.entries(h.galat.isian)[0] ?? [];
    if (k) aturTab(DI_INFO_TOKO.test(k) ? 'info' : 'tampilan');
    ingatkan(pesan ?? h.galat.pesan);
    return null;
  }
  async function terbit(kini?: TokoKu) {
    aturSibuk('terbit');
    const x = kini ?? await simpan();
    if (x && !x.slug) aturAlamat(true);
    else if (x) {
      const h = await layanan.terbitkanToko(cabang, x.version);
      if (h.ok) { onToko(h.data); kabari(h.data.status === 'waiting' ? 'Udah dikirim. Tim kami cek dulu sebentar' : 'Tokomu udah diperbarui'); }
      else { if (h.galat.kode === 'no_products') aturTab('barang'); ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); }
    }
    aturSibuk(null);
  }
  const angka: Partial<Record<Tab, number>> = { pesanan: t.waiting_orders + t.checking_orders, chat: t.unread_chats };
  return <>
    <Kepala {...{ t, atur, onToko }} />
    <Keping label="Bagian toko" tepi={tepi} nilai={tab} onUbah={aturTab} opsi={TAB.filter(([k]) => atur || k === 'pesanan' || k === 'chat').map(([k, nama]) => ({ nilai: k, teks: angka[k] ? `${nama} (${angka[k]})` : nama }))} />
    {atur && (r.kotor || t.changed) && <Kotak baris gap={8}>{r.kotor && <Tombol penuh gaya="putih" mati={!!sibuk} teks={sibuk === 'simpan' ? 'Lagi disimpan' : 'Simpan'} onTekan={async () => { aturSibuk('simpan'); if (await simpan()) kabari('Disimpan. Pembeli belum lihat sebelum diterbitkan'); aturSibuk(null); }} />}<Tombol penuh mati={!!sibuk || t.status === 'blocked' || (t.status === 'waiting' && !r.kotor)} teks={sibuk === 'terbit' ? 'Sebentar' : 'Terbitkan'} onTekan={() => void terbit()} /></Kotak>}
    {(tab === 'pesanan' || tab === 'chat') && !t.addon && !t.addon_ended ? <DuaKolom kiri={<ContohFitur kunci="storefront" />} kanan={<Kartu judul={tab === 'chat' ? 'Chat langsung dari tokomu' : 'Pesanan masuk ke sini'}><T>Sekarang pembeli bisa lihat tokomu dan pindah ke WA atau tempat jualanmu yang lain. Biar pesanan dan chatnya masuk langsung ke sini, tambah fitur Katalog dan pesanan online.</T>{urusan.length > 0 && <Tombol teks="Lihat harganya" onTekan={() => router.replace('/tambahan' as never)} />}</Kartu>} />
      : tab === 'pesanan' ? <DaftarPesanan toko={t} onUbah={onUlang} /> : tab === 'chat' ? <DaftarChat key={saat} toko={t} onUbah={onUlang} minta={minta === 'chat' ? chat : undefined} /> : tab === 'barang' ? <Barang toko={t} onUbah={onUlang} />
        : tab === 'info' ? <Info {...{ r, salah, onToko }} toko={t} /> : <Tampilan {...{ r, salah }} toko={t} onBarang={() => aturTab('barang')} />}
    <Panel buka={alamat} onBuka={aturAlamat} judul="Alamat tokomu apa?">{alamat && <FormAlamat toko={t} tombol="Pakai dan terbitkan" onBeres={(x) => { aturAlamat(false); onToko(x); void terbit(x); }} />}</Panel>
  </>;
}
function Kepala({ t, atur, onToko }: { t: TokoKu; atur: boolean; onToko: (t: TokoKu) => void }) {
  const { cabang, urusan } = useRuang(), router = useRouter();
  const ketuk = t.clicks.filter((c) => c.clicks > 0);
  const [qr, aturQr] = useState(false);
  return (
    <Kartu>
      <Kotak baris lipat gap={10}><Judul s={24}>{t.draft.title}</Judul><Lencana nada={STATUS_TOKO[t.status][0]} teks={STATUS_TOKO[t.status][1]} /></Kotak>
      {!!t.live && !!t.url && <T w="sekunder">{t.url.replace(/^https?:\/\//, '')}</T>}
      {!!t.live && !!t.url && t.status !== 'blocked' && <Kotak baris gap={8}><Tombol penuh gaya="kedua" Ikon={Share2Icon} teks="Bagikan" onTekan={() => void bagikan(t.draft.title, t.url)} /><Tombol penuh gaya="kedua" Ikon={ArrowUpRightIcon} teks="Buka toko" onTekan={() => void Linking.openURL(t.url).catch(() => ingatkan('Tokonya belum bisa dibuka'))} /></Kotak>}
      {!!t.live && !!t.url && t.status !== 'blocked' && <Tombol gaya="kedua" Ikon={QrCodeIcon} teks="QR toko" onTekan={() => aturQr(true)} />}
      <Panel buka={qr} onBuka={aturQr} judul="QR tokomu" ket="Tempel di meja, bungkus, atau brosur. Yang mindai langsung masuk ke tokomu.">{qr && <KartuQr isi={t.url} judul={t.draft.title} ajakan="Pindai buat belanja" bawah={t.url.replace(/^https?:\/\//, '')} nama={`qr-${t.slug || 'toko'}`} />}</Panel>
      {!!t.note && <Kotak alas="peach" r={22} px={18} py={13}><B>Pesan dari tim kami</B><T>{t.note}</T></Kotak>}
      {!!habisToko(t) && <Kotak alas="krem" r={22} px={18} py={13} gap={12}><T>{habisToko(t)}</T>{atur && urusan.length > 0 && <Tombol teks="Perpanjang" onTekan={() => router.push('/tambahan' as never)} />}</Kotak>}
      {t.status === 'waiting' && <Kotak alas="krem" r={22} px={18} py={13}><T>{t.live ? 'Nama tokomu yang baru lagi dicek. Yang lama tetap tampil dulu.' : 'Toko pertama dicek dulu biar pembeli aman. Biasanya nggak sampai sehari, nanti kami kabari.'}</T></Kotak>}
      {!!t.live && atur && t.status !== 'blocked' && <Saklar judul="Terima pesanan" ket={ketBuka(t)} nyala={t.open} onUbah={async (ya) => { const h = await layanan.bukaToko(cabang, ya); if (h.ok) onToko(h.data); else ingatkan(h.galat.pesan); }} />}
      {ketuk.length > 0 && <View style={{ gap: 6 }}><T s={16} w="sekunder">Ditekan pembeli 30 hari terakhir</T><Kotak baris lipat gap={18}>{ketuk.map((c) => <Kotak key={c.way} baris gap={6}><T x s={22}>{c.clicks}</T><T>{namaTujuan(c.way)}</T></Kotak>)}</Kotak></View>}
    </Kartu>
  );
}
