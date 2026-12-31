import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { BellIcon } from 'lucide-react-native';
import { jawabAjakan, perluAjak } from '@bantu/data/ajakan-notif';
import { angkaMenu, BELUM_KOSONG, teksAngka, type BelumNotif } from '@bantu/data/notifikasi';
import { keNotif } from '@bantu/data/toko';
import { angkaSaja } from '@/lib/format';
import type { AturanNotif } from '@bantu/data/tipe';
import { DARI_SERVER, layanan } from '@/lib/layanan';
import { daftarkanHp, izinNotif, mintaIzinNotif, pantauTekanan, pantauToken, type IzinNotif } from '@/lib/notif';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Lompat } from '@/ui/gerak';
import { Formulir } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Saklar } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { IsianUang } from './alat';
import { Ambil, useAmbil, useKabar, useMenuKini, useRuang } from './ruang';

/* Angka di lonceng dan di menu dipakai bareng halamannya, jadi begitu dibaca langsung turun. */
let kini = BELUM_KOSONG;
const pendengar = new Set<() => void>();
const pantau = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
const ambil = () => kini;
export const aturBelum = (b: BelumNotif) => { if (JSON.stringify(b) !== JSON.stringify(kini)) { kini = b; pendengar.forEach((f) => f()); } };
export const aturJumlah = (jumlah: number) => aturBelum({ ...kini, jumlah });
export const useBelum = () => useSyncExternalStore(pantau, ambil, ambil);
/** Angka tiap menu, kuncinya sama dengan daftar menunya. */
export function useAngkaMenu(): Record<string, number> {
  const { menu, sisanya, urusan } = useRuang(), b = useBelum();
  return angkaMenu(b, [...menu, ...sisanya, ...urusan]);
}
/** Angka yang belum diurus di sebuah menu. `terang` buat yang alasnya lagi hijau. */
export const AngkaMenu = ({ n, terang, style }: { n?: number; terang?: boolean; style?: StyleProp<ViewStyle> }) => (n ? <View accessible accessibilityLabel={`${n} belum diurus`} style={[{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: terang ? W.putih : W.hijau, alignItems: 'center', justifyContent: 'center' }, style]}><T b s={13} w={terang ? 'teks' : 'putih'} allowFontScaling={false}>{teksAngka(n)}</T></View> : null);
/** Yang di tengah atas tombol menu, sedikit ke kanan ikonnya. */
export const DI_IKON: ViewStyle = { position: 'absolute', top: 3, left: '50%', marginLeft: 6 };
export function Lonceng() {
  const { bisnis, user, generasi, aktif, hak } = useRuang();
  const semua = useBelum(), belum = semua.jumlah;
  const modul = useMenuKini()?.modul ?? '', disini = semua.menu[modul] ?? 0;
  const tanya = useRef<() => void>(() => {});
  /* Chat dan pesanan toko langsung kelihatan di angkanya, nggak nunggu semenit. */
  const toko = aktif('toko_online') && !!hak('toko_online');
  useKabar('chat', () => tanya.current(), toko);
  useKabar('toko', () => tanya.current(), toko);
  /* Menu yang udah dibuka berarti kabarnya udah dilihat. */
  useEffect(() => { if (modul && disini && (AppState.currentState === 'active' || !AppState.currentState)) void layanan.bacaNotif(bisnis.id, { menu: modul }).then((h) => { if (h.ok) aturBelum(h.data); }); }, [bisnis.id, modul, disini]);
  useEffect(() => {
    let hidup = true;
    /* Aplikasi yang nggak lagi dibuka nggak ikut nanya server. */
    const cek = () => { if (AppState.currentState === 'active' || !AppState.currentState) void layanan.notifBelum(bisnis.id).then((h) => { if (hidup && h.ok) aturBelum(h.data); }); };
    tanya.current = cek;
    cek();
    const jam = setInterval(cek, 60000);
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') cek(); });
    return () => { hidup = false; clearInterval(jam); a.remove(); };
  }, [bisnis.id, user, generasi]);
  return (
    <Tekan label={belum ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'} onTekan={() => router.push('/notifikasi' as never)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W.putih, alignItems: 'center', justifyContent: 'center' }}>
      <BellIcon size={22} color={W.teks} />
      {belum > 0 && <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: W.hijau, alignItems: 'center', justifyContent: 'center' }}><T b s={13} w="putih" allowFontScaling={false}>{belum > 9 ? '9+' : belum}</T></View>}
    </Tekan>
  );
}
/** Selama kirimannya belum dipasang di server, jangan minta izin yang belum ada gunanya. */
export const bisaDikirim = async (bisnis: string) => { if (!DARI_SERVER) return false; const h = await layanan.aturanNotif(bisnis); return h.ok && h.data.kiriman; };
export async function nyalain(): Promise<IzinNotif> {
  const izin = await mintaIzinNotif();
  if (izin === 'nyala') {
    jawabAjakan('nyala');
    if (await daftarkanHp()) kabari('Notifikasinya udah nyala'); else ingatkan('Izinnya udah nyala, tapi HP ini belum kedaftar. Coba lagi nanti, ya.');
  } else if (izin === 'belum') jawabAjakan('nanti');
  else { jawabAjakan('tolak'); ingatkan('Notifikasinya diblokir. Nyalain dari pengaturan HP, ya.'); }
  return izin;
}
/** Pilihan orangnya sendiri, jadi rekan kerjanya nggak ikut berubah. */
export function AturNotif({ onBeres }: { onBeres: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil('aturan-notif', () => layanan.aturanNotif(bisnis.id));
  return <Ambil dari={dari}>{(d) => <IsiAturNotif awal={d} onBeres={(baru) => { dari.ubah(() => baru); onBeres(); }} />}</Ambil>;
}
function IsiAturNotif({ awal, onBeres }: { awal: AturanNotif; onBeres: (d: AturanNotif) => void }) {
  const { bisnis } = useRuang();
  const [mati, aturMati] = useState(() => awal.isi.filter((x) => !x.nyala).map((x) => x.kunci));
  return (
    <Formulir tombol="Simpan" kirim={(d) => layanan.aturNotif(bisnis.id, { mati, ...(awal.biaya_besar !== null && { biaya_besar: angkaSaja(d('biaya_besar')) }) })} onBeres={(d) => { kabari('Pilihanmu kesimpan'); onBeres(d); }}>
      {(salah) => <>
        <View style={{ gap: 8 }}>{awal.isi.map((x) => <Saklar key={x.kunci} judul={x.nama} nyala={!mati.includes(x.kunci)} onUbah={(v) => aturMati((m) => (v ? m.filter((k) => k !== x.kunci) : [...m, x.kunci]))} />)}</View>
        {awal.biaya_besar !== null && <IsianUang label="Pengeluaran besar mulai dari" name="biaya_besar" awal={awal.biaya_besar} bantu="Berlaku buat semua yang ngurus pengeluaran." salah={salah.biaya_besar} />}
        <T s={16} w="sekunder">Kabar masuk dari perangkat baru selalu nyala, biar akunmu aman.</T>
      </>}
    </Formulir>
  );
}
/** Mendaftarkan HP-nya lagi tiap dibuka, dan membuka halaman yang tepat waktu notifikasinya ditekan. */
export function PenerimaNotif() {
  const { bisnis, user, muatUlang } = useRuang();
  useEffect(() => {
    let lepas: (() => void) | undefined;
    let hidup = true;
    void bisaDikirim(bisnis.id).then((bisa) => { if (!bisa || !hidup) return; lepas = pantauToken(); void daftarkanHp(); });
    return () => { hidup = false; lepas?.(); };
  }, [bisnis.id, user]);
  useEffect(() => pantauTekanan((id) => void (async () => {
    const h = await layanan.cariNotif(id);
    if (!h.ok) { router.push('/notifikasi' as never); return; }
    if (h.data.ruang_id !== bisnis.id) { const p = await layanan.pilihUsaha(h.data.ruang_id); if (!p.ok) { ingatkan(p.galat.pesan); return; } await muatUlang(); }
    router.replace(`/${keNotif(id, h.data.jenis, h.data.perihal)}` as never);
  })()), [bisnis.id, muatUlang]);
  return null;
}
/** Ajakan setelah masuk. Izin HP baru diminta setelah tombolnya ditekan. */
export function AjakNotifikasi() {
  const { aman } = useLayar();
  const { bisnis } = useRuang();
  const [buka, aturBuka] = useState(false);
  useEffect(() => {
    if (!perluAjak()) return;
    let hidup = true;
    const t = setTimeout(() => void (async () => { const bisa = await izinNotif() === 'belum' && await bisaDikirim(bisnis.id); if (hidup) aturBuka(bisa); })(), 1400);
    return () => { hidup = false; clearTimeout(t); };
  }, [bisnis.id]);
  if (!buka) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, top: aman.top + 8, alignItems: 'center' }}>
      <Lompat style={{ width: '100%', maxWidth: 440 }}>
        <Kotak alas="putih" r={28} p={18} gap={14} style={{ boxShadow: '0 6px 28px rgba(16, 38, 29, 0.16)' }}>
          <Kotak baris gap={13} style={{ alignItems: 'flex-start' }}><Kotak alas="terang" tengah r={23} style={{ width: 46, height: 46 }}><BellIcon size={22} color={W.teks} /></Kotak><View style={{ flex: 1 }}><B s={18}>Nyalain notifikasi?</B><T w="sekunder">Biar kamu langsung tahu kalau ada yang perlu dicek.</T></View></Kotak>
          <Kotak baris gap={8}><View style={{ flex: 1 }}><Tombol gaya="kedua" teks="Nanti aja" onTekan={() => { jawabAjakan('nanti'); aturBuka(false); }} /></View><View style={{ flex: 1 }}><Tombol teks="Nyalain" onTekan={() => { aturBuka(false); void nyalain(); }} /></View></Kotak>
        </Kotak>
      </Lompat>
    </View>
  );
}
