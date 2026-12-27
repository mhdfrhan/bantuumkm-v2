import { useState } from 'react';
import { View } from 'react-native';
import { jadwalBaca, JEDA_PELANGGAN, kapanLokal, LANGKAH_ATUR, PILIHAN_WAKTU, sesiKini, sesiTelat } from '@bantu/data/atur-usaha';
import type { Bantuan, LangkahSesi, SesiAtur } from '@bantu/data/tipe';
import { contoh, layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { Formulir, Isian, IsianPilih } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { TombolYakin } from './alat';
import { useRuang } from './ruang';

const STATUS: Record<SesiAtur['status'], [string, 'aman' | 'tunggu' | 'biasa']> = { pilih: ['Pilih jadwal', 'tunggu'], nunggu: ['Nunggu tim kami', 'biasa'], tawaran: ['Nunggu kamu', 'tunggu'], terjadwal: ['Udah dijadwalin', 'aman'], jalan: ['Lagi jalan', 'aman'], periksa: ['Nunggu kamu', 'tunggu'], selesai: ['Selesai', 'aman'], batal: ['Dibatalin', 'biasa'] };

/** Sesi Bantuan atur usaha di dalam obrolannya. */
export function SesiAturUsaha({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const semua = t.sesi ?? [], kini = sesiKini(semua);
  if (!semua.length) return null;
  return <>
    {semua.filter((s) => s !== kini && (s.status === 'selesai' || s.status === 'batal')).map((s) => <Kotak key={s.id} alas="abu" r={28} p={20} gap={12}><Kepala s={s} banyak={semua.length} />{s.beres.length > 0 && <Hasil s={s} />}</Kotak>)}
    {kini && <Jalan key={`${kini.id}|${kini.versi}`} t={t} s={kini} banyak={semua.length} onUbah={onUbah} />}
  </>;
}
const Kepala = ({ s, banyak }: { s: SesiAtur; banyak: number }) => <Kotak baris antara lipat gap={10}><Judul s={21}>{banyak > 1 ? `Sesi ${s.urut} dari ${banyak}` : 'Sesi 60 menit'}</Judul><Lencana nada={STATUS[s.status][1]} teks={STATUS[s.status][0]} /></Kotak>;
const Hasil = ({ s }: { s: SesiAtur }) => <View style={{ gap: 8 }}>{LANGKAH_ATUR.map((l) => { const ya = s.beres.includes(l.kunci); return <T key={l.kunci} w={ya ? 'teks' : 'sekunder'}>{ya ? 'Beres: ' : 'Belum: '}{l.nama}</T>; })}{!!s.catatan && <T>Catatan tim: {s.catatan}</T>}</View>;

function Jalan({ t, s, banyak, onUbah }: { t: Bantuan; s: SesiAtur; banyak: number; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [lain, aturLain] = useState(false);
  const [belum, aturBelum] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [kini] = useState(() => Date.now());
  const langkah = (isi: Omit<LangkahSesi, 'versi'>) => layanan.langkahSesi(bisnis.id, t.id, s.id, { ...isi, versi: s.versi });
  const tekan = async (isi: Omit<LangkahSesi, 'versi'>, kabar: string) => { aturSibuk(true); const h = await langkah(isi); aturSibuk(false); if (h.ok) { kabari(kabar); onUbah(); } else { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); if (h.galat.kode === 'berubah') onUbah(); } };
  const telat = sesiTelat(s, kini);
  return <>
    <Kotak alas="biru" r={28} p={20} gap={16}>
      <Kepala s={s} banyak={banyak} />
      {(s.status === 'pilih' || (s.status === 'tawaran' && lain)) && <Usul kirim={(waktu) => langkah({ apa: 'usul', waktu })} onBeres={() => { kabari('Jadwalnya udah dikirim'); onUbah(); }} />}
      {s.status === 'nunggu' && <><T>Tim kami pilih salah satu, terus ngabarin di sini.</T>{s.pilihan.map((w) => <Kotak key={w} alas="putih" r={18} px={18} py={12}><B>{kapanLokal(w)}</B></Kotak>)}</>}
      {s.status === 'tawaran' && !lain && <><T>{s.tim} bisanya di waktu ini. Tekan yang cocok.</T>{s.pilihan.map((w) => <Tombol key={w} gaya="putih" teks={kapanLokal(w)} mati={sibuk} onTekan={() => void tekan({ apa: 'pilih', waktu: [w] }, 'Udah dijadwalin')} />)}<Tombol gaya="kedua" teks="Nggak ada yang cocok" onTekan={() => aturLain(true)} /></>}
      {s.status === 'terjadwal' && <>
        <View><Judul s={23}>{kapanLokal(s.mulai!)}</Judul><T>Bareng {s.tim}, dihubungi lewat WA.</T></View>
        {s.minta_balik ? <Kotak alas="putih" r={18} p={16}><T>Permintaan uang balikmu lagi diurus tim. Kalau berubah pikiran, pilih jadwal lagi aja.</T></Kotak> : !telat && <T>Siapin daftar barang sama harganya. Tim kami ikut buka data usahamu, dan semuanya kecatat di Aktivitas.</T>}
        {telat ? <><T>Timnya belum mulai? Maaf, ya. Kamu boleh pilih jadwal lagi{s.dibayar ? ' atau minta uangnya balik' : ''}.</T><Tombol teks="Pilih jadwal lagi" mati={sibuk} onTekan={() => void tekan({ apa: 'jadwal_lagi' }, 'Pilih jadwal barunya, ya')} />{s.dibayar && !s.minta_balik && <TombolYakin teks="Minta uang balik" yakin="Yakin? Tekan lagi" onYakin={() => tekan({ apa: 'minta_balik' }, 'Permintaannya udah dikirim')} />}</>
          : +new Date(s.mulai!) > kini && (s.ganti > 0 ? <TombolYakin teks="Ganti jadwal" yakin="Gratisnya cuma sekali. Tekan lagi buat ganti" onYakin={() => tekan({ apa: 'ganti' }, 'Pilih jadwal barunya, ya')} /> : <T>Mau ganti lagi? Tulis di obrolan, nanti tim kami yang bukain.</T>)}
      </>}
      {s.status === 'jalan' && <><T>{s.tim} lagi bantu kamu.</T>{s.beres.length > 0 && <Hasil s={s} />}</>}
      {s.status === 'periksa' && <><Hasil s={s} />
        {belum ? <Formulir tombol="Kirim" kirim={(d) => langkah({ apa: 'belum', catatan: d('catatan') })} onBeres={() => { kabari('Udah kami catat'); onUbah(); }}>{(salah) => <Isian panjang label="Apa yang belum beres?" name="catatan" maks={500} bantu={s.lanjut ? undefined : 'Sesi lanjutannya gratis.'} salah={salah.catatan} />}</Formulir>
          : <Kotak baris lipat gap={8}><Tombol teks="Udah beres" mati={sibuk} onTekan={() => void tekan({ apa: 'beres' }, 'Sip, sesinya selesai')} /><Tombol gaya="putih" teks="Belum" mati={sibuk} onTekan={() => aturBelum(true)} /></Kotak>}
      </>}
    </Kotak>
    {!!contoh && (s.status === 'nunggu' || s.status === 'terjadwal') && <Kotak alas="krem" r={24} p={18} gap={12}><T>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</T><Tombol gaya="putih" teks={s.status === 'nunggu' ? 'Anggap udah diambil' : 'Anggap sesinya selesai'} onTekan={() => { contoh?.majukanSesi(bisnis.id, t.id); onUbah(); }} /></Kotak>}
  </>;
}
function Usul({ kirim, onBeres }: { kirim: (w: string[]) => ReturnType<typeof layanan.langkahSesi>; onBeres: () => void }) {
  const [jadwal] = useState(() => jadwalBaca(Date.now(), JEDA_PELANGGAN));
  const [waktu, aturWaktu] = useState<string[]>(() => Array<string>(PILIHAN_WAKTU).fill(''));
  const ganti = (n: number, w: string) => aturWaktu(waktu.map((x, i) => (i === n ? w : x)));
  return <Formulir tombol="Kirim jadwal" kirim={() => kirim(waktu.filter(Boolean))} onBeres={onBeres}>{(salah) => <>
    <T>Pilih tiga waktu yang kamu bisa. Tim kami ambil salah satunya.</T>
    {waktu.map((w, n) => { const hari = jadwal.find((x) => x.jam.some((j) => j.nilai === w)); return <View key={n} style={{ gap: 10 }}>
      <IsianPilih label={`Pilihan ${n + 1}`} opsi={[{ nilai: '', teks: 'Pilih hari' }, ...jadwal]} nilai={hari?.nilai ?? ''} onUbah={(h) => ganti(n, jadwal.find((x) => x.nilai === h)?.jam[0]?.nilai ?? '')} />
      {hari && <IsianPilih label={`Jam pilihan ${n + 1}`} opsi={hari.jam} nilai={w} onUbah={(j) => ganti(n, j)} />}
    </View>; })}
    <Galat>{salah.waktu}</Galat>
  </>}</Formulir>;
}
