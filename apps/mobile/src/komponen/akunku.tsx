import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { layanan } from '@/lib/layanan';
import { formatPanjang } from '@/lib/format';
import { useOrang } from '@/lib/orang';
import { matikanSidik, nyalakanSidik, useBisaSidik, useSidik } from '@/lib/sidik';
import { hp, KODE_CONTOH } from '@/lib/sumber';
import { B, Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { TombolYakin } from './alat';
import { BikinPinHp } from './kunci-layar';
import { keluarAkun, useAmbil, useRuang } from './ruang';
import { TutupAkun } from './tutup-akun';

function CekEmail({ awal, onBeres }: { awal: string; onBeres: () => void }) {
  const [dikirim, aturDikirim] = useState<string | null>(null);
  if (dikirim === null) return (
    <Formulir<string> tombol="Kirim kodenya" kirim={async (d) => { const h = await layanan.mintaKodeEmail(d('email'), d('kata_sandi')); return h.ok ? { ok: true, data: d('email') } : h; }} onBeres={aturDikirim}>
      {(salah) => <><Isian label="Email" name="email" jenis="email" isiOtomatis="email" awal={awal} contoh="nama@email.com" salah={salah.email} /><IsianSandi label="Kata sandimu" name="kata_sandi" bantu="Biar pasti yang ganti ini memang kamu." salah={salah.kata_sandi} /></>}
    </Formulir>
  );
  return (
    <Formulir key="kode" tombol="Cek" kirim={(d) => layanan.cekEmail(d('kode'))} onBeres={onBeres}>
      {(salah) => <>
        <T>Kodenya kami kirim ke <B>{dikirim}</B>.{KODE_CONTOH ? ` Masih percobaan, jadi pakai kode ${KODE_CONTOH}.` : ''}</T>
        <Isian label="Kode dari email" name="kode" jenis="angka" isiOtomatis="one-time-code" maks={8} salah={salah.kode} />
        <Tautan teks="Ganti email" onTekan={() => aturDikirim(null)} />
      </>}
    </Formulir>
  );
}
type Buka = 'email' | 'pin' | 'sidik' | 'hp' | null;
/** Urusan akun milik orangnya sendiri, bukan usahanya. Karyawan juga butuh, jadi dipakai di Pengaturan dan di menu akun. */
export function Akunku({ tanpaKeluar }: { tanpaKeluar?: boolean }) {
  const { sesi: { pengguna }, muatUlang } = useRuang();
  const router = useRouter();
  const aku = useOrang().find((x) => x.ini);
  const [buka, aturBuka] = useState<Buka>(null);
  const dari = useAmbil('hp-masuk', layanan.hpMasuk);
  const semua = dari.data ?? [];
  const sidik = useSidik().some((x) => x.user === pengguna.id);
  const bisaSidik = useBisaSidik();
  const belumDicek = pengguna.email_dicek === false;
  const baris = (judul: string, ket: string, teks: string, mau: Buka) => <Kotak baris antara lipat gap={10}><View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 170, minWidth: 0 }}><B>{judul}</B><T s={16} w="sekunder">{ket}</T></View><Tombol gaya="kedua" u="kecil" teks={teks} label={`${teks}, ${judul}`} onTekan={() => aturBuka(mau)} /></Kotak>;
  return (
    <View style={{ gap: 18 }}>
      {baris(pengguna.email ?? 'Email belum diisi', !pengguna.email ? 'Isi biar gampang kalau lupa kata sandi.' : belumDicek ? 'Belum dicek, jadi belum bisa dipakai.' : 'Dipakai buat lupa kata sandi.', !pengguna.email ? 'Isi' : belumDicek ? 'Cek' : 'Ganti', 'email')}
      {!!hp && baris('PIN di HP ini', aku?.pin ? 'Dipakai waktu gantian jaga.' : 'Belum dibuat.', aku?.pin ? 'Ganti' : 'Bikin', 'pin')}
      {(sidik || bisaSidik) && baris('Masuk pakai sidik jari', sidik ? 'Nyala di HP ini.' : 'Masuk tanpa ngetik kata sandi.', sidik ? 'Matiin' : 'Nyalain', 'sidik')}
      {semua.length > 0 && baris('HP yang masuk', `${semua.length} HP masuk ke akunmu.`, 'Lihat', 'hp')}
      {!tanpaKeluar && <Tombol gaya="kedua" teks="Keluar dari akun" luar={{ alignSelf: 'flex-start' }} onTekan={() => void keluarAkun(router)} />}
      <TutupAkun />
      <Panel buka={buka === 'email'} onBuka={() => aturBuka(null)} judul="Email buat lupa kata sandi">{buka === 'email' && <CekEmail awal={pengguna.email ?? ''} onBeres={async () => { aturBuka(null); await muatUlang(); kabari('Emailnya udah dicek'); }} />}</Panel>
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
