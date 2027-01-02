import { useState } from 'react';
import { View } from 'react-native';
import { CheckIcon } from 'lucide-react-native';
import { cariAlur } from '@bantu/data/alur';
import { angkaBiasa } from '@bantu/data/hitung';
import { PESANAN_APP } from '@bantu/data/khas';
import { AREA_MEJA, tanpaMeja } from '@bantu/data/meja';
import type { Kerjaan } from '@bantu/data/tipe';
import { B, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Keadaan } from '@/ui/daftar';
import { Lompat, Naik } from '@/ui/gerak';
import { Gerigi } from '@/ui/struk';
import { useLayar, W, type Warna } from '@/ui/warna';
import { Halaman } from '@/komponen/kerangka';
import { AturLayar } from '@/komponen/layar-dapur';
import { Ambil, Terputus } from '@/komponen/ruang';
import { isiKerjaan, JudulBagian, lama, sisaBayar, Sepi, useKerja, useKini, type Kerja } from './dasar';

/** Pembeli atau kurir yang ambil sendiri, jadi dipanggil nomornya, bukan diantar. */
export const diambil = (k: Kerjaan) => !!cariAlur(k.alur)?.diambil || tanpaMeja(k);
export const namaMeja = (k: Kerjaan) => { const n = k.rincian.meja ?? k.pelanggan ?? ''; return k.rincian[PESANAN_APP] ? k.rincian[PESANAN_APP] : !k.rincian.meja && diambil(k) ? k.nomor : /^\d+$/.test(n) ? `Meja ${n}` : n || 'Bungkus'; };
/** Meja, dapur, dan bayaran dibaca jadi satu keadaan yang gampang dilihat pelayan. */
export function keadaan(k: Kerjaan): { teks: string; alas: Warna; urutan: number } {
  if (k.tahap === 'Siap disajikan') return { teks: diambil(k) ? 'Tinggal dipanggil' : 'Siap diantar', alas: 'terang', urutan: 3 };
  if (k.tahap === 'Serahkan') return sisaBayar(k) ? { teks: 'Tinggal bayar', alas: 'peach', urutan: 2 } : { teks: 'Udah bayar', alas: 'mint', urutan: 0 };
  return { teks: 'Lagi dibikin', alas: 'krem', urutan: 1 };
}
const umur = (k: Kerjaan, kini: number) => kini - +new Date(k.jejak?.Konfirmasi ?? k.dibuat ?? kini);

/** Layar koki: tiket urut dari yang paling lama menunggu. Harganya sengaja tidak ada. */
export function Dapur() {
  const kerja = useKerja('dapur');
  const kini = useKini();
  const { isi: lebar } = useLayar();
  const luas = lebar >= 900;
  const kolom = Math.max(1, Math.floor((luas ? lebar - 294 : lebar) / 290));
  return (
    <Halaman><AturLayar />{kerja.terputus && <Terputus />}<Ambil dari={kerja.dari}>{({ isi }) => {
      const aktif = kerja.aktif(isi);
      const masak = aktif.filter((k) => ['Catat pesanan', 'Konfirmasi', 'Siapkan'].includes(k.tahap)).sort((a, b) => umur(b, kini) - umur(a, kini));
      const siap = aktif.filter((k) => k.tahap === 'Siap disajikan');
      if (!masak.length && !siap.length) return <Keadaan gambar="kopi" judul="Dapurnya lagi santai">Pesanan dari kasir langsung muncul di sini, lengkap sama catatannya.</Keadaan>;
      const antar = (
        <View style={{ gap: 12 }}>
          <JudulBagian jumlah={siap.length}>{siap.some(diambil) ? 'Udah siap' : 'Siap diantar'}</JudulBagian>
          {siap.map((k) => (
            <Lompat key={k.id}><Kotak alas="terang" r={26} p={18} gap={6}>
              {(diambil(k) || !!k.rincian[AREA_MEJA]) && <T s={16}>{diambil(k) ? 'Panggil' : k.rincian[AREA_MEJA]}</T>}
              <T x s={28}>{namaMeja(k)}</T>
              <T>{isiKerjaan(k).map((b) => `${b.jumlah ? `${angkaBiasa(b.jumlah)} ` : ''}${b.nama}`).join(', ')}</T>
              {kerja.bisaGerak && <Tombol gaya="putih" teks={diambil(k) ? 'Udah diambil' : 'Udah diantar'} mati={kerja.sibuk === k.id} onTekan={() => kerja.majukan(k, k.status_bayar === 'lunas' ? 'Tutup pesanan' : 'Serahkan', `${namaMeja(k)} udah ${diambil(k) ? 'diambil' : 'diantar'}`)} style={{ marginTop: 8 }} />}
            </Kotak></Lompat>
          ))}
          {!siap.length && <Sepi>Belum ada yang siap</Sepi>}
        </View>
      );
      const lajur = Array.from({ length: kolom }, (_, i) => masak.map((k, n) => ({ k, n })).filter(({ n }) => n % kolom === i));
      return (
        <View style={{ flexDirection: luas ? 'row' : 'column', gap: 18, alignItems: luas ? 'flex-start' : 'stretch' }}>
          {!luas && siap.length > 0 && antar}
          <View style={[{ gap: 12 }, luas && { flex: 1, minWidth: 0 }]}>
            <JudulBagian jumlah={masak.length}>Yang harus dibikin</JudulBagian>
            {/* Tiketnya beda-beda panjang, jadi disusun per lajur supaya nggak bolong. */}
            {masak.length ? <Kotak baris gap={14} style={{ alignItems: 'flex-start' }}>{lajur.map((l, i) => <View key={i} style={{ flex: 1, minWidth: 0, gap: 14 }}>{l.map(({ k, n }) => <Tiket key={k.id} k={k} n={n} kini={kini} kerja={kerja} />)}</View>)}</Kotak> : <Sepi>Semua udah dibikin.</Sepi>}
          </View>
          {luas && <View style={{ width: 276 }}>{antar}</View>}
        </View>
      );
    }}</Ambil></Halaman>
  );
}

