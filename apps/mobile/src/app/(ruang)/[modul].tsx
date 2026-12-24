import { useLocalSearchParams } from 'expo-router';
import { HalamanModul } from '@/halaman';

export default function Halaman() { return <HalamanModul modul={String(useLocalSearchParams().modul)} />; }
