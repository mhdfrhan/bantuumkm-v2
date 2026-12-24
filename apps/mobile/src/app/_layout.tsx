import '@/lib/siap';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import { TempatKabar } from '@/ui/kabar';
import { TempatPanel } from '@/ui/panel';
import { W } from '@/ui/warna';

void SplashScreen.preventAutoHideAsync();
export { ErrorBoundary } from 'expo-router';

export default function Akar() {
  const [siap, galat] = useFonts({ PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  const boleh = siap || !!galat;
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
