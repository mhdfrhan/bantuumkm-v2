import { useState } from 'react';
import { View } from 'react-native';
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, PlusIcon, Trash2Icon, UndoIcon, XIcon } from 'lucide-react-native';
import { ATURAN_TOKO, BENTUK_TOKO, blokBaru, blokBerisi, gantiTemplate, gayaNada, KURANG_BLOK, modulToko, namaTujuan, tujuanTombol, WARNA_TOKO } from '@bantu/data/toko';
import type { BlokToko, HalamanToko, IsiToko, TemaToko, TokoKu } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, Petak, T, Tautan, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { Isian, IsianPilih } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Pilihan } from '@/ui/pilihan';
import { PotretToko } from '@/ui/potret-toko';
import { useLayar, W } from '@/ui/warna';
import { Catatan } from '../alat';
import { useAmbil, useRuang } from '../ruang';
import { IsianFoto } from './foto';
import type { Rancangan } from './rancangan';

/** Pilihan template pakai potretnya. */
export function PilihTemplate({ nilai, onPilih, sibuk, kolom = 2 }: { nilai?: string; onPilih: (kunci: string) => void; sibuk?: boolean; kolom?: number }) {
  return <Petak kolom={kolom} gap={12}>{ATURAN_TOKO.template.map((t) => <Tekan key={t.kunci} mati={sibuk} skala={0.97} label={`Template ${t.nama}`} keadaan={{ selected: nilai === t.kunci }} onTekan={() => onPilih(t.kunci)} style={{ gap: 8, paddingBottom: 4 }}><PotretToko kunci={t.kunci} tinggi={210} nyala={nilai === t.kunci} /><View style={{ paddingHorizontal: 4 }}><B>{t.nama}</B><T s={16} w="sekunder">{t.ket}</T></View></Tekan>)}</Petak>;
}

