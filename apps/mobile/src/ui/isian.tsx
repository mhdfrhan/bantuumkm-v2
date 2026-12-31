import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { hariIniTeks } from '@bantu/data/waktu';
import { CalendarIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, EyeIcon, EyeOffIcon, SearchIcon } from 'lucide-react-native';
import type { Hasil } from '@bantu/data/tipe';
import { useFokusIsian } from './ketik';
import { B, Galat, Kotak, T, Tekan, Tombol, TombolIkon } from './dasar';
import { Goyang } from './gerak';
import { Panel } from './panel';
import { HURUF, W, type Warna } from './warna';
import { tanpaBeli } from '@/lib/paket';

/* Pengganti FormData: tiap isian bernama mendaftar ke formulirnya, jadi cara mengirimnya sama dengan di web. */
type Kolom = { nilai: () => string; fokus?: () => void };
const KonteksFormulir = createContext<{ daftar: (nama: string, k: Kolom) => () => void } | null>(null);

/** Formulir yang mengirim ke layanan, menampilkan galat tiap kolom, dan mengunci tombol selama mengirim. */
export function Formulir<X>({ kirim, onBeres, tombol, sibukTeks = 'Lagi disimpan', sambung, children }: { /** Diisi kalau boleh dikirim lagi sendiri begitu internetnya balik. Cuma buat yang aman diulang. */ sambung?: (masih: () => boolean) => Promise<boolean>; kirim: (d: (nama: string) => string) => Promise<Hasil<X>>; onBeres: (data: X) => void; tombol: string; sibukTeks?: string; children: (salah: Record<string, string>) => ReactNode }) {
  const kolom = useRef(new Map<string, Kolom>());
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const kunci = useRef(false);
  const giliran = useRef(0);
  useEffect(() => () => { giliran.current = -1; }, []);
  const daftar = useCallback((nama: string, k: Kolom) => { kolom.current.set(nama, k); return () => { if (kolom.current.get(nama) === k) kolom.current.delete(nama); }; }, []);
  const isinya = () => JSON.stringify([...kolom.current].map(([n, k]) => [n, k.nilai()]));
  async function ajukan(batas = Date.now() + 120000) {
    if (kunci.current) return;
    const ini = giliran.current += 1;
    kunci.current = true; aturSibuk(true); aturUmum(null); aturSalah({});
    const h = await kirim((n) => (kolom.current.get(n)?.nilai() ?? '').trim());
    kunci.current = false; aturSibuk(false);
    if (h.ok) { onBeres(h.data); return; }
    if (sambung && (h.galat.kode === 'jaringan' || h.galat.kode === 'tanpa_internet')) {
      /* Berhenti kalau tombolnya ditekan lagi, isinya diubah, atau layarnya ditinggal. */
      const tadi = isinya(), sama = () => giliran.current === ini && isinya() === tadi, masih = () => sama() && Date.now() < batas;
      aturUmum('Internetnya putus. Begitu nyambung, dilanjutin sendiri.');
      if (await sambung(masih)) void ajukan(batas); else if (giliran.current === ini) aturUmum('Internetnya tadi putus. Coba lagi, ya.');
      return;
    }
    aturSalah(h.galat.isian);
    const awal = Object.keys(h.galat.isian)[0];
    if (awal && kolom.current.has(awal)) kolom.current.get(awal)!.fokus?.(); else aturUmum(awal && h.galat.isian[awal]!.includes(' ') ? h.galat.isian[awal]! : h.galat.pesan); /* Isinya kadang kode, misalnya nama fitur tambahan. */
  }
  return <KonteksFormulir value={useMemo(() => ({ daftar }), [daftar])}><View style={{ gap: 20 }}>{children(salah)}<GalatUmum pesan={umum} /><Tombol u="besar" mati={sibuk} teks={sibuk ? sibukTeks : tombol} onTekan={() => void ajukan()} /></View></KonteksFormulir>;
}
export const GalatUmum = ({ pesan }: { pesan: string | null }) => (pesan ? <Goyang kunci={pesan}><Kotak alas="peach" r={16} px={18} py={13} accessibilityRole="alert"><B>{tanpaBeli(pesan)}</B></Kotak></Goyang> : null);

