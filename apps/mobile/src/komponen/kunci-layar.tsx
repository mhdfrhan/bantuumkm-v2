import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeftIcon, CheckIcon, DeleteIcon } from 'lucide-react-native';
import { KODE_CONTOH } from '@bantu/data/layanan-contoh';
import { antrean, contoh, perangkat } from '@/lib/layanan';
import { buatSimpanan } from '@/lib/simpan';
import { B, Judul, Kotak, T, Tekan, TombolIkon } from '@/ui/dasar';
import { Goyang, Naik } from '@/ui/gerak';
import { getar } from '@/ui/kabar';
import { useLayar, W } from '@/ui/warna';
import { useRuang } from './ruang';

/** Salah PIN dihitung di HP, jadi menutup aplikasinya tidak mengulang hitungan. */
const kunci = buatSimpanan<{ terkunci: boolean; salah?: number; sampai?: number }>('kunci', { terkunci: false });
/** Terakhir disentuh. Dicatat supaya aplikasi yang ditutup lama tetap minta PIN waktu dibuka lagi. */
const jejak = buatSimpanan<{ waktu: number }>('jejak', { waktu: 0 });
const BATAS_SALAH = 5;
const JEDA = 60000;
const Konteks = createContext<{ kunciLayar: () => void; gantiPetugas: () => void } | null>(null);
export const useKunci = () => use(Konteks)!;

/** HP kasir sering dipakai bergantian. Layar cuma terkunci sendiri kalau pemilik HP memilihnya, dan ganti petugas selalu pakai PIN-nya sendiri. */
export function PenjagaLayar({ children }: { children: ReactNode }) {
  const { terkunci } = kunci.usePakai();
  const { kunciSetelah } = perangkat.usePakai();
  const [ganti, aturGanti] = useState(false);
  const sentuh = useRef(Date.now());
  const awal = useRef(true);
  const kunciLayar = useCallback(() => { kunci.ubah(() => ({ terkunci: true })); }, []);
  useEffect(() => {
    if (!kunciSetelah || terkunci) return;
    const lalu = jejak.baca().waktu;
    if (awal.current && lalu && Date.now() - lalu >= kunciSetelah * 60000) { awal.current = false; kunciLayar(); return; }
    awal.current = false;
    sentuh.current = Date.now();
    const cek = () => { jejak.ubah(() => ({ waktu: sentuh.current })); if (Date.now() - sentuh.current >= kunciSetelah * 60000) kunciLayar(); };
    cek();
    const jam = setInterval(cek, 10000);
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') cek(); });
    return () => { clearInterval(jam); a.remove(); };
  }, [kunciSetelah, terkunci, kunciLayar]);
  const tutup = terkunci || ganti;
  return (
    <Konteks value={useMemo(() => ({ kunciLayar, gantiPetugas: () => aturGanti(true) }), [kunciLayar])}>
      <View style={{ flex: 1 }} onStartShouldSetResponderCapture={() => { sentuh.current = Date.now(); return false; }}>
        <View style={{ flex: 1 }} aria-hidden={tutup} importantForAccessibility={tutup ? 'no-hide-descendants' : 'auto'}>{children}</View>
        {tutup && <LayarKunci terkunci={terkunci} onBeres={() => { kunci.ubah(() => ({ terkunci: false })); jejak.ubah(() => ({ waktu: Date.now() })); aturGanti(false); }} />}
      </View>
    </Konteks>
  );
}

