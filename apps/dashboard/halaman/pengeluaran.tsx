'use client';
import { UangBesar } from '@bantu/ui/components/uang';
import { useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Batang, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { hariIniTeks } from '@bantu/data/harga';
import type { BiayaRutin, Pengeluaran } from '@bantu/data/tipe';
import { sehari } from '@bantu/data/waktu';
import { angkaSaja, Formulir, formatTanggal, kapan, PilihCara, TombolYakin, type CaraUang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { LayarSampah } from '@/komponen/sampah';

const KELOMPOK = ['Bahan', 'Perlengkapan', 'Transport', 'Listrik dan air', 'Sewa tempat', 'Gaji', 'Lainnya'];
const NAMA_CARA = { tunai: 'tunai', qris: 'QRIS', transfer: 'transfer', nanti: 'belum dibayar' } as const;
function Rutin({ isi, boleh, onTambah, onUbah, onBayar, onSampah }: { onSampah: () => void; isi: BiayaRutin[]; boleh: boolean; onTambah: () => void; onUbah: (r: BiayaRutin) => void; onBayar: (r: BiayaRutin) => void }) {
  if (!isi.length && !boleh) return null;
  const kini = hariIniTeks();
  return (
    <section className="animate-naik rounded-[2rem] bg-krem p-6 sm:p-8 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Biaya rutin</h2>{boleh && <span className="flex flex-wrap gap-2"><Button variant="putih" size="sm" onClick={onSampah}><Trash2Icon />Sampah</Button><Button variant="putih" size="sm" onClick={onTambah}><PlusIcon />Tambah</Button></span>}</div>
      {isi.length ? <ul className="mt-4 grid gap-2 md:grid-cols-2">{[...isi].sort((a, b) => a.berikutnya.localeCompare(b.berikutnya)).map((r) => (
        <li key={r.id} className="flex flex-wrap last:odd:md:col-span-2 items-center gap-3 rounded-3xl bg-white p-4"><span className="min-w-[9rem] flex-1"><b className="block leading-snug">{r.untuk}</b><span className="text-base text-sekunder">{rupiah(Number(r.jumlah))} tiap {r.tiap}</span><span className={r.berikutnya <= kini ? 'block text-base font-bold text-bahaya' : 'block text-base text-sekunder'}>{r.berikutnya < kini ? 'Lewat dari' : r.berikutnya === kini ? 'Hari ini,' : 'Berikutnya'} {formatTanggal(`${r.berikutnya}T00:00:00`)}</span></span>
          {boleh && <span className="flex gap-2"><Button size="sm" variant="secondary" aria-label={`Ubah ${r.untuk}`} onClick={() => onUbah(r)}>Ubah</Button><Button size="sm" aria-label={`Bayar ${r.untuk}`} onClick={() => onBayar(r)}>Bayar</Button></span>}</li>))}</ul>
        : <p className="pt-2">Sewa tempat, listrik, internet, gaji. Catat sekali, nanti kami ingatkan.</p>}
    </section>
  );
}
function FormRutin({ awal, onBeres }: { awal: BiayaRutin | null; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  return (
    <>
      <Formulir tombol="Simpan" onBeres={() => onBeres('Biaya rutinnya disimpan')} kirim={(d) => layanan.simpanRutin(cabang, awal?.id ?? null, { untuk: d('untuk'), kelompok: d('kelompok'), jumlah: angkaSaja(d('jumlah')), tiap: d('tiap') as BiayaRutin['tiap'], berikutnya: d('berikutnya') })}>
        {(salah) => <>
          <Isian label="Buat apa?" name="untuk" maxLength={100} autoComplete="off" placeholder="Misalnya: sewa ruko" defaultValue={awal?.untuk} salah={salah.untuk} />
          <Isian label="Berapa?" name="jumlah" inputMode="numeric" autoComplete="off" placeholder="Rp0" defaultValue={awal?.jumlah} salah={salah.jumlah} />
          <IsianPilih label="Kelompoknya" name="kelompok" defaultValue={awal?.kelompok ?? 'Sewa tempat'}>{KELOMPOK.map((k) => <option key={k}>{k}</option>)}</IsianPilih>
          <div className="grid grid-cols-2 gap-3"><IsianPilih label="Tiap" name="tiap" defaultValue={awal?.tiap ?? 'bulan'}><option value="bulan">Bulan</option><option value="minggu">Minggu</option></IsianPilih><Isian label="Bayar berikutnya" name="berikutnya" type="date" defaultValue={awal?.berikutnya ?? hariIniTeks()} salah={salah.berikutnya} /></div>
        </>}
      </Formulir>
      {awal && <TombolYakin teks="Hapus biaya rutin" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusRutin(cabang, awal.id); if (h.ok) onBeres(`${awal.untuk} dipindah ke Sampah`); else ingatkan(h.galat.pesan); }} />}
    </>
  );
}
export default function CatatanPengeluaran() {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`keluar|${cabang}`, () => layanan.pengeluaran(cabang));
  const tetap = useAmbil(`rutin|${cabang}`, () => layanan.biayaRutin(cabang));
  const [tambah, aturTambah] = useState(false);
  const [batal, aturBatal] = useState<Pengeluaran | null>(null);
  const [rutin, aturRutin] = useState<BiayaRutin | 'baru' | null>(null);
  const [bayar, aturBayar] = useState<BiayaRutin | null>(null);
  const [sampah, bukaSampah] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const ulang = () => { dari.ulang(); tetap.ulang(); };
  const tombol = boleh('pengeluaran') && <Button size="lg" onClick={() => aturTambah(true)}><PlusIcon />Catat uang keluar</Button>;
  if (sampah) return <LayarSampah balik="Balik ke pengeluaran" onTutup={() => bukaSampah(false)} jenis={['rutin']} kosong="Biaya rutin yang kamu hapus nunggu di sini. Uang keluar yang udah dicatat nggak bisa dihapus, cuma bisa dibatalin." onBalik={ulang} />;
  return (
    <>
      <Ambil dari={dari}>{({ isi }) => {
        const rutinnya = <Rutin isi={tetap.data?.isi ?? []} boleh={boleh('pengeluaran')} onTambah={() => aturRutin('baru')} onUbah={aturRutin} onSampah={() => bukaSampah(true)} onBayar={(r) => { aturCara('tunai'); aturBayar(r); }} />;
        if (!isi.length) return <div className="flex flex-col gap-4">{rutinnya}<Keadaan gambar="koin" judul="Belum ada uang keluar" tindakan={tombol}>Parkir, plastik, token listrik, catat aja semua.</Keadaan></div>;
        const hariIni = isi.filter((p) => !p.dibatalkan && sehari(p.waktu));
        const total = hariIni.reduce((a, p) => a + Number(p.jumlah), 0);
        const per = [...new Set(hariIni.map((p) => p.kelompok))].map((k) => ({ k, n: hariIni.reduce((a, p) => a + (p.kelompok === k ? Number(p.jumlah) : 0), 0) })).sort((a, b) => b.n - a.n);
        return (
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.3fr]">
            <section className="animate-naik rounded-[2rem] bg-peach p-7 sm:p-9"><h2>Uang keluar hari ini</h2><div className="pb-6"><UangBesar nilai={total} paling={3.75} /></div>{tombol}</section>
            {per.length > 0 && <section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Paling banyak buat apa?</h2><ul className="mt-5 grid gap-5">{per.map((p, n) => <li key={p.k} className="grid gap-2"><span className="flex justify-between gap-4"><span>{p.k}</span><b className="tabular-nums">{rupiah(p.n)}</b></span><Batang bagian={p.n / per[0]!.n} n={n} /></li>)}</ul></section>}
            {rutinnya}
            <div className="lg:col-span-2"><Daftar>{isi.map((p, n) => <Baris key={p.id} n={n} judul={p.untuk} ket={`${p.kelompok}, ${NAMA_CARA[p.cara ?? 'tunai']}, ${kapan(p.waktu)}, ${p.oleh}`} kanan={<><b className={p.dibatalkan ? 'text-lg text-sekunder line-through' : 'text-lg'}>{rupiah(Number(p.jumlah))}</b>{p.dibatalkan && <Lencana>Dibatalin</Lencana>}</>} onTekan={boleh('pengeluaran') && !p.dibatalkan ? () => aturBatal(p) : undefined} />)}</Daftar></div>
          </div>
        );
      }}</Ambil>
      <Panel buka={tambah} onBuka={aturTambah} judul="Catat uang keluar">
        <Formulir tombol="Simpan" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: d('untuk'), kelompok: d('kelompok'), jumlah: angkaSaja(d('jumlah')), cara })} onBeres={(p) => { aturTambah(false); ulang(); kabari(`${rupiah(Number(p.jumlah))} kecatat`); }}>
          {(salah) => <><Isian label="Buat apa?" name="untuk" maxLength={100} placeholder="Misalnya: plastik" salah={salah.untuk} /><Isian label="Berapa?" name="jumlah" inputMode="numeric" placeholder="Rp0" salah={salah.jumlah} /><IsianPilih label="Kelompoknya" name="kelompok">{KELOMPOK.map((k) => <option key={k}>{k}</option>)}</IsianPilih><PilihCara nilai={cara} onUbah={aturCara} />{cara === 'tunai' && <p className="text-base text-sekunder">Diambil dari uang di laci.</p>}</>}
        </Formulir>
      </Panel>
      <Panel buka={!!rutin} onBuka={() => aturRutin(null)} judul={rutin === 'baru' ? 'Biaya rutin baru' : 'Ubah biaya rutin'} ket="Kami ingatkan waktu tanggalnya dekat. Uangnya baru tercatat keluar setelah kamu bayar.">{rutin && <FormRutin awal={rutin === 'baru' ? null : rutin} onBeres={(pesan) => { aturRutin(null); tetap.ulang(); kabari(pesan); }} />}</Panel>
      <Panel buka={!!bayar} onBuka={() => aturBayar(null)} tengah judul={bayar?.untuk ?? ''} ket="Jumlahnya boleh diubah kalau bulan ini beda.">
        {bayar && <Formulir tombol="Udah dibayar" kirim={(d) => layanan.catatPengeluaran(cabang, { untuk: bayar.untuk, kelompok: bayar.kelompok, jumlah: angkaSaja(d('jumlah')), cara, rutin_id: bayar.id })} onBeres={() => { aturBayar(null); ulang(); kabari(`${bayar.untuk} udah dibayar`); }}>
          {(salah) => <><Isian label="Berapa?" name="jumlah" inputMode="numeric" defaultValue={bayar.jumlah} salah={salah.jumlah} /><PilihCara nilai={cara} onUbah={aturCara} /></>}
        </Formulir>}
      </Panel>
      <Panel buka={!!batal} onBuka={() => aturBatal(null)} tengah judul={batal?.untuk ?? ''} ket={batal ? `${rupiah(Number(batal.jumlah))}, ${batal.kelompok}, dicatat ${batal.oleh}` : undefined}>
        {batal && <Formulir tombol="Batalin catatan ini" kirim={(d) => layanan.batalkanPengeluaran(cabang, batal.id, d('alasan'))} onBeres={() => { aturBatal(null); dari.ulang(); kabari('Catatannya dibatalin'); }}>
          {(salah) => <Isian label="Salah catat? Tulis alasannya" name="alasan" maxLength={200} autoComplete="off" bantu="Catatannya nggak hilang, cuma nggak ikut dihitung." salah={salah.alasan} />}
        </Formulir>}
      </Panel>
    </>
  );
}
