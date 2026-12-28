import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { BanknoteIcon, CheckIcon, ChevronRightIcon } from 'lucide-react-native';
import { alurCabang, alurPapan, alurSub, cariAlur, diPapan, type Alur } from '@bantu/data/alur';
import { katalogTambahan, masihJalan, rp, satuanHarga } from '@bantu/data/tambahan';
import type { Kerjaan } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, T, Tekan, Tombol } from '@/ui/dasar';
import { Kartu } from '@/ui/daftar';
import { Lompat, Naik } from '@/ui/gerak';
import { Formulir } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping, Pilihan, Saklar } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import { Catatan } from './alat';
import { useAmbil, useRuang } from './ruang';

/** Urutan satu cara. Yang hijau dan bertanda uang waktunya terima bayaran, jadi beda tiap cara langsung kelihatan. */
export const Urutan = ({ alur }: { alur: Alur }) => (
  <Kotak baris lipat gap={5} accessibilityLabel={alur.urutan.map((x) => x.replace('*', '')).join(', lalu ')}>
    {alur.urutan.map((x, n) => {
      const bayar = x.startsWith('*');
      return <Kotak key={n} baris gap={5}>{n > 0 && <ChevronRightIcon size={15} color={W.sekunder} />}<Kotak baris gap={6} alas={bayar ? 'terang' : 'putih'} r={12} px={11} py={6}>{bayar && <BanknoteIcon size={16} color={W.teks} />}<T s={16} b={bayar}>{bayar ? x.slice(1) : x}</T></Kotak></Kotak>;
    })}
  </Kotak>
);

/** Cara buat satu catatan baru di papan ini. Mulanya cara utama cabangnya. */
export function useCara(modul: string, awal?: string) {
  const { bisnis, cabang } = useRuang();
  const [pilih, aturCara] = useState(awal);
  const opsi = alurPapan(bisnis, cabang, modul).filter((a) => diPapan(a) && !a.kelas && !a.langsung);
  return { opsi, cara: opsi.find((a) => a.kunci === pilih) ?? opsi[0], aturCara };
}
/** Tombol pilihan caranya. Nggak muncul kalau caranya cuma satu. `sebaris` buat di atas kasir, supaya tempatnya nggak kemakan. */
export function CaraIni({ opsi, cara, aturCara, sebaris }: { opsi: readonly Alur[]; cara: Alur | undefined; aturCara: (k: string) => void; sebaris?: boolean }) {
  const { isi, tepi } = useLayar();
  if (opsi.length < 2 || !cara) return null;
  if (sebaris) return <Keping label="Caranya gimana?" tepi={tepi} nyala="hijau" opsi={opsi.map((a) => ({ nilai: a.kunci, teks: a.singkat }))} nilai={cara.kunci} onUbah={aturCara} />;
  return <Pilihan label="Caranya gimana?" kolom={opsi.length > 2 && isi >= 600 ? 3 : opsi.length === 3 ? 1 : 2} opsi={opsi.map((a) => ({ nilai: a.kunci, teks: a.singkat }))} nilai={cara.kunci} onUbah={aturCara} />;
}
/** Nama caranya, cuma ditulis kalau cabang ini pakai lebih dari satu. */
export function Cara({ k }: { k: Kerjaan }) {
  const { bisnis, cabang } = useRuang();
  const a = cariAlur(k.alur);
  const lain = alurCabang(bisnis, cabang).filter((x) => x.papan === k.modul);
  return a && (lain.length > 1 || !lain.includes(a)) ? <B s={16}>{a.singkat}{k.rincian.kirim && a.ambil ? ', diantar' : a.ambil ? ', diambil' : ''}</B> : null;
}

/** Satu cara utama, lalu cara lain yang kadang dipakai. Urutan pertama di `nilai` selalu yang utama. */
export function PilihAlur({ sub, nilai, punya, onUbah }: { sub: string; nilai: string[]; /** Fitur tambahan yang masih jalan. Kosong waktu daftar, jadi cara yang butuh fitur nggak ditawarin. */ punya?: readonly string[]; onUbah: (n: string[]) => void }) {
  const router = useRouter();
  const cocok = alurSub(sub);
  const semua = cocok.filter((a) => !a.tambahan || punya?.includes(a.tambahan) || nilai.includes(a.kunci));
  const kunci = punya ? cocok.filter((a) => !semua.includes(a)) : [];
  const utama = nilai[0] ?? semua[0]?.kunci;
  const lain = semua.filter((a) => a.kunci !== utama);
  return (
    <View style={{ gap: 26 }}>
      <View style={{ gap: 11 }} accessibilityRole="radiogroup" accessibilityLabel="Yang paling sering">
        <Judul s={20}>Yang paling sering</Judul>
        {semua.map((a, n) => {
          const ya = a.kunci === utama;
          return (
            <Naik key={a.kunci} n={n}><Tekan skala={0.985} peran="radio" keadaan={{ checked: ya }} onTekan={() => onUbah([a.kunci, ...nilai.filter((x) => x !== a.kunci && x !== utama)])} style={{ borderRadius: 26, padding: 16, gap: 13, borderWidth: 3, borderColor: ya ? W.hijau : W.abu, backgroundColor: ya ? W.mint : W.abu }}>
              <Kotak baris antara gap={12} style={{ alignItems: 'flex-start' }}><Kotak isi><T x s={20}>{a.nama}</T><T s={16}>{a.bayar}{n === 0 && ', paling umum'}</T></Kotak><Kotak tengah alas={ya ? 'hijau' : 'putih'} r={15} style={{ width: 30, height: 30 }}>{ya && <Lompat><CheckIcon size={18} color={W.putih} strokeWidth={3} /></Lompat>}</Kotak></Kotak>
              <Urutan alur={a} />
            </Tekan></Naik>
          );
        })}
      </View>
      {lain.length > 0 && <View style={{ gap: 9 }}><Judul s={20}>Kadang juga begini?</Judul><T w="sekunder" style={{ paddingBottom: 4 }}>Nyalain kalau kamu pakai lebih dari satu cara. Nanti tinggal dipilih waktu nyatet.</T>
        {lain.map((a) => <Saklar key={a.kunci} judul={a.nama} ket={a.bayar} nyala={nilai.includes(a.kunci)} onUbah={(v) => onUbah([utama!, ...lain.filter((x) => (x.kunci === a.kunci ? v : nilai.includes(x.kunci))).map((x) => x.kunci)])} />)}
      </View>}
      {kunci.length > 0 && <View style={{ gap: 11 }}><Judul s={20}>Butuh fitur tambahan</Judul>
        {kunci.map((a) => { const t = katalogTambahan().find((x) => x.kunci === a.tambahan); return <Kotak key={a.kunci} alas="krem" r={26} p={18} gap={13}><View><T x s={19}>{a.nama}</T><T s={16}>{a.bayar}{t && `. ${rp(t.harga)} ${satuanHarga(t)}`}</T></View><Urutan alur={a} /><Tombol gaya="putih" teks="Lihat fiturnya" luar={{ alignSelf: 'flex-start' }} onTekan={() => router.replace('/tambahan' as never)} /></Kotak>; })}
      </View>}
    </View>
  );
}

