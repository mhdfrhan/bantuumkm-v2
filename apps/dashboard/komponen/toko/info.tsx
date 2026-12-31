'use client';
import { PlusIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { BARIS_ISIAN, Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Switch } from '@bantu/ui/components/switch';
import { rupiah } from '@bantu/ui/gerak';
import { CARA_TERIMA, KET_UANG_MUKA, usulAlamat } from '@bantu/data/toko';
import type { IsiToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja, Formulir, formatPanjang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { useRuang } from '@/komponen/ruang';
import { IsianFoto } from './foto';
import type { Rancangan } from './rancangan';
import { Kartu } from './tampilan';
import { IsianTautan } from './tautan';

export function FormAlamat({ toko, tombol = 'Pakai alamat ini', onBeres }: { toko: TokoKu; tombol?: string; onBeres: (t: TokoKu) => void }) {
  const { cabang } = useRuang();
  return <Formulir tombol={tombol} kirim={(d) => layanan.alamatToko(cabang, d('slug'))} onBeres={onBeres}>{(salah) => <Isian label="Alamat toko" name="slug" defaultValue={toko.slug || usulAlamat(toko.draft.title)} maxLength={30} autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="farhanstore" bantu="Huruf kecil, angka, dan tanda hubung. Sesudah terbit, cuma bisa diganti 30 hari sekali." salah={salah.slug} />}</Formulir>;
}

/** Identitas toko, tempat jualan yang lain, dan cara barangnya sampai. Ikut disimpan bareng tampilannya. */
export function Info({ toko, r, salah, onToko }: { toko: TokoKu; r: Rancangan; salah: Record<string, string>; onToko: (t: TokoKu) => void }) {
  const [alamat, aturAlamat] = useState(false);
  const t = r.isi, set = (x: Partial<IsiToko>) => r.ubah((y) => ({ ...y, ...x })), terima = (x: Partial<IsiToko['receive']>) => set({ receive: { ...t.receive, ...x } });
  const kunci = toko.slug_free_at && +new Date(toko.slug_free_at) > Date.now();
  return (
    <div className="grid gap-5 xl:grid-cols-2 xl:*:[&>*:last-child]:grow">
      <div className="flex flex-col gap-5 *:content-start">
        <Kartu judul="Tentang tokomu">
          <Isian label="Nama toko" name="title" value={t.title} maxLength={40} onChange={(e) => set({ title: e.target.value })} bantu={toko.live ? 'Kalau diganti, dicek tim kami dulu sebelum tampil.' : undefined} salah={salah.title} />
          <Isian label="Kalimat singkat" opsional name="tagline" value={t.tagline} maxLength={100} onChange={(e) => set({ tagline: e.target.value })} placeholder="Roti hangat tiap pagi" salah={salah.tagline} />
          <IsianFoto label="Logo" nilai={t.logo ? [t.logo] : []} maks={1} onUbah={([id]) => r.ubah(({ logo: _lama, ...y }) => ({ ...y, ...(id && { logo: id }) }))} />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-abu p-5"><span className="min-w-0"><b className="block">Alamat toko</b><span className="[overflow-wrap:anywhere]">{toko.slug || 'Belum dipilih'}</span>{kunci && <span className="block text-base text-sekunder">Bisa diganti lagi {formatPanjang(toko.slug_free_at!)}</span>}</span>{!kunci && <Button variant="putih" onClick={() => aturAlamat(true)}>{toko.slug ? 'Ganti' : 'Pilih alamat'}</Button>}</div>
        </Kartu>
        <Kartu judul="Jam buka dan alamat">
          <IsianPanjang label="Jam buka" opsional name="hours" value={t.hours} maxLength={200} onChange={(e) => set({ hours: e.target.value })} placeholder="Senin sampai Sabtu, 08.00 sampai 17.00" className="[&_textarea]:min-h-24" salah={salah.hours} />
          <IsianPanjang label="Alamat" opsional name="address" value={t.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} bantu="Semua orang bisa lihat. Kosongin kalau nggak nerima yang datang." className="[&_textarea]:min-h-24" salah={salah.address} />
        </Kartu>
        {toko.addon && toko.recordable && t.record && <Kartu judul="Uang muka">
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Minta uang muka</b><span className="text-base">{KET_UANG_MUKA}</span></span><Switch checked={!!t.deposit} onCheckedChange={(ya) => set({ deposit: ya ? { from: '100000', percent: 50 } : undefined })} /></label>
          {t.deposit && <div className="grid gap-4 sm:grid-cols-2"><Isian label="Buat pesanan mulai dari" name="deposit_from" inputMode="numeric" value={t.deposit.from === '' ? '' : rupiah(Number(t.deposit.from))} onChange={(e) => set({ deposit: { ...t.deposit!, from: angkaSaja(e.target.value).slice(0, 10) } })} bantu="Dihitung dari harga barangnya." /><Isian label="Berapa persen?" name="deposit_percent" inputMode="numeric" value={t.deposit.percent || ''} onChange={(e) => set({ deposit: { ...t.deposit!, percent: Number(angkaSaja(e.target.value).slice(0, 3)) } })} bantu="10 sampai 100." /></div>}
          <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.deposit}</p>
        </Kartu>}
      </div>
      <div className="flex flex-col gap-5 *:content-start">
        <Kartu judul="Beli di tempat lain" ket="Pembeli bisa pindah ke WA, Instagram, atau marketplace-mu."><IsianTautan nilai={t.links} onUbah={(links) => set({ links })} salah={salah} /></Kartu>
        {toko.addon && <Kartu judul="Pesan dan chat di sini">
          {toko.recordable ? <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Terima pesanan langsung</b><span className="text-base">{t.record ? 'Pesanannya masuk ke tab Pesanan dan stoknya dicek dulu.' : 'Pembeli diarahkan ke WA atau tempat jualanmu.'}</span></span><Switch checked={t.record} onCheckedChange={(record) => set({ record })} /></label>
            : <p className="rounded-3xl bg-abu px-5 py-4">Buat jenis usahamu, pembeli pesan lewat WA atau tempat jualanmu yang lain.</p>}
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Chat langsung</b><span className="text-base">Pembeli bisa nanya dari halaman tokomu.</span></span><Switch checked={t.chat} onCheckedChange={(chat) => set({ chat })} /></label>
        </Kartu>}
        {toko.addon && toko.recordable && t.record && <Kartu judul="Barangnya sampai gimana?">
          <div className="grid gap-2">{(['pickup', 'courier', 'parcel'] as const).map((k) => <Centang key={k} nyala={t.receive[k]} onUbah={(ya) => terima({ [k]: ya })} ket={k === 'parcel' ? 'Ongkirnya kamu isi waktu nerima pesanan.' : undefined}>{CARA_TERIMA[k]}</Centang>)}</div>
          {salah.receive && <p role="alert" className="font-bold text-bahaya">{salah.receive}</p>}
          {t.receive.courier && <div className="grid gap-2"><b>Wilayah antar dan ongkirnya</b>{t.receive.areas.map((a, n) => (
            <div key={n} className={BARIS_ISIAN}><input aria-label={`Wilayah ${n + 1}`} value={a.name} maxLength={60} placeholder="Nama wilayah" onChange={(e) => terima({ areas: t.receive.areas.map((x, i) => (i === n ? { ...x, name: e.target.value } : x)) })} className="min-h-12 rounded-2xl bg-white px-4" /><input aria-label={`Ongkir wilayah ${n + 1}`} inputMode="numeric" value={a.fee === '' ? '' : rupiah(Number(a.fee))} placeholder="Rp0" onChange={(e) => terima({ areas: t.receive.areas.map((x, i) => (i === n ? { ...x, fee: angkaSaja(e.target.value).slice(0, 8) } : x)) })} className="min-h-12 rounded-2xl bg-white px-4 tabular-nums" /><Button type="button" variant="ghost" size="icon" className="size-12" aria-label={`Hapus wilayah ${n + 1}`} onClick={() => terima({ areas: t.receive.areas.filter((_, i) => i !== n) })}><XIcon /></Button></div>
          ))}<p role="alert" className="font-bold text-bahaya empty:hidden">{salah.areas}</p>{t.receive.areas.length < 30 && <Button type="button" variant="secondary" className="justify-self-start" onClick={() => terima({ areas: [...t.receive.areas, { name: '', fee: '' }] })}><PlusIcon />Tambah wilayah</Button>}</div>}
          <Isian label="Biasanya siap dalam berapa jam?" name="ready_hours" inputMode="numeric" value={t.ready_hours || ''} onChange={(e) => set({ ready_hours: Number(angkaSaja(e.target.value).slice(0, 3)) })} bantu="Dipakai buat tenggat pesanan yang kamu terima." salah={salah.ready_hours} />
        </Kartu>}
      </div>
      <Panel tengah buka={alamat} onBuka={aturAlamat} judul="Alamat toko">{alamat && <FormAlamat toko={toko} onBeres={(x) => { onToko(x); aturAlamat(false); kabari('Alamat tokonya disimpan'); }} />}</Panel>
    </div>
  );
}
