import { useEffect, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon } from 'lucide-react-native';
import { alurSub, cariAlur, modulAlur } from '@bantu/data/alur';
import { aturan, catatanAturan } from '@bantu/data/aturan';
import { PENGATURAN } from '@bantu/data/pengaturan';
import { cariModul, cariPola, cariSub, modulAktif, peta } from '@bantu/data/peta';
import { isiSetelan } from '@bantu/data/setelan';
import { KODE_TESTING, kodeDimatikan } from '@bantu/data/pulih';
import type { IsianUsaha, Sesi } from '@bantu/data/tipe';
import { RuangAkun } from '@/komponen/akun';
import { PilihAlur } from '@/komponen/pilih-alur';
import { temaPola } from '@/komponen/tema';
import { layanan } from '@/lib/layanan';
import { pantauSetelan, segarkanSetelan } from '@/lib/setelan';
import { B, Judul, Kotak, Petak, T, Tautan, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Gambar } from '@/ui/gambar';
import { Batang, Lompat, Naik, Samping } from '@/ui/gerak';
import { Cari, Formulir, GalatUmum, Isian, IsianSandi } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Centang, Saklar } from '@/ui/pilihan';
import { W } from '@/ui/warna';

type Layar = 'pilih' | 'alur' | 'cek' | 'akun';
const TAHAP: Record<Layar, number> = { pilih: 1, alur: 2, cek: 2, akun: 3 };
const JUDUL: Record<Layar, [string, string]> = { pilih: ['Usahamu apa?', 'Menunya kami siapin sesuai pilihanmu.'], alur: ['Biasanya jalannya gimana?', 'Pilih yang paling mirip. Yang ada tanda uangnya itu waktunya terima bayaran.'], cek: ['Udah pas belum?', 'Isi nama usahanya, sisanya bisa diubah kapan aja.'], akun: ['Terakhir, akunmu', 'Nggak ada kode yang harus ditunggu.'] };
/** Cara yang butuh fitur tambahan baru bisa dipilih sesudah fiturnya aktif, di Pengaturan. */
const caraSub = (sub: string | null) => alurSub(sub).filter((a) => !a.tambahan).map((a) => a.kunci);
const SEMUA = peta.kategori.flatMap((k) => k.subkategori);

const ditutup = () => isiSetelan('daftar_buka') === 'tidak';

