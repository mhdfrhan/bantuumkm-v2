import { Platform } from 'react-native';
import * as Notif from 'expo-notifications';
import { layanan } from './layanan';
import { hp } from './sumber';

/** Yang menyimpan jawaban ajakannya @bantu/data/ajakan-notif. Di sini cuma izin dan pendaftaran HP-nya. */
export type IzinNotif = 'nyala' | 'belum' | 'diblokir' | 'tidak_bisa';
const BISA = !!hp;
if (BISA) Notif.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
const baca = (p: Notif.NotificationPermissionsStatus): IzinNotif => (p.granted ? 'nyala' : p.canAskAgain ? 'belum' : 'diblokir');
export async function izinNotif(): Promise<IzinNotif> { if (!BISA) return 'tidak_bisa'; try { return baca(await Notif.getPermissionsAsync()); } catch { return 'tidak_bisa'; } }
export async function mintaIzinNotif(): Promise<IzinNotif> {
  if (!BISA) return 'tidak_bisa';
  try {
    /* Android 13 baru menampilkan pertanyaannya kalau salurannya sudah ada. */
    if (Platform.OS === 'android') await Notif.setNotificationChannelAsync('kabar', { name: 'Kabar usaha', importance: Notif.AndroidImportance.HIGH, lockscreenVisibility: Notif.AndroidNotificationVisibility.PRIVATE });
    return baca(await Notif.requestPermissionsAsync());
  } catch { return 'tidak_bisa'; }
}
/** Token dari Google atau Apple. Selama kuncinya belum dipasang di Fase 9, ini selalu gagal dan nggak ada yang didaftarkan. */
export async function daftarkanHp(): Promise<boolean> {
  if (!BISA || await izinNotif() !== 'nyala') return false;
  try { const t = await Notif.getDevicePushTokenAsync(); return typeof t.data === 'string' && (await layanan.daftarkanPerangkat(t.data)).ok; } catch { return false; }
}
/** Notifikasi yang ditekan, juga yang membuka aplikasinya dari keadaan mati. Isinya cuma nomor, halamannya selalu ditanyakan ke server. */
export function pantauTekanan(buka: (id: string) => void): () => void {
  if (!BISA) return () => undefined;
  const terima = (r: Notif.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.id;
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return;
    try { Notif.clearLastNotificationResponse(); } catch { /* Paling-paling kebuka sekali lagi. */ }
    buka(id);
  };
  try { terima(Notif.getLastNotificationResponse()); } catch { /* Nggak ada yang ditekan. */ }
  const s = Notif.addNotificationResponseReceivedListener(terima);
  return () => s.remove();
}
