import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { ScanLineIcon } from 'lucide-react-native';
import { kecilkanFoto } from '@/lib/alat-hp';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { getar } from '@/ui/kabar';
import { W } from '@/ui/warna';

const BENTUK = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'itf14', 'qr'] as const;
/** Kodenya harus kebaca sama dua kali berturut-turut. Sekali baca kadang meleset satu angka. */
export function KameraKode({ onKode }: { onKode: (kode: string) => boolean }) {
  const [izin, minta] = useCameraPermissions();
  const [nyala, aturNyala] = useState(false);
  const [rusak, aturRusak] = useState(false);
  const lalu = useRef({ kode: '', waktu: 0, beres: false });
  if (rusak) return <Kotak alas="krem" r={16} px={18} py={13}><T>Kameranya nggak bisa dibuka. Ketik kodenya aja, ya.</T></Kotak>;
  if (nyala && izin?.granted) return (
    <View style={{ height: 220, borderRadius: 24, overflow: 'hidden', backgroundColor: W.teks }}>
      <CameraView style={{ flex: 1 }} facing="back" mute accessibilityLabel="Kamera buat mindai kode" barcodeScannerSettings={{ barcodeTypes: [...BENTUK] }} onMountError={() => aturRusak(true)}
        onBarcodeScanned={({ data }) => {
          const x = lalu.current, kini = Date.now(), kode = data.trim();
          if (x.beres || !kode || kode.length > 40) return;
          if (x.kode !== kode) { lalu.current = { kode, waktu: kini, beres: false }; return; }
          if (kini < x.waktu) return;
          /* Yang nggak ketemu ditahan sebentar, supaya kabarnya nggak muncul terus-terusan. */
          lalu.current = onKode(kode) ? { kode, waktu: kini, beres: true } : { kode, waktu: kini + 2500, beres: false };
        }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 28, right: 28, top: 44, bottom: 44, borderWidth: 3, borderColor: W.terang, borderRadius: 18 }} />
    </View>
  );
  const buka = async () => { getar(); const p = izin?.granted ? izin : await minta(); if (p.granted) aturNyala(true); };
  if (izin && !izin.granted && !izin.canAskAgain) return <Kotak alas="krem" r={24} p={18} gap={12}><T>Kameranya belum diizinin. Nyalain dari pengaturan HP, atau ketik kodenya di bawah.</T><Tombol gaya="putih" teks="Buka pengaturan" luar={{ alignSelf: 'flex-start' }} onTekan={() => void Linking.openSettings()} /></Kotak>;
  return <Tombol u="besar" gaya="terang" Ikon={ScanLineIcon} teks="Pindai pakai kamera" onTekan={() => void buka()} />;
}

export type GagalKamera = 'izin' | 'rusak';
/** Kamera depan buat absen. Fotonya dikecilkan di HP ini, terus berkas aslinya langsung dibuang. */
export function KameraMuka({ onFoto, onGagal }: { onFoto: (jpeg: string) => void; onGagal: (kenapa: GagalKamera) => void }) {
  const [izin, minta] = useCameraPermissions();
  const kamera = useRef<CameraView>(null);
  const [siap, aturSiap] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  if (!izin?.granted) return <Tombol u="besar" teks="Buka kamera" mati={!izin} onTekan={async () => { const p = await minta(); if (!p.granted) onGagal('izin'); }} />;
  const jepret = async () => {
    if (sibuk || !kamera.current) return;
    aturSibuk(true);
    try {
      const f = await kamera.current.takePictureAsync({ quality: 0.7, exif: false, shutterSound: false });
      const isi = f?.uri ? await kecilkanFoto(f.uri) : null;
      if (isi) { getar('beres'); onFoto(isi); } else onGagal('rusak');
    } catch { onGagal('rusak'); } finally { aturSibuk(false); }
  };
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <View style={{ width: '100%', maxWidth: 280, aspectRatio: 3 / 4, borderRadius: 36, overflow: 'hidden', backgroundColor: W.mint }}>
        <CameraView ref={kamera} style={{ flex: 1 }} facing="front" mirror={false} mute animateShutter={false} accessibilityLabel="Kamera depan" onCameraReady={() => aturSiap(true)} onMountError={() => onGagal('rusak')} />
        <Svg viewBox="0 0 300 400" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} pointerEvents="none"><Path fillRule="evenodd" d="M0 0H300V400H0Z M150 48a108 144 0 1 0 0 288a108 144 0 1 0 0-288Z" fill={W.putih} fillOpacity={0.75} /><Ellipse cx={150} cy={192} rx={108} ry={144} fill="none" stroke={W.hijau} strokeWidth={7} /></Svg>
      </View>
      <B s={18} rata="center">Taruh mukamu di dalam garisnya</B>
      <Tombol u="besar" luar={{ alignSelf: 'stretch' }} mati={!siap || sibuk} teks={sibuk ? 'Lagi diambil' : siap ? 'Ambil foto' : 'Lagi buka kamera'} onTekan={() => void jepret()} />
    </View>
  );
}