export default function Pendaftaran() {
  const router = useRouter();
  const tutup = useSyncExternalStore(pantauSetelan, ditutup, ditutup);
  useEffect(() => { void segarkanSetelan(); }, []);
  const [layar, aturLayar] = useState<Layar>('pilih');
  const [usaha, aturUsaha] = useState<IsianUsaha>({ nama_usaha: null, subkategori: null, modul_tambahan: [], kota: null, jumlah_cabang: 1, jumlah_karyawan: null });
  const [cari, aturCari] = useState('');
  const [kelompok, aturKelompok] = useState<string | null>(null);
  const [salahNama, aturSalahNama] = useState<string>();
  const [baca, aturBaca] = useState<'syarat' | 'privasi' | null>(null);
  const [setuju, aturSetuju] = useState(false);
  const [salahSetuju, aturSalahSetuju] = useState<string | null>(null);
  const ubah = (isi: Partial<IsianUsaha>) => aturUsaha((u) => ({ ...u, ...isi }));
  const sub = cariSub(usaha.subkategori);
  const kata = cari.trim().toLowerCase();
  const dipilih = peta.kategori.find((k) => k.kunci === kelompok);
  const tampil = kata ? SEMUA.filter((s) => [s.nama, ...s.kata_kunci].some((x) => x.toLowerCase().includes(kata))) : dipilih?.subkategori ?? [];
  const alur = (usaha.alur ?? []).flatMap((k) => cariAlur(k) ?? []);
  const dariAlur = modulAlur(alur);
  const bertanya = caraSub(usaha.subkategori).length > 1;
  /** Yang cuma punya satu cara nggak perlu ditanya. */
  const pilih = (s: (typeof SEMUA)[number]) => {
    const cara = caraSub(s.kunci);
    ubah({ subkategori: s.kunci, modul_tambahan: usaha.modul_tambahan.filter((m) => s.modul_opsional.includes(m)), alur: (s.kunci === usaha.subkategori && usaha.alur) || cara.slice(0, 1) });
    aturLayar(cara.length > 1 ? 'alur' : 'cek');
  };
  const atas = (
    <Kotak baris gap={16}><TombolIkon Ikon={ArrowLeftIcon} label="Kembali" bulat onTekan={() => (layar === 'pilih' ? (kelompok || cari ? (aturKelompok(null), aturCari('')) : router.replace('/masuk')) : aturLayar(layar === 'akun' ? 'cek' : layar === 'cek' && bertanya ? 'alur' : 'pilih'))} /><Kotak isi baris gap={8} accessibilityLabel={`Langkah ${TAHAP[layar]} dari 3`}>{[1, 2, 3].map((n) => <View key={n} style={{ flex: 1 }}><Batang bagian={TAHAP[layar] >= n ? 1 : 0} warna="terang" t={10} /></View>)}</Kotak></Kotak>
  );
  const aktif = sub ? modulAktif(sub, [...usaha.modul_tambahan, ...dariAlur]) : [];
  const cabang = usaha.jumlah_cabang ?? 1;
  if (tutup) return (
    <RuangAkun alas="krem" gambar={['toko', 'koin', 'label']} judul="Pendaftarannya lagi ditutup" ket="Udah punya akun? Masuk aja seperti biasa.">
      <Tombol u="besar" teks="Masuk" onTekan={() => router.replace('/masuk')} />
    </RuangAkun>
  );
  const naskah = baca && aturan(baca);
  const tautan = (yang: 'syarat' | 'privasi', teks: string) => <T b accessibilityRole="link" style={{ textDecorationLine: 'underline' }} onPress={() => aturBaca(yang)}>{teks}</T>;
  return (
    <RuangAkun key={layar} atas={atas} alas={layar === 'pilih' ? 'krem' : 'terang'} gambar={layar === 'pilih' ? ['label', 'baju', 'beras'] : ['toko', 'koin', 'beras']} judul={JUDUL[layar][0]} ket={JUDUL[layar][1]}>
      {layar === 'pilih' && (
        <View style={{ gap: 8 }}>
          <Cari nilai={cari} onUbah={aturCari} teks="Cari, misalnya: laundry" alas="abu" style={{ flexGrow: 0, flexBasis: 54, marginBottom: 6 }} />
          {!kata && !dipilih && <Petak kolom={2} gap={10}>{peta.kategori.map((k, n) => { const t = temaPola(k.subkategori[0]!.pola); return <Naik key={k.kunci} n={n} style={{ flex: 1 }}><Tekan skala={0.96} luar={{ flex: 1 }} onTekan={() => aturKelompok(k.kunci)} style={{ flex: 1, minHeight: 128, borderRadius: 24, padding: 14, gap: 8, justifyContent: 'space-between', backgroundColor: W[t.alas] }}><Gambar nama={t.gambar} u={54} /><B s={16}>{k.nama}</B></Tekan></Naik>; })}</Petak>}
          {!kata && dipilih && <Judul s={21} style={{ paddingHorizontal: 4, paddingVertical: 6 }}>{dipilih.nama}</Judul>}
          {tampil.map((s, n) => <Samping key={s.kunci} n={n}><Tekan skala={0.98} onTekan={() => pilih(s)} style={{ minHeight: 64, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11, backgroundColor: W.abu, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Kotak isi><B>{s.nama}</B><T s={16} w="sekunder">{s.kata_kunci.slice(0, 3).join(', ')}</T></Kotak><ChevronRightIcon size={20} color={W.teks} /></Tekan></Samping>)}
          {!!kata && !tampil.length && <T w="sekunder" style={{ paddingTop: 10 }}>Belum ketemu. Coba kata lain, atau pilih yang paling mirip.</T>}
        </View>
      )}
      {layar === 'alur' && sub && (
        <View style={{ gap: 22 }}>
          <Kotak alas="mint" r={22} p={16} baris antara gap={12}><B style={{ flex: 1 }}>{sub.nama}</B><Tombol u="kecil" gaya="putih" teks="Ganti" onTekan={() => aturLayar('pilih')} /></Kotak>
          <PilihAlur sub={sub.kunci} nilai={usaha.alur ?? []} onUbah={(n) => ubah({ alur: n })} />
          <View style={{ gap: 10 }}><Tombol u="besar" teks="Lanjut" onTekan={() => aturLayar('cek')} /><T s={16} w="sekunder" rata="center">Masih bisa diganti kapan aja di Pengaturan.</T></View>
        </View>
      )}
      {layar === 'cek' && sub && (
        <View style={{ gap: 22 }}>
          <Kotak alas="mint" r={22} p={16} baris antara gap={12}><Kotak isi><B>{sub.nama}</B>{sub.perhatian && <T s={16} style={{ paddingTop: 4 }}>{sub.perhatian}</T>}</Kotak><Tombol u="kecil" gaya="putih" teks="Ganti" onTekan={() => aturLayar('pilih')} /></Kotak>
          {bertanya && <Kotak alas="abu" r={22} p={16} baris antara gap={12}><Kotak isi><T s={16} w="sekunder">Cara jalannya</T>{alur.map((a) => <B key={a.kunci}>{a.nama}</B>)}</Kotak><Tombol u="kecil" gaya="putih" teks="Ganti" label="Ganti caranya" onTekan={() => aturLayar('alur')} /></Kotak>}
          <Isian label="Nama usaha" maks={80} nilai={usaha.nama_usaha ?? ''} onUbah={(t) => { ubah({ nama_usaha: t }); aturSalahNama(undefined); }} contoh="Misalnya: Toko Bu Sari" salah={salahNama} />
          <Isian label="Kota" opsional maks={60} nilai={usaha.kota ?? ''} onUbah={(t) => ubah({ kota: t || null })} contoh="Misalnya: Pekanbaru" />
          <Kotak baris antara gap={12}><B style={{ flex: 1 }}>Ada berapa cabang?</B><TombolIkon Ikon={MinusIcon} label="Kurangi" mati={cabang <= 1} bulat onTekan={() => ubah({ jumlah_cabang: cabang - 1 })} /><Lompat key={cabang}><T x s={24} rata="center" style={{ width: 42 }}>{cabang}</T></Lompat><TombolIkon Ikon={PlusIcon} label="Tambah" mati={cabang >= 50} bulat onTekan={() => ubah({ jumlah_cabang: cabang + 1 })} /></Kotak>
          <View style={{ gap: 8 }}>
            <Judul s={20} style={{ paddingBottom: 4 }}>Biasanya gimana?</Judul>
            {cariPola(sub.pola).tanya.filter((t) => sub.modul_opsional.includes(t.modul) && !dariAlur.includes(t.modul)).map(({ modul: k, teks }) => {
              const dariLain = !usaha.modul_tambahan.includes(k) && aktif.includes(k);
              return <Saklar key={k} judul={teks} ket={dariLain ? 'Ikut nyala karena dibutuhin menu lain.' : cariModul(k)!.nama} nyala={aktif.includes(k)} mati={dariLain} onUbah={(v) => ubah({ modul_tambahan: v ? [...usaha.modul_tambahan, k] : usaha.modul_tambahan.filter((x) => x !== k) })} />;
            })}
            <T s={16} w="sekunder" style={{ paddingTop: 4 }}>Belum yakin? Lewati aja. Bisa dinyalain nanti di menu Fitur.</T>
          </View>
          <Tombol u="besar" teks="Lanjut bikin akun" onTekan={() => (usaha.nama_usaha?.trim() ? aturLayar('akun') : aturSalahNama('Nama usahanya belum diisi.'))} />
        </View>
      )}
      {layar === 'akun' && (
        <Formulir<Sesi> tombol="Bikin akunku" onBeres={(s) => { kabari(`${s.bisnis[0]!.nama} udah siap`); router.replace('/ringkasan'); }} kirim={async (d) => {
          if (!setuju) { aturSalahSetuju('Centang dulu kalau kamu setuju.'); return { ok: false, galat: { kode: 'isian_salah', pesan: 'Syarat pemakaiannya belum kamu setujui.', isian: {}, request_id: '' } }; }
          return layanan.daftar({ usaha, pengajuan: null, nama: d('nama'), nomor_wa: d('nomor_wa'), email: d('email') || null, kata_sandi: d('kata_sandi'), setuju_syarat: true });
        }}>
          {(salah) => <>
            {kodeDimatikan() && <Kotak alas="krem" r={16} px={18} py={13}><T>{KODE_TESTING}</T></Kotak>}
            <Isian label="Nama kamu" name="nama" maks={80} isiOtomatis="name" salah={salah.nama} />
            <Isian label="Nomor WA" name="nomor_wa" jenis="tel" isiOtomatis="tel" contoh="0812 0000 0000" bantu="Dipakai buat masuk, jadi pastikan benar." salah={salah.nomor_wa} />
            <Isian label="Email" opsional name="email" jenis="email" isiOtomatis="email" bantu="Berguna kalau suatu hari kamu lupa kata sandi." salah={salah.email} />
            <IsianSandi label="Kata sandi" name="kata_sandi" baru bantu="Minimal 8 karakter. Gabungan beberapa kata lebih gampang diingat." salah={salah.kata_sandi} />
            <Centang alas="kosong" judul={<T>Aku setuju sama {tautan('syarat', 'syarat pemakaian')} dan {tautan('privasi', 'aturan privasi')}.</T>} nyala={setuju} onUbah={(ya) => { aturSetuju(ya); aturSalahSetuju(null); }} />
            <GalatUmum pesan={salahSetuju} />
            <T s={16} w="sekunder">Coba gratis {PENGATURAN.trialHari} hari. Nggak perlu bayar apa-apa dulu.</T>
          </>}
        </Formulir>
      )}
      <Panel buka={!!naskah} onBuka={(b) => { if (!b) aturBaca(null); }} judul={naskah?.judul ?? ''} ket={naskah?.ringkas}>
        {naskah?.bab.map(([a, b]) => <View key={a} style={{ gap: 2 }}><B s={18}>{a}</B><T>{b}</T></View>)}
        <T s={16} w="sekunder">{naskah && catatanAturan(naskah.versi)}</T>
      </Panel>
    </RuangAkun>
  );
}
