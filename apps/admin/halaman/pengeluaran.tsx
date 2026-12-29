'use client';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { idBaru } from '@bantu/data/hitung';
import type { KelompokPengeluaran, Pengeluaran } from '@bantu/data/tipe-admin';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { Formulir, Saklar, Saring, TombolUnduh, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

export const KELOMPOK: Record<KelompokPengeluaran, string> = { server: 'Server dan domain', gaji: 'Gaji dan upah', layanan: 'Aplikasi langganan', promosi: 'Promosi', pajak: 'Pajak dan izin', lain: 'Lainnya' };
const jalan = (x: Pengeluaran) => x.tiap_bulan && !x.sampai && !x.dibatalkan;
const keadaan = (x: Pengeluaran) => (x.dibatalkan ? 'Dibatalin' : jalan(x) ? 'Tiap bulan' : x.tiap_bulan ? 'Udah berhenti' : 'Sekali');
const hariIni = () => new Date().toLocaleDateString('sv', { timeZone: 'Asia/Jakarta' });

export function BagianPengeluaran() {
  const { boleh } = useAdmin();
  const dari = useAmbil('pengeluaran', () => layanan.daftarPengeluaran());
  const [saring, aturSaring] = useState<'semua' | 'rutin' | 'batal'>('semua');
  const [teks, aturTeks] = useState('');
  const [baru, aturBaru] = useState(false);
  const [buka, aturBuka] = useState<string | null>(null);
  const beres = (pesan: string) => { aturBaru(false); aturBuka(null); kabari(pesan); dari.ulang(); };
  return (
    <>
      <Ambil dari={dari}>{(semua) => {
        const t = teks.trim().toLowerCase(), dibuka = semua.find((x) => x.id === buka);
        const isi = semua.filter((x) => (saring === 'rutin' ? jalan(x) : saring === 'batal' ? !!x.dibatalkan : !x.dibatalkan) && (!t || `${x.nama} ${KELOMPOK[x.kelompok]}`.toLowerCase().includes(t)));
        const rutin = semua.filter(jalan).reduce((n, x) => n + Number(x.jumlah), 0);
        return (
          <>
            <section aria-label="Pengeluaran rutin" className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 mb-5 rounded-[2rem] bg-krem p-6 sm:p-8">
              <p>Rutin tiap bulan<b className="block pt-1 text-3xl font-extrabold tracking-[-0.04em] whitespace-nowrap tabular-nums">{rupiah(rutin)}</b></p>
              <p className="max-w-[56ch]">Tagihan pesan WA, AI, alat dari pemasok, dan bayaran jasa jangan dicatat di sini. Itu udah kehitung jadi modal jualannya.</p>
            </section>
            <Bilah>
              <Cari nilai={teks} onUbah={aturTeks} teks="Nama atau kelompok" />
              <TombolUnduh apa="pengeluaran" baris={() => [['Tanggal', 'Kelompok', 'Nama', 'Jumlah', 'Seringnya', 'Sampai', 'Berapa kali', 'Total sampai hari ini', 'Dicatat oleh', 'Catatan', 'Alasan dibatalin'], ...isi.map((x) => [x.tanggal, KELOMPOK[x.kelompok], x.nama, x.jumlah, keadaan(x), x.sampai ?? '', x.kali, x.total, x.oleh, x.catatan, x.alasan ?? ''])]} />
              {boleh('tagihan', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Catat pengeluaran</Button>}
            </Bilah>
            <Saring label="Saring pengeluaran" nilai={saring} onUbah={aturSaring} opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'rutin', teks: 'Tiap bulan' }, { nilai: 'batal', teks: 'Dibatalin' }]} />
            {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} judul={x.nama} ket={`${KELOMPOK[x.kelompok]}, ${formatPanjang(x.tanggal)}`} kanan={<><b className={x.dibatalkan ? 'text-sekunder line-through' : undefined}>{rupiah(Number(x.jumlah))}</b><Lencana nada={jalan(x) ? 'aman' : 'biasa'}>{keadaan(x)}</Lencana></>} />)}</Daftar>
              : <Keadaan gambar="koin" judul={semua.length ? 'Nggak ada yang cocok' : 'Belum ada pengeluaran'}>{semua.length ? 'Ganti saringannya buat lihat yang lain.' : 'Catat sewa server, domain, gaji, atau iklan. Untung bersihnya langsung ikut dihitung.'}</Keadaan>}
            <Panel buka={!!dibuka} onBuka={() => aturBuka(null)} judul={dibuka?.nama ?? 'Pengeluaran'}>{dibuka && <Isi key={dibuka.id} x={dibuka} onBeres={beres} />}</Panel>
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={aturBaru} judul="Catat pengeluaran">{baru && <Catat onBeres={beres} />}</Panel>
    </>
  );
}