function LayarKunci({ terkunci, onBeres }: { terkunci: boolean; onBeres: () => void }) {
  const { sesi, peran, muatUlang } = useRuang();
  const { lebar, tinggi, aman, pendek } = useLayar();
  const { isi: antre } = antrean.usePakai();
  const router = useRouter();
  const semua = contoh.daftarPeran();
  /* null berarti lagi memilih siapa yang mau masuk. */
  const [siapa, aturSiapa] = useState<string | null>(terkunci ? peran : null);
  const [pin, aturPin] = useState('');
  const [salah, aturSalah] = useState(0);
  const { sampai = 0 } = kunci.usePakai();
  const [kini, aturKini] = useState(Date.now());
  const tunggu = Math.ceil((sampai - kini) / 1000);
  useEffect(() => { if (sampai <= Date.now()) return; const j = setInterval(() => aturKini(Date.now()), 1000); return () => clearInterval(j); }, [sampai]);
  const p = semua.find((x) => x.id === siapa);
  const dua = lebar > tinggi && lebar >= 600;
  const tekan = async (n: string) => {
    if (pin.length >= 6 || Date.now() < sampai) return;
    getar();
    const baru = pin + n;
    aturPin(baru);
    if (baru.length < 6) return;
    if (baru !== KODE_CONTOH) { setTimeout(() => { aturPin(''); aturSalah((x) => x + 1); aturKini(Date.now()); kunci.ubah((k) => { const n = (k.salah ?? 0) + 1; return n >= BATAS_SALAH ? { ...k, salah: 0, sampai: Date.now() + JEDA } : { ...k, salah: n }; }); }, 160); return; }
    if (siapa !== peran) { contoh.gantiPeran(siapa!); await muatUlang(); router.replace('/ringkasan'); }
    onBeres();
  };
  const u = pendek ? 54 : 70;
  const tuts = (isi: ReactNode, label: string, onTekan: () => void, polos = false) => <Tekan key={label} label={label} skala={0.9} onTekan={onTekan} style={{ width: u * 1.25, height: u, borderRadius: 22, backgroundColor: polos ? W.kosong : W.putih, alignItems: 'center', justifyContent: 'center' }}>{isi}</Tekan>;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: W.abu, paddingTop: aman.top, paddingBottom: aman.bottom, paddingLeft: aman.left, paddingRight: aman.right }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: pendek ? 12 : 22, gap: dua ? 48 : 26, flexDirection: dua && p ? 'row' : 'column', alignItems: 'center' }}>
        {p ? <>
          <Naik key={p.id} style={{ alignItems: 'center', gap: 8, maxWidth: 340 }}>
            <Kotak tengah alas="hijau" style={{ width: 68, height: 68, borderRadius: 34 }}><T x s={28} w="putih">{(p.id === peran ? sesi.pengguna.nama : p.nama).slice(0, 1).toUpperCase()}</T></Kotak>
            <Judul s={28} rata="center">{p.id === peran ? sesi.pengguna.nama : p.nama}</Judul>
            <T w="sekunder" rata="center">{p.id === peran ? p.nama : 'Masukin PIN-nya sendiri, ya.'}</T>
            <Goyang kunci={String(salah)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < pin.length ? W.hijau : W.garis }} />)}</Goyang>
            {tunggu > 0 ? <B w="bahaya" rata="center" accessibilityRole="alert">Udah {BATAS_SALAH} kali salah. Tunggu {tunggu} detik dulu, ya.</B> : salah > 0 && !pin && <B w="bahaya" accessibilityRole="alert">PIN-nya belum cocok.</B>}
            <T s={16} w="sekunder" rata="center">Masih percobaan. PIN contohnya <B>{KODE_CONTOH}</B>.</T>
            <Tekan onTekan={() => { aturSiapa(null); aturPin(''); aturSalah(0); }} style={{ minHeight: 44, justifyContent: 'center' }}><B style={{ textDecorationLine: 'underline' }}>Ganti petugas</B></Tekan>
          </Naik>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pendek ? 7 : 10, width: u * 3.75 + (pendek ? 14 : 20) }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => tuts(<T x s={28}>{n}</T>, n, () => void tekan(n)))}
            {tuts(!terkunci && <ArrowLeftIcon size={26} color={W.teks} />, terkunci ? 'Kosong' : 'Batal ganti petugas', () => { if (!terkunci) onBeres(); }, true)}
            {tuts(<T x s={28}>0</T>, '0', () => void tekan('0'))}
            {tuts(<DeleteIcon size={26} color={W.teks} />, 'Hapus satu angka', () => aturPin(pin.slice(0, -1)), true)}
          </View>
        </> : (
          <Naik style={{ width: '100%', maxWidth: 560, gap: 14 }}>
            <Kotak baris gap={14}><TombolIkon Ikon={ArrowLeftIcon} label="Batal" alas="putih" bulat onTekan={() => (terkunci ? aturSiapa(peran) : onBeres())} /><Judul s={28} style={{ flex: 1 }}>Siapa yang jaga?</Judul></Kotak>
            {antre.some((x) => x.peran === peran) && <Kotak alas="krem" r={18} px={18} py={13}><T>{antre.filter((x) => x.peran === peran).length} nota {sesi.pengguna.nama} belum terkirim. Notanya aman, tapi baru dikirim waktu {sesi.pengguna.nama} masuk lagi.</T></Kotak>}
            <Kotak alas="putih" r={28} p={8} gap={2}>{semua.map((x) => <Tekan key={x.id} skala={0.985} onTekan={() => aturSiapa(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, minHeight: 62, backgroundColor: x.id === peran ? W.mint : W.kosong }}><Kotak tengah alas="hijau" style={{ width: 44, height: 44, borderRadius: 22 }}><T x s={18} w="putih">{x.nama.slice(0, 1)}</T></Kotak><Kotak isi><B>{x.nama}</B><T s={16} w="sekunder">{x.keterangan}</T></Kotak>{x.id === peran && <CheckIcon size={22} color={W.hijau} strokeWidth={3} />}</Tekan>)}</Kotak>
          </Naik>
        )}
      </ScrollView>
    </View>
  );
}
