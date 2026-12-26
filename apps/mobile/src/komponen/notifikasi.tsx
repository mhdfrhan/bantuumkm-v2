import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { BellIcon } from 'lucide-react-native';
import { contoh } from '@bantu/data/layanan-contoh';
import { cariPola } from '@bantu/data/peta';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Lompat } from '@/ui/gerak';
import { kabari } from '@/ui/kabar';
import { useLayar } from '@/ui/warna';
import { W } from '@/ui/warna';
import { useRuang } from './ruang';

const alat = contoh.notifikasi;
export function useNotifikasi() {
  const { bisnis, cabang, peran, hak } = useRuang();
  const simpan = useSyncExternalStore(alat.pantau, alat.keadaan, alat.awal);
  const papan = cariPola(bisnis.pola).papan ?? null;
  const nama = bisnis.cabang.find((c) => c.id === cabang)?.nama ?? bisnis.nama;
  const isi = useMemo(() => alat.daftar(`${bisnis.id}|${peran}`, nama, { peran, papan, hak }), [bisnis.id, nama, peran, papan, hak]);
  const dibaca = new Set(simpan.dibaca);
  return { isi: isi.map((x) => ({ ...x, dibaca: dibaca.has(x.id) })), belum: isi.filter((x) => !dibaca.has(x.id)).length, baca: alat.baca };
}
export function Lonceng() {
  const { belum } = useNotifikasi();
  return (
    <Tekan label={belum ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'} onTekan={() => router.push('/notifikasi' as never)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W.putih, alignItems: 'center', justifyContent: 'center' }}>
      <BellIcon size={22} color={W.teks} />
      {belum > 0 && <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: W.hijau, alignItems: 'center', justifyContent: 'center' }}><T b s={13} w="putih">{belum > 9 ? '9+' : belum}</T></View>}
    </Tekan>
  );
}
/** Ajakan setelah masuk. Izin HP-nya baru bisa diminta di Fase 8, jadi di sini cuma pilihannya yang disimpan. */
export function AjakNotifikasi() {
  const { aman } = useLayar();
  const [buka, aturBuka] = useState(false);
  useEffect(() => { const t = setTimeout(() => aturBuka(alat.perluAjak()), 1400); return () => clearTimeout(t); }, []);
  if (!buka) return null;
  const jawab = (a: 'nyala' | 'nanti') => { alat.jawab(a); aturBuka(false); if (a === 'nyala') kabari('Pilihanmu kesimpan. Kiriman ke HP nyusul.'); };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, top: aman.top + 8, alignItems: 'center' }}>
      <Lompat style={{ width: '100%', maxWidth: 440 }}>
        <Kotak alas="putih" r={28} p={18} gap={14} style={{ boxShadow: '0 6px 28px rgba(16, 38, 29, 0.16)' }}>
          <Kotak baris gap={13} style={{ alignItems: 'flex-start' }}><Kotak alas="terang" tengah r={23} style={{ width: 46, height: 46 }}><BellIcon size={22} color={W.teks} /></Kotak><View style={{ flex: 1 }}><B s={18}>Nyalain notifikasi?</B><T w="sekunder">Biar kamu langsung tahu kalau ada yang perlu dicek.</T></View></Kotak>
          <Kotak baris gap={8}><View style={{ flex: 1 }}><Tombol gaya="kedua" teks="Nanti aja" onTekan={() => jawab('nanti')} /></View><View style={{ flex: 1 }}><Tombol teks="Nyalain" onTekan={() => jawab('nyala')} /></View></Kotak>
        </Kotak>
      </Lompat>
    </View>
  );
}
