import { useState } from 'react';
import { View } from 'react-native';
import { Share2Icon } from 'lucide-react-native';
import { jamDi, keadaan, lupaPulang, menitKerja, namaBulan, rekap, tanggalDi, tulisLama, tulisTanggal, type KeadaanAbsen } from '@bantu/data/absensi';
import { PEMILIK } from '@bantu/data/peran';
import type { Absen, IsiAbsensi, OrangAbsen } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { B, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { Catatan, Duduk } from '@/komponen/alat';
import { Inisial } from '@/komponen/foto-barang';
import { GeserWaktu } from '@/komponen/geser-waktu';
import { FotoAbsen } from '@/komponen/foto-absen';
import { FormIzin, KartuAbsen } from '@/komponen/kartu-absen';
import { BikinPin } from '@/komponen/layar-absen';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { bagikan } from '@/komponen/struk-nota';
import { TombolUnduh } from '@/komponen/tombol-unduh';
import { unduhCsv, unduhExcel } from '@/lib/unduh';
import { excelAbsensi } from '@bantu/data/laporan-detail';

type Nada = 'aman' | 'tunggu' | 'penting' | 'biasa';
const TANDA: Record<KeadaanAbsen, [string, Nada]> = { cek: ['Nunggu dicek', 'tunggu'], kerja: ['Lagi kerja', 'aman'], pulang: ['Udah pulang', 'biasa'], izin: ['Izin', 'tunggu'], sakit: ['Sakit', 'tunggu'], libur: ['Libur', 'biasa'], belum: ['Belum absen', 'penting'], lupa: ['Lupa pulang', 'penting'], kosong: ['Belum dipakai', 'biasa'] };
const TANDA_IZIN: Record<Absen['status'], [string, Nada]> = { menunggu: ['Nunggu', 'tunggu'], sah: ['Disetujui', 'aman'], ditolak: ['Ditolak', 'biasa'] };
const titik = (j: string) => j.replace(':', '.');
/** "8.5" atau "08.05" jadi "08:05". Yang nggak jelas dibiarin, nanti ditolak layanan. */
const keJam = (t: string) => { const m = /^(\d{1,2})[.:](\d{2})$/.exec(t.trim()); return m ? `${m[1]!.padStart(2, '0')}:${m[2]}` : t.trim(); };
const jamnya = (a: Absen, zona: string) => `${titik(jamDi(zona, a.masuk!))}${a.pulang ? ` sampai ${titik(jamDi(zona, a.pulang))}` : ''}`;

export default function Absensi() {
  const { bisnis, hak, sesi } = useRuang();
  const kini = tanggalDi(bisnis.cabang[0]!.zona_waktu);
  const [tanggal, aturTanggal] = useState(kini);
  const [tab, aturTab] = useState<'hari' | 'izin' | 'rekap'>('hari');
  const [bulan, aturBulan] = useState(kini.slice(0, 7));
  const [pilih, aturPilih] = useState<OrangAbsen | null>(null);
  const [izin, aturIzin] = useState(false);
  const dipakai = tab === 'hari' ? tanggal.slice(0, 7) : bulan;
  const dari = useAmbil(`absensi|${dipakai}`, () => layanan.absensi(bisnis.id, dipakai));
  const kelola = hak('absensi') === 'kelola';
  const zona = (o: OrangAbsen) => (bisnis.cabang.find((c) => c.nama === o.cabang) ?? bisnis.cabang[0]!).zona_waktu;
  if (hak('absensi') === 'sendiri') return <Punyaku />;
  return (
    <Halaman>
      {dari.data?.aku && <KartuAbsen onUbah={dari.ulang} />}
      <Ambil dari={dari}>{(d) => {
        const nunggu = d.isi.filter((a) => a.status === 'menunggu').length;
        return <>
          <Kotak baris lipat gap={10} style={{ justifyContent: 'space-between' }}>
            <Pilihan tanpaLabel label="Bagian" alas="putih" opsi={[{ nilai: 'hari', teks: 'Harian' }, { nilai: 'izin', teks: nunggu ? `Izin (${nunggu})` : 'Izin' }, { nilai: 'rekap', teks: 'Rekap' }] as const} nilai={tab} onUbah={aturTab} style={{ flexGrow: 1, minWidth: 280, maxWidth: 440 }} />
            {tab === 'hari' ? <GeserWaktu jenis="hari" nilai={tanggal} maks={d.hari_ini} onUbah={aturTanggal} />
              : <GeserWaktu jenis="bulan" nilai={bulan} maks={d.hari_ini.slice(0, 7)} onUbah={aturBulan} />}
          </Kotak>
          {!d.orang.length ? <Keadaan gambar="toko" judul="Belum ada karyawan">Tambah dulu di menu Karyawan, nanti absennya muncul di sini.</Keadaan>
            : tab === 'hari' ? <Harian d={d} tanggal={tanggal} zona={zona} onPilih={kelola ? aturPilih : undefined} />
              : tab === 'izin' ? <>{!!d.aku && <Tombol gaya="kedua" teks="Ajukan izinku" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturIzin(true)} />}<Izin d={d} kelola={kelola} onUbah={dari.ulang} /></> : <Rekap d={d} bulan={bulan} />}
          {sesi.penugasan[0]!.peran === PEMILIK && tab === 'rekap' && <Aturan d={d} onUbah={dari.ulang} />}
          <Panel buka={!!pilih} onBuka={() => aturPilih(null)} judul={pilih?.nama ?? ''} ket={tulisTanggal(tanggal)}>{pilih && <Betulin key={pilih.id} o={pilih} a={keadaan(pilih, d.isi, tanggal).a} pin={!!d.orang.find((o) => o.id === pilih.id)?.pin} onUbah={dari.ulang} tanggal={tanggal} zona={zona(pilih)} bisa={pilih.id !== d.aku} onBeres={() => { aturPilih(null); dari.ulang(); kabari('Jamnya udah dibetulin'); }} />}</Panel>
        </>;
      }}</Ambil>
      <Panel buka={izin} onBuka={aturIzin} judul="Ajukan izin" ket="Yang nyetujuin pemilik atau manajer lain.">{izin && <FormIzin onBeres={() => { aturIzin(false); dari.ulang(); kabari('Izinnya udah diajukan'); }} />}</Panel>
    </Halaman>
  );
}
function Harian({ d, tanggal, zona, onPilih }: { d: IsiAbsensi; tanggal: string; zona: (o: OrangAbsen) => string; onPilih?: (o: OrangAbsen) => void }) {
  const { isi: lebar } = useLayar();
  const isi = d.orang.map((o) => ({ o, ...keadaan(o, d.isi, tanggal) }));
  const hitung = (f: (x: (typeof isi)[number]) => boolean) => isi.filter(f).length;
  const angka = [['Masuk', hitung((x) => x.a?.jenis === 'hadir'), 'mint'], ['Telat', hitung((x) => (x.a?.telat ?? 0) > 0), 'krem'], ['Izin atau sakit', hitung((x) => x.k === 'izin' || x.k === 'sakit'), 'biru'], ['Belum absen', hitung((x) => x.k === 'belum'), 'peach']] as const;
  return <>
    <Petak kolom={lebar >= 720 ? 4 : 2} gap={10}>{angka.map(([t, n, w]) => <Kotak key={t} alas={w} r={24} px={18} py={14} style={{ flex: 1 }}><T x s={34}>{n}</T><T>{t}</T></Kotak>)}</Petak>
    <Daftar>{isi.map(({ o, k, a }, n) => <Baris key={o.id} n={Math.min(n, 12)} depan={<Inisial nama={o.nama} n={n} />} judul={o.nama} ket={a?.masuk ? `${jamnya(a, zona(o))}${a.telat ? `, telat ${tulisLama(a.telat)}` : ''}${a.tanpa_foto?.pulang ? ', pulangnya tanpa foto' : ''}` : a?.alasan || (o.jam ? `Jadwalnya ${titik(o.jam.mulai)} sampai ${titik(o.jam.selesai)}` : o.jabatan)} kanan={<Lencana nada={TANDA[k][1]} teks={TANDA[k][0]} />} onTekan={onPilih && (() => onPilih(o))} />)}</Daftar>
  </>;
}
function Betulin({ o, a, pin, onUbah, tanggal, zona, bisa, onBeres }: { o: OrangAbsen; a: Absen | null; pin: boolean; onUbah: () => void; tanggal: string; zona: string; bisa: boolean; onBeres: () => void }) {
  const { bisnis } = useRuang();
  return <>
    {!!a?.masuk && <Kotak alas="abu" r={22} px={18} py={13}><T x s={22}>{jamnya(a, zona)}</T><T>{a.pulang ? tulisLama(menitKerja(a)) : lupaPulang(a) ? 'Belum absen pulang' : 'Masih kerja'}</T></Kotak>}
    {a && <FotoAbsen a={a} />}
    {a?.status === 'menunggu' ? <Catatan>Absennya tanpa foto, jadi cek dulu di bagian Izin.</Catatan> : bisa ? <Formulir<Absen> tombol="Simpan jamnya" onBeres={onBeres} kirim={(f) => layanan.betulinAbsen(bisnis.id, { karyawan_id: o.id, tanggal, masuk: keJam(f('masuk')), pulang: keJam(f('pulang')), alasan: f('alasan') })}>{(salah) => <>
      <Duduk><Isian label="Masuk" name="masuk" maks={5} contoh="08.00" awal={titik(a?.masuk ? jamDi(zona, a.masuk) : o.jam?.mulai ?? '')} salah={salah.masuk} /><Isian label="Pulang" name="pulang" maks={5} contoh="Boleh kosong" awal={a?.pulang ? titik(jamDi(zona, a.pulang)) : ''} salah={salah.pulang} /></Duduk>
      <Isian label="Kenapa dibetulin?" name="alasan" maks={200} contoh="Misalnya: lupa absen" salah={salah.alasan ?? salah.tanggal} />
    </>}</Formulir> : <T>Absenmu sendiri cuma bisa dibetulin orang lain.</T>}
    {!!a?.ubahan.length && <View style={{ gap: 6 }}><B>Pernah dibetulin</B>{a.ubahan.map((u) => <T key={u.waktu} s={16} w="sekunder">{u.oleh}: {u.alasan}. {u.masuk ? `Tadinya ${titik(jamDi(zona, u.masuk))}${u.pulang ? ` sampai ${titik(jamDi(zona, u.pulang))}` : ''}.` : 'Tadinya kosong.'}</T>)}</View>}
    {bisa && pin && <View style={{ gap: 10 }}><T w="sekunder">{o.nama} lupa PIN? Hapus aja, nanti dia bikin yang baru waktu absen.</T><Tombol gaya="kedua" teks="Hapus PIN-nya" onTekan={async () => { const h = await layanan.hapusPinAbsen(bisnis.id, o.id); if (h.ok) { onUbah(); kabari('PIN-nya udah dihapus'); } else ingatkan(h.galat.pesan); }} /></View>}
  </>;
}
function Izin({ d, kelola, onUbah }: { d: IsiAbsensi; kelola: boolean; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const isi = d.isi.filter((a) => a.jenis !== 'hadir' || a.status !== 'sah').sort((a, b) => Number(b.status === 'menunggu') - Number(a.status === 'menunggu') || b.tanggal.localeCompare(a.tanggal));
  if (!isi.length) return <Keadaan gambar="label" judul="Nggak ada yang izin">Pengajuan izin dan sakit bulan ini muncul di sini.</Keadaan>;
  const putus = async (id: string, boleh: boolean) => { aturSibuk(true); const h = await layanan.putuskanIzin(bisnis.id, id, boleh); aturSibuk(false); if (h.ok) { onUbah(); kabari(boleh ? 'Udah disetujui' : 'Udah ditolak'); } else ingatkan(h.galat.pesan); };
  return <Daftar>{isi.map((a, n) => <Baris key={a.id} n={n} judul={d.orang.find((o) => o.id === a.karyawan_id)?.nama ?? ''} ket={a.jenis === 'hadir' ? `Absen tanpa foto ${tulisTanggal(a.tanggal)}. ${a.tanpa_foto?.masuk ?? a.tanpa_foto?.pulang ?? ''}` : `${a.jenis === 'izin' ? 'Izin' : 'Sakit'} ${tulisTanggal(a.tanggal)}. ${a.alasan}`} kanan={<Lencana nada={TANDA_IZIN[a.status][1]} teks={TANDA_IZIN[a.status][0]} />} bawah={kelola && a.status === 'menunggu' && a.karyawan_id !== d.aku && <Kotak baris gap={8}><Tombol u="kecil" mati={sibuk} teks="Setujui" onTekan={() => void putus(a.id, true)} /><Tombol u="kecil" gaya="kedua" mati={sibuk} teks="Tolak" onTekan={() => void putus(a.id, false)} /></Kotak>} />)}</Daftar>;
}
function Rekap({ d, bulan }: { d: IsiAbsensi; bulan: string }) {
  const { khusus, bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const isi = rekap(d, bulan);
  const teks = [`Absensi ${bisnis.nama}, ${namaBulan(bulan)}`, '', ...isi.map(({ orang: o, ...r }) => `${o.nama}: ${tulisLama(r.menit)}, masuk ${r.hadir}, telat ${r.telat}, izin ${r.izin}, bolong ${r.bolong}`)].join('\n');
  return <>
    <Petak kolom={lebar >= 720 ? 2 : 1} gap={12}>{isi.map(({ orang: o, ...r }, n) => <Kartu key={o.id} n={n} style={{ flex: 1 }} judul={o.nama} kanan={<T s={16} w="sekunder">{o.jabatan}</T>}>
      <View><T x s={28}>{tulisLama(r.menit)}</T><T s={16} w="sekunder">Total jam kerja</T></View>
      <Kotak baris gap={6}>{([['Masuk', r.hadir], ['Telat', r.telat], ['Izin', r.izin], ['Bolong', r.bolong]] as const).map(([t, x]) => <Kotak key={t} isi tengah alas="abu" r={18} py={9}><T x s={19}>{x}</T><T s={15}>{t}</T></Kotak>)}</Kotak>
      {r.perlu > 0 && <Catatan>{r.perlu} hari belum ada jam pulangnya, jadi belum kehitung.</Catatan>}
    </Kartu>)}</Petak>
    {khusus('unduh') && <Kotak baris lipat gap={8}><Tombol gaya="kedua" Ikon={Share2Icon} teks="Bagikan rekap" onTekan={() => void bagikan('Rekap absensi', teks)} />
      <TombolUnduh teks="Unduh rekap" onCsv={() => unduhCsv([['Nama', 'Jabatan', 'Cabang', 'Masuk', 'Telat', 'Izin atau sakit', 'Bolong', 'Menit kerja'], ...isi.map((r) => [r.orang.nama, r.orang.jabatan, r.orang.cabang, String(r.hadir), String(r.telat), String(r.izin), String(r.bolong), String(r.menit)])], `absensi-${bulan}.csv`)}
        onExcel={() => unduhExcel(excelAbsensi(bisnis.nama, namaBulan(bulan), isi.map((r) => ({ nama: r.orang.nama, jabatan: r.orang.jabatan, cabang: r.orang.cabang, hadir: r.hadir, telat: r.telat, izin: r.izin, bolong: r.bolong, menit: r.menit }))), `absensi-${bulan}.xlsx`)} /></Kotak>}
  </>;
}
/** Cuma pemilik yang bisa ngatur. Foto muka mati dari awal. */
function Aturan({ d, onUbah }: { d: IsiAbsensi; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [cara, aturCara] = useState<'pin' | 'foto'>(d.wajib_foto ? 'foto' : 'pin');
  return <Kartu judul="Aturan absen"><View style={{ maxWidth: 440, width: '100%' }}><Formulir<null> tombol="Simpan aturannya" kirim={(k) => layanan.aturAbsensi(bisnis.id, { toleransi: Number(k('toleransi') || 'x'), wajib_foto: cara === 'foto' })} onBeres={() => { onUbah(); kabari('Aturannya udah disimpan'); }}>{(salah) => <>
    <Pilihan label="Karyawan absen pakai apa?" opsi={[{ nilai: 'pin', teks: 'Cukup PIN' }, { nilai: 'foto', teks: 'PIN dan foto' }] as const} nilai={cara} onUbah={aturCara} />
    <Catatan>{cara === 'foto' ? `Mukanya harus kelihatan di tengah kamera dulu, baru bisa isi PIN. Fotonya disimpan ${d.lama_foto} hari.` : 'Karyawan bikin PIN sendiri waktu pertama absen. Nggak ada foto yang disimpan.'}</Catatan>
    <Isian label="Dihitung telat setelah berapa menit?" name="toleransi" jenis="angka" maks={3} awal={String(d.toleransi)} bantu="Yang nggak punya jam tetap nggak pernah dihitung telat." salah={salah.toleransi} />
  </>}</Formulir></View></Kartu>;
}
/** Layar karyawan: absen hari ini, ajukan izin, dan catatannya sendiri. */
function Punyaku() {
  const { bisnis } = useRuang();
  const [bulan, aturBulan] = useState(() => tanggalDi(bisnis.cabang[0]!.zona_waktu).slice(0, 7));
  const [izin, aturIzin] = useState(false);
  const [pilih, aturPilih] = useState<Absen | null>(null);
  const [pin, aturPin] = useState(false);
  const dari = useAmbil(`absensi|${bulan}`, () => layanan.absensi(bisnis.id, bulan));
  return (
    <Halaman>
      <KartuAbsen onUbah={dari.ulang} />
      <Kotak baris lipat gap={10} style={{ justifyContent: 'space-between' }}><GeserWaktu jenis="bulan" nilai={bulan} maks={dari.data?.hari_ini.slice(0, 7) ?? bulan} onUbah={aturBulan} /><Kotak baris gap={8}>{!!dari.data?.orang[0]?.pin && <Tombol gaya="putih" teks="Ganti PIN" onTekan={() => aturPin(true)} />}<Tombol gaya="kedua" teks="Ajukan izin" onTekan={() => aturIzin(true)} /></Kotak></Kotak>
      <Ambil dari={dari}>{(d) => {
        const zona = (bisnis.cabang.find((c) => c.nama === d.orang[0]?.cabang) ?? bisnis.cabang[0]!).zona_waktu;
        const tanda = (a: Absen) => (a.jenis === 'hadir' && a.status !== 'sah' ? <Lencana nada={a.status === 'menunggu' ? 'tunggu' : 'penting'} teks={a.status === 'menunggu' ? 'Nunggu dicek' : 'Ditolak'} /> : a.jenis !== 'hadir' ? <Lencana nada={TANDA_IZIN[a.status][1]} teks={`${a.jenis === 'izin' ? 'Izin' : 'Sakit'}, ${TANDA_IZIN[a.status][0].toLowerCase()}`} /> : lupaPulang(a) ? <Lencana nada="penting" teks="Lupa pulang" /> : a.telat ? <Lencana nada="tunggu" teks={`Telat ${tulisLama(a.telat)}`} /> : a.pulang ? <B>{tulisLama(menitKerja(a))}</B> : <Lencana nada="aman" teks="Lagi kerja" />);
        return d.isi.length ? <Daftar>{[...d.isi].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map((a, n) => <Baris key={a.id} n={Math.min(n, 12)} judul={tulisTanggal(a.tanggal)} ket={a.masuk ? jamnya(a, zona) : a.alasan} kanan={tanda(a)} onTekan={a.foto?.masuk || a.foto?.pulang ? () => aturPilih(a) : undefined} />)}</Daftar> : <Keadaan gambar="label" judul="Belum ada catatan">Absenmu bulan ini muncul di sini.</Keadaan>;
      }}</Ambil>
      <Panel buka={!!pilih} onBuka={() => aturPilih(null)} judul={pilih ? tulisTanggal(pilih.tanggal) : ''}>{pilih && <FotoAbsen a={pilih} />}</Panel>
      <Panel buka={izin} onBuka={aturIzin} judul="Ajukan izin" ket="Nanti disetujui pemilik atau manajermu.">{izin && <FormIzin onBeres={() => { aturIzin(false); dari.ulang(); kabari('Izinnya udah diajukan'); }} />}</Panel>
      <Panel buka={pin} onBuka={aturPin} judul="Ganti PIN absen">{pin && <BikinPin ganti onBeres={() => { aturPin(false); dari.ulang(); }} />}</Panel>
    </Halaman>
  );
}