function Catat({ onBeres }: { onBeres: (pesan: string) => void }) {
  /* Nomornya dibuat sekali, jadi tombol yang kepencet dua kali cuma mencatat satu. */
  const [id] = useState(idBaru);
  const [jumlah, aturJumlah] = useState('');
  const [rutin, aturRutin] = useState(false);
  return (
    <Formulir tombol="Catat" onBeres={() => onBeres('Pengeluarannya udah kecatat')} kirim={(d) => layanan.catatPengeluaran({ id, tanggal: d('tanggal'), kelompok: d('kelompok') as KelompokPengeluaran, nama: d('nama'), jumlah: jumlah || '0', catatan: d('catatan'), tiap_bulan: rutin })}>{(s) => <>
      <Isian label="Buat apa?" name="nama" maxLength={80} placeholder="Sewa server" salah={s.nama} />
      <Isian label="Jumlahnya" name="jumlah" inputMode="numeric" autoComplete="off" value={jumlah && Number(jumlah).toLocaleString('id-ID')} onChange={(e) => aturJumlah(angkaSaja(e.target.value).slice(0, 10))} salah={s.jumlah} />
      <IsianPilih label="Kelompok" name="kelompok" salah={s.kelompok}>{Object.entries(KELOMPOK).map(([k, nama]) => <option key={k} value={k}>{nama}</option>)}</IsianPilih>
      <Isian label="Tanggal uangnya keluar" name="tanggal" type="date" defaultValue={hariIni()} max={hariIni()} salah={s.tanggal} />
      <Saklar nama="Keluar tiap bulan" ket="Dihitung sendiri tiap bulan di tanggal yang sama, sampai kamu hentikan." nyala={rutin} onUbah={aturRutin} />
      <Isian label="Catatan" opsional name="catatan" maxLength={200} salah={s.catatan} />
    </>}</Formulir>
  );
}

function Isi({ x, onBeres }: { x: Pengeluaran; onBeres: (pesan: string) => void }) {
  const { boleh, jalankan } = useAdmin();
  const [batal, aturBatal] = useState(false);
  const bisa = boleh('tagihan', 'ubah') && !x.dibatalkan;
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-3xl bg-abu p-5 tabular-nums *:odd:text-sekunder *:even:text-right *:even:font-bold">
        <dt>Jumlah</dt><dd>{rupiah(Number(x.jumlah))}{x.tiap_bulan && ' sebulan'}</dd>
        <dt>Kelompok</dt><dd>{KELOMPOK[x.kelompok]}</dd>
        <dt>{x.tiap_bulan ? 'Mulai' : 'Tanggal'}</dt><dd>{formatPanjang(x.tanggal)}</dd>
        {x.sampai && <><dt>Berhenti</dt><dd>{formatPanjang(x.sampai)}</dd></>}
        {x.tiap_bulan && !x.dibatalkan && <><dt>Udah keluar {x.kali} kali</dt><dd>{rupiah(Number(x.total))}</dd></>}
      </dl>
      <p className="text-sekunder">Dicatat {x.oleh}, {kapan(x.dicatat)}.{x.catatan && ` ${x.catatan}`}</p>
      {x.dibatalkan && <p className="rounded-3xl bg-krem p-5"><b className="block">Dibatalin {x.dibatalkan_oleh}, {kapan(x.dibatalkan)}</b>{x.alasan}</p>}
      {bisa && !batal && <div className="grid gap-2">
        {jalan(x) && <TombolYakin teks="Berhentiin mulai sekarang" yakin="Ya, berhentiin" onYakin={async () => { const h = await jalankan(() => layanan.hentikanPengeluaran(x.id)); if (h.ok) onBeres('Udah berhenti. Bulan yang lewat tetap dihitung'); else ingatkan(h.galat.pesan); }} />}
        <Button variant="ghost" className="text-bahaya" onClick={() => aturBatal(true)}>Salah catat</Button>
      </div>}
      {bisa && batal && <Formulir tombol="Batalin catatan ini" ragam="destructive" kirim={(d) => layanan.batalkanPengeluaran(x.id, d('alasan'))} onBeres={() => onBeres('Catatannya dibatalin')}>{(s) => <>
        <p className="rounded-2xl bg-krem px-5 py-4">Semua bulannya nggak dihitung lagi. Catatannya tetap kelihatan di Dibatalin.</p>
        <IsianPanjang label="Kenapa?" name="alasan" maxLength={200} salah={s.alasan} />
      </>}</Formulir>}
    </>
  );
}
