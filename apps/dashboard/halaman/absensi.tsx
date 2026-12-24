'use client';
import { useState } from 'react';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { jamDi, keadaan, lupaPulang, menitKerja, namaBulan, rekap, tanggalDi, tulisLama, tulisTanggal, type KeadaanAbsen } from '@bantu/data/absensi';
import { PEMILIK } from '@bantu/data/peran';
import type { Absen, Bisnis, IsiAbsensi, OrangAbsen } from '@bantu/data/tipe';
import { Formulir } from '@/komponen/alat';
import { FormIzin, KartuAbsen } from '@/komponen/kartu-absen';
import { GeserWaktu } from '@/komponen/geser-waktu';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { unduhTabel } from '@/komponen/unduh';

const ALAS = ['bg-mint', 'bg-krem', 'bg-peach', 'bg-biru'];
const TANDA: Record<KeadaanAbsen, [string, 'aman' | 'tunggu' | 'penting' | 'biasa']> = { kerja: ['Lagi kerja', 'aman'], pulang: ['Udah pulang', 'biasa'], izin: ['Izin', 'tunggu'], sakit: ['Sakit', 'tunggu'], libur: ['Libur', 'biasa'], belum: ['Belum absen', 'penting'], lupa: ['Lupa pulang', 'penting'], kosong: ['Belum dipakai', 'biasa'] };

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
  const zona = (o: OrangAbsen) => (bisnis.cabang.find((c) => c.nama === o.cabang) ?? bisnis.cabang[0]!).zona_waktu;
  const kelola = hak('absensi') === 'kelola';
  if (hak('absensi') === 'sendiri') return <Punyaku />;
  return (
    <div className="grid gap-5">
      {dari.data?.aku && <KartuAbsen onUbah={dari.ulang} />}
      <Ambil dari={dari}>{(d) => {
        const nunggu = d.isi.filter((a) => a.status === 'menunggu');
        return <>
          <div className="flex flex-wrap items-center gap-3">
            <Pilihan nama="bagian_absensi" label="Bagian" labelTersembunyi alas="putih" opsi={[{ nilai: 'hari', teks: 'Harian' }, { nilai: 'izin', teks: nunggu.length ? `Izin (${nunggu.length})` : 'Izin' }, { nilai: 'rekap', teks: 'Rekap' }]} nilai={tab} onUbah={aturTab} className="mr-auto grid-cols-3 max-sm:w-full" kelasOpsi="sm:px-7" />
            {tab === 'hari'
              ? <GeserWaktu jenis="hari" nilai={tanggal} maks={d.hari_ini} onUbah={aturTanggal} />
              : <GeserWaktu jenis="bulan" nilai={bulan} maks={d.hari_ini.slice(0, 7)} onUbah={aturBulan} />}
          </div>
          {!d.orang.length ? <Keadaan gambar="toko" judul="Belum ada karyawan">Tambah dulu di menu Karyawan, nanti absennya muncul di sini.</Keadaan>
            : tab === 'hari' ? <Harian d={d} tanggal={tanggal} zona={zona} onPilih={kelola ? aturPilih : undefined} />
              : tab === 'izin' ? <>{d.aku && <Button variant="secondary" className="justify-self-start" onClick={() => aturIzin(true)}>Ajukan izinku</Button>}<Izin d={d} kelola={kelola} onUbah={dari.ulang} /></> : <Rekap d={d} bulan={bulan} />}
          <Panel buka={!!pilih} onBuka={() => aturPilih(null)} judul={pilih?.nama ?? ''} ket={tulisTanggal(tanggal)}>{pilih && <Betulin o={pilih} a={keadaan(pilih, d.isi, tanggal).a} tanggal={tanggal} zona={zona(pilih)} bisa={pilih.id !== d.aku} onBeres={() => { aturPilih(null); dari.ulang(); kabari('Jamnya udah dibetulin'); }} />}</Panel>
          <Panel buka={izin} onBuka={aturIzin} judul="Ajukan izin" ket="Yang nyetujuin pemilik atau manajer lain.">{izin && <FormIzin onBeres={() => { aturIzin(false); dari.ulang(); kabari('Izinnya udah diajukan'); }} />}</Panel>
          {sesi.penugasan[0]!.peran === PEMILIK && tab === 'rekap' && <Toleransi nilai={d.toleransi} />}
        </>;
      }}</Ambil>
    </div>
  );
}
const jamnya = (a: Absen, zona: string) => `${jamDi(zona, a.masuk!).replace(':', '.')}${a.pulang ? ` sampai ${jamDi(zona, a.pulang).replace(':', '.')}` : ''}`;

