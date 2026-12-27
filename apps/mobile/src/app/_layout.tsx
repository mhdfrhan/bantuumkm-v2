import '@/lib/siap';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import { bersihkanPemasanganLama } from '@/lib/gudang';
import { siapkanSetelan } from '@/lib/setelan';
import { hp } from '@/lib/sumber';
import { TempatKabar } from '@/ui/kabar';
import { TempatPanel } from '@/ui/panel';
import { W } from '@/ui/warna';

void SplashScreen.preventAutoHideAsync();
export { ErrorBoundary } from 'expo-router';

export default function Akar() {
  const [siap, galat] = useFonts({ PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  const [data, aturData] = useState(false);
  /* Harga dari admin, sesi yang tersimpan, dan sisa pemasangan lama. Kelamaan pun aplikasinya tetap kebuka. */
  useEffect(() => {
    const batas = setTimeout(() => aturData(true), 5000);
    void bersihkanPemasanganLama().catch(() => undefined).then(() => Promise.all([siapkanSetelan(), hp?.siap()])).catch(() => undefined).then(() => { clearTimeout(batas); aturData(true); });
    return () => clearTimeout(batas);
  }, []);
  const boleh = data && (siap || !!galat);
  useEffect(() => { if (boleh) SplashScreen.hide(); }, [boleh]);
  if (!boleh) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: W.abu }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={{ flex: 1 }}><TempatPanel><Slot /></TempatPanel><TempatKabar /></View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
