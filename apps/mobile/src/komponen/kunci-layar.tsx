import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeftIcon, CheckIcon, DeleteIcon, UserPlusIcon } from 'lucide-react-native';
import { pinGampang, KATA_PIN } from '@bantu/data/absensi';
import { antrean, perangkat } from '@/lib/layanan';
import { buatPin, gantiOrang, orangContoh, pinCocok, tambahOrang, useOrang, type Orang } from '@/lib/orang';
import { buatSimpanan } from '@/lib/simpan';
import { hp, KODE_CONTOH } from '@/lib/sumber';
import { B, Judul, Kotak, T, Tekan, TombolIkon } from '@/ui/dasar';
import { Goyang, Naik } from '@/ui/gerak';
import { IsianSandi } from '@/ui/isian';
import { IsianPin } from '@/ui/isian-pin';
import { getar, ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { useLayar, W } from '@/ui/warna';
import { Formulir } from '@/ui/isian';
import { useRuang } from './ruang';

/** Salah PIN dihitung di HP, jadi menutup aplikasinya tidak mengulang hitungan. Di server hitungannya sendiri lagi. */
const kunci = buatSimpanan<{ terkunci: boolean; salah?: number; sampai?: number }>('kunci', { terkunci: false });
/** Terakhir disentuh. Dicatat supaya aplikasi yang ditutup lama tetap minta PIN waktu dibuka lagi. */
const jejak = buatSimpanan<{ waktu: number }>('jejak', { waktu: 0 });
const BATAS_SALAH = 5;
const JEDA = 60000;
/** Di versi web orangnya cuma satu, jadi nggak ada yang perlu digantiin. */
export const BISA_GANTI = !!hp || !!KODE_CONTOH;
const Konteks = createContext<{ kunciLayar: () => void; gantiPetugas: () => void } | null>(null);
export const useKunci = () => use(Konteks)!;
function useSemuaOrang(peran = '', nama = ''): Orang[] { const semua = useOrang(); return useMemo(() => (hp ? semua : orangContoh(peran, nama)), [semua, peran, nama]); }

/** HP kasir sering dipakai bergantian. Layar cuma terkunci sendiri kalau pemilik HP memilihnya, dan ganti petugas selalu pakai PIN-nya sendiri. */
export function PenjagaLayar({ children }: { children: ReactNode }) {
  const { terkunci: dikunci } = kunci.usePakai();
  const { kunciSetelah } = perangkat.usePakai();
  const { peran, sesi, muatUlang } = useRuang();
  const router = useRouter();
  const aku = useSemuaOrang(peran, sesi.pengguna.nama).find((x) => x.ini);
  const [ganti, aturGanti] = useState(false);
  /* Yang belum punya PIN bikin dulu. Tanpa PIN dia nggak bisa balik lagi ke akunnya. */
  const [bikin, aturBikin] = useState<'kunci' | 'ganti' | null>(null);
  const sentuh = useRef(Date.now());
  const awal = useRef(true);
  const punya = !!aku?.pin;
  /* Yang baru masuk pakai kata sandi atau sidik jari belum punya PIN di sesinya. Kunci lama nggak boleh nahan dia, karena nggak ada PIN yang bisa membukanya. */
  const basi = dikunci && !!aku && !aku.pin;
  const terkunci = dikunci && !basi;
  useEffect(() => { if (basi) kunci.ubah(() => ({ terkunci: false })); }, [basi]);
  const kunciLayar = useCallback(() => { if (punya) kunci.ubah((k) => ({ ...k, terkunci: true })); else aturBikin('kunci'); }, [punya]);
  const gantiPetugas = useCallback(() => { if (punya) aturGanti(true); else aturBikin('ganti'); }, [punya]);
  useEffect(() => {
    if (!kunciSetelah || terkunci || !punya) return;
    const lalu = jejak.baca().waktu;
    if (awal.current && lalu && Date.now() - lalu >= kunciSetelah * 60000) { awal.current = false; kunciLayar(); return; }
    awal.current = false;
    sentuh.current = Date.now();
    const cek = () => { jejak.ubah(() => ({ waktu: sentuh.current })); if (Date.now() - sentuh.current >= kunciSetelah * 60000) kunciLayar(); };
    cek();
    const jam = setInterval(cek, 10000);
    const a = AppState.addEventListener('change', (s) => { if (s === 'active') cek(); });
    return () => { clearInterval(jam); a.remove(); };
  }, [kunciSetelah, terkunci, punya, kunciLayar]);
  const tutup = terkunci || ganti;
  return (
    <Konteks value={useMemo(() => ({ kunciLayar, gantiPetugas }), [kunciLayar, gantiPetugas])}>
      <View style={{ flex: 1 }} onStartShouldSetResponderCapture={() => { sentuh.current = Date.now(); return false; }}>
        <View style={{ flex: 1 }} aria-hidden={tutup} importantForAccessibility={tutup ? 'no-hide-descendants' : 'auto'}>{children}</View>
        {tutup && <LayarPetugas peran={peran} nama={sesi.pengguna.nama} memilih={!terkunci} onBatal={terkunci ? undefined : () => aturGanti(false)} onBeres={async (pindah) => {
          if (pindah) { await muatUlang(); router.replace('/ringkasan'); }
          kunci.ubah(() => ({ terkunci: false })); jejak.ubah(() => ({ waktu: Date.now() })); aturGanti(false);
        }} />}
        <Panel buka={!!bikin} onBuka={() => aturBikin(null)} judul="Bikin PIN dulu">{bikin && <BikinPinHp onBeres={() => { const lalu = bikin; aturBikin(null); if (lalu === 'kunci') kunci.ubah((k) => ({ ...k, terkunci: true })); else aturGanti(true); }} />}</Panel>
      </View>
    </Konteks>
  );
}
/** Diketik dua kali. Menggantinya butuh kata sandi, supaya yang cuma pegang HP-nya nggak bisa bikin PIN baru. */
export function BikinPinHp({ ganti, onBeres }: { ganti?: boolean; onBeres: () => void }) {
  const [baru, aturBaru] = useState<string | null>(null);
  const [siap, aturSiap] = useState<string | null>(null);
  const [isi, aturIsi] = useState('');
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  const jadi = () => { getar('beres'); kabari('PIN-mu udah jadi'); onBeres(); };
  async function lengkap(n: string) {
    aturSalah(undefined);
    if (baru === null) { aturIsi(''); if (pinGampang(n)) aturSalah(KATA_PIN); else aturBaru(n); return; }
    if (n !== baru) { aturIsi(''); aturBaru(null); aturSalah('Belum sama. Ulangi dari awal, ya.'); return; }
    if (ganti) { aturSiap(n); return; }
    aturSibuk(true);
    const h = await buatPin(n);
    aturSibuk(false);
    if (h.ok) { jadi(); return; }
    /* PIN-nya ternyata udah pernah dibuat, misalnya jawabannya hilang di jalan. */
    if (h.galat.isian.kata_sandi) { aturSiap(n); return; }
    aturIsi(''); aturBaru(null); aturSalah(h.galat.isian.pin ?? h.galat.pesan);
  }
  if (siap) return <Formulir tombol="Simpan PIN" kirim={(d) => buatPin(siap, d('kata_sandi'))} onBeres={jadi}>{(s) => <IsianSandi label="Kata sandimu" name="kata_sandi" bantu="Biar pasti yang ganti ini memang kamu." salah={s.kata_sandi ?? s.pin} />}</Formulir>;
  return <IsianPin label={baru === null ? 'PIN buat HP ini' : 'Ketik sekali lagi'} ket={baru === null ? 'Dipakai waktu gantian jaga. Pilih 6 angka yang kamu ingat.' : 'Biar yakin nggak salah pencet.'} nilai={isi} onUbah={(n) => { aturIsi(n); if (n) aturSalah(undefined); }} onLengkap={(n) => void lengkap(n)} salah={salah} sibuk={sibuk} />;
}

/** Dipakai juga sebelum usahanya kebuka, waktu sesinya terkunci. `onBeres(true)` berarti orangnya ganti. */
export function LayarPetugas({ peran, nama, memilih, onBatal, onBeres }: { peran?: string; nama?: string; memilih?: boolean; onBatal?: () => void; onBeres: (pindah: boolean) => void | Promise<void> }) {
  const { lebar, tinggi, aman, pendek } = useLayar();
  const { isi: antre } = antrean.usePakai();
  const router = useRouter();
  const semua = useSemuaOrang(peran, nama);
  const aku = semua.find((x) => x.ini);
  /* null berarti lagi memilih siapa yang mau masuk. */
  const [siapa, aturSiapa] = useState<string | null>(memilih ? null : aku?.id ?? null);
  const [pin, aturPin] = useState('');
  const [salah, aturSalah] = useState<{ n: number; pesan: string } | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const { sampai = 0 } = kunci.usePakai();
  const [kini, aturKini] = useState(Date.now());
  const tunggu = Math.ceil((sampai - kini) / 1000);
  useEffect(() => { if (sampai <= Date.now()) return; const j = setInterval(() => aturKini(Date.now()), 1000); return () => clearInterval(j); }, [sampai]);
  const p = semua.find((x) => x.id === siapa);
  const dua = lebar > tinggi && lebar >= 600;
  const pilih = (id: string | null) => { aturSiapa(id); aturPin(''); aturSalah(null); };
  const gagal = (pesan: string, hitung: boolean) => {
    aturPin(''); aturSalah((x) => ({ n: (x?.n ?? 0) + 1, pesan })); aturKini(Date.now());
    if (hitung) kunci.ubah((k) => { const n = (k.salah ?? 0) + 1; return n >= BATAS_SALAH ? { ...k, salah: 0, sampai: Date.now() + JEDA } : { ...k, salah: n }; });
  };
  const tekan = async (n: string) => {
    if (sibuk || !p || pin.length >= 6 || Date.now() < sampai) return;
    getar();
    const baru = pin + n;
    aturPin(baru);
    if (baru.length < 6) return;
    aturSibuk(true);
    /* Kunci layar sendiri bisa dibuka tanpa internet. Ganti orang, atau sesi yang ditinggal, diputuskan server. */
    const sendiri = p.ini && !hp?.keadaan().aktif?.terkunci;
    if (sendiri && await pinCocok(p.id, baru)) { aturSibuk(false); await onBeres(false); return; }
    if (sendiri) { aturSibuk(false); gagal('PIN-nya belum cocok.', true); return; }
    const h = await gantiOrang(p.id, baru);
    if (h.ok) await onBeres(true);
    aturSibuk(false);
    if (h.ok) return;
    if (h.galat.kode === 'belum_masuk') { ingatkan('Masuk lagi pakai kata sandi, ya'); router.replace('/masuk'); return; }
    gagal(h.galat.pesan, h.galat.kode === 'pin_salah');
  };
  const orangLain = async () => { aturSibuk(true); const h = await tambahOrang(); aturSibuk(false); if (h.ok) { kunci.ubah((k) => ({ ...k, terkunci: false })); router.replace('/masuk'); } else ingatkan(h.galat.pesan); };
  const u = pendek ? 54 : 70;
  const tuts = (isi: ReactNode, label: string, onTekan: () => void, polos = false) => <Tekan key={label} label={label} skala={0.9} onTekan={onTekan} style={{ width: u * 1.25, height: u, borderRadius: 22, backgroundColor: polos ? W.kosong : W.putih, alignItems: 'center', justifyContent: 'center' }}>{isi}</Tekan>;
  const tautan = (teks: string, onTekan: () => void) => <Tekan onTekan={onTekan} style={{ minHeight: 44, justifyContent: 'center' }}><B style={{ textDecorationLine: 'underline' }}>{teks}</B></Tekan>;
  const punyaku = aku ? antre.filter((x) => x.oleh === aku.nama && x.status !== 'periksa').length : 0;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: W.abu, paddingTop: aman.top, paddingBottom: aman.bottom, paddingLeft: aman.left, paddingRight: aman.right }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: pendek ? 12 : 22, gap: dua ? 48 : 26, flexDirection: dua && p ? 'row' : 'column', alignItems: 'center' }}>
        {p ? <>
          <Naik key={p.id} style={{ alignItems: 'center', gap: 8, maxWidth: 340 }}>
            <Kotak tengah alas="hijau" style={{ width: 68, height: 68, borderRadius: 34 }}><T x s={28} w="putih">{p.nama.slice(0, 1).toUpperCase()}</T></Kotak>
            <Judul s={28} rata="center">{p.nama}</Judul>
            <T w="sekunder" rata="center">{p.ini ? p.ket : 'Masukin PIN-nya sendiri, ya.'}</T>
            <Goyang kunci={String(salah?.n ?? 0)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14, opacity: sibuk ? 0.5 : 1 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < pin.length ? W.hijau : W.garis }} />)}</Goyang>
            {tunggu > 0 ? <B w="bahaya" rata="center" accessibilityRole="alert">Udah {BATAS_SALAH} kali salah. Tunggu {tunggu} detik dulu, ya.</B> : salah && !pin && <B w="bahaya" rata="center" accessibilityRole="alert">{salah.pesan}</B>}
            {KODE_CONTOH && <T s={16} w="sekunder" rata="center">Masih percobaan. PIN contohnya <B>{KODE_CONTOH}</B>.</T>}
            <Kotak baris lipat style={{ columnGap: 22, justifyContent: 'center' }}>{tautan('Ganti petugas', () => pilih(null))}{hp && tautan('Lupa PIN', () => void orangLain())}</Kotak>
          </Naik>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pendek ? 7 : 10, width: u * 3.75 + (pendek ? 14 : 20) }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => tuts(<T x s={28}>{n}</T>, n, () => void tekan(n)))}
            {tuts(onBatal && <ArrowLeftIcon size={26} color={W.teks} />, onBatal ? 'Batal ganti petugas' : 'Kosong', () => onBatal?.(), true)}
            {tuts(<T x s={28}>0</T>, '0', () => void tekan('0'))}
            {tuts(<DeleteIcon size={26} color={W.teks} />, 'Hapus satu angka', () => aturPin(pin.slice(0, -1)), true)}
          </View>
        </> : (
          <Naik style={{ width: '100%', maxWidth: 560, gap: 14 }}>
            <Kotak baris gap={14}>{(onBatal || aku) && <TombolIkon Ikon={ArrowLeftIcon} label="Batal" alas="putih" bulat onTekan={() => (onBatal ? onBatal() : pilih(aku!.id))} />}<Judul s={28} style={{ flex: 1 }}>Siapa yang jaga?</Judul></Kotak>
            {!!aku && punyaku > 0 && <Kotak alas="krem" r={18} px={18} py={13}><T>{punyaku} nota {aku.nama} belum terkirim. Notanya aman, tapi baru dikirim waktu {aku.nama} masuk lagi.</T></Kotak>}
            <Kotak alas="putih" r={28} p={8} gap={2}>
              {semua.map((x) => <Tekan key={x.id} skala={0.985} mati={sibuk} onTekan={() => pilih(x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, minHeight: 62, backgroundColor: x.ini ? W.mint : W.kosong }}><Kotak tengah alas="hijau" style={{ width: 44, height: 44, borderRadius: 22 }}><T x s={18} w="putih">{x.nama.slice(0, 1).toUpperCase()}</T></Kotak><Kotak isi><B>{x.nama}</B><T s={16} w="sekunder">{x.ket}</T></Kotak>{x.ini && <CheckIcon size={22} color={W.hijau} strokeWidth={3} />}</Tekan>)}
              {hp && <Tekan skala={0.985} mati={sibuk} onTekan={() => void orangLain()} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, minHeight: 62 }}><Kotak tengah alas="terang" style={{ width: 44, height: 44, borderRadius: 22 }}><UserPlusIcon size={22} color={W.teks} /></Kotak><Kotak isi><B>Orang lain</B><T s={16} w="sekunder">Masuk sekali pakai nomor WA-nya, terus bikin PIN</T></Kotak></Tekan>}
            </Kotak>
          </Naik>
        )}
      </ScrollView>
    </View>
  );
}