function Tiket({ k, n, kini, kerja }: { k: Kerjaan; n: number; kini: number; kerja: Kerja }) {
  const [l, ukur] = useState(0);
  const menit = umur(k, kini) / 60000;
  const mulai = k.tahap === 'Siapkan';
  const isi = isiKerjaan(k);
  const beres = new Set(k.centang);
  const sisa = isi.filter((_, i) => !beres.has(String(i))).length;
  const tandai = (i: number) => kerja.centang(k, beres.has(String(i)) ? [...beres].filter((x) => x !== String(i)) : [...beres, String(i)]);
  return (
    <Naik n={n}>
      <View onLayout={(e) => ukur(e.nativeEvent.layout.width)} style={{ borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' }}>
        <Kotak baris antara gap={12} alas={menit >= 20 ? 'peach' : menit >= 10 ? 'krem' : 'mint'} px={18} py={14}>
          <Kotak isi><T s={16}>{[namaMeja(k) === k.nomor ? 'Nomor' : k.nomor, k.rincian[AREA_MEJA]].filter(Boolean).join(', ')}</T><T x s={28}>{namaMeja(k)}</T></Kotak><B s={18} angka>{lama(menit * 60000)}</B>
        </Kotak>
        <View style={{ backgroundColor: W.putih, padding: 10, paddingBottom: 14, gap: 2 }}>
          {isi.map((b, i) => {
            const sudah = beres.has(String(i));
            return (
              <Tekan key={i} skala={0.98} label={`${b.jumlah} ${b.nama}${sudah ? ', udah jadi' : ''}`} keadaan={{ selected: sudah }} mati={!kerja.bisaGerak || !mulai} onTekan={() => tandai(i)} style={{ minHeight: 56, borderRadius: 16, padding: 8, flexDirection: 'row', alignItems: 'flex-start', gap: 12, opacity: sudah ? 0.5 : 1 }}>
                <Kotak tengah alas={sudah ? 'hijau' : 'abu'} r={12} style={{ minWidth: 38, height: 38, paddingHorizontal: 6 }}>{sudah ? <CheckIcon size={20} color={W.putih} strokeWidth={3} /> : <T x s={18}>{b.jumlah ? angkaBiasa(b.jumlah) : '1'}</T>}</Kotak>
                <Kotak isi gap={6} style={{ paddingTop: 5 }}><B s={18} style={sudah && { textDecorationLine: 'line-through' }}>{b.nama}</B>{!!b.catatan && <Kotak alas="krem" r={9} px={10} py={3} style={{ alignSelf: 'flex-start' }}><B s={16}>{b.catatan}</B></Kotak>}</Kotak>
              </Tekan>
            );
          })}
          {kerja.bisaGerak && <Tombol u="besar" gaya={mulai && sisa ? 'kedua' : 'utama'} mati={kerja.sibuk === k.id} teks={!mulai ? 'Mulai bikin' : sisa ? `Siap semua, sisa ${sisa}` : diambil(k) ? 'Udah siap' : 'Siap diantar'} onTekan={() => (mulai ? kerja.majukan(k, 'Siap disajikan', `${namaMeja(k)} udah siap`) : kerja.majukan(k, 'Siapkan'))} style={{ marginTop: 8 }} />}
        </View>
      </View>
      <Gerigi l={l} />
    </Naik>
  );
}
