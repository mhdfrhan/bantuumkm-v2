import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { layanan } from '@/lib/layanan';
import { formatPanjang } from '@/lib/format';
import { useOrang } from '@/lib/orang';
import { matikanSidik, nyalakanSidik, useBisaSidik, useSidik } from '@/lib/sidik';
import { perluAjakEmail, tutupAjakanEmail } from '@bantu/data/ajakan-email';
import { PEMILIK } from '@bantu/data/peran';
import { KET_OPENCV, LISENSI_HURUF, LISENSI_OPENCV } from '@bantu/data/lisensi';
import { kodeDimatikan } from '@bantu/data/pulih';
import type { PesanWa } from '@bantu/data/tipe';
import { hp, KODE_CONTOH } from '@/lib/sumber';
import { KirimWa } from './kirim-wa';
import { B, Judul, Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { TombolYakin } from './alat';
import { BikinPinHp } from './kunci-layar';
import { keluarAkun, useAmbil, useRuang } from './ruang';
import { TutupAkun } from './tutup-akun';

/** Yang baru daftar nggak ditanya kata sandi lagi. Kolomnya muncul kalau servernya minta. */
function CekEmail({ awal, dicek, onBeres }: { awal: string; dicek: boolean; onBeres: () => void }) {
  const [dikirim, aturDikirim] = useState<string | null>(null);
  const [sandi, aturSandi] = useState(dicek);
  if (dikirim === null) return (
    <Formulir<string> tombol="Kirim kodenya" kirim={async (d) => { const h = await layanan.mintaKodeEmail(d('email'), d('kata_sandi')); if (h.ok) return { ok: true, data: d('email') }; if (h.galat.isian.kata_sandi && !sandi) { aturSandi(true); /* Kolomnya baru muncul, tunggu dulu biar bisa langsung diketik. */ await new Promise((r) => setTimeout(r, 60)); } return h; }} onBeres={aturDikirim}>
      {(salah) => <><Isian label="Email" name="email" jenis="email" isiOtomatis="email" awal={awal} contoh="nama@email.com" salah={salah.email} />{sandi && <IsianSandi label="Kata sandimu" name="kata_sandi" bantu="Biar pasti ini memang kamu." salah={salah.kata_sandi} />}</>}
    </Formulir>
  );
  return (
    <Formulir key="kode" tombol="Cek" kirim={(d) => layanan.cekEmail(d('kode'))} onBeres={onBeres}>
      {(salah) => <>
        <T>Kodenya kami kirim ke <B>{dikirim}</B>. Kalau belum ada, coba lihat folder Spam.{KODE_CONTOH ? ` Masih percobaan, jadi pakai kode ${KODE_CONTOH}.` : ''}</T>
        <Isian label="Kode dari email" name="kode" jenis="angka" isiOtomatis="one-time-code" maks={8} salah={salah.kode} />
        <Tautan teks="Ganti email" onTekan={() => aturDikirim(null)} />
      </>}
    </Formulir>
  );
}
/** Sekali aja. Tanpa ini nomornya bisa aja salah ketik waktu daftar, dan orang lain yang dapat kodenya. */
function CekNomor({ nomor, onBeres }: { nomor: string; onBeres: () => void }) {
  const [pesan, aturPesan] = useState<PesanWa | null>(null);
  if (!pesan) return <Formulir<PesanWa> key="minta" tombol="Lanjut" kirim={() => layanan.buktikanNomor()} onBeres={aturPesan}>{() => <T>Kirim satu pesan ke WA kami dari <B>{nomor}</B>, nanti kami balas kodenya. Cukup sekali ini aja.</T>}</Formulir>;
  return <Formulir key="kode" tombol="Cek" kirim={(d) => layanan.cekNomor(d('kode'))} onBeres={onBeres}>{(salah) => <><KirimWa pesan={pesan} dari={nomor} /><Isian label="Kode dari WA" name="kode" jenis="angka" isiOtomatis="one-time-code" maks={8} salah={salah.kode} /></>}</Formulir>;
}
function PanelEmail({ buka, tutup }: { buka: boolean; tutup: () => void }) {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  return <Panel buka={buka} onBuka={tutup} judul="Email buat lupa kata sandi">{buka && <CekEmail awal={pengguna.email ?? ''} dicek={!!pengguna.email && pengguna.email_dicek !== false} onBeres={async () => { tutup(); await muatUlang(); kabari('Emailnya udah dicek'); }} />}</Panel>;
}
/** Ajakan di Beranda, cuma buat pemilik. Ditutup sekali, nggak muncul lagi di HP ini. */
export function AjakEmail() {
  const { sesi: { pengguna }, peran } = useRuang();
  const [tutup, aturTutup] = useState(false);
  if (KODE_CONTOH || peran !== PEMILIK || tutup || !perluAjakEmail(pengguna)) return null;
  return <KartuEmail onTutup={() => { tutupAjakanEmail(pengguna.id); aturTutup(true); }} />;
}
function KartuEmail({ onTutup }: { onTutup: () => void }) {
  const { sesi: { pengguna } } = useRuang();
  const [buka, aturBuka] = useState(false);
  const cara = useAmbil('cara-pulih', layanan.caraPulih).data;
  /* Selama pengirimnya belum bisa, jangan ngajak. */
  if (!cara?.email) return null;
  return (
    <Kotak alas="krem" r={28} p={20} gap={16}>
      <View style={{ gap: 4 }}><Judul s={20}>{pengguna.email ? 'Emailmu belum dicek' : 'Jaga-jaga kalau lupa kata sandi'}</Judul><T>{pengguna.email ? <>Cukup sekali. Kodenya kami kirim ke <B>{pengguna.email}</B>.</> : 'Isi emailmu sekali aja. Nggak wajib, tapi bikin gampang masuk lagi.'}</T></View>
      <Kotak baris gap={8} style={{ maxWidth: 400 }}><View style={{ flex: 1 }}><Tombol gaya="putih" teks="Nanti aja" onTekan={() => { onTutup(); kabari('Oke. Bisa diisi kapan aja di Akunku'); }} /></View><View style={{ flex: 1 }}><Tombol teks={pengguna.email ? 'Cek email' : 'Isi email'} onTekan={() => aturBuka(true)} /></View></Kotak>
      <PanelEmail buka={buka} tutup={() => aturBuka(false)} />
    </Kotak>
  );
}
type Buka = 'email' | 'nomor' | 'pin' | 'sidik' | 'hp' | 'lisensi' | null;
/** Urusan akun milik orangnya sendiri, bukan usahanya. Karyawan juga butuh, jadi dipakai di Pengaturan dan di menu akun. */
export function Akunku({ tanpaKeluar }: { tanpaKeluar?: boolean }) {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  const router = useRouter();
  const aku = useOrang().find((x) => x.ini);
  const [buka, aturBuka] = useState<Buka>(null);
  const dari = useAmbil('hp-masuk', layanan.hpMasuk);
  const semua = dari.data ?? [];
  const cara = useAmbil('cara-pulih', layanan.caraPulih).data;
  const sidik = useSidik().some((x) => x.user === pengguna.id);
  const bisaSidik = useBisaSidik();
  const belumDicek = pengguna.email_dicek === false;
  const baris = (judul: string, ket: string, teks: string, mau: Buka) => <Kotak baris antara lipat gap={10}><View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170, minWidth: 170 }}><B>{judul}</B><T s={16} w="sekunder">{ket}</T></View><Tombol gaya="kedua" u="kecil" teks={teks} label={`${teks}, ${judul}`} onTekan={() => aturBuka(mau)} /></Kotak>;
  return (
    <View style={{ gap: 18 }}>
      {cara && !cara.email ? <View><B>{pengguna.email ?? 'Email belum diisi'}</B><T s={16} w="sekunder">{pengguna.email && !belumDicek ? 'Dipakai buat lupa kata sandi.' : kodeDimatikan() ? 'Belum bisa diisi dulu, kode lewat email dimatikan selama testing.' : 'Belum bisa diisi dulu, karena kami belum bisa ngirim kodenya.'}</T></View> : baris(pengguna.email ?? 'Email belum diisi', !pengguna.email ? 'Isi biar gampang kalau lupa kata sandi.' : belumDicek ? 'Belum dicek, jadi belum bisa dipakai.' : 'Dipakai buat lupa kata sandi.', !pengguna.email ? 'Isi' : belumDicek ? 'Cek' : 'Ganti', 'email')}
      {pengguna.nomor_dicek ? <View><B>WA {pengguna.nomor_wa}</B><T s={16} w="sekunder">Udah dicek, bisa dipakai buat lupa kata sandi.</T></View> : cara?.wa_berhenti && !cara.wa ? <View><B>WA {pengguna.nomor_wa}</B><T s={16} w="sekunder">Belum bisa dicek dulu, WA kami lagi berhenti. Masuk ke akunmu tetap seperti biasa.</T></View> : !!cara?.wa && baris(`WA ${pengguna.nomor_wa}`, 'Belum dicek, jadi belum bisa dipakai buat lupa kata sandi.', 'Cek', 'nomor')}
      {!!hp && baris('PIN di HP ini', aku?.pin ? 'Dipakai waktu gantian jaga.' : 'Belum dibuat.', aku?.pin ? 'Ganti' : 'Bikin', 'pin')}
      {(sidik || bisaSidik) && baris('Masuk pakai sidik jari', sidik ? 'Nyala di HP ini.' : 'Masuk tanpa ngetik kata sandi.', sidik ? 'Matiin' : 'Nyalain', 'sidik')}
      {semua.length > 0 && baris('HP yang masuk', `${semua.length} HP masuk ke akunmu.`, 'Lihat', 'hp')}
      {!tanpaKeluar && <Tombol gaya="kedua" teks="Keluar dari akun" luar={{ alignSelf: 'flex-start' }} onTekan={() => void keluarAkun(router)} />}
      <TutupAkun />
      <Tautan teks="Lisensi" onTekan={() => aturBuka('lisensi')} />
      <Panel buka={buka === 'lisensi'} onBuka={() => aturBuka(null)} judul="Lisensi" ket="Karya orang lain yang ikut kami pakai, dan aturan pakainya.">
        <View style={{ gap: 8 }}><B s={18}>OpenCV</B><T>{KET_OPENCV}</T>{LISENSI_OPENCV.map((x) => <T key={x} s={16} w="sekunder">{x}</T>)}</View>
        <View style={{ gap: 2 }}><B s={18}>Huruf</B><T>Plus Jakarta Sans dipakai dengan SIL Open Font License 1.1.</T><Tautan teks="Baca lisensinya" onTekan={() => void Linking.openURL(LISENSI_HURUF).catch(() => ingatkan('Browsernya nggak kebuka. Coba lagi, ya.'))} /></View>
      </Panel>
      <PanelEmail buka={buka === 'email'} tutup={() => aturBuka(null)} />
      <Panel buka={buka === 'nomor'} onBuka={() => aturBuka(null)} judul="Cek nomor WA-mu">{buka === 'nomor' && <CekNomor nomor={pengguna.nomor_wa} onBeres={async () => { aturBuka(null); await muatUlang(); kabari('Nomor WA-mu udah dicek'); }} />}</Panel>
      <Panel buka={buka === 'pin'} onBuka={() => aturBuka(null)} judul={aku?.pin ? 'Ganti PIN' : 'Bikin PIN'}>{buka === 'pin' && <BikinPinHp ganti={aku?.pin} onBeres={() => aturBuka(null)} />}</Panel>
      <Panel buka={buka === 'sidik'} onBuka={() => aturBuka(null)} judul="Masuk pakai sidik jari">{buka === 'sidik' && (sidik
        ? <><T>Habis dimatiin, masuknya pakai nomor WA dan kata sandi lagi.</T><TombolYakin teks="Matiin" yakin="Yakin? Tekan lagi" onYakin={async () => { const h = await matikanSidik(); if (h.ok) { aturBuka(null); kabari('Sidik jarinya udah dimatiin'); } else ingatkan(h.galat.pesan); }} /></>
        : <Formulir tombol="Nyalain" kirim={(d) => nyalakanSidik(d('kata_sandi'))} onBeres={() => { aturBuka(null); kabari('Sidik jarinya udah nyala'); }}>{(salah) => <><T>Cuma jalan di HP ini. Sidik jari atau wajahmu nggak pernah dikirim ke kami.</T><IsianSandi label="Kata sandimu" name="kata_sandi" bantu="Biar pasti yang nyalain ini memang kamu." salah={salah.kata_sandi} /></>}</Formulir>)}</Panel>
      <Panel buka={buka === 'hp'} onBuka={() => aturBuka(null)} judul="HP yang masuk ke akunmu" ket="HP yang dikeluarkan harus masuk lagi pakai kata sandi.">
        <View style={{ gap: 10 }}>{semua.map((x) => <Kotak key={x.id} alas="abu" r={24} p={16} gap={12}><Kotak baris antara gap={10}><View style={{ flex: 1 }}><B>{x.nama}</B><T s={16} w="sekunder">{x.jenis === 'ios' ? 'iPhone atau iPad' : 'Android'}, terakhir dipakai {formatPanjang(x.terakhir)}</T></View>{x.ini && <Lencana nada="aman" teks="HP ini" />}</Kotak>
          {!x.ini && <TombolYakin u="kecil" teks="Keluarkan" yakin="Yakin? Tekan lagi" onYakin={async () => { const h = await layanan.keluarkanHp(x.id); if (h.ok) { dari.ubah((d) => d.filter((y) => y.id !== x.id)); kabari('HP-nya udah dikeluarkan'); } else ingatkan(h.galat.pesan); }} />}</Kotak>)}</View>
      </Panel>
    </View>
  );
}
