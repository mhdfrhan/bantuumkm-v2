import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon, XIcon } from 'lucide-react-native';
import { CARA_TERIMA, KET_UANG_MUKA, usulAlamat } from '@bantu/data/toko';
import type { IsiToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja, formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol, TombolIkon } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Saklar } from '@/ui/pilihan';
import { DuaKolom } from '../kerangka';
import { useRuang } from '../ruang';
import { IsianFoto } from './foto';
import type { Rancangan } from './rancangan';
import { IsianTautan } from './tautan';

export function FormAlamat({ toko, tombol = 'Pakai alamat ini', onBeres }: { toko: TokoKu; tombol?: string; onBeres: (t: TokoKu) => void }) {
  const { cabang } = useRuang();
  return <Formulir tombol={tombol} kirim={(d) => layanan.alamatToko(cabang, d('slug').toLowerCase())} onBeres={onBeres}>{(salah) => <Isian label="Alamat toko" name="slug" awal={toko.slug || usulAlamat(toko.draft.title)} maks={30} contoh="farhanstore" bantu="Huruf kecil, angka, dan tanda hubung. Sesudah terbit, cuma bisa diganti 30 hari sekali." salah={salah.slug} />}</Formulir>;
}
/** Identitas toko, tempat jualan yang lain, dan cara barangnya sampai. Ikut disimpan bareng tampilannya. */
export function Info({ toko, r, salah, onToko }: { toko: TokoKu; r: Rancangan; salah: Record<string, string>; onToko: (t: TokoKu) => void }) {
  const [alamat, aturAlamat] = useState(false);
  const t = r.isi, set = (x: Partial<IsiToko>) => r.ubah((y) => ({ ...y, ...x })), terima = (x: Partial<IsiToko['receive']>) => set({ receive: { ...t.receive, ...x } });
  const kunci = toko.slug_free_at && +new Date(toko.slug_free_at) > Date.now();
  return <>
    <DuaKolom kiri={<>
      <Kartu judul="Tentang tokomu">
        <Isian label="Nama toko" nilai={t.title} maks={40} onUbah={(title) => set({ title })} bantu={toko.live ? 'Kalau diganti, dicek tim kami dulu sebelum tampil.' : undefined} salah={salah.title} />
        <Isian label="Kalimat singkat" opsional nilai={t.tagline} maks={100} onUbah={(tagline) => set({ tagline })} contoh="Roti hangat tiap pagi" salah={salah.tagline} />
        <IsianFoto label="Logo" nilai={t.logo ? [t.logo] : []} maks={1} onUbah={([id]) => r.ubah(({ logo: _lama, ...y }) => ({ ...y, ...(id && { logo: id }) }))} />
        <Kotak baris antara lipat alas="abu" r={24} p={18} gap={10}><View style={{ flexShrink: 1 }}><B>Alamat toko</B><T>{toko.slug || 'Belum dipilih'}</T>{!!kunci && <T s={16} w="sekunder">Bisa diganti lagi {formatPanjang(toko.slug_free_at!)}</T>}</View>{!kunci && <Tombol gaya="putih" teks={toko.slug ? 'Ganti' : 'Pilih alamat'} onTekan={() => aturAlamat(true)} />}</Kotak>
      </Kartu>
      <Kartu judul="Jam buka dan alamat" n={1}>
        <Isian panjang label="Jam buka" opsional nilai={t.hours} maks={200} onUbah={(hours) => set({ hours })} contoh="Senin sampai Sabtu, 08.00 sampai 17.00" salah={salah.hours} />
        <Isian panjang label="Alamat" opsional nilai={t.address} maks={200} onUbah={(address) => set({ address })} bantu="Semua orang bisa lihat. Kosongin kalau nggak nerima yang datang." salah={salah.address} />
      </Kartu>
      {toko.addon && toko.recordable && t.record && <Kartu judul="Uang muka" n={2}>
        <Saklar nyala={!!t.deposit} onUbah={(ya) => set({ deposit: ya ? { from: '100000', percent: 50 } : undefined })} judul="Minta uang muka" ket={KET_UANG_MUKA} />
        {t.deposit && <><Isian label="Buat pesanan mulai dari" jenis="angka" nilai={t.deposit.from === '' ? '' : rupiah(Number(t.deposit.from))} onUbah={(x) => set({ deposit: { ...t.deposit!, from: angkaSaja(x).slice(0, 10) } })} bantu="Dihitung dari harga barangnya." /><Isian label="Berapa persen?" jenis="angka" nilai={t.deposit.percent ? String(t.deposit.percent) : ''} onUbah={(x) => set({ deposit: { ...t.deposit!, percent: Number(angkaSaja(x).slice(0, 3)) } })} bantu="10 sampai 100." /></>}
        <Galat>{salah.deposit}</Galat>
      </Kartu>}
    </>} kanan={<>
      <Kartu judul="Beli di tempat lain" n={2}><T w="sekunder">Pembeli bisa pindah ke WA, Instagram, atau marketplace-mu.</T><IsianTautan nilai={t.links} onUbah={(links) => set({ links })} salah={salah} /></Kartu>
      {toko.addon && <Kartu judul="Pesan dan chat di sini" n={3}>
        {toko.recordable ? <Saklar judul="Terima pesanan langsung" ket={t.record ? 'Pesanannya masuk ke tab Pesanan dan stoknya dicek dulu.' : 'Pembeli diarahkan ke WA atau tempat jualanmu.'} nyala={t.record} onUbah={(record) => set({ record })} /> : <Kotak alas="abu" r={22} px={18} py={13}><T>Buat jenis usahamu, pembeli pesan lewat WA atau tempat jualanmu yang lain.</T></Kotak>}
        <Saklar judul="Chat langsung" ket="Pembeli bisa nanya dari halaman tokomu." nyala={t.chat} onUbah={(chat) => set({ chat })} />
      </Kartu>}
      {toko.addon && toko.recordable && t.record && <Kartu judul="Barangnya sampai gimana?" n={4}>
        <View style={{ gap: 8 }}>{(['pickup', 'courier', 'parcel'] as const).map((k) => <Centang key={k} judul={CARA_TERIMA[k]} ket={k === 'parcel' ? 'Ongkirnya kamu isi waktu nerima pesanan.' : undefined} nyala={t.receive[k]} onUbah={(ya) => terima({ [k]: ya })} />)}</View>
        <Galat>{salah.receive}</Galat>
        {t.receive.courier && <View style={{ gap: 8 }}><B>Wilayah antar dan ongkirnya</B>{t.receive.areas.map((a, n) => <Kotak key={n} baris gap={6} alas="abu" r={20} p={8}><Ketikan label={`Wilayah ${n + 1}`} jenis="teks" rata="left" maks={60} contoh="Nama wilayah" nilai={a.name} onUbah={(name) => terima({ areas: t.receive.areas.map((x, i) => (i === n ? { ...x, name } : x)) })} style={{ flex: 1.4 }} /><Ketikan label={`Ongkir wilayah ${n + 1}`} jenis="angka" rata="left" maks={14} contoh="Rp0" nilai={a.fee === '' ? '' : rupiah(Number(a.fee))} onUbah={(f) => terima({ areas: t.receive.areas.map((x, i) => (i === n ? { ...x, fee: angkaSaja(f).slice(0, 8) } : x)) })} style={{ flex: 1 }} /><TombolIkon Ikon={XIcon} alas="kosong" u={44} label={`Hapus wilayah ${n + 1}`} onTekan={() => terima({ areas: t.receive.areas.filter((_, i) => i !== n) })} /></Kotak>)}<Galat>{salah.areas}</Galat>{t.receive.areas.length < 30 && <Tombol gaya="kedua" Ikon={PlusIcon} teks="Tambah wilayah" onTekan={() => terima({ areas: [...t.receive.areas, { name: '', fee: '' }] })} />}</View>}
        <Isian label="Biasanya siap dalam berapa jam?" jenis="angka" nilai={t.ready_hours ? String(t.ready_hours) : ''} onUbah={(x) => set({ ready_hours: Number(angkaSaja(x).slice(0, 3)) })} bantu="Dipakai buat tenggat pesanan yang kamu terima." salah={salah.ready_hours} />
      </Kartu>}
    </>} />
    <Panel buka={alamat} onBuka={aturAlamat} judul="Alamat toko">{alamat && <FormAlamat toko={toko} onBeres={(x) => { onToko(x); aturAlamat(false); kabari('Alamat tokonya disimpan'); }} />}</Panel>
  </>;
}
