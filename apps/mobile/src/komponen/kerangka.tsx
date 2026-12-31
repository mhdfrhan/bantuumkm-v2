import { Slipku } from './gaji';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ChevronDownIcon, CircleHelpIcon, CloudOffIcon, CreditCardIcon, LockIcon, LogOutIcon, MenuIcon, RefreshCwIcon, SettingsIcon, UserRoundIcon, type LucideIcon } from 'lucide-react-native';
import { antrean, cekRagu, kirimAntrean } from '@/lib/layanan';
import { B, Judul, Kotak, Petak, T, Tekan } from '@/ui/dasar';
import { LEPAS, Naik, Samping } from '@/ui/gerak';
import { DaftarPilih } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { GulungKetik, useKetik } from '@/ui/ketik';
import { Panel } from '@/ui/panel';
import { LEBAR_REL, useLayar, W } from '@/ui/warna';
import { ikonModul } from './ikon';
import { KabarBantuan } from './kabar-bantuan';
import { KabarLangganan } from './kabar-langganan';
import { BISA_GANTI, useKunci } from './kunci-layar';
import { Akunku } from './akunku';
import { AjakNotifikasi, AngkaMenu, DI_IKON, Lonceng, PenerimaNotif, useAngkaMenu } from './notifikasi';
import { keluarAkun, useMenuKini, useModulKini, useRuang, type MenuItem } from './ruang';

const SEMUA_CABANG = new Set(['ringkasan', 'laporan']);
const TANPA_CABANG = new Set(['pelanggan', 'karyawan', 'cabang', 'fitur', 'tambahan', 'paket', 'alat', 'bantuan', 'absensi', 'pengaturan', 'perangkat', 'notifikasi']);
/** Tinggi menu bawah, dipakai halaman supaya isinya tidak ketutupan. */
export const TINGGI_NAV = 74;