function Harian({ d, tanggal, zona, onPilih }: { d: IsiAbsensi; tanggal: string; zona: (o: OrangAbsen) => string; onPilih?: (o: OrangAbsen) => void }) {
  const isi = d.orang.map((o) => ({ o, ...keadaan(o, d.isi, tanggal) }));
  const hitung = (f: (x: (typeof isi)[number]) => boolean) => isi.filter(f).length;
  const angka = [['Masuk', hitung((x) => x.a?.jenis === 'hadir'), 'bg-mint'], ['Telat', hitung((x) => (x.a?.telat ?? 0) > 0), 'bg-krem'], ['Izin atau sakit', hitung((x) => x.k === 'izin' || x.k === 'sakit'), 'bg-biru'], ['Belum absen', hitung((x) => x.k === 'belum'), 'bg-peach']] as const;
  return <>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{angka.map(([t, n, w]) => <div key={t} className={`flex flex-col-reverse rounded-[1.75rem] p-5 ${w}`}><dt>{t}</dt><dd className="text-4xl font-extrabold tracking-[-0.05em]">{n}</dd></div>)}</dl>
    <Daftar>{isi.map(({ o, k, a }, n) => <Baris key={o.id} n={Math.min(n, 12)} judul={o.nama} ket={a?.masuk ? `${jamnya(a, zona(o))}${a.telat ? `, telat ${tulisLama(a.telat)}` : ''}` : a?.alasan || (o.jam ? `Jadwalnya ${o.jam.mulai.replace(':', '.')} sampai ${o.jam.selesai.replace(':', '.')}` : o.jabatan)} depan={<span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full text-lg font-extrabold ${ALAS[n % 4]}`}>{o.nama.slice(0, 1).toUpperCase()}</span>} kanan={<Lencana nada={TANDA[k][1]}>{TANDA[k][0]}</Lencana>} onTekan={onPilih && (() => onPilih(o))} />)}</Daftar>
  </>;
}
function Betulin({ o, a, tanggal, zona, bisa, onBeres }: { o: OrangAbsen; a: Absen | null; tanggal: string; zona: string; bisa: boolean; onBeres: () => void }) {
  const { bisnis } = useRuang();
  return <>
    {a?.masuk && <p className="rounded-2xl bg-abu px-5 py-4"><b className="block text-2xl font-extrabold tracking-[-0.03em]">{jamnya(a, zona)}</b>{a.pulang ? tulisLama(menitKerja(a)) : lupaPulang(a) ? 'Belum absen pulang' : 'Masih kerja'}</p>}
    {bisa ? <Formulir<Absen> tombol="Simpan jamnya" onBeres={onBeres} kirim={(f) => layanan.betulinAbsen(bisnis.id, { karyawan_id: o.id, tanggal, masuk: f('masuk'), pulang: f('pulang'), alasan: f('alasan') })}>{(salah) => <>
      <div className="grid grid-cols-2 gap-3"><Isian label="Masuk" name="masuk" type="time" defaultValue={a?.masuk ? jamDi(zona, a.masuk) : o.jam?.mulai} salah={salah.masuk} /><Isian label="Pulang" opsional name="pulang" type="time" defaultValue={a?.pulang ? jamDi(zona, a.pulang) : ''} salah={salah.pulang} /></div>
      <Isian label="Kenapa dibetulin?" name="alasan" maxLength={200} autoComplete="off" placeholder="Misalnya: lupa absen" salah={salah.alasan ?? salah.tanggal} />
    </>}</Formulir> : <p>Absenmu sendiri cuma bisa dibetulin orang lain.</p>}
    {!!a?.ubahan.length && <div><b>Pernah dibetulin</b><ul className="mt-2 grid gap-2 text-base text-sekunder">{a.ubahan.map((u) => <li key={u.waktu}>{u.oleh}: {u.alasan}. {u.masuk ? `Tadinya ${jamDi(zona, u.masuk).replace(':', '.')}${u.pulang ? ` sampai ${jamDi(zona, u.pulang).replace(':', '.')}` : ''}.` : 'Tadinya kosong.'}</li>)}</ul></div>}
  </>;
}
const TANDA_IZIN: Record<Absen['status'], [string, 'aman' | 'tunggu' | 'biasa']> = { menunggu: ['Nunggu', 'tunggu'], sah: ['Disetujui', 'aman'], ditolak: ['Ditolak', 'biasa'] };
function Izin({ d, kelola, onUbah }: { d: IsiAbsensi; kelola: boolean; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const isi = d.isi.filter((a) => a.jenis !== 'hadir').sort((a, b) => Number(b.status === 'menunggu') - Number(a.status === 'menunggu') || b.tanggal.localeCompare(a.tanggal));
  if (!isi.length) return <Keadaan gambar="label" judul="Nggak ada yang izin">Pengajuan izin dan sakit bulan ini muncul di sini.</Keadaan>;
  const putus = async (id: string, boleh: boolean) => { aturSibuk(true); const h = await layanan.putuskanIzin(bisnis.id, id, boleh); aturSibuk(false); if (h.ok) { onUbah(); kabari(boleh ? 'Izinnya disetujui' : 'Izinnya ditolak'); } else kabari(h.galat.pesan); };
  return <Daftar>{isi.map((a, n) => <Baris key={a.id} n={n} judul={d.orang.find((o) => o.id === a.karyawan_id)?.nama ?? ''} ket={`${a.jenis === 'izin' ? 'Izin' : 'Sakit'} ${tulisTanggal(a.tanggal)}. ${a.alasan}`} kanan={<Lencana nada={TANDA_IZIN[a.status][1]}>{TANDA_IZIN[a.status][0]}</Lencana>} bawah={kelola && a.status === 'menunggu' && a.karyawan_id !== d.aku && <div className="flex gap-2"><Button size="sm" disabled={sibuk} onClick={() => void putus(a.id, true)}>Setujui</Button><Button size="sm" variant="secondary" disabled={sibuk} onClick={() => void putus(a.id, false)}>Tolak</Button></div>} />)}</Daftar>;
}
function Rekap({ d, bulan }: { d: IsiAbsensi; bulan: string }) {
  const { khusus } = useRuang();
  const isi = rekap(d, bulan);
  return <>
    <ul className="grid gap-3 md:grid-cols-2">{isi.map(({ orang: o, ...r }) => <li key={o.id} className="rounded-[2rem] bg-white p-6"><div className="flex flex-wrap items-baseline justify-between gap-x-4"><b className="text-xl font-extrabold tracking-[-0.03em]">{o.nama}</b><span className="text-sekunder">{o.jabatan}</span></div>
      <p className="pt-4 text-3xl font-extrabold tracking-[-0.045em]">{tulisLama(r.menit)}</p><p className="text-base text-sekunder">Total jam kerja</p>
      <dl className="mt-5 grid grid-cols-4 gap-2 text-center">{([['Masuk', r.hadir], ['Telat', r.telat], ['Izin', r.izin], ['Bolong', r.bolong]] as const).map(([t, n]) => <div key={t} className="flex flex-col-reverse rounded-2xl bg-abu py-3"><dt className="text-base">{t}</dt><dd className="text-xl font-extrabold">{n}</dd></div>)}</dl>
      {r.perlu > 0 && <p className="mt-4 rounded-2xl bg-krem px-4 py-3 text-base">{r.perlu} hari belum ada jam pulangnya, jadi belum kehitung.</p>}</li>)}</ul>
    {khusus('unduh') && <Button variant="secondary" className="justify-self-start" onClick={() => { unduhTabel([['Nama', 'Jabatan', 'Cabang', 'Masuk', 'Telat', 'Izin atau sakit', 'Bolong', 'Menit kerja'], ...isi.map((r) => [r.orang.nama, r.orang.jabatan, r.orang.cabang, String(r.hadir), String(r.telat), String(r.izin), String(r.bolong), String(r.menit)])], `absensi-${bulan}.csv`); kabari('Rekapnya diunduh'); }}><DownloadIcon />Unduh rekap</Button>}
  </>;
}
function Toleransi({ nilai }: { nilai: number }) {
  const { bisnis, muatUlang } = useRuang();
  return <section className="rounded-[2rem] bg-white p-7 sm:p-9"><h2 className="text-2xl font-extrabold tracking-[-0.035em]">Kapan dihitung telat?</h2><p className="pt-1 pb-5 text-sekunder">Jam kerjanya diatur di tiap karyawan. Yang nggak punya jam tetap nggak pernah dihitung telat.</p><div className="max-w-sm"><Formulir<Bisnis> tombol="Simpan" kirim={(d) => layanan.aturAbsensi(bisnis.id, Number(d('toleransi') || 'x'))} onBeres={async () => { await muatUlang(); kabari('Udah disimpan'); }}>{(salah) => <Isian label="Lewat berapa menit?" name="toleransi" inputMode="numeric" defaultValue={String(nilai)} salah={salah.toleransi} />}</Formulir></div></section>;
}

/** Layar karyawan: absen hari ini, ajukan izin, dan catatannya sendiri. */
function Punyaku() {
  const { bisnis } = useRuang();
  const [bulan, aturBulan] = useState(() => tanggalDi(bisnis.cabang[0]!.zona_waktu).slice(0, 7));
  const [izin, aturIzin] = useState(false);
  const dari = useAmbil(`absensi|${bulan}`, () => layanan.absensi(bisnis.id, bulan));
  return (
    <div className="grid gap-5">
      <KartuAbsen onUbah={dari.ulang} />
      <div className="flex flex-wrap items-center gap-3"><GeserWaktu jenis="bulan" nilai={bulan} maks={dari.data?.hari_ini.slice(0, 7) ?? bulan} onUbah={aturBulan} /><Button variant="secondary" className="ml-auto max-sm:w-full" onClick={() => aturIzin(true)}>Ajukan izin</Button></div>
      <Ambil dari={dari}>{(d) => {
        const zona = (bisnis.cabang.find((c) => c.nama === d.orang[0]?.cabang) ?? bisnis.cabang[0]!).zona_waktu;
        return d.isi.length ? <Daftar>{[...d.isi].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map((a, n) => <Baris key={a.id} n={Math.min(n, 12)} judul={tulisTanggal(a.tanggal)} ket={a.masuk ? jamnya(a, zona) : a.alasan} kanan={a.jenis !== 'hadir' ? <Lencana nada={TANDA_IZIN[a.status][1]}>{a.jenis === 'izin' ? 'Izin' : 'Sakit'}, {TANDA_IZIN[a.status][0].toLowerCase()}</Lencana> : lupaPulang(a) ? <Lencana nada="penting">Lupa pulang</Lencana> : a.telat ? <Lencana nada="tunggu">Telat {tulisLama(a.telat)}</Lencana> : a.pulang ? <b>{tulisLama(menitKerja(a))}</b> : <Lencana nada="aman">Lagi kerja</Lencana>} />)}</Daftar> : <Keadaan gambar="label" judul="Belum ada catatan">Absenmu bulan ini muncul di sini.</Keadaan>;
      }}</Ambil>
      <Panel buka={izin} onBuka={aturIzin} judul="Ajukan izin" ket="Nanti disetujui pemilik atau manajermu.">{izin && <FormIzin onBeres={() => { aturIzin(false); dari.ulang(); kabari('Izinnya udah diajukan'); }} />}</Panel>
    </div>
  );
}