/** Mengatur susunan, isi, dan gaya toko. Pratinjau yang ikut berubah ada di dashboard web, jadi di sini hasilnya dilihat sesudah terbit. */
export function Tampilan({ toko, r, salah, onBarang }: { toko: TokoKu; r: Rancangan; salah: Record<string, string>; onBarang: () => void }) {
  const { cabang } = useRuang();
  const [bagian, aturBagian] = useState<'susunan' | 'gaya'>('susunan');
  const [pilih, aturPilih] = useState<string | null>(null);
  const dari = useAmbil(`contoh-toko|${cabang}|${toko.version}|${toko.shown}`, () => layanan.contohToko(cabang));
  const h: HalamanToko | null = dari.data && { ...dari.data, content: r.isi };
  const blok = r.isi.blocks.find((b) => b.id === pilih);
  const ubahBlok = (f: (b: BlokToko) => BlokToko) => r.ubah((t) => ({ ...t, blocks: t.blocks.map((b) => (b.id === pilih ? f(b) : b)) }));
  return <>
    <Kotak baris gap={8}><Pilihan tanpaLabel label="Yang diatur" alas="putih" opsi={[{ nilai: 'susunan', teks: 'Susunan' }, { nilai: 'gaya', teks: 'Gaya' }]} nilai={bagian} onUbah={aturBagian} style={{ flex: 1 }} /><TombolIkon Ikon={UndoIcon} alas="putih" u={50} label="Urungkan" mati={!r.bisaUrung} onTekan={r.urung} /></Kotak>
    {!toko.shown && <Kotak alas="krem" r={24} p={18}><T>Belum ada barang yang ditampilkan, jadi tokomu masih kelihatan kosong.</T><Tautan teks="Pilih barangnya" onTekan={onBarang} /></Kotak>}
    {bagian === 'gaya' ? <Gaya r={r} /> : <Susunan {...{ r, h, salah }} onPilih={aturPilih} />}
    <Catatan alas="abu">Mau lihat hasilnya sambil ngatur? Buka menu ini di dashboard web.</Catatan>
    <Panel buka={!!blok} onBuka={(y) => { if (!y) aturPilih(null); }} judul={blok ? modulToko(blok.kind)?.nama ?? '' : ''}>{blok && <IsiBlok key={blok.id} b={blok} {...{ h, toko, salah }} isi={r.isi} ubah={ubahBlok} onBalik={() => aturPilih(null)} onHapus={() => { r.ubah((t) => ({ ...t, blocks: t.blocks.filter((b) => b.id !== blok.id) })); aturPilih(null); kabari('Dihapus. Bisa diurungkan'); }} />}</Panel>
  </>;
}
function Susunan({ r, h, salah, onPilih }: { r: Rancangan; h: HalamanToko | null; salah: Record<string, string>; onPilih: (id: string) => void }) {
  const [tambah, aturTambah] = useState(false);
  const b = r.isi.blocks, penuh = b.length >= ATURAN_TOKO.batas.modul;
  const tukar = (n: number, ke: number) => r.ubah((t) => { const x = [...t.blocks]; [x[n], x[ke]] = [x[ke]!, x[n]!]; return { ...t, blocks: x }; });
  return (
    <Kartu judul="Susunan halaman">
      <T w="sekunder">Dari atas ke bawah. Tekan buat mengubah isinya.</T>
      <View style={{ gap: 8 }}>{b.map((x, n) => {
        const m = modulToko(x.kind), galat = salah[`blocks.${x.id}`];
        return <Kotak key={x.id} baris alas="abu" r={22} style={{ paddingRight: 4 }}>
          <Tekan skala={0.98} onTekan={() => onPilih(x.id)} luar={{ flex: 1, minWidth: 0 }} style={{ minHeight: 66, justifyContent: 'center', paddingLeft: 18, paddingVertical: 10 }}><B>{m?.nama}</B><T s={16} numberOfLines={1} b={!!galat} w={galat ? 'bahaya' : 'sekunder'}>{galat ?? (!h || blokBerisi(h, x) ? x.title || x.text || m?.gaya.find((g) => g.kunci === x.style)?.nama : 'Belum tampil, isinya kosong')}</T></Tekan>
          <TombolIkon Ikon={ArrowUpIcon} alas="kosong" u={44} label={`Naikkan ${m?.nama}`} mati={!n} onTekan={() => tukar(n, n - 1)} /><TombolIkon Ikon={ArrowDownIcon} alas="kosong" u={44} label={`Turunkan ${m?.nama}`} mati={n === b.length - 1} onTekan={() => tukar(n, n + 1)} />
        </Kotak>;
      })}</View>
      <Tombol gaya="kedua" Ikon={PlusIcon} mati={penuh} teks={penuh ? 'Bagiannya udah penuh' : 'Tambah bagian'} onTekan={() => aturTambah(true)} />
      <Panel buka={tambah} onBuka={aturTambah} judul="Tambah bagian"><View style={{ gap: 8 }}>{ATURAN_TOKO.modul.map((m) => {
        const habis = b.filter((x) => x.kind === m.kunci).length >= m.maks;
        return <Tekan key={m.kunci} skala={0.98} mati={habis} onTekan={() => { const x = blokBaru(m.kunci); r.ubah((t) => ({ ...t, blocks: [...t.blocks, x] })); aturTambah(false); onPilih(x.id); }} style={{ minHeight: 62, borderRadius: 22, backgroundColor: W.abu, paddingHorizontal: 18, paddingVertical: 12 }}><B>{m.nama}</B><T s={16} w="sekunder">{habis ? 'Udah dipakai' : m.ket}</T></Tekan>;
      })}</View></Panel>
    </Kartu>
  );
}
/** Alas warna satu bagian, digambar pakai warnanya sendiri. */
const PilihNada = ({ tema, nilai, onUbah }: { tema: TemaToko; nilai: string; onUbah: (n: string) => void }) => (
  <View style={{ gap: 9 }} accessibilityRole="radiogroup" accessibilityLabel="Warna alasnya"><B>Warna alasnya</B><Kotak baris gap={8}>{ATURAN_TOKO.tema.tone.map((x) => { const g = gayaNada(tema, x.kunci), ya = nilai === x.kunci; return <Tekan key={x.kunci} peran="radio" label={x.nama} keadaan={{ checked: ya }} onTekan={() => onUbah(x.kunci)} luar={{ flex: 1 }} style={{ height: 54, borderRadius: 18, borderWidth: ya ? 4 : 2, borderColor: ya ? W.hijau : W.garis, backgroundColor: g['--tk-latar'], alignItems: 'center', justifyContent: 'center' }}><T x s={18} style={{ color: g['--tk-di-latar'] }}>Aa</T></Tekan>; })}</Kotak><T s={16} w="sekunder">{ATURAN_TOKO.tema.tone.find((x) => x.kunci === nilai)?.nama}</T></View>
);
function IsiBlok({ b, h, toko, isi, salah, ubah, onBalik, onHapus }: { b: BlokToko; h: HalamanToko | null; toko: TokoKu; isi: IsiToko; salah: Record<string, string>; ubah: (f: (b: BlokToko) => BlokToko) => void; onBalik: () => void; onHapus: () => void }) {
  const m = modulToko(b.kind);
  if (!m) return null;
  const tuju = tujuanTombol(isi, toko.addon), butir = (n: number, y: Partial<BlokToko['items'][number]>) => ubah((x) => ({ ...x, items: x.items.map((z, i) => (i === n ? { ...z, ...y } : z)) }));
  return <>
    <Galat>{salah[`blocks.${b.id}`]}</Galat>
    {h && !blokBerisi(h, b) && <Catatan>{KURANG_BLOK[b.kind] ?? 'Bagian ini baru tampil sesudah diisi.'}</Catatan>}
    {m.gaya.length > 1 && <Pilihan label="Bentuknya" kolom={2} opsi={m.gaya.map((g) => ({ nilai: g.kunci, teks: g.nama }))} nilai={b.style} onUbah={(style) => ubah((x) => ({ ...x, style }))} />}
    {!(b.kind === 'banner' && b.style === 'full') && <PilihNada tema={isi.theme} nilai={b.tone} onUbah={(tone) => ubah((x) => ({ ...x, tone }))} />}
    {m.judul && <Isian label="Judul" opsional nilai={b.title} maks={80} onUbah={(title) => ubah((x) => ({ ...x, title }))} />}
    {m.teks > 0 && <Isian panjang label="Tulisan" opsional nilai={b.text} maks={m.teks} onUbah={(text) => ubah((x) => ({ ...x, text }))} />}
    {m.foto > 0 && <IsianFoto label="Foto" nilai={b.images} maks={m.foto} bantu={b.kind === 'banner' ? 'Kalau kosong, pakai foto barangmu.' : undefined} onUbah={(images) => ubah((x) => ({ ...x, images }))} />}
    {m.isi > 0 && <View style={{ gap: 10 }}><B>{b.kind === 'faq' ? 'Pertanyaannya' : 'Isinya'}</B>{b.items.map((y, n) => <Kotak key={n} alas="abu" r={24} p={14} gap={12}><Kotak baris gap={6} style={{ alignItems: 'flex-start' }}><Isian style={{ flex: 1, minWidth: 0 }} label={b.kind === 'faq' ? 'Pertanyaan' : 'Judul'} nilai={y.title} maks={100} onUbah={(title) => butir(n, { title })} /><TombolIkon Ikon={XIcon} alas="kosong" u={44} label={`Hapus isi ${n + 1}`} onTekan={() => ubah((x) => ({ ...x, items: x.items.filter((_, i) => i !== n) }))} /></Kotak><Isian panjang label={b.kind === 'faq' ? 'Jawaban' : 'Keterangan'} opsional={b.kind !== 'faq'} nilai={y.text} maks={600} onUbah={(text) => butir(n, { text })} /></Kotak>)}{b.items.length < m.isi && <Tombol gaya="kedua" Ikon={PlusIcon} teks="Tambah" luar={{ alignSelf: 'flex-start' }} onTekan={() => ubah((x) => ({ ...x, items: [...x.items, { title: '', text: '' }] }))} />}</View>}
    {m.barang > 0 && <View style={{ gap: 8 }}><B>Barang yang tampil</B><T s={16} w="sekunder">Kalau nggak ada yang dipilih, yang tampil semua barang yang kamu tandai sebagai pilihan.</T>{h?.items.map((x) => <Centang key={x.id} judul={x.name} nyala={b.products.includes(x.id)} onUbah={(ya) => ubah((y) => ({ ...y, products: ya ? [...y.products, x.id].slice(0, m.barang) : y.products.filter((i) => i !== x.id) }))} />)}</View>}
    {m.tombol && <Kotak alas="abu" r={24} p={14} gap={14}><Isian label="Tulisan tombol" opsional nilai={b.button} maks={30} onUbah={(button) => ubah((x) => ({ ...x, button, button_to: x.button_to || 'products' }))} />{!!b.button && <IsianPilih label="Kalau ditekan, buka apa?" opsi={tuju.map((t) => ({ nilai: t, teks: namaTujuan(t) }))} nilai={b.button_to} onUbah={(button_to) => ubah((x) => ({ ...x, button_to }))} />}</Kotak>}
    <Kotak baris gap={8}><Tombol penuh Ikon={ArrowLeftIcon} teks="Beres" onTekan={onBalik} /><Tombol penuh gaya="kedua" Ikon={Trash2Icon} teks="Hapus" onTekan={onHapus} /></Kotak>
  </>;
}
function Gaya({ r }: { r: Rancangan }) {
  const { isi: lebar } = useLayar();
  const [ganti, aturGanti] = useState(false);
  const [warna, aturWarna] = useState<(typeof WARNA_TOKO)[number] | null>(null);
  const t = r.isi.theme, ubah = (x: Partial<TemaToko>) => r.ubah((y) => ({ ...y, theme: { ...y.theme, ...x } }));
  return <>
    <Kartu judul="Template"><T w="sekunder">Sekarang pakai {ATURAN_TOKO.template.find((x) => x.kunci === t.template)?.nama ?? 'punyamu sendiri'}. Tulisan dan fotomu tetap dibawa kalau diganti.</T><Tombol gaya="kedua" teks="Ganti template" onTekan={() => aturGanti(true)} /></Kartu>
    <Kartu judul="Warna" n={1}>
      <T w="sekunder">Tulisannya menyesuaikan sendiri, jadi selalu kebaca.</T>
      <Petak kolom={5} gap={8}>{ATURAN_TOKO.template.map(({ kunci, nama, tema: x }) => { const ya = WARNA_TOKO.every(([k]) => x[k] === t[k]); return <Tekan key={kunci} label={`Paduan ${nama}`} keadaan={{ selected: ya }} onTekan={() => ubah({ primary: x.primary, accent: x.accent, background: x.background, card: x.card })} style={{ height: 50, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', borderWidth: ya ? 4 : 2, borderColor: ya ? W.hijau : W.garis }}>{[x.primary, x.accent, x.background].map((c, n) => <View key={n} style={{ flex: 1, backgroundColor: c }} />)}</Tekan>; })}</Petak>
      <Petak kolom={lebar >= 700 ? 4 : 2} gap={8}>{WARNA_TOKO.map((x) => <Tekan key={x[0]} label={`Warna ${x[1]}`} onTekan={() => aturWarna(x)} style={{ minHeight: 66, borderRadius: 22, backgroundColor: W.abu, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}><View style={{ width: 42, height: 42, borderRadius: 14, borderWidth: 2, borderColor: W.garis, backgroundColor: t[x[0]] }} /><B>{x[1]}</B></Tekan>)}</Petak>
    </Kartu>
    <Kartu judul="Bentuk" n={2}>{BENTUK_TOKO.map(([k, nama]) => <Pilihan key={k} label={nama} kolom={ATURAN_TOKO.tema[k].length === 2 || ATURAN_TOKO.tema[k].length === 4 ? 2 : 3} opsi={ATURAN_TOKO.tema[k].map((x) => ({ nilai: x.kunci, teks: x.nama }))} nilai={t[k]} onUbah={(x) => ubah({ [k]: x })} />)}</Kartu>
    <Panel buka={ganti} onBuka={aturGanti} judul="Ganti template" ket="Warna, bentuk, dan susunannya ikut berubah. Bisa diurungkan.">{ganti && <PilihTemplate nilai={t.template} onPilih={(k) => { r.ubah((x) => gantiTemplate(x, k)); aturGanti(false); kabari('Template diganti. Bisa diurungkan'); }} />}</Panel>
    <Panel buka={!!warna} onBuka={() => aturWarna(null)} judul={warna ? `Warna ${warna[1].toLowerCase()}` : ''} ket={warna?.[2]}>{warna && <PilihWarna key={warna[0]} nilai={t[warna[0]]} onPilih={(c) => ubah({ [warna[0]]: c })} />}</Panel>
  </>;
}
const DASAR = ['#ffffff', '#f6f2ea', '#fdf0d5', '#dcf7e7', '#dceffb', '#ffe2d8', '#f3e8ff', '#ffb3d1', '#ffc94d', '#ff7a1a', '#e11d48', '#a63a10', '#6b3fd4', '#1d4ed8', '#0e7490', '#005c3d', '#13e886', '#64748b', '#3b2a20', '#111111'];
function PilihWarna({ nilai, onPilih }: { nilai: string; onPilih: (c: string) => void }) {
  const [ketik, atur] = useState(nilai);
  const benar = /^#[0-9a-f]{6}$/i.test(ketik.trim());
  return <>
    <Petak kolom={5} gap={8}>{DASAR.map((c) => { const ya = c === nilai.toLowerCase(); return <Tekan key={c} label={`Warna ${c}`} keadaan={{ selected: ya }} onTekan={() => { atur(c); onPilih(c); }} style={{ height: 52, borderRadius: 16, backgroundColor: c, borderWidth: ya ? 4 : 2, borderColor: ya ? W.hijau : W.garis }} />; })}</Petak>
    <Isian label="Atau pakai kode warna sendiri" nilai={ketik} maks={7} contoh="#005c3d" onUbah={(x) => { atur(x); if (/^#[0-9a-f]{6}$/i.test(x.trim())) onPilih(x.trim().toLowerCase()); }} salah={ketik.length >= 7 && !benar ? 'Kodenya tanda pagar dan 6 angka atau huruf a sampai f.' : undefined} />
  </>;
}