export function useKolom(nama: string | undefined, nilai: string, fokus?: () => void) {
  const f = use(KonteksFormulir);
  const isi = useRef({ nilai, fokus });
  isi.current = { nilai, fokus };
  useEffect(() => (nama && f ? f.daftar(nama, { nilai: () => isi.current.nilai, fokus: () => isi.current.fokus?.() }) : undefined), [nama, f]);
}
/** Dipakai formulir untuk nilai yang diatur di luar kolom ketik. */
export function Diam({ nama, nilai }: { nama: string; nilai: string }) { useKolom(nama, nilai); return null; }

type Umum = { label: string; salah?: string; bantu?: ReactNode; opsional?: boolean; style?: StyleProp<ViewStyle> };
export function Bingkai({ label, salah, bantu, opsional, style, children }: Umum & { children: ReactNode }) {
  return (
    <View style={style}>
      <B style={{ paddingBottom: 8 }}>{label}{opsional && <T w="sekunder"> (boleh kosong)</T>}</B>
      {children}
      {bantu ? typeof bantu === 'string' ? <T s={16} w="sekunder" style={{ paddingTop: 8 }}>{bantu}</T> : bantu : null}
      {salah && <Goyang kunci={salah} style={{ paddingTop: 8 }}><Galat>{salah}</Galat></Goyang>}
    </View>
  );
}
export const KOLOM = { minHeight: 58, borderRadius: 20, borderWidth: 2, borderColor: W.tepi, backgroundColor: W.putih, paddingHorizontal: 18 } as const;
const HURUF_KOLOM = { fontFamily: HURUF.m, fontSize: 17, color: W.teks, outlineWidth: 0 } as const;

export type Jenis = 'teks' | 'angka' | 'desimal' | 'tel' | 'email';
const KETIK: Record<Jenis, Pick<TextInputProps, 'keyboardType' | 'inputMode' | 'autoCapitalize'>> = {
  teks: {}, angka: { keyboardType: 'number-pad', inputMode: 'numeric' }, desimal: { keyboardType: 'decimal-pad', inputMode: 'decimal' }, tel: { keyboardType: 'phone-pad', inputMode: 'tel' }, email: { keyboardType: 'email-address', inputMode: 'email', autoCapitalize: 'none' },
};
type Ketik = Umum & { name?: string; nilai?: string; awal?: string; onUbah?: (t: string) => void; jenis?: Jenis; contoh?: string; maks?: number; panjang?: boolean; mati?: boolean; pilihIsi?: boolean; isiOtomatis?: TextInputProps['autoComplete'] };
export function Isian({ name, nilai, awal = '', onUbah, jenis = 'teks', contoh, maks, panjang, mati, pilihIsi, isiOtomatis = 'off', ...u }: Ketik) {
  const [dalam, atur] = useState(awal);
  const [fokus, aturFokus] = useState(false);
  const kelihatan = useFokusIsian();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const isi = nilai ?? dalam;
  useKolom(name, isi, () => ref.current?.focus());
  return (
    <Bingkai {...u}>
      <TextInput ref={ref} value={isi} onChangeText={(t) => { atur(t); onUbah?.(t); }} onFocus={() => { aturFokus(true); kelihatan(); }} onBlur={() => aturFokus(false)} editable={!mati} maxLength={maks} placeholder={contoh} placeholderTextColor={W.sekunder} multiline={panjang} selectTextOnFocus={pilihIsi} autoComplete={isiOtomatis} accessibilityLabel={u.label} aria-invalid={!!u.salah || undefined} maxFontSizeMultiplier={1.35} {...KETIK[jenis]}
        style={[KOLOM, HURUF_KOLOM, { paddingVertical: 14 }, panjang && { minHeight: 116, textAlignVertical: 'top' }, fokus && { borderColor: W.hijau }, !!u.salah && { borderColor: W.bahaya }, mati && { opacity: 0.6 }]} />
    </Bingkai>
  );
}
export function IsianSandi({ name, baru, maks = 128, ...u }: Umum & { name: string; baru?: boolean; maks?: number }) {
  const [isi, atur] = useState('');
  const [lihat, aturLihat] = useState(false);
  const [fokus, aturFokus] = useState(false);
  const kelihatan = useFokusIsian();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  useKolom(name, isi, () => ref.current?.focus());
  return (
    <Bingkai {...u}>
      <View style={{ justifyContent: 'center' }}>
        <TextInput ref={ref} value={isi} onChangeText={atur} onFocus={() => { aturFokus(true); kelihatan(); }} onBlur={() => aturFokus(false)} secureTextEntry={!lihat} autoCapitalize="none" autoCorrect={false} spellCheck={false} maxLength={maks} autoComplete={baru ? 'new-password' : 'current-password'} accessibilityLabel={u.label} maxFontSizeMultiplier={1.35}
          style={[KOLOM, HURUF_KOLOM, { paddingVertical: 14, paddingRight: 64 }, fokus && { borderColor: W.hijau }, !!u.salah && { borderColor: W.bahaya }]} />
        <View style={{ position: 'absolute', right: 7 }}><TombolIkon Ikon={lihat ? EyeOffIcon : EyeIcon} label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} alas="kosong" w="sekunder" u={44} onTekan={() => aturLihat(!lihat)} /></View>
      </View>
    </Bingkai>
  );
}

