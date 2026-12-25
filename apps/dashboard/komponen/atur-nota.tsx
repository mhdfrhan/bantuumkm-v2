'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ImagePlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Struk } from '@bantu/ui/components/struk';
import { rupiah } from '@bantu/ui/gerak';
import { HIAS_POLOS, rapikanHias, sosmedNota } from '@bantu/data/nota';
import { cariTambahan } from '@bantu/data/tambahan';
import type { GayaNota, HiasNota } from '@bantu/data/tipe';
import { GalatUmum } from './galat-umum';
import { layanan } from './layanan';
import { siapkanLogo } from './logo';
import { useAmbil, useRuang } from './ruang';
import { useLogo } from './struk-nota';

const BENTUK = [{ nilai: 'halus', teks: 'Halus' }, { nilai: 'gerigi', teks: 'Bergerigi' }] as const;
const GAYA = [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'lembut', teks: 'Lembut' }, { nilai: 'tebal', teks: 'Tebal' }, { nilai: 'rapi', teks: 'Rapi' }, { nilai: 'bingkai', teks: 'Bingkai' }] as const;
const CONTOH = [{ judul: 'Contoh barang', ket: '2 pcs x Rp12.000', nilai: 'Rp24.000' }, { judul: 'Contoh lain', ket: '1 pcs x Rp8.000', nilai: 'Rp8.000' }];

