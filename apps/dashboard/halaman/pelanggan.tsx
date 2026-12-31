'use client';
import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { KepalaDaftar, useTampilan } from '@bantu/ui/components/tampilan';
import { rupiah } from '@bantu/ui/gerak';
import { daftarWadah } from '@bantu/data/khas';
import { sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { Pelanggan } from '@bantu/data/tipe';
import { kataTempo } from '@bantu/data/waktu';
import { angkaSaja, Bilah, Cari, Formulir, kapan, TerimaBayaran, TombolYakin } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { LayarSampah, TombolSampah } from '@/komponen/sampah';
import { PoinPelanggan } from '@/komponen/poin';
import { FormWadah, tulisWadah, WadahPelanggan } from '@/komponen/wadah';

const ALAS = ['bg-mint', 'bg-krem', 'bg-peach', 'bg-biru'];
/** Kontak disamarkan. Nomor lengkap nanti butuh izin khusus dari server. */
const samarkan = (n: string | null) => (n ? `${n.slice(0, 6)}••••${n.slice(-3)}` : 'Tanpa nomor');
export default function DaftarPelanggan() {
  const { bisnis, cabang, boleh, aktif } = useRuang();
  const dari = useAmbil(`pelanggan|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [cari, aturCari] = useState('');
  const [tambah, aturTambah] = useState(false);
  const [sampah, bukaSampah] = useState(false);
  const [dibuka, buka] = useState<{ p: Pelanggan; mode: 'lihat' | 'ubah' | 'bayar' | 'wadah' } | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const beres = (pesan: string) => { aturTambah(false); buka(null); dari.ulang(); kabari(pesan); };
  const tampilan = useTampilan('pelanggan');
  const p = dibuka?.p;
  const berwadah = daftarWadah(bisnis).length > 0;
  if (sampah) return <LayarSampah balik="Balik ke pelanggan" onTutup={() => bukaSampah(false)} jenis={['pelanggan']} kosong="Pelanggan yang kamu hapus nunggu di sini, jadi masih bisa dibalikin." onBalik={dari.ulang} />;
  return (
    <>
      <Bilah><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" className="max-sm:basis-full" />{boleh('pelanggan') && <Button className="min-h-[52px]" onClick={() => aturTambah(true)}><PlusIcon />Tambah</Button>}{boleh('pelanggan') && <TombolSampah onBuka={() => bukaSampah(true)} />}</Bilah>
      <Ambil dari={dari}>{({ isi }) => {
        if (!isi.length) return <Keadaan gambar="label" judul="Belum ada pelanggan" tindakan={boleh('pelanggan') && <Button onClick={() => aturTambah(true)}>Tambah pelanggan</Button>}>Simpan yang memang perlu dicatat aja, misalnya langganan tetap.</Keadaan>;
        const tampil = isi.filter((p) => p.nama.toLowerCase().includes(cari.trim().toLowerCase()));
        const diLuar = daftarWadah(bisnis).map((w) => ({ nama: w.nama, sisa: isi.reduce((a, x) => a + (x.wadah?.find((y) => y.nama === w.nama)?.sisa ?? 0), 0), jaminan: isi.reduce((a, x) => a + (x.wadah?.find((y) => y.nama === w.nama)?.jaminan ?? 0), 0) })).filter((w) => w.sisa > 0);
        return tampil.length ? <>{diLuar.length > 0 && <ul className="mb-4 grid gap-3 sm:grid-cols-2">{diLuar.map((w) => <li key={w.nama} className="animate-naik rounded-[2rem] bg-biru px-7 py-6">{w.nama} yang masih dibawa pelanggan<b className="block text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{w.sisa}</b>{w.jaminan > 0 && <span>Jaminannya {rupiah(w.jaminan)}</span>}</li>)}</ul>}<KepalaDaftar dari={tampilan}>{tampil.length} pelanggan</KepalaDaftar><Daftar>{tampil.map((p, n) => <Baris key={p.id} n={n} ringkas={tampilan.ringkas} depan={<span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full text-lg font-extrabold ${ALAS[p.nama.length % 4]}`}>{p.nama.replace(/^(Bu|Pak|Mas|Mbak) /, '').slice(0, 1)}</span>} judul={p.nama} ket={tampilan.ringkas ? undefined : <>{samarkan(p.nomor_wa)}<br />{p.jatuh_tempo ? kataTempo(p.jatuh_tempo) : <>Terakhir {kapan(p.terakhir)}</>}{sisaPoin(p) > 0 && <><br />{tulisPoin(sisaPoin(p))}</>}{!!p.wadah?.length && <><br />Bawa {tulisWadah(p)}</>}</>} kanan={Number(p.belum_bayar) > 0 ? <><b>{rupiah(Number(p.belum_bayar))}</b><Lencana nada="tunggu">Belum bayar</Lencana></> : Number(p.sisa_pesanan) > 0 ? <><b>{rupiah(Number(p.sisa_pesanan))}</b><Lencana nada="tunggu">Sisa pesanan</Lencana></> : <Lencana nada="aman">Lunas semua</Lencana>} onTekan={() => { aturGalat(null); buka({ p, mode: 'lihat' }); }} />)}</Daftar></> : <p className="py-10 text-center text-lg">Nggak ketemu. Coba nama lain.</p>;
      }}</Ambil>
      <Panel buka={tambah} onBuka={aturTambah} judul="Pelanggan baru">
        <FormPelanggan pakaiBatas={aktif('bayar_nanti')} kirim={(isi) => layanan.tambahPelanggan(bisnis.id, isi)} onBeres={(x) => beres(`${x.nama} udah masuk`)} />
      </Panel>
      <Panel buka={!!p} onBuka={() => buka(null)} judul={p?.nama ?? ''} ket={p ? samarkan(p.nomor_wa) : undefined}>
        {p && dibuka.mode === 'ubah' && <FormPelanggan awal={p} pakaiBatas={aktif('bayar_nanti')} kirim={(isi) => layanan.ubahPelanggan(bisnis.id, p.id, isi)} onBeres={(x) => beres(`${x.nama} udah diubah`)} />}
        {p && dibuka.mode === 'bayar' && <TerimaBayaran sisa={Number(p.belum_bayar)} kirim={(j, c) => layanan.bayarUtang(cabang, p.id, j, c)} onBeres={(x) => beres(Number(x.belum_bayar) ? `Kecatat. Sisa ${rupiah(Number(x.belum_bayar))}` : `${x.nama} udah lunas`)} />}
        {p && dibuka.mode === 'wadah' && <FormWadah pelanggan={[p]} awal={{ pelanggan_id: p.id }} onBeres={(x) => { dari.ulang(); buka({ p: x, mode: 'lihat' }); kabari(x.wadah?.length ? `${x.nama} sekarang bawa ${tulisWadah(x)}` : `Wadah ${x.nama} udah balik semua`); }} />}
        {p && dibuka.mode === 'lihat' && <>
          <p className={`rounded-3xl px-6 py-5 ${Number(p.belum_bayar) || Number(p.sisa_pesanan) ? 'bg-krem' : 'bg-mint'}`}>Belum dibayar<b className="block text-[2.5rem] leading-tight font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(Number(p.belum_bayar) + Number(p.sisa_pesanan ?? 0))}</b>{Number(p.sisa_pesanan) > 0 && <span className="block">Termasuk {rupiah(Number(p.sisa_pesanan))} di pesanan. Terima bayarannya dari pesanannya, ya.</span>}{p.jatuh_tempo && <span className="block font-bold">{kataTempo(p.jatuh_tempo)}</span>}{p.batas && <span>Batasnya {rupiah(Number(p.batas))}</span>}</p>
          <dl>{([['Terakhir ke sini', kapan(p.terakhir)], ...(p.kelompok ? [['Harganya', bisnis.kelompok_harga?.find((k) => k.id === p.kelompok)?.nama ?? '']] : []), ...(p.alamat ? [['Alamat', p.alamat]] : []), ...(p.catatan ? [['Catatan', p.catatan]] : [])] as [string, string][]).map(([l, n]) => <div key={l} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 py-1"><dt className="text-sekunder">{l}</dt><dd className="min-w-0 font-bold break-words">{n}</dd></div>)}</dl>
          <div className="grid gap-2">
            {Number(p.belum_bayar) > 0 && boleh('kas') && <Button size="lg" onClick={() => buka({ p, mode: 'bayar' })}>Terima bayaran {rupiah(Number(p.belum_bayar))}</Button>}
            {boleh('pelanggan') && <><Button variant="secondary" onClick={() => buka({ p, mode: 'ubah' })}>Ubah</Button>
              <TombolYakin teks="Hapus" yakin="Yakin? Tekan lagi buat hapus" onYakin={async () => { const h = await layanan.hapusPelanggan(bisnis.id, p.id); if (h.ok) beres(`${p.nama} dipindah ke Sampah`); else aturGalat(h.galat.pesan); }} /></>}
          </div>
          <GalatUmum pesan={galat} />
          {(aktif('poin') || sisaPoin(p) !== 0) && <PoinPelanggan p={p} />}
          {(berwadah || !!p.wadah?.length) && <WadahPelanggan p={p} onCatat={boleh('pelanggan') ? () => buka({ p, mode: 'wadah' }) : undefined} />}
          <Riwayat p={p} />
        </>}
      </Panel>
    </>
  );
}
/** Belanjaan dan kerjaan orang ini di semua cabang, sesuai akses yang membuka. */
function Riwayat({ p }: { p: Pelanggan }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`riwayat|${p.id}`, () => layanan.riwayatPelanggan(bisnis.id, p.id));
  return <section><h3 className="pb-2 font-bold">Riwayatnya</h3><Ambil dari={dari}>{(r) => (!r.nota.length && !r.kerjaan.length ? <p className="text-sekunder">Belum ada catatan belanja.</p> : <>
    {r.kali > 0 && <p className="rounded-3xl bg-abu px-5 py-4">{r.kali} kali belanja, semuanya <b className="tabular-nums">{rupiah(Number(r.total))}</b></p>}
    <ul className="pt-2">{r.kerjaan.map((k) => <li key={k.id} className="flex justify-between gap-4 border-b-2 border-abu py-3"><span><b className="block leading-snug">{k.judul}</b><span className="text-base text-sekunder">{k.nomor}, {k.dibatalkan ? 'dibatalin' : k.tahap}</span></span><b className="tabular-nums">{rupiah(Number(k.total))}</b></li>)}{r.nota.slice(0, 20).map((t) => <li key={t.id} className="flex justify-between gap-4 border-b-2 border-abu py-3 last:border-0"><span><b className="block leading-snug">{t.ringkas}</b><span className="text-base text-sekunder">{t.nomor}, {kapan(t.waktu)}</span></span><b className="tabular-nums">{Number(t.total) < 0 ? '-' : ''}{rupiah(Math.abs(Number(t.total)))}</b></li>)}</ul>
    {r.nota.length > 20 && <p className="pt-2 text-base text-sekunder">Yang ditampilkan 20 nota terbaru.</p>}</>)}</Ambil></section>;
}
type IsiPelanggan = Parameters<typeof layanan.ubahPelanggan>[2];
function FormPelanggan({ awal, pakaiBatas, kirim, onBeres }: { awal?: Pelanggan; pakaiBatas: boolean; kirim: (isi: IsiPelanggan) => ReturnType<typeof layanan.ubahPelanggan>; onBeres: (p: Pelanggan) => void }) {
  const { bisnis, khusus } = useRuang();
  const kelompok = (bisnis.kelompok_harga ?? []).filter((k) => !k.asal);
  /* Batas utang dan harga khusus sama nilainya dengan ngasih potongan, jadi ikut izin ganti harga. */
  const atur = khusus('harga');
  return (
    <Formulir tombol="Simpan" kirim={(d) => kirim({ alamat: d('alamat'), catatan: d('catatan'), kelompok: kelompok.length && atur ? d('kelompok') || null : awal?.kelompok ?? null, nama: d('nama'), nomor_wa: d('nomor_wa') || null, batas: pakaiBatas && atur ? angkaSaja(d('batas')) || null : awal?.batas ?? null })} onBeres={onBeres}>
      {(salah) => <>
        <Isian label="Namanya" name="nama" maxLength={80} autoComplete="off" defaultValue={awal?.nama} salah={salah.nama} />
        <Isian label="Nomor WA" opsional name="nomor_wa" type="tel" autoComplete="off" bantu="Minta izin dulu ke orangnya, ya." defaultValue={awal?.nomor_wa ?? ''} salah={salah.nomor_wa} />
        {pakaiBatas && atur && <Isian label="Batas belum bayar" opsional name="batas" inputMode="numeric" placeholder="Rp0" bantu="Kalau lewat batas ini, nggak bisa bayar nanti lagi." defaultValue={awal?.batas ?? ''} salah={salah.batas} />}
        {kelompok.length > 0 && atur && <IsianPilih label="Pakai harga apa?" name="kelompok" defaultValue={awal?.kelompok ?? ''} bantu="Kepakai sendiri waktu namanya dipilih di kasir atau pesanan." salah={salah.kelompok}><option value="">Harga biasa</option>{kelompok.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</IsianPilih>}
        <Isian label="Alamat" opsional name="alamat" maxLength={200} autoComplete="off" defaultValue={awal?.alamat} />
        <Isian label="Catatan" opsional name="catatan" maxLength={200} autoComplete="off" placeholder="Misalnya: alergi pewangi" defaultValue={awal?.catatan} />
      </>}
    </Formulir>
  );
}