export function Kerangka({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { bisnis, menu, sisanya, urusan, sesi, cabangId, cabang, satuCabang, aturCabang } = useRuang();
  const { rel, aman, tepi, pendek, lebar } = useLayar();
  const kirim = antrean.usePakai();
  const sesak = lebar < 400 && (kirim.putus || kirim.isi.length > 0);
  const kini = useModulKini();
  const layar = useMenuKini();
  const [lainnya, bukaLainnya] = useState(false);
  const [akun, bukaAkun] = useState(false);
  const [pilihCabang, bukaCabang] = useState(false);
  const label = layar?.label ?? '';
  /* Menunya langsung nyala begitu ditekan, halamannya menyusul satu gambar kemudian. */
  const [tuju, aturTuju] = useState<string | null>(null);
  const nyala = tuju ?? layar?.kunci;
  if (tuju && tuju === layar?.kunci) aturTuju(null);
  const pergi = (m: MenuItem) => {
    bukaLainnya(false);
    if (m.kunci === nyala) return;
    aturTuju(m.kunci);
    requestAnimationFrame(() => setTimeout(() => router.replace(`/${m.kunci}` as never), 0));
  };
  /* Tombol kembali di HP balik ke Beranda dulu, baru keluar aplikasi. */
  useEffect(() => {
    if (Platform.OS === 'web' || kini === 'ringkasan') return;
    const b = BackHandler.addEventListener('hardwareBackPress', () => { router.replace('/ringkasan' as never); return true; });
    return () => b.remove();
  }, [kini, router]);
  const depan = menu.slice(0, 4);
  const angka = useAngkaMenu(), jumlah = (isi: MenuItem[]) => isi.reduce((a, m) => a + (angka[m.kunci] ?? 0), 0);
  const posisi = depan.findIndex((m) => m.kunci === nyala);
  const bernama = SEMUA_CABANG.has(kini) ? cabangId : cabang;
  const tempat = bernama ? bisnis.cabang.find((c) => c.id === bernama)!.nama : 'Semua cabang';
  const judul = kini === 'ringkasan' ? bisnis.nama : label;
  const bisaPindah = !satuCabang && !TANPA_CABANG.has(kini);
  const pilihan = [...(SEMUA_CABANG.has(kini) ? [{ nilai: '', teks: 'Semua cabang' }] : []), ...bisnis.cabang.map((c) => ({ nilai: c.id, teks: c.istirahat ? `${c.nama}, lagi istirahat` : c.nama }))];
  const avatar = <Tekan label="Akun dan petugas" onTekan={() => bukaAkun(true)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W.hijau, alignItems: 'center', justifyContent: 'center' }}><T x s={18} w="putih">{sesi.pengguna.nama.slice(0, 1).toUpperCase()}</T></Tekan>;
  const petakMenu = (isi: MenuItem[]) => <Petak kolom={2} gap={10}>{isi.map((m, n) => { const I = ikonModul(m.modul, m.bagian); return <Naik key={m.kunci} n={n} style={{ flex: 1 }}><Tekan skala={0.96} luar={{ flex: 1 }} onTekan={() => pergi(m)} keadaan={{ selected: m.kunci === layar?.kunci }} style={{ flex: 1, minHeight: 96, borderRadius: 22, padding: 15, justifyContent: 'space-between', gap: 10, backgroundColor: m.kunci === layar?.kunci ? W.mint : W.abu }}><Kotak baris antara><I size={24} color={W.teks} strokeWidth={2.2} /><AngkaMenu n={angka[m.kunci]} /></Kotak><B maxFontSizeMultiplier={1.15}>{m.label}</B></Tekan></Naik>; })}</Petak>;
  /* Susunannya selalu sama di semua ukuran, jadi memutar HP tidak mengosongkan keranjang. */
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: W.abu, paddingTop: aman.top }}>
      {rel && (
        <View style={{ width: LEBAR_REL + 12 + aman.left, paddingLeft: 12 + aman.left, paddingVertical: 12, paddingBottom: Math.max(aman.bottom, 12) }}>
          <View accessibilityRole="tablist" style={{ flex: 1, backgroundColor: W.putih, borderRadius: 28, padding: 6 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: 4, justifyContent: pendek ? 'flex-start' : 'center' }}>
              {[...menu, ...[...sisanya, ...urusan].filter((m) => m.kunci === layar?.kunci)].map((m) => <ItemRel key={m.kunci} Ikon={ikonModul(m.modul, m.bagian)} label={m.label} nyala={m.kunci === nyala} n={angka[m.kunci]} onTekan={() => pergi(m)} />)}
              <ItemRel Ikon={MenuIcon} label="Lainnya" n={jumlah([...sisanya, ...urusan])} onTekan={() => bukaLainnya(true)} />
            </ScrollView>
          </View>
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0, paddingRight: rel ? aman.right : 0 }}>
        <Kotak baris gap={12} style={{ paddingHorizontal: tepi, paddingTop: pendek ? 8 : 12, paddingBottom: pendek ? 8 : 12 }}>
          <Samping key={label} style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
            <Tekan mati={!bisaPindah} skala={0.98} luar={{ maxWidth: '100%' }} onTekan={() => bukaCabang(true)} label={bisaPindah ? `${judul}. Cabang ${tempat}, tekan buat ganti` : judul} style={{ minHeight: 46, opacity: 1 }}>
              {/* Judul panjang di HP kecil turun ke baris kedua, bukan nabrak lonceng. */}
              <Judul s={pendek ? 21 : rel ? 30 : sesak && lebar < 340 ? 18 : sesak || judul.length > 14 ? 21 : 26} numberOfLines={rel || !judul.includes(' ') ? 1 : 2}>{judul}</Judul>
              <Kotak baris gap={3}><T s={15} w="sekunder" numberOfLines={1} style={{ flexShrink: 1 }}>{sesi.pengguna.nama}{TANPA_CABANG.has(kini) || tempat === bisnis.nama ? '' : bisaPindah ? ' di ' : `, ${tempat}`}{bisaPindah && <B>{tempat}</B>}</T>{bisaPindah && <ChevronDownIcon size={17} color={W.teks} strokeWidth={2.6} />}</Kotak>
            </Tekan>
          </Samping>
          <StatusKirim />
          <Lonceng />
          {avatar}
        </Kotak>
        <KabarBantuan />
        <KabarLangganan />
        <View style={{ flex: 1 }}>{children}</View>
      </View>
      {!rel && <MenuBawah isi={depan} angka={[...depan.map((m) => angka[m.kunci] ?? 0), jumlah([...menu.slice(4), ...sisanya, ...urusan])]} posisi={posisi} onPergi={pergi} onLainnya={() => bukaLainnya(true)} />}
      <Panel buka={lainnya} onBuka={bukaLainnya} judul="Semua menu">
        {petakMenu([...menu.slice(4), ...sisanya])}
        {urusan.length > 0 && <><T w="sekunder" style={{ paddingTop: 8 }}>Urusan sama BantuUMKM</T>{petakMenu(urusan)}</>}
      </Panel>
      <Panel buka={pilihCabang} onBuka={bukaCabang} judul="Lagi di cabang mana?"><DaftarPilih opsi={pilihan} nilai={bernama ?? ''} onPilih={(id) => { aturCabang(id || null); bukaCabang(false); }} /></Panel>
      <AjakNotifikasi /><PenerimaNotif />
      <PanelAkun buka={akun} onBuka={bukaAkun} />
    </View>
  );
}
const ItemRel = ({ Ikon, label, nyala, n, onTekan }: { Ikon: LucideIcon; label: string; nyala?: boolean; n?: number; onTekan: () => void }) => (
  <Tekan peran="tab" keadaan={{ selected: !!nyala }} onTekan={onTekan} style={{ minHeight: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 2, paddingVertical: 8, backgroundColor: nyala ? W.hijau : W.kosong }}><Ikon size={24} color={nyala ? W.putih : W.teks} strokeWidth={2.2} /><AngkaMenu n={n} terang={nyala} style={DI_IKON} /><B s={13} w={nyala ? 'putih' : 'teks'} rata="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.1} style={{ alignSelf: 'stretch', paddingHorizontal: 5 }}>{label}</B></Tekan>
);
/** Menu bawah dengan alas hijau yang meluncur ke menu yang sedang dibuka. */
function MenuBawah({ isi, angka, posisi, onPergi, onLainnya }: { isi: MenuItem[]; /** Sesuai urutan tombolnya, yang terakhir buat Lainnya. */ angka: number[]; posisi: number; onPergi: (m: MenuItem) => void; onLainnya: () => void }) {
  const { aman, lebar } = useLayar();
  const sempit = lebar < 360;
  /* Label sepanjang "Suku cadang" baru muat kalau hurufnya sedikit lebih kecil. */
  const huruf = sempit || (lebar < 430 && isi.some((m) => m.label.length > 10)) ? 10.5 : lebar < 430 ? 12 : 13;
  const diam = useReducedMotion();
  const [l, ukur] = useState(0);
  const satu = l / (isi.length + 1);
  const x = useSharedValue(0);
  const tampak = useSharedValue(0);
  useEffect(() => {
    tampak.value = withTiming(posisi < 0 ? 0 : 1, { duration: 200 });
    if (posisi >= 0) x.value = withTiming(posisi * satu, { duration: diam || !satu ? 0 : 300, easing: LEPAS });
  }, [posisi, satu, diam, x, tampak]);
  const gaya = useAnimatedStyle(() => ({ opacity: tampak.value, transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(aman.bottom, 10), borderRadius: 28, backgroundColor: W.putih, padding: 6, boxShadow: '0 6px 28px rgba(16,38,29,0.16)' }}>
      <View onLayout={(e) => ukur(e.nativeEvent.layout.width)} style={{ flexDirection: 'row' }}>
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: -1, width: satu + 2, borderRadius: 22, backgroundColor: W.hijau }, gaya]} />
        {[...isi.map((m) => ({ I: ikonModul(m.modul, m.bagian), label: m.label, tekan: () => onPergi(m) })), { I: MenuIcon, label: 'Lainnya', tekan: onLainnya }].map((m, n) => <Tekan key={m.label} peran="tab" keadaan={{ selected: n === posisi }} onTekan={m.tekan} luar={{ flex: 1 }} style={{ minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 3 }}><m.I size={24} color={n === posisi ? W.putih : W.teks} strokeWidth={2.2} /><AngkaMenu n={angka[n]} terang={n === posisi} style={DI_IKON} /><B s={huruf} rata="center" w={n === posisi ? 'putih' : 'teks'} maxFontSizeMultiplier={huruf < 12 ? 1 : 1.1} numberOfLines={sempit ? 2 : 1} style={sempit ? { lineHeight: 13 } : lebar < 430 && { letterSpacing: -0.3 }}>{m.label}</B></Tekan>)}
      </View>
    </View>
  );
}
/** Selalu tampil kalau internetnya putus atau ada nota yang belum terkirim. */
function StatusKirim() {
  const router = useRouter();
  const { putus, isi } = antrean.usePakai();
  const { kecil } = useLayar();
  const { user } = useRuang();
  /* Begitu nyambung lagi, nota milik petugas ini dikirim sendiri. Yang ditolak server menunggu dicek dulu. */
  const giliran = !putus && isi.some((x) => x.user === user && x.status !== 'periksa');
  useEffect(() => { if (!putus) void cekRagu().then((h) => { if (h.masuk) kabari(`${h.masuk} nota yang tadi belum jelas udah kecatat`); }); }, [putus, user]);
  useEffect(() => {
    if (giliran) void kirimAntrean().then((h) => { if (h.periksa) ingatkan(`${h.periksa} nota perlu dicek`); else if (h.dicek) ingatkan(`${h.dicek} nota nunggu dicek pemilik`); else if (h.terkirim) kabari(`${h.terkirim} nota udah terkirim`); });
  }, [giliran]);
  if (!putus && !isi.length) return null;
  const perlu = isi.some((x) => x.status === 'periksa');
  const I = putus ? CloudOffIcon : RefreshCwIcon;
  const teks = `${putus ? 'Tanpa internet' : perlu ? 'Perlu dicek' : 'Nunggu dikirim'}${isi.length ? `, ${isi.length} nota belum terkirim` : ''}`;
  return <Tekan label={teks} onTekan={() => router.replace('/perangkat' as never)} style={{ minHeight: 46, borderRadius: 23, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: W[perlu ? 'peach' : 'krem'] }}><I size={20} color={W.teks} strokeWidth={2.4} /><B s={16}>{kecil ? isi.length || 'Offline' : teks}</B></Tekan>;
}
function PanelAkun({ buka, onBuka }: { buka: boolean; onBuka: (b: boolean) => void }) {
  const { sesi, hak, urusan } = useRuang();
  const { kunciLayar, gantiPetugas } = useKunci();
  const router = useRouter();
  const pilih = (Ikon: LucideIcon, teks: string, ket: string, jalan: () => void) => <Tekan skala={0.98} onTekan={() => { onBuka(false); jalan(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, borderRadius: 20, backgroundColor: W.abu, paddingHorizontal: 16, paddingVertical: 10 }}><Ikon size={22} color={W.teks} strokeWidth={2.2} /><Kotak isi><B>{teks}</B>{!!ket && <T s={16} w="sekunder">{ket}</T>}</Kotak></Tekan>;
  return (
    <Panel buka={buka} onBuka={onBuka} judul={sesi.pengguna.nama} ket={sesi.penugasan[0]!.jabatan}>
      <View style={{ gap: 8 }}>
        {BISA_GANTI && pilih(UserRoundIcon, 'Ganti petugas', 'Buat gantian jaga di HP yang sama', gantiPetugas)}
        {BISA_GANTI && pilih(LockIcon, 'Kunci layar', 'Kebuka lagi pakai PIN', kunciLayar)}
        {hak('pengaturan') && pilih(SettingsIcon, 'Pengaturan usaha', '', () => router.replace('/pengaturan' as never))}
        {urusan.length > 0 && <>{pilih(CreditCardIcon, 'Paket dan tagihan', '', () => router.replace('/paket' as never))}{pilih(CircleHelpIcon, 'Bantuan', '', () => router.replace('/bantuan' as never))}</>}
        {pilih(LogOutIcon, "Keluar", "Balik ke halaman masuk", () => void keluarAkun(router))}
        {buka && <Slipku />}
        {buka && !hak('pengaturan') && <Kotak alas="abu" r={22} p={16}><Akunku tanpaKeluar /></Kotak>}
      </View>
    </Panel>
  );
}

/** Yang selalu ada di paling bawah halaman, misalnya tombol Sampah di papan kerja. */
export const KakiHalaman = createContext<ReactNode>(null);
/** Yang selalu ada di paling atas halaman, misalnya pilihan tab di papan pesanan. */
export const KepalaHalaman = createContext<ReactNode>(null);
/** Isi halaman yang bisa digulir. Ruang untuk menu bawah sudah dihitung. */
export function Halaman({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { tepi, rel, aman } = useLayar();
  const kaki = use(KakiHalaman), kepala = use(KepalaHalaman);
  const ketik = useKetik();
  return <GulungKetik ketik={ketik} contentContainerStyle={[{ paddingHorizontal: tepi, paddingTop: 2, gap: 14, paddingBottom: Math.max(ketik + 24, rel ? aman.bottom + 24 : Math.max(aman.bottom, 10) + TINGGI_NAV + 22), width: '100%', maxWidth: 1240, alignSelf: 'center' }, style]}>{kepala}{children}{kaki}</GulungKetik>;
}
/** Dua kolom di layar lebar, satu kolom di HP. Bagian kiri lebih lebar. */
export function DuaKolom({ kiri, kanan }: { kiri: ReactNode; kanan: ReactNode }) {
  const lebar = useLayar().isi >= 820;
  return <View style={{ flexDirection: lebar ? 'row' : 'column', gap: 14, alignItems: lebar ? 'flex-start' : 'stretch' }}><View style={[{ gap: 14 }, lebar && { flex: 1.45, minWidth: 0 }]}>{kiri}</View><View style={[{ gap: 14 }, lebar && { flex: 1, minWidth: 0 }]}>{kanan}</View></View>;
}
