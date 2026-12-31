import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useGlobalSearchParams } from 'expo-router';
import { BellIcon, SlidersHorizontalIcon, TriangleAlertIcon } from 'lucide-react-native';
import { hariNotif, rincianNotif, notifMasalah } from '@bantu/data/notifikasi';
import type { Notifikasi } from '@bantu/data/tipe';
import { formatJam } from '@bantu/data/waktu';
import { contoh, layanan } from '@/lib/layanan';
import { izinNotif, type IzinNotif } from '@/lib/notif';
import { Halaman } from '@/komponen/kerangka';
import { AturNotif, aturBelum, aturJumlah, bisaDikirim, nyalain } from '@/komponen/notifikasi';
import { TombolYakin } from '@/komponen/alat';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { B, Judul, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { tanpaBeli } from '@/lib/paket';

/** Riwayat notifikasi yang lagi masuk. Isinya beda tiap peran, dan rinciannya dibuka di panel. */
export default function HalamanNotifikasi() {
  const { bisnis } = useRuang();
  const [saring, aturSaring] = useState<'semua' | 'belum'>('semua');
  const [lihat, aturLihat] = useState<Notifikasi | null>(null);
  const [izin, aturIzin] = useState<IzinNotif>('tidak_bisa');
  const [sisa, aturSisa] = useState<{ isi: Notifikasi[]; lanjut: string | null } | null>(null);
  const [nunggu, aturNunggu] = useState(false);
  const [pilih, aturPilih] = useState(false);
  const dari = useAmbil(`notifikasi|${saring}`, () => layanan.notifikasi(bisnis.id, { belum: saring === 'belum' }));
  const data = dari.data;
  useEffect(() => { let hidup = true; void bisaDikirim(bisnis.id).then(async (bisa) => { const i = bisa ? await izinNotif() : 'tidak_bisa'; if (hidup) aturIzin(i); }); return () => { hidup = false; }; }, [bisnis.id]);
  /* Halaman pertama diambil ulang, jadi sambungannya mulai dari awal lagi. */
  useEffect(() => { aturSisa(null); if (data) aturJumlah(data.belum); }, [data]);
  const ganti = (kena: (x: Notifikasi) => boolean) => (x: Notifikasi) => (kena(x) ? { ...x, dibaca: true } : x);
  const tandai = async (isi: { id?: string[]; sampai?: string }, kena: (x: Notifikasi) => boolean) => {
    const h = await layanan.bacaNotif(bisnis.id, isi);
    if (!h.ok) return ingatkan(h.galat.pesan);
    aturBelum(h.data);
    dari.ubah((d) => ({ ...d, belum: h.data.jumlah, isi: d.isi.map(ganti(kena)) }));
    aturSisa((s) => s && { ...s, isi: s.isi.map(ganti(kena)) });
  };
  /* Yang dihapus langsung hilang dari server, jadi nggak bisa dibalikin. */
  const hapus = async (isi: { id?: string[]; dibaca?: boolean }, kena: (x: Notifikasi) => boolean) => {
    const h = await layanan.hapusNotif(bisnis.id, isi);
    if (!h.ok) return ingatkan(h.galat.pesan);
    aturLihat(null); aturBelum(h.data);
    dari.ubah((d) => ({ ...d, belum: h.data.jumlah, isi: d.isi.filter((x) => !kena(x)) }));
    aturSisa((s) => s && { ...s, isi: s.isi.filter((x) => !kena(x)) });
    kabari('Udah dihapus');
  };
  /* Dibuka dari notifikasi yang ditekan, jadi isinya langsung kelihatan. */
  const minta = useGlobalSearchParams<{ buka?: string }>().buka, udah = useRef('');
  useEffect(() => { const n = data?.isi.find((y) => y.id === minta); if (!n || udah.current === n.id) return; udah.current = n.id; aturLihat(n); if (!n.dibaca) void tandai({ id: [n.id] }, (y) => y.id === n.id); });
  const lanjut = sisa ? sisa.lanjut : data?.lanjut ?? null;
  const lagi = async () => {
    if (!lanjut || nunggu) return;
    aturNunggu(true);
    const h = await layanan.notifikasi(bisnis.id, { belum: saring === 'belum', lanjut });
    aturNunggu(false);
    if (h.ok) aturSisa((s) => ({ isi: [...(s?.isi ?? []), ...h.data.isi], lanjut: h.data.lanjut })); else ingatkan(h.galat.pesan);
  };
  const belum = data?.belum ?? 0, x = lihat;
  return (
    <Halaman>
      {(izin === 'belum' || izin === 'diblokir') && <Kartu alas="krem" judul="Notifikasi di HP ini mati"><T>{izin === 'diblokir' ? 'HP-mu memblokirnya. Nyalain dari pengaturan HP.' : 'Nyalain biar langsung tahu tanpa harus buka halaman ini.'}</T><Tombol gaya="putih" teks={izin === 'diblokir' ? 'Buka pengaturan' : 'Nyalain'} luar={{ alignSelf: 'flex-start' }} onTekan={() => { if (izin === 'diblokir') void Linking.openSettings(); else void nyalain().then(aturIzin); }} /></Kartu>}
      {!!contoh && <T s={16} w="sekunder" style={{ paddingHorizontal: 12 }}>Selama percobaan, isi notifikasinya karangan.</T>}
      <Keping label="Saring" nyala="hijau" opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'belum', teks: belum ? `Belum dibaca (${belum})` : 'Belum dibaca' }] as const} nilai={saring} onUbah={aturSaring} />
      <Kotak baris lipat antara gap={4}><Tombol gaya="polos" Ikon={SlidersHorizontalIcon} teks="Atur" onTekan={() => aturPilih(true)} />{belum > 0 && <Tombol gaya="polos" teks="Udah dibaca" onTekan={() => { const atas = data?.isi[0]?.waktu; if (atas) void tandai({ sampai: atas }, (n) => n.waktu <= atas); }} />}</Kotak>
      <Ambil dari={dari}>{(d) => {
        const isi = [...d.isi, ...(sisa?.isi ?? [])];
        return <>
          {!isi.length && <Keadaan gambar="kopi" judul={saring === 'belum' ? 'Udah kebaca semua' : 'Belum ada notifikasi'}>Kabar baru bakal muncul di sini.</Keadaan>}
          {[...new Set(isi.map((n) => hariNotif(n.waktu)))].map((h) => <View key={h} style={{ gap: 9 }}><Judul s={18} style={{ paddingHorizontal: 12, paddingTop: 4 }}>{h}</Judul><Daftar>{isi.filter((n) => hariNotif(n.waktu) === h).map((n, i) => {
            const Ikon = notifMasalah(n) ? TriangleAlertIcon : BellIcon;
            return <Baris key={n.id} n={Math.min(i, 12)} depan={<Kotak alas={notifMasalah(n) ? 'peach' : 'terang'} tengah r={22} style={{ width: 44, height: 44 }}><Ikon size={20} color={W.teks} /></Kotak>} judul={n.judul} ket={tanpaBeli(n.ringkas)} kanan={<><T s={16} w="sekunder">{formatJam(n.waktu)}</T>{!n.dibaca && <Lencana nada="aman" teks="Baru" />}</>} onTekan={() => { aturLihat(n); if (!n.dibaca) void tandai({ id: [n.id] }, (y) => y.id === n.id); }} />;
          })}</Daftar></View>)}
          {isi.some((n) => n.dibaca) && <View style={{ alignSelf: 'center' }}><TombolYakin teks="Hapus semua yang udah dibaca" yakin="Yakin? Nggak bisa dibalikin" onYakin={() => hapus({ dibaca: true }, (n) => n.dibaca)} /></View>}
          {!!lanjut && <Tombol gaya="kedua" mati={nunggu} teks={nunggu ? 'Tunggu sebentar' : 'Lihat yang lebih lama'} luar={{ alignSelf: 'center' }} onTekan={() => void lagi()} />}
        </>;
      }}</Ambil>
      <Panel buka={pilih} onBuka={aturPilih} judul="Kabar yang mau kamu dapat">{pilih && <AturNotif onBeres={() => { aturPilih(false); dari.ulang(); }} />}</Panel>
      <Panel buka={!!x} onBuka={() => aturLihat(null)} judul={x?.judul ?? ''} ket={tanpaBeli(x?.ringkas) ?? undefined} kaki={x ? <View style={{ gap: 8 }}>{!!x.buka && <Tombol u="besar" teks={x.buka.teks} onTekan={() => { aturLihat(null); router.replace(`/${x.buka!.modul}` as never); }} />}<TombolYakin key={x.id} teks="Hapus notifikasi ini" yakin="Yakin? Nggak bisa dibalikin" onYakin={() => hapus({ id: [x.id] }, (y) => y.id === x.id)} /></View> : undefined}>
        {!!x && <View style={{ gap: 16 }}>{notifMasalah(x) && <Lencana nada="tunggu" teks="Perlu dicek" />}{rincianNotif(x).map((r) => <View key={r.nama}><T s={16} w="sekunder">{r.nama}</T><B>{r.isi}</B></View>)}</View>}
      </Panel>
    </Halaman>
  );
}
