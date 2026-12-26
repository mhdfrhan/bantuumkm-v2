'use client';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Switch } from '@bantu/ui/components/switch';
import { rapikanWa } from '@bantu/data/hitung';
import { tautanWa } from '@bantu/data/nota';
import { bolehMemberi, PEMILIK } from '@bantu/data/peran';
import type { JamKerja, Karyawan, PeranUsaha } from '@bantu/data/tipe';
import { formatPanjang, Formulir, kapan, TombolYakin } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { Gaji } from '@/komponen/gaji';
import { AjakanAbsensi } from '@/komponen/kartu-absen';
import { DaftarSampah } from '@/komponen/sampah';
import { DaftarPeran } from './peran';

const ALAS = ['bg-mint', 'bg-krem', 'bg-peach', 'bg-biru'];
const TAB = [{ nilai: 'orang', teks: 'Karyawan' }, { nilai: 'gaji', teks: 'Gaji' }, { nilai: 'peran', teks: 'Peran dan akses' }, { nilai: 'jejak', teks: 'Aktivitas' }, { nilai: 'sampah', teks: 'Sampah' }] as const;
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
/** Mulai dari Senin, seperti kalender di dinding. */
const URUT_HARI = [1, 2, 3, 4, 5, 6, 0];
const tulisJam = (j: JamKerja) => `${URUT_HARI.filter((h) => j.hari.includes(h)).map((h) => HARI[h]).join(', ')}, ${j.mulai.replace(':', '.')} sampai ${j.selesai.replace(':', '.')}`;

export default function HalamanKaryawan() {
  const { peran, hak } = useRuang();
  const pemilik = peran === PEMILIK;
  /* Yang bisa menghapus juga bisa balikin. Peran cuma urusan pemilik. */
  const bagian = pemilik ? TAB : TAB.filter((t) => t.nilai === 'orang' || t.nilai === 'sampah');
  const [tab, aturTab] = useState<(typeof TAB)[number]['nilai']>('orang');
  return (
    <>
      {(pemilik || hak('karyawan') === 'kelola') && <Pilihan nama="tab" label="Bagian" labelTersembunyi alas="putih" opsi={bagian} nilai={tab} onUbah={aturTab} className="mb-5 grid-cols-2 max-sm:[&>:last-child]:col-span-2 sm:grid-cols-[repeat(5,auto)] sm:justify-start" kelasOpsi="px-2 max-sm:text-base sm:px-7" />}
      {tab === 'orang' ? <>{pemilik && <AjakanAbsensi />}<DaftarOrang /></> : tab === 'gaji' ? <Gaji /> : tab === 'peran' ? <DaftarPeran /> : tab === 'sampah' ? <DaftarSampah jenis={['karyawan', 'peran']} kosong="Karyawan dan peran yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." /> : <Jejak />}
    </>
  );
}