/** Kolom kecil di dalam baris keranjang, hitung stok, dan sejenisnya. Labelnya tidak terlihat. */
export function Ketikan({ label, nilai, onUbah, jenis = 'desimal', alas = 'putih', salah, style, rata = 'center', besar, contoh, maks = 12, mati, onSelesai }: { label: string; nilai: string; onUbah: (t: string) => void; jenis?: Jenis; alas?: Warna; salah?: boolean; style?: TextInputProps['style']; rata?: 'center' | 'left' | 'right'; besar?: boolean; contoh?: string; maks?: number; mati?: boolean; onSelesai?: () => void }) {
  const [fokus, aturFokus] = useState(false);
  const kelihatan = useFokusIsian();
  return <TextInput value={nilai} onChangeText={onUbah} onFocus={() => { aturFokus(true); kelihatan(); }} onBlur={() => { aturFokus(false); onSelesai?.(); }} selectTextOnFocus editable={!mati} maxLength={maks} placeholder={contoh} placeholderTextColor={W.sekunder} accessibilityLabel={label} aria-invalid={salah || undefined} maxFontSizeMultiplier={1.25} {...KETIK[jenis]}
    style={[HURUF_KOLOM, { height: 48, minWidth: 0, borderRadius: 14, borderWidth: 2, borderColor: salah ? W.bahaya : fokus ? W.hijau : W.kosong, backgroundColor: W[alas], paddingHorizontal: 10, paddingVertical: 0, textAlign: rata, fontFamily: besar ? HURUF.x : HURUF.b, fontSize: besar ? 20 : 17 }, mati && { opacity: 0.55 }, style]} />;
}
export function Cari({ nilai, onUbah, teks, kanan, alas = 'putih', style }: { nilai: string; onUbah: (t: string) => void; teks: string; kanan?: ReactNode; alas?: Warna; style?: StyleProp<ViewStyle> }) {
  const [fokus, aturFokus] = useState(false);
  const kelihatan = useFokusIsian();
  return (
    <View style={[{ flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, height: 52, borderRadius: 26, borderWidth: 2, borderColor: fokus ? W.hijau : W.kosong, backgroundColor: W[alas], flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 5, gap: 10 }, style]}>
      <SearchIcon size={20} color={W.sekunder} />
      <TextInput value={nilai} onChangeText={onUbah} onFocus={() => { aturFokus(true); kelihatan(); }} onBlur={() => aturFokus(false)} placeholder={teks} placeholderTextColor={W.sekunder} accessibilityLabel={teks} role="searchbox" autoCorrect={false} returnKeyType="search" maxFontSizeMultiplier={1.25} style={[HURUF_KOLOM, { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0 }]} />
      {kanan}
    </View>
  );
}

