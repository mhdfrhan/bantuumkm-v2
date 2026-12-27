import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HIAS_POLOS, rapikanHias, sosmedNota } from '@bantu/data/nota';
import { cariTambahan } from '@bantu/data/tambahan';
import type { HiasNota } from '@bantu/data/tipe';
import { ADA_ALAT, pilihLogo } from '@/lib/alat-hp';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { rupiah } from '@/ui/gerak';
import { GalatUmum, Isian } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { Struk } from '@/ui/struk';
import { useAmbil, useRuang } from './ruang';

const BENTUK = [{ nilai: 'halus', teks: 'Halus' }, { nilai: 'gerigi', teks: 'Bergerigi' }] as const;

/** Isi dan desain nota. Yang premium boleh dicoba dulu di contohnya, tapi baru bisa disimpan kalau udah dibeli. */
export function AturNota({ onBeres }: { onBeres: () => Promise<void> }) {
  const LISENSI = cariTambahan('brand_receipt');
  const { bisnis } = useRuang();
  const router = useRouter();
  const lama = bisnis.nota;
  const [isi, aturIsi] = useState({ alamat: lama.alamat, telepon: lama.telepon, penutup: lama.penutup });
  const [hias, aturHias] = useState<HiasNota>(lama.hias ?? HIAS_POLOS);
  const [sibuk, aturSibuk] = useState(false);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [galat, aturGalat] = useState<string | null>(null);
  const { data } = useAmbil('tambahan', () => layanan.tambahanUsaha(bisnis.id));
  const [logoBaru, aturLogoBaru] = useState<string | null>();
  const terpasang = useAmbil(`logo|${lama.logo ?? ''}`, async () => (lama.logo ? layanan.logoUsaha(bisnis.id) : { ok: true as const, data: '' })).data || undefined;
  const logo = logoBaru === undefined ? terpasang : logoBaru ? `data:image/jpeg;base64,${logoBaru}` : undefined;
  const punya = !!data?.punya.some((p) => p.kunci === LISENSI.kunci);
  const cobaPremium = !!data && !punya && (!!logoBaru || JSON.stringify(hias) !== JSON.stringify(lama.hias ?? HIAS_POLOS));
  const tulis = (k: keyof typeof isi) => ({ nilai: isi[k], salah: salah[k], onUbah: (t: string) => aturIsi({ ...isi, [k]: t }) });
  const tulisHias = (k: Exclude<keyof HiasNota, 'bentuk'>) => ({ nilai: hias[k], salah: salah[k], onUbah: (t: string) => aturHias({ ...hias, [k]: t }) });
  async function ambilLogo() {
    const h = await pilihLogo();
    if (h === undefined) return;
    aturSalah({ ...salah, logo: h ? '' : 'Gambarnya nggak kebaca. Pakai JPG atau PNG, ya.' });
    if (h) aturLogoBaru(h);
  }
  async function simpan() {
    const s = punya ? rapikanHias(hias).salah : {};
    aturSalah(s); aturGalat(null);
    if (Object.keys(s).length) { aturGalat('Ada yang perlu dibetulin dulu.'); return; }
    aturSibuk(true);
    let h = await layanan.ubahBisnis(bisnis.id, { nama: bisnis.nama, nota: { ...isi, ...(punya && { hias }) } });
    if (h.ok && logoBaru !== undefined && (punya || logoBaru === null)) h = await layanan.aturLogo(bisnis.id, logoBaru);
    if (h.ok) { await onBeres(); kabari('Notanya udah disimpan'); } else { aturSalah(h.galat.isian); aturGalat(h.galat.isian.hias ?? h.galat.isian.logo ?? h.galat.isian.jpeg ?? h.galat.pesan); }
    aturSibuk(false);
  }
  return (
    <View style={{ gap: 18 }}>
      <Isian label="Alamat" opsional maks={120} {...tulis('alamat')} />
      <Isian label="Nomor telepon atau WA" opsional jenis="tel" maks={30} {...tulis('telepon')} />
      <Isian label="Ucapan di bawah nota" opsional maks={80} contoh="Makasih, datang lagi ya" {...tulis('penutup')} />
      <View style={{ paddingTop: 10 }}><Judul s={21}>{LISENSI.nama}</Judul><T w="sekunder">{data && !punya ? `Coba dulu aja, hasilnya kelihatan di contoh. Sekali beli ${rupiah(LISENSI.harga)}.` : ADA_ALAT ? 'Logonya ikut kecetak di kertas nota.' : 'Logo dan gaya notanya dipasang lewat web.'}</T></View>
      {ADA_ALAT && <View style={{ gap: 10 }}><B>Logo usaha</B><Kotak baris lipat gap={10}>
        {!!logo && <Image source={{ uri: logo }} accessibilityLabel="Logo sekarang" resizeMode="contain" style={{ width: 76, height: 76, borderRadius: 18, backgroundColor: W.putih }} />}
        <Tombol gaya="kedua" teks={logo ? 'Ganti logo' : 'Pilih gambar'} onTekan={() => void ambilLogo()} />{!!logo && <Tombol gaya="polos" teks="Lepas" onTekan={() => aturLogoBaru(lama.logo ? null : undefined)} />}
      </Kotak><GalatUmum pesan={salah.logo || null} /></View>}
      <Isian label="Tagline" opsional maks={80} contoh="Sembako lengkap, harga bersahabat" {...tulisHias('tagline')} />
      <Isian label="Instagram" opsional maks={120} contoh="tokobusari" {...tulisHias('instagram')} />
      <Isian label="TikTok" opsional maks={120} contoh="tokobusari" {...tulisHias('tiktok')} />
      <Isian label="Facebook" opsional maks={50} contoh="Toko Bu Sari" {...tulisHias('facebook')} />
      <Isian label="Web" opsional maks={120} contoh="tokobusari.com" {...tulisHias('web')} />
      <Pilihan label="Bentuk nota" opsi={BENTUK} nilai={hias.bentuk} onUbah={(bentuk) => aturHias({ ...hias, bentuk })} />
      <Struk key={hias.bentuk} bentuk={hias.bentuk} logo={logo} nama={bisnis.nama} tagline={hias.tagline} kaki={sosmedNota(rapikanHias(hias).hias).map((x) => `${x.nama} ${x.isi}`)} ket={[isi.alamat, isi.telepon].filter(Boolean).join('\n') || 'Alamat usahamu di sini'} baris={[{ judul: 'Contoh barang', ket: '2 pcs x Rp12.000', nilai: 'Rp24.000' }]} total={[['Total', 'Rp24.000']]}>
        {!!isi.penutup && <T s={16} rata="center" style={{ paddingTop: 16 }}>{isi.penutup}</T>}
      </Struk>
      <GalatUmum pesan={galat} />
      {cobaPremium && <Kotak alas="krem" r={24} p={18} gap={12}><T>Desain yang kamu coba ini ada di {LISENSI.nama}, {rupiah(LISENSI.harga)} sekali beli.</T><Tombol teks="Lihat fiturnya" onTekan={() => router.replace('/tambahan' as never)} /></Kotak>}
      <Tombol u="besar" gaya={cobaPremium ? 'kedua' : 'utama'} mati={sibuk || !data} teks={sibuk ? 'Lagi disimpan' : cobaPremium ? 'Simpan isi notanya aja' : 'Simpan'} onTekan={() => void simpan()} />
    </View>
  );
}