/** Catatan perubahan penting. Tidak bisa diubah atau dihapus dari layar mana pun. */
function Jejak() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`aktivitas|${bisnis.id}`, () => layanan.aktivitas(bisnis.id));
  return <Ambil dari={dari}>{({ isi }) => isi.length ? <Daftar>{isi.slice(0, 100).map((a, n) => <Baris key={a.id} n={Math.min(n, 12)} judul={a.teks} ket={`${a.oleh}, ${kapan(a.waktu)}`} />)}</Daftar> : <Keadaan gambar="label" judul="Belum ada yang berubah">Ganti harga, ubah stok, ambil uang laci, dan ganti akses bakal kecatat di sini.</Keadaan>}</Ambil>;
}
function DaftarOrang() {
  const { bisnis, pola, peran: idku, boleh } = useRuang();
  const dari = useAmbil(`karyawan|${bisnis.id}`, async () => {
    const [orang, peran] = await Promise.all([layanan.karyawan(bisnis.id), layanan.daftarPeran(bisnis.id)]);
    if (!orang.ok) return orang;
    return peran.ok ? { ok: true as const, data: { orang: orang.data.isi, peran: peran.data.isi } } : peran;
  });
  const [tambah, aturTambah] = useState(false);
  const [dipilih, pilih] = useState<Karyawan | null>(null);
  const [ganti, aturGanti] = useState(false);
  const bisaUbah = boleh('karyawan');
  return (
    <Ambil dari={dari}>{({ orang, peran }) => {
      const aku = peran.find((p) => p.id === idku)!;
      const bisaDiberi = peran.filter((p) => bolehMemberi(aku, p));
      /* Jabatan bawaan jenis usaha ini, lalu peran buatan pemilik. */
      const kerja = [...pola.jabatan.map((j) => ({ nama: j.nama, peran: j.peran as string })), ...peran.filter((p) => !p.bawaan).map((p) => ({ nama: p.nama, peran: p.id }))].filter((k) => bisaDiberi.some((p) => p.id === k.peran));
      const boleh = bisaUbah && kerja.length > 0;
      return (
        <>
          {!orang.length
            ? <Keadaan gambar="toko" judul="Masih kamu sendiri nih" tindakan={boleh && <Button onClick={() => aturTambah(true)}>Tambah karyawan</Button>}>Ajak karyawanmu, terus pilih mereka boleh ngapain.</Keadaan>
            : <>
                <div className="mb-4 flex items-center justify-between gap-4 px-2"><p className="text-lg">{orang.length} orang</p>{boleh && <Button onClick={() => aturTambah(true)}><PlusIcon />Tambah</Button>}</div>
                <Daftar>{orang.map((k, n) => <Baris key={k.id} n={n} onTekan={bisaUbah && bisaDiberi.some((p) => p.id === k.peran) ? () => { pilih(k); aturGanti(true); } : undefined} depan={<span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full text-lg font-extrabold ${ALAS[n % 4]}`}>{k.nama.slice(0, 1)}</span>} judul={k.nama} ket={<>{k.jabatan}, {k.cabang}{k.jam && <><br />{tulisJam(k.jam)}</>}</>} kanan={k.aktif && k.gabung === null ? <Lencana nada="tunggu">Belum gabung</Lencana> : <Lencana nada={k.aktif ? 'aman' : 'biasa'}>{k.aktif ? 'Aktif' : 'Nggak aktif'}</Lencana>} />)}</Daftar>
              </>}
          <Panel buka={tambah} onBuka={aturTambah} judul="Tambah karyawan">
            <TambahOrang kerja={kerja} peran={peran} onBeres={(k) => { aturTambah(false); dari.ulang(); pilih(k); aturGanti(true); kabari(`${k.nama} udah ditambah`); }} />
          </Panel>
          <Panel buka={ganti} onBuka={aturGanti} judul={dipilih?.nama ?? ''} ket={dipilih ? `${dipilih.jabatan}, ${dipilih.cabang}` : undefined}>
            {dipilih?.aktif && dipilih.gabung === null && <KirimUndangan key={`u${dipilih.id}`} k={orang.find((x) => x.id === dipilih.id) ?? dipilih} onUbah={dari.ulang} />}
            {dipilih && <UbahOrang key={dipilih.id} k={dipilih} bisaDiberi={bisaDiberi} onBeres={(pesan) => { aturGanti(false); dari.ulang(); kabari(pesan); }} />}
          </Panel>
        </>
      );
    }}</Ambil>
  );
}

/** Kodenya cuma bisa dipakai sekali. Bikin yang baru otomatis matiin yang lama. */
function KirimUndangan({ k, onUbah }: { k: Karyawan; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [undangan, aturUndangan] = useState(k.undangan ?? null);
  const [sibuk, aturSibuk] = useState(false);
  const [lewat] = useState(() => !!k.undangan && Date.now() > +new Date(k.undangan.sampai));
  const masih = undangan && !(lewat && undangan === k.undangan) ? undangan : null;
  const hidup = masih?.kode ? masih : null;
  const bikin = async () => { aturSibuk(true); const h = await layanan.undang(bisnis.id, k.id); aturSibuk(false); if (h.ok) { aturUndangan(h.data); onUbah(); } else ingatkan(h.galat.pesan); };
  const tautan = hidup ? `${location.origin}/undangan#${hidup.kode}` : '';
  const pesan = `Halo ${k.nama}, kamu diajak gabung ke ${bisnis.nama}. Buka ${tautan} terus bikin kata sandimu.`;
  return (
    <section className="grid gap-4 rounded-3xl bg-krem p-5">
      <div><h3 className="text-lg font-extrabold">{hidup ? 'Undangannya siap' : masih ? 'Undangannya udah dibikin' : lewat ? 'Undangannya udah lewat' : 'Ajak dia masuk'}</h3><p>{hidup ? `Berlaku sampai ${formatPanjang(hidup.sampai)} dan cuma bisa dipakai sekali.` : masih ? `Masih berlaku sampai ${formatPanjang(masih.sampai)}. Kodenya cuma tampil sekali, jadi kalau hilang bikin yang baru aja. Yang lama otomatis mati.` : 'Dia bikin kata sandinya sendiri lewat undangan ini.'}</p></div>
      {hidup && <p className="rounded-2xl bg-white px-5 py-3 text-center text-2xl font-extrabold tracking-[0.12em] select-all">{hidup.kode}</p>}
      {hidup ? <div className="flex flex-wrap gap-2">
        <Button asChild><a href={tautanWa(rapikanWa(k.nomor_wa ?? ''), pesan)} target="_blank" rel="noopener noreferrer">Kirim lewat WA</a></Button>
        <Button variant="putih" onClick={() => void navigator.clipboard.writeText(tautan).then(() => kabari('Tautannya udah disalin'), () => ingatkan('Belum bisa disalin. Pakai kodenya aja, ya.'))}>Salin tautan</Button>
        <Button variant="ghost" disabled={sibuk} onClick={() => void bikin()}>Bikin baru</Button>
      </div> : <Button disabled={sibuk} onClick={() => void bikin()}>{sibuk ? 'Sebentar' : masih ? 'Bikin baru' : 'Bikin undangan'}</Button>}
    </section>
  );
}

function UbahOrang({ k, bisaDiberi, onBeres }: { k: Karyawan; bisaDiberi: PeranUsaha[]; onBeres: (pesan: string) => void }) {
  const { bisnis } = useRuang();
  const [aktif, aturAktif] = useState(k.aktif);
  const [jam, aturJam] = useState<JamKerja | null>(k.jam ?? null);
  const [galat, aturGalat] = useState<string | null>(null);
  return (
    <>
      <Formulir<Karyawan> tombol="Simpan" onBeres={(b) => onBeres(`${b.nama} udah diubah`)} kirim={async (d) => {
        const h = await layanan.ubahKaryawan(bisnis.id, k.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), cabang_id: d('cabang'), aktif, jam });
        return h.ok && d('peran') !== k.peran ? layanan.gantiPeranKaryawan(bisnis.id, k.id, d('peran')) : h;
      }}>
        {(salah) => <>
          <Isian label="Namanya" name="nama" maxLength={80} autoComplete="off" defaultValue={k.nama} salah={salah.nama} />
          <Isian label="Nomor WA" name="nomor_wa" type="tel" autoComplete="off" defaultValue={k.nomor_wa ?? ''} salah={salah.nomor_wa} />
          <IsianPilih label="Perannya" name="peran" defaultValue={k.peran} bantu="Aksesnya langsung ikut berubah.">{bisaDiberi.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</IsianPilih>
          <IsianPilih label="Di cabang" name="cabang" defaultValue={bisnis.cabang.find((c) => c.nama === k.cabang)?.id}>{bisnis.cabang.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</IsianPilih>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Masih kerja di sini</b><span className="text-base text-sekunder">Kalau dimatiin, dia nggak bisa masuk lagi.</span></span><Switch checked={aktif} onCheckedChange={aturAktif} /></label>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 has-data-checked:bg-mint"><span><b className="block">Punya jam kerja tetap</b><span className="text-base text-sekunder">Kalau dimatiin, dia dianggap bisa kapan aja.</span></span><Switch checked={!!jam} onCheckedChange={(v) => aturJam(v ? k.jam ?? { hari: [1, 2, 3, 4, 5, 6], mulai: '08:00', selesai: '17:00' } : null)} /></label>
          {jam && <div className="grid gap-4"><div role="group" aria-label="Hari kerja" className="grid grid-cols-7 gap-1">{URUT_HARI.map((h) => <button key={h} type="button" aria-pressed={jam.hari.includes(h)} onClick={() => aturJam({ ...jam, hari: jam.hari.includes(h) ? jam.hari.filter((x) => x !== h) : [...jam.hari, h] })} className="min-h-12 rounded-2xl bg-abu text-base font-bold transition-[scale,background-color,color] active:scale-94 aria-pressed:bg-hijau aria-pressed:text-white">{HARI[h]}</button>)}</div>
            <div className="grid grid-cols-2 gap-3"><Isian label="Mulai" name="jam" type="time" value={jam.mulai} onChange={(e) => aturJam({ ...jam, mulai: e.target.value })} /><Isian label="Selesai" type="time" value={jam.selesai} onChange={(e) => aturJam({ ...jam, selesai: e.target.value })} /></div><p role="alert" className="font-bold text-bahaya empty:hidden">{salah.jam}</p></div>}
        </>}
      </Formulir>
      <TombolYakin teks="Hapus karyawan" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusKaryawan(bisnis.id, k.id); if (h.ok) onBeres(`${k.nama} dipindah ke Sampah`); else aturGalat(h.galat.pesan); }} />
      <GalatUmum pesan={galat} />
    </>
  );
}

function TambahOrang({ kerja, peran, onBeres }: { kerja: { nama: string; peran: string }[]; peran: PeranUsaha[]; onBeres: (k: Karyawan) => void }) {
  const { bisnis } = useRuang();
  const [urutan, aturUrutan] = useState(0);
  const k = kerja[urutan];
  const p = peran.find((x) => x.id === k?.peran);
  if (!k || !p) return null;
  return (
    <Formulir tombol="Tambah" kirim={(d) => layanan.tambahKaryawan(bisnis.id, { nama: d('nama'), nomor_wa: d('nomor_wa'), jabatan: k.nama, peran: k.peran, cabang_id: d('cabang') })} onBeres={onBeres}>
      {(salah) => <>
        <Isian label="Namanya" name="nama" maxLength={80} autoComplete="off" salah={salah.nama} />
        <Isian label="Nomor WA" name="nomor_wa" type="tel" autoComplete="off" salah={salah.nomor_wa} />
        <IsianPilih label="Kerja sebagai" value={urutan} onChange={(e) => aturUrutan(Number(e.target.value))}>{kerja.map((x, n) => <option key={`${x.nama}|${x.peran}`} value={n}>{x.nama}</option>)}</IsianPilih>
        <p key={p.id} className="animate-lompat rounded-2xl bg-mint px-5 py-4"><b className="block">Aksesnya: {p.nama}</b>{p.keterangan}</p>
        <IsianPilih label="Di cabang" name="cabang">{bisnis.cabang.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</IsianPilih>
        <p className="text-base text-sekunder">Habis ini kamu dapat undangan buat dikirim ke dia.</p>
      </>}
    </Formulir>
  );
}