export type Opsi<X extends string = string> = { nilai: X; teks: string; ket?: string; /** Kata lain yang ikut dicocokkan waktu dicari. */ cari?: string };
/** Daftar panjang dibuka sebagian dulu, biar panelnya tetap ringan di HP murah. */
const AWAL = 30;
/** Daftar pilihan di dalam panel, dengan pencarian kalau isinya banyak. */
export function DaftarPilih<X extends string>({ opsi, nilai, onPilih, teksCari = 'Cari' }: { opsi: readonly Opsi<X>[]; nilai: X; onPilih: (n: X) => void; teksCari?: string }) {
  const [cari, aturCari] = useState('');
  const [semua, aturSemua] = useState(false);
  const kata = cari.toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = kata.length ? opsi.filter((o) => { const t = `${o.teks} ${o.cari ?? ''}`.toLowerCase(); return kata.every((k) => t.includes(k)); }) : opsi;
  const tampil = semua || cocok.length <= AWAL + 10 ? cocok : cocok.slice(0, AWAL);
  return (
    <View style={{ gap: 8 }}>
      {opsi.length > 9 && <Cari nilai={cari} onUbah={aturCari} teks={teksCari} alas="abu" style={{ flexGrow: 0, flexBasis: 52 }} />}
      {tampil.map((o) => <Tekan key={o.nilai} skala={0.98} peran="radio" keadaan={{ checked: o.nilai === nilai }} onTekan={() => onPilih(o.nilai)} style={{ minHeight: 54, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 11, backgroundColor: o.nilai === nilai ? W.mint : W.abu, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Kotak isi><B>{o.teks}</B>{o.ket && <T s={16} w="sekunder">{o.ket}</T>}</Kotak>{o.nilai === nilai && <CheckIcon size={22} color={W.hijau} strokeWidth={3} />}</Tekan>)}
      {tampil.length < cocok.length && <Tombol gaya="kedua" teks={`Lihat ${cocok.length - tampil.length} lagi`} onTekan={() => aturSemua(true)} />}
      {!tampil.length && <T w="sekunder" rata="center" style={{ paddingVertical: 18 }}>Nggak ketemu. Coba kata lain, ya.</T>}
    </View>
  );
}
type Pilih<X extends string> = { opsi: readonly Opsi<X>[]; nilai?: X; awal?: X; onUbah?: (n: X) => void; name?: string };
export function IsianPilih<X extends string>({ opsi, nilai, awal, onUbah, name, teksCari, ...u }: Umum & Pilih<X> & { teksCari?: string }) {
  const [dalam, atur] = useState<X>((awal ?? opsi[0]?.nilai ?? '') as X);
  const [buka, aturBuka] = useState(false);
  const isi = nilai ?? dalam;
  useKolom(name, isi, () => aturBuka(true));
  return (
    <Bingkai {...u}>
      <Tekan skala={0.98} onTekan={() => aturBuka(true)} label={`${u.label}, ${opsi.find((o) => o.nilai === isi)?.teks ?? 'belum dipilih'}`} style={[KOLOM, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }, !!u.salah && { borderColor: W.bahaya }]}>
        <T style={{ flex: 1 }} w={opsi.some((o) => o.nilai === isi) ? 'teks' : 'sekunder'}>{opsi.find((o) => o.nilai === isi)?.teks ?? 'Pilih dulu'}</T><ChevronDownIcon size={20} color={W.sekunder} />
      </Tekan>
      <Panel buka={buka} onBuka={aturBuka} judul={u.label}><DaftarPilih opsi={opsi} nilai={isi} teksCari={teksCari} onPilih={(n) => { atur(n); onUbah?.(n); aturBuka(false); }} /></Panel>
    </Bingkai>
  );
}
/** Pilihan ringkas di dalam baris, misalnya satuan di keranjang. */
export function PilihKecil<X extends string>({ label, opsi, nilai, onUbah, alas = 'putih', style, kosong = 'Pilih dulu' }: { label: string; opsi: readonly Opsi<X>[]; nilai: X; onUbah: (n: X) => void; alas?: Warna; style?: StyleProp<ViewStyle>; kosong?: string }) {
  const [buka, aturBuka] = useState(false);
  const kini = opsi.find((o) => o.nilai === nilai);
  return (
    <>
      <Tekan skala={0.97} onTekan={() => aturBuka(true)} label={`${label}, ${kini?.teks ?? kosong}`} luar={style} style={{ minHeight: 48, borderRadius: 14, backgroundColor: W[alas], flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14, paddingRight: 10, paddingVertical: 6 }}><B style={{ flex: 1 }} w={kini ? 'teks' : 'sekunder'} numberOfLines={2}>{kini?.teks ?? kosong}</B><ChevronDownIcon size={18} color={W.sekunder} /></Tekan>
      <Panel buka={buka} onBuka={aturBuka} judul={label}><DaftarPilih opsi={opsi} nilai={nilai} onPilih={(n) => { onUbah(n); aturBuka(false); }} /></Panel>
    </>
  );
}

export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const dua = (n: number) => String(n).padStart(2, '0');
export const keTanggal = (d: Date) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
export const bacaTanggal = (t: string) => { const [a, b, c] = t.split('-').map(Number); return new Date(a!, b! - 1, c!); };
/** Tanggal berbentuk 2026-12-31, dipilih dari kalender. */
export function IsianTanggal({ name, nilai, awal = '', onUbah, ...u }: Umum & { name?: string; nilai?: string; awal?: string; onUbah?: (t: string) => void }) {
  const [dalam, atur] = useState(awal);
  const [buka, aturBuka] = useState(false);
  const isi = nilai ?? dalam;
  useKolom(name, isi, () => aturBuka(true));
  const pilih = (t: string) => { atur(t); onUbah?.(t); aturBuka(false); };
  const d = isi ? bacaTanggal(isi) : null;
  return (
    <Bingkai {...u}>
      <Tekan skala={0.98} onTekan={() => aturBuka(true)} label={`${u.label}, ${d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : 'belum dipilih'}`} style={[KOLOM, { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }, !!u.salah && { borderColor: W.bahaya }]}>
        <T style={{ flex: 1 }} w={d ? 'teks' : 'sekunder'}>{d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : 'Pilih tanggal'}</T><CalendarIcon size={20} color={W.sekunder} />
      </Tekan>
      <Panel buka={buka} onBuka={aturBuka} judul={u.label}><Kalender nilai={isi} onPilih={pilih} />{(u.opsional || !isi) && !!isi && <Tombol gaya="abu" teks="Kosongin tanggalnya" onTekan={() => pilih('')} />}</Panel>
    </Bingkai>
  );
}
export function Kalender({ nilai, maks, onPilih }: { nilai: string; /** Setelah tanggal ini nggak bisa dipilih. */ maks?: string; onPilih: (t: string) => void }) {
  const [bulan, atur] = useState(() => { const d = nilai ? bacaTanggal(nilai) : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const geser = (n: number) => atur(new Date(bulan.getFullYear(), bulan.getMonth() + n, 1));
  const kosong = (bulan.getDay() + 6) % 7;
  const banyak = new Date(bulan.getFullYear(), bulan.getMonth() + 1, 0).getDate();
  const kini = hariIniTeks();
  return (
    <View style={{ gap: 12 }}>
      <Kotak baris antara><TombolIkon Ikon={ChevronLeftIcon} label="Bulan sebelumnya" onTekan={() => geser(-1)} bulat /><T x s={20}>{BULAN[bulan.getMonth()]} {bulan.getFullYear()}</T><TombolIkon Ikon={ChevronRightIcon} label="Bulan berikutnya" mati={!!maks && keTanggal(bulan).slice(0, 7) >= maks.slice(0, 7)} onTekan={() => geser(1)} bulat /></Kotak>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((h) => <T key={h} s={15} w="sekunder" rata="center" style={{ width: `${100 / 7}%`, paddingVertical: 6 }}>{h}</T>)}
        {Array.from({ length: kosong }, (_, i) => <View key={`k${i}`} style={{ width: `${100 / 7}%` }} />)}
        {Array.from({ length: banyak }, (_, i) => {
          const t = keTanggal(new Date(bulan.getFullYear(), bulan.getMonth(), i + 1));
          const dipilih = t === nilai;
          return <View key={t} style={{ width: `${100 / 7}%`, padding: 2 }}><Tekan label={`${i + 1} ${BULAN[bulan.getMonth()]}`} mati={!!maks && t > maks} keadaan={{ selected: dipilih }} onTekan={() => onPilih(t)} style={{ height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: dipilih ? W.hijau : t === kini ? W.mint : W.kosong }}><B w={dipilih ? 'putih' : 'teks'}>{i + 1}</B></Tekan></View>;
        })}
      </View>
    </View>
  );
}
const JAM = Array.from({ length: 48 }, (_, i) => `${dua(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
/** Jam berbentuk 08:00. Jam yang tidak pas setengahan tetap ikut di daftar. */
export const IsianJam = ({ nilai, ...sisa }: Umum & { nilai: string; onUbah: (t: string) => void; name?: string }) => <IsianPilih {...sisa} nilai={nilai} opsi={(nilai && !JAM.includes(nilai) ? [...JAM, nilai].sort() : JAM).map((j) => ({ nilai: j, teks: j.replace(':', '.') }))} />;