/** Cara usahanya jalan. Bawaannya satu buat semua cabang, dan cabang tertentu boleh beda. */
export function AturAlur() {
  const { bisnis, muatUlang } = useRuang();
  /** 'semua' berarti bawaan semua cabang. */
  const [buka, aturBuka] = useState<string | null>(null);
  const [pilih, aturPilih] = useState<string[]>([]);
  const tambahan = useAmbil('tambahan', () => layanan.tambahanUsaha(bisnis.id));
  const semua = alurSub(bisnis.subkategori);
  if (!semua.length) return null;
  const bawaan = alurCabang({ ...bisnis, alur_cabang: undefined }, '');
  const beda = bisnis.cabang.filter((c) => bisnis.alur_cabang?.[c.id]);
  const cabang = bisnis.cabang.find((c) => c.id === buka);
  const mulai = (tempat: string) => { aturPilih((tempat === 'semua' ? bawaan : alurCabang(bisnis, tempat)).map((a) => a.kunci)); aturBuka(tempat); };
  const beres = async (pesan: string) => { aturBuka(null); await muatUlang(); kabari(pesan); };
  return (
    <Kartu n={2} judul="Cara usahamu jalan">
      <T w="sekunder">Urutan kerja dan waktu bayarnya di semua layar ngikutin ini.</T>
      {bawaan.length ? bawaan.map((a, n) => <Kotak key={a.kunci} alas="abu" r={22} p={15} gap={12}><View><B s={18}>{a.nama}</B><T s={16} w="sekunder">{n ? 'Kadang dipakai' : 'Yang utama'}. {a.bayar}.</T></View><Urutan alur={a} /></Kotak>) : <Catatan>Belum dipilih, jadi masih pakai urutan umum.</Catatan>}
      {semua.length > 1 && <Tombol gaya="kedua" teks={bawaan.length ? 'Ganti caranya' : 'Pilih caranya'} luar={{ alignSelf: 'flex-start' }} onTekan={() => mulai('semua')} />}
      {bisnis.cabang.length > 1 && semua.length > 1 && bawaan.length > 0 && <View style={{ gap: 12, paddingTop: 6 }}><B s={18}>Tiap cabang</B>
        {bisnis.cabang.map((c) => <Kotak key={c.id} baris antara gap={12}><Kotak isi><B>{c.nama}</B><T s={16} w="sekunder">{beda.includes(c) ? alurCabang(bisnis, c.id).map((a) => a.nama).join(' + ') : 'Ikut bawaan'}</T></Kotak><Tombol u="kecil" gaya="kedua" teks="Bedain" label={`Atur cara ${c.nama}`} onTekan={() => mulai(c.id)} /></Kotak>)}
      </View>}
      <Panel buka={!!buka} onBuka={() => aturBuka(null)} judul={cabang ? `Cara di ${cabang.nama}` : 'Cara usahamu jalan'} ket="Yang lagi jalan tetap beres pakai cara lamanya. Yang baru ngikutin pilihan ini.">
        {!!buka && <>
          <Formulir tombol="Pakai cara ini" kirim={() => layanan.aturAlur(bisnis.id, cabang?.id ?? null, pilih)} onBeres={() => void beres('Caranya udah diganti')}>
            {(salah) => <><PilihAlur sub={bisnis.subkategori!} punya={(tambahan.data?.punya ?? []).filter((p) => masihJalan(p)).map((p) => p.kunci)} nilai={pilih} onUbah={aturPilih} /><Galat>{salah.alur}</Galat></>}
          </Formulir>
          {cabang && beda.includes(cabang) && <Formulir tombol="Balik ikut bawaan" kirim={() => layanan.aturAlur(bisnis.id, cabang.id, null)} onBeres={() => void beres(`${cabang.nama} ikut bawaan lagi`)}>{() => null}</Formulir>}
        </>}
      </Panel>
    </Kartu>
  );
}
