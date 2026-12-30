import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as percobaan from '@bantu/data/layanan-contoh';
import { buatServer, type Kait } from '@bantu/data/layanan-server';
import { ALAMAT } from '@bantu/data/pengaturan';
import { buatSesiHp } from '@bantu/data/sesi-hp';
import { gudang } from './gudang';
import { buatSimpanan } from './simpan';

/** Ditentukan waktu build di metro.config.js, yang mengganti berkas contohnya dengan yang kosong. */
export const DARI_SERVER = (percobaan.layananContoh as unknown) === null;
if (DARI_SERVER && !__DEV__ && Platform.OS !== 'web' && [ALAMAT.api, ALAMAT.web, ALAMAT.dashboard].some((a) => !a.startsWith('https://'))) throw new Error('EXPO_PUBLIC_ALAMAT_API, _WEB, dan _DASHBOARD harus https di aplikasi yang dibagikan.');
/** Diisi PenyediaRuang, supaya server bisa minta masuk lagi atau minta PIN. */
export const kait: Kait = Platform.OS === 'web' ? {} : { siaga: { dilihat: () => AppState.currentState === 'active', pantau: (f) => { const l = AppState.addEventListener('change', f); return () => l.remove(); } } };
/** Kosong di versi web, yang memakai cookie seperti dashboard. */
export const hp = DARI_SERVER && Platform.OS !== 'web'
  ? buatSesiHp({ alamat: ALAMAT.api, jenis: Platform.OS === 'ios' ? 'ios' : 'android', nama: Constants.deviceName ?? 'HP', versi: Constants.expoConfig?.version ?? '0', gudang })
  : null;
export const inti = DARI_SERVER ? buatServer(ALAMAT.api, kait, hp ?? undefined) : null;
/** Alat uji coba. Kosong kalau datanya dari server, jadi semua yang memakainya ikut hilang. */
export const contoh = DARI_SERVER ? null : percobaan.contoh;
export const KODE_CONTOH = DARI_SERVER ? null : percobaan.KODE_CONTOH;
/** Data contoh ikut "putus" kalau simulasinya dinyalakan, supaya cara kerjanya bisa dicoba di laptop. */
export const simulasi = buatSimpanan<{ putus: boolean }>('simulasi', { putus: false });
contoh?.aturJeda(0);