/** Isi dan desain nota. Yang premium boleh dicoba dulu di contohnya, tapi baru bisa disimpan kalau udah dibeli. */
export function AturNota({ onBeres }: { onBeres: () => Promise<void> }) {
  const LISENSI = cariTambahan('brand_receipt');
  const { bisnis, muatUlang } = useRuang();
  const lama = bisnis.nota;
  const [isi, aturIsi] = useState({ alamat: lama.alamat, telepon: lama.telepon, penutup: lama.penutup });
  const [hias, aturHias] = useState<HiasNota>(lama.hias ?? HIAS_POLOS);
  const [gaya, aturGaya] = useState<GayaNota>(lama.gaya ?? 'biasa');
  /** undefined berarti logonya nggak diubah, null berarti dilepas. */
  const [logoBaru, aturLogoBaru] = useState<string | null>();
  const [sibuk, aturSibuk] = useState(false);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [galat, aturGalat] = useState<string | null>(null);
  const { data } = useAmbil('tambahan', () => layanan.tambahanUsaha(bisnis.id));
  const terpasang = useLogo();
  const punya = !!data?.punya.some((p) => p.kunci === LISENSI.kunci);
  const logo = logoBaru === undefined ? terpasang : logoBaru ? `data:image/jpeg;base64,${logoBaru}` : undefined;
  const cobaPremium = !!data && !punya && (!!logoBaru || gaya !== (lama.gaya ?? 'biasa') || JSON.stringify(hias) !== JSON.stringify(lama.hias ?? HIAS_POLOS));
  const tulis = (k: keyof typeof isi) => ({ value: isi[k], salah: salah[k], onChange: (e: { target: { value: string } }) => aturIsi({ ...isi, [k]: e.target.value }) });
  const tulisHias = (k: Exclude<keyof HiasNota, 'bentuk'>) => ({ value: hias[k], salah: salah[k], onChange: (e: { target: { value: string } }) => aturHias({ ...hias, [k]: e.target.value }) });

  async function pilihLogo(berkas: File | undefined) {
    if (!berkas) return;
    const hasil = await siapkanLogo(berkas);
    aturSalah({ ...salah, logo: hasil ? '' : 'Gambarnya nggak kebaca. Pakai JPG atau PNG, ya.' });
    if (hasil) aturLogoBaru(hasil);
  }
  async function simpan() {
    const { salah: s } = punya ? rapikanHias(hias) : { salah: {} };
    aturSalah(s); aturGalat(null);
    if (Object.keys(s).length) { aturGalat('Ada yang perlu dibetulin dulu.'); return; }
    aturSibuk(true);
    let h = await layanan.ubahBisnis(bisnis.id, { nama: bisnis.nama, nota: { ...isi, ...(punya && { gaya, hias }) } });
    if (h.ok && logoBaru !== undefined && (punya || logoBaru === null)) h = await layanan.aturLogo(bisnis.id, logoBaru);
    if (h.ok) { await onBeres(); kabari('Notanya udah disimpan'); }
    else { aturSalah(h.galat.isian); aturGalat(h.galat.isian.hias ?? h.galat.isian.gaya ?? h.galat.pesan); if (h.galat.kode === 'berubah') await muatUlang(); }
    aturSibuk(false);
  }
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-10">
      <div className="grid gap-8">
        <section className="grid gap-5">
          <h3 className="text-xl font-extrabold tracking-[-0.03em]">Isi nota</h3>
          <Isian label="Alamat" opsional maxLength={120} {...tulis('alamat')} />
          <Isian label="Nomor telepon atau WA" opsional type="tel" maxLength={30} {...tulis('telepon')} />
          <Isian label="Ucapan di bawah nota" opsional maxLength={80} placeholder="Makasih, datang lagi ya" {...tulis('penutup')} />
        </section>
        <section className="grid gap-5 border-t-2 border-abu pt-8">
          <div><h3 className="text-xl font-extrabold tracking-[-0.03em]">{LISENSI.nama}</h3>{data && !punya && <p className="pt-1 text-sekunder">Coba dulu aja, hasilnya langsung kelihatan di contoh. Sekali beli {rupiah(LISENSI.harga)}, bisa dipakai terus.</p>}</div>
          <div>
            <p className="pb-2.5 font-bold">Logo usaha</p>
            <div className="flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- gambarnya udah menempel di alamatnya */}
              {logo && <span className="grid size-20 place-items-center rounded-2xl border-2 border-abu bg-white p-2"><img src={logo} alt="Logo sekarang" className="max-h-full max-w-full object-contain" /></span>}
              <Button variant="secondary" asChild><label className="relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-teks"><ImagePlusIcon />{logo ? 'Ganti logo' : 'Pilih gambar'}<input type="file" accept="image/png,image/jpeg,image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { void pilihLogo(e.target.files?.[0]); e.target.value = ''; }} /></label></Button>
              {logo && <Button variant="ghost" onClick={() => aturLogoBaru(lama.logo ? null : undefined)}><Trash2Icon />Lepas</Button>}
            </div>
            {salah.logo && <p role="alert" className="pt-2 font-bold text-bahaya">{salah.logo}</p>}
          </div>
          <Isian label="Tagline" opsional maxLength={80} placeholder="Sembako lengkap, harga bersahabat" {...tulisHias('tagline')} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Isian label="Instagram" opsional maxLength={120} autoCapitalize="none" placeholder="tokobusari" {...tulisHias('instagram')} />
            <Isian label="TikTok" opsional maxLength={120} autoCapitalize="none" placeholder="tokobusari" {...tulisHias('tiktok')} />
            <Isian label="Facebook" opsional maxLength={50} placeholder="Toko Bu Sari" {...tulisHias('facebook')} />
            <Isian label="Web" opsional maxLength={120} inputMode="url" autoCapitalize="none" placeholder="tokobusari.com" {...tulisHias('web')} />
          </div>
          <Pilihan nama="bentuk_nota" label="Bentuk nota" opsi={BENTUK} nilai={hias.bentuk} onUbah={(bentuk) => aturHias({ ...hias, bentuk })} className="grid-cols-2 [&>legend]:col-span-full" />
          <Pilihan nama="gaya_nota" label="Gaya nota" opsi={GAYA} nilai={gaya} onUbah={aturGaya} className="grid-cols-2 sm:grid-cols-3 [&>legend]:col-span-full" />
        </section>
      </div>
      <div className="grid gap-4 lg:sticky lg:top-0">
        <Struk key={`${gaya}${hias.bentuk}`} gaya={gaya} bentuk={hias.bentuk} logo={logo} nama={bisnis.nama} tagline={hias.tagline} sosmed={sosmedNota(rapikanHias(hias).hias)} penutup={isi.penutup} ket={[isi.alamat, isi.telepon].filter(Boolean).join('\n') || 'Alamat usahamu di sini'} baris={CONTOH} total={[['Total', 'Rp32.000'], ['Tunai', 'Rp32.000']]} />
        <GalatUmum pesan={galat} />
        {cobaPremium && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p>Desain yang kamu coba ini ada di <b>{LISENSI.nama}</b>, {rupiah(LISENSI.harga)} sekali beli.</p><Button asChild size="lg"><Link href="/tambahan">Lihat {LISENSI.nama}</Link></Button></div>}
        <Button size="lg" variant={cobaPremium ? 'secondary' : 'default'} disabled={sibuk || !data} onClick={() => void simpan()}>{sibuk ? 'Lagi disimpan' : cobaPremium ? 'Simpan isi notanya aja' : 'Simpan'}</Button>
      </div>
    </div>
  );
}
