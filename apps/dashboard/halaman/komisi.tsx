'use client';
import { useState } from 'react';
import { PlusIcon, SettingsIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { UangBesar } from '@bantu/ui/components/uang';
import { rupiah } from '@bantu/ui/gerak';
import { DARI_KOMISI, kataKomisi, siapaAturan, tulisAturan } from '@bantu/data/komisi';
import { PEMILIK } from '@bantu/data/peran';
import { cariPola } from '@bantu/data/peta';
import type { AturanKomisi, GerakKomisi, IsiAturanKomisi, KerjaanKomisi, KomisiCabang, OrangKomisi } from '@bantu/data/tipe';
import { angkaSaja, Formulir, formatTanggal, kapan, PilihCara, type CaraUang } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

const tulisSisa = (n: number) => (n < 0 ? `-${rupiah(-n)}` : rupiah(n));
const ket = (o: OrangKomisi) => [!o.kerja && 'Udah nggak kerja di sini', o.dibayar && `Dibayar terakhir ${formatTanggal(o.dibayar)}`].filter(Boolean).join(', ') || undefined;
const Cek = ({ o }: { o: OrangKomisi }) => (Number(o.sisa) < 0 ? <Lencana nada="tunggu">Dipotong nanti</Lencana> : o.dicek?.cocok && o.sisa !== '0' ? <Lencana nada="aman">Dicek {o.dicek.oleh}</Lencana> : null);
const SEMUA = [{ nilai: 'jualan', teks: 'Yang jualan' }, { nilai: 'kerjaan', teks: 'Yang ngerjain' }] as const;

function Catatan({ id, kunci, onBagi }: { id: string; kunci: string; onBagi?: (kerjaan: string) => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`komisi-catatan|${cabang}|${id}|${kunci}`, () => layanan.riwayatKomisi(cabang, id));
  const kanan = (x: GerakKomisi) => <b>{Number(x.jumlah) > 0 ? '+' : ''}{tulisSisa(Number(x.jumlah))}</b>;
  return <Ambil dari={dari}>{({ isi }) => (isi.length ? <Daftar className="p-0! sm:p-0!">{isi.map((x, n) => <Baris key={x.id} n={n} ringkas judul={kataKomisi(x)} ket={kapan(x.waktu)} kanan={kanan(x)} onTekan={onBagi && x.kerjaan_id && x.jenis === 'dapat' ? () => onBagi(x.kerjaan_id!) : undefined} />)}</Daftar> : <p className="text-sekunder">Belum ada catatannya. Komisi masuk sendiri waktu nota atau kerjaannya lunas.</p>)}</Ambil>;
}
function FormAturan({ lama, onBeres }: { lama: IsiAturanKomisi[]; onBeres: () => void }) {
  const { bisnis, cabang, muatUlang } = useRuang();
  const orang = useAmbil(`karyawan|${bisnis.id}`, () => layanan.karyawan(bisnis.id));
  const barang = useAmbil(`barang|${cabang}`, () => layanan.barang(cabang, ''));
  const adaKerja = cariPola(bisnis.pola).alur.length > 0 && bisnis.pola !== 'retail';
  const [dari, aturDari] = useState<AturanKomisi['dari']>(adaKerja && bisnis.pola !== 'fnb' ? 'kerjaan' : 'jualan');
  const [jenis, aturJenis] = useState<AturanKomisi['jenis']>('persen');
  const [nilai, aturNilai] = useState('');
  const kirim = (d: (n: string) => string) => layanan.aturKomisi(bisnis.id, [...lama, { dari, karyawan_id: d('karyawan') || null, barang_id: d('barang') || null, jenis, nilai: jenis === 'persen' ? nilai.replace(',', '.') : angkaSaja(nilai) }]);
  return (
    <Formulir tombol="Simpan aturan" kirim={kirim} onBeres={async () => { await muatUlang(); onBeres(); kabari('Aturannya disimpan'); }}>
      {(salah) => <>
        {adaKerja && <Pilihan nama="dari" label="Komisinya buat siapa?" opsi={SEMUA} nilai={dari} onUbah={aturDari} className="grid-cols-2" />}
        <IsianPilih label="Karyawan" name="karyawan"><option value="">Semua karyawan</option>{(orang.data?.isi ?? []).map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</IsianPilih>
        <IsianPilih label="Barang atau jasa" name="barang"><option value="">Semuanya</option>{(barang.data?.isi ?? []).filter((b) => b.jenis !== 'bahan' && !b.arsip).map((b) => <option key={b.id} value={b.id}>{b.nama}</option>)}</IsianPilih>
        <Pilihan nama="jenis" label="Dihitung pakai apa?" opsi={[{ nilai: 'persen', teks: 'Persen' }, { nilai: 'rupiah', teks: 'Rupiah' }]} nilai={jenis} onUbah={(j) => { aturJenis(j); aturNilai(''); }} className="grid-cols-2" />
        <Isian label={jenis === 'persen' ? 'Berapa persen?' : 'Berapa rupiah tiap satuan?'} name={`aturan.${lama.length}`} inputMode="decimal" autoComplete="off" value={nilai} onChange={(e) => aturNilai(jenis === 'persen' ? e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) : angkaSaja(e.target.value) ? rupiah(Number(angkaSaja(e.target.value).slice(0, 8))) : '')} placeholder={jenis === 'persen' ? '10' : 'Rp0'} bantu={jenis === 'persen' ? 'Dari yang dibayar pembeli, sesudah diskon.' : 'Misalnya tiap 1 botol atau 1 orang.'} salah={salah[`aturan.${lama.length}`] ?? salah.aturan} />
      </>}
    </Formulir>
  );
}
function Aturan({ isi, onUbah }: { isi: AturanKomisi[]; onUbah: () => void }) {
  const { bisnis, muatUlang } = useRuang();
  const [tambah, aturTambah] = useState(!isi.length);
  const hapus = async (a: AturanKomisi) => { const h = await layanan.aturKomisi(bisnis.id, isi.filter((x) => x !== a)); if (!h.ok) { ingatkan(h.galat.pesan); return; } await muatUlang(); onUbah(); kabari('Aturannya dihapus'); };
  if (tambah) return <><FormAturan lama={isi} onBeres={() => { aturTambah(false); onUbah(); }} />{isi.length > 0 && <Button variant="secondary" onClick={() => aturTambah(false)}>Balik</Button>}</>;
  return (
    <>
      <ul className="grid gap-2">{isi.map((a) => <li key={a.id} className="flex items-center gap-3 rounded-3xl bg-abu p-4"><span className="min-w-0 flex-1"><b className="block">{tulisAturan(a)}</b><span className="block text-base text-sekunder">{DARI_KOMISI[a.dari]}. {siapaAturan(a)}</span></span><Button variant="putih" size="icon" aria-label={`Hapus aturan ${tulisAturan(a)}, ${siapaAturan(a)}`} onClick={() => hapus(a)}><Trash2Icon /></Button></li>)}</ul>
      {isi.length > 1 && <p className="text-base text-sekunder">Kalau ada yang cocok lebih dari satu, yang paling khusus dipakai. Nggak pernah numpuk.</p>}
      <Button size="lg" onClick={() => aturTambah(true)}><PlusIcon />Tambah aturan</Button>
    </>
  );
}
function Bagi({ k, orang, onBeres }: { k: KerjaanKomisi; orang: OrangKomisi[]; onBeres: () => void }) {
  const { cabang } = useRuang();
  const semua = [...k.orang.map((o) => ({ id: o.karyawan_id, nama: o.nama })), ...orang.filter((o) => o.kerja && !k.orang.some((x) => x.karyawan_id === o.id))];
  const [bagian, atur] = useState<Record<string, string>>(Object.fromEntries(k.orang.map((o) => [o.karyawan_id, String(o.persen)])));
  const jumlah = Object.values(bagian).reduce((a, n) => a + Number(n || 0), 0);
  return (
    <Formulir tombol="Simpan pembagian" kirim={() => layanan.bagiKomisi(cabang, k.id, { versi: k.versi, orang: Object.entries(bagian).filter(([, n]) => Number(n) > 0).map(([karyawan_id, n]) => ({ karyawan_id, persen: Number(n) })) })} onBeres={() => { onBeres(); kabari('Pembagiannya disimpan'); }}>
      {() => <>
        <ul className="grid gap-2">{semua.map((o) => <li key={o.id} className="flex items-center gap-4 rounded-3xl bg-abu p-3 pl-5"><b className="min-w-0 flex-1">{o.nama}</b><span className="flex items-center gap-2"><input aria-label={`Bagian ${o.nama} dalam persen`} inputMode="numeric" value={bagian[o.id] ?? ''} placeholder="0" onChange={(e) => atur({ ...bagian, [o.id]: angkaSaja(e.target.value).slice(0, 3) })} className="h-12 w-20 rounded-2xl border-2 border-tepi-isian bg-white px-3 text-right font-bold tabular-nums" />%</span></li>)}</ul>
        <p role="status" className={jumlah === 100 ? 'rounded-3xl bg-mint p-5' : 'rounded-3xl bg-krem p-5'}>Jumlahnya <b>{jumlah}%</b>. {jumlah === 100 ? 'Udah pas.' : 'Harus pas 100%.'}</p>
      </>}
    </Formulir>
  );
}
function KerjaanKomisiIni({ id, orang, judul, onBeres }: { id: string; orang: OrangKomisi[]; judul?: boolean; onBeres: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`komisi-kerja|${cabang}|${id}`, () => layanan.kerjaanKomisi(cabang, id));
  return <Ambil dari={dari}>{(k) => <>{judul && <p><b>{k.judul} {k.nomor}</b>, {rupiah(Number(k.total))}</p>}<Bagi key={k.versi} k={k} orang={orang} onBeres={onBeres} /></>}</Ambil>;
}
function Rincian({ o, isi, onUbah, onTutup }: { o: OrangKomisi; isi: KomisiCabang; onUbah: () => void; onTutup: () => void }) {
  const { cabang, boleh, peran } = useRuang();
  const [bayar, aturBayar] = useState(false);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const [bagi, aturBagi] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [n, pemilik] = [Number(o.sisa), peran === PEMILIK];
  async function cek() { aturSibuk(true); const h = await layanan.cekKomisi(cabang, o.id, o.sisa); aturSibuk(false); onUbah(); if (h.ok) kabari(`Komisi ${o.nama} udah dicek`); else ingatkan(h.galat.pesan); }
  if (bagi) return <><KerjaanKomisiIni id={bagi} judul orang={isi.orang} onBeres={() => { aturBagi(null); onUbah(); }} /><Button variant="secondary" onClick={() => aturBagi(null)}>Balik</Button></>;
  if (bayar) return (
    <>
      <Formulir tombol={`Bayar ${rupiah(n)}`} kirim={() => layanan.bayarKomisi(cabang, o.id, { sisa: o.sisa, cara })} onBeres={() => { onUbah(); onTutup(); kabari(`Komisi ${o.nama} udah dibayar`); }}>
        {() => <><div><p>Dibayar semuanya</p><UangBesar nilai={n} paling={3} /></div><PilihCara nilai={cara} onUbah={aturCara} /><p className="text-base text-sekunder">{cara === 'tunai' ? 'Diambil dari uang di laci, dan langsung masuk pengeluaran.' : 'Kirim dulu uangnya, terus tekan tombolnya. Langsung masuk pengeluaran.'}</p></>}
      </Formulir>
      <Button variant="secondary" onClick={() => aturBayar(false)}>Balik</Button>
    </>
  );
  return (
    <>
      <section className={n < 0 ? 'rounded-[2rem] bg-peach p-6' : 'rounded-[2rem] bg-krem p-6'}><h3>{n < 0 ? 'Kelebihan bayar' : 'Belum dibayar'}</h3><UangBesar nilai={Math.abs(n)} paling={3} />
        {n < 0 && <p className="pt-2">Notanya dibalikin sesudah komisinya dibayar. Kepotong sendiri dari komisi berikutnya.</p>}
        {o.dicek && n > 0 && <p className="pt-2">{o.dicek.cocok ? `Udah dicek ${o.dicek.oleh}, ${kapan(o.dicek.waktu)}.` : `Dicek ${o.dicek.oleh}, tapi angkanya berubah sesudah itu.`}</p>}
        {n > 0 && boleh('komisi') && <div className="flex flex-wrap gap-2 pt-5">{pemilik && <Button size="lg" onClick={() => aturBayar(true)}>Bayar</Button>}{!o.aku && !o.dicek?.cocok && <Button size="lg" variant={pemilik ? 'putih' : 'default'} disabled={sibuk} onClick={cek}>Tandai udah dicek</Button>}</div>}
      </section>
      <section className="grid gap-3"><h3 className="text-xl font-extrabold tracking-[-0.03em]">Catatannya</h3><Catatan id={o.id} kunci={o.sisa} onBagi={boleh('komisi') ? aturBagi : undefined} /></section>
    </>
  );
}
export default function Komisi() {
  const { cabang, bisnis, hak, peran, boleh } = useRuang();
  const pemilik = peran === PEMILIK;
  const dari = useAmbil(`komisi|${cabang}`, () => layanan.komisi(cabang));
  const aturan = useAmbil(`komisi-aturan|${bisnis.id}`, async () => (pemilik ? layanan.aturanKomisi(bisnis.id) : { ok: true as const, data: [] }));
  const [pilih, aturPilih] = useState<string | null>(null);
  const [atur, aturAtur] = useState(false);
  const [kerja, aturKerja] = useState<string | null>(null);
  const ulang = () => { dari.ulang(); aturan.ulang(); };
  return (
    <>
      <Ambil dari={dari}>{(d) => {
        const aku = d.orang.find((o) => o.aku);
        if (hak('komisi') === 'sendiri') return aku ? <div className="grid gap-4"><section className="animate-naik rounded-[2rem] bg-krem p-7 sm:p-9"><h2>{Number(aku.sisa) < 0 ? 'Dipotong dari komisi berikutnya' : 'Komisimu yang belum dibayar'}</h2><UangBesar nilai={Math.abs(Number(aku.sisa))} paling={3.75} /></section><section className="animate-naik rounded-[2rem] bg-white p-7 sm:p-9"><h2 className="pb-4 text-xl font-extrabold tracking-[-0.03em]">Catatannya</h2><Catatan id={aku.id} kunci={aku.sisa} /></section></div> : <Keadaan gambar="koin" judul="Belum ada komisimu">Komisi masuk sendiri waktu nota atau kerjaanmu lunas.</Keadaan>;
        const kosong = pemilik && !d.berhenti && aturan.data?.length === 0;
        const tombol = pemilik && !d.berhenti && <Button size="lg" variant={kosong ? 'default' : 'putih'} onClick={() => aturAtur(true)}>{kosong ? <PlusIcon /> : <SettingsIcon />}{kosong ? 'Bikin aturan komisi' : 'Aturan komisi'}</Button>;
        const punya = d.orang.some((o) => o.sisa !== '0');
        if (kosong && !punya) return <Keadaan gambar="koin" judul="Atur komisinya dulu" tindakan={tombol}>Mau persen atau rupiah, buat semua atau orang tertentu, bebas. Sesudah itu kehitung sendiri.</Keadaan>;
        if (!d.orang.length) return <Keadaan gambar="toko" judul="Belum ada karyawan di cabang ini" tindakan={tombol}>Komisi dihitung buat karyawan yang jualan atau ngerjain.</Keadaan>;
        const total = d.orang.reduce((a, o) => a + Math.max(Number(o.sisa), 0), 0);
        return (
          <div className="grid items-start gap-4">
            <section className="animate-naik flex flex-wrap items-end justify-between gap-5 rounded-[2rem] bg-krem p-7 sm:p-9"><div><h2>Komisi yang belum dibayar</h2><UangBesar nilai={total} paling={3.75} />{d.berhenti && <p className="max-w-[34rem] pt-2">Fiturnya lagi mati, jadi yang baru nggak dihitung. Yang ini masih bisa kamu bayar.</p>}</div>{tombol}</section>
            {d.belum_ada.length > 0 && <section className="animate-naik rounded-[2rem] bg-peach p-7 sm:p-9"><h2 className="text-xl font-extrabold tracking-[-0.03em]">Siapa yang ngerjain?</h2><p className="pt-1 pb-4">Kerjaan ini udah beres, tapi belum ada orangnya.</p><Daftar>{d.belum_ada.map((k, n) => <Baris key={k.id} n={n} judul={`${k.judul} ${k.nomor}`} ket={kapan(k.selesai)} kanan={<b>{rupiah(Number(k.total))}</b>} onTekan={() => aturKerja(k.id)} />)}</Daftar></section>}
            <Daftar>{d.orang.map((o, n) => <Baris key={o.id} n={n} judul={o.nama} ket={ket(o)} kanan={<><b className={Number(o.sisa) < 0 ? 'text-lg text-bahaya' : 'text-lg'}>{tulisSisa(Number(o.sisa))}</b><Cek o={o} /></>} onTekan={() => aturPilih(o.id)} />)}</Daftar>
            <Panel buka={!!pilih} onBuka={() => aturPilih(null)} judul={d.orang.find((o) => o.id === pilih)?.nama ?? ''}>{d.orang.filter((o) => o.id === pilih).map((o) => <Rincian key={o.id} o={o} isi={d} onUbah={ulang} onTutup={() => aturPilih(null)} />)}</Panel>
            {boleh('komisi') && <Panel buka={!!kerja} onBuka={() => aturKerja(null)} tengah judul="Siapa yang ngerjain?" ket="Kalau lebih dari satu orang, bagi persennya.">{kerja && <KerjaanKomisiIni id={kerja} orang={d.orang} onBeres={() => { aturKerja(null); ulang(); }} />}</Panel>}
          </div>
        );
      }}</Ambil>
      <Panel buka={atur} onBuka={aturAtur} judul="Aturan komisi" ket="Cuma berlaku buat nota dan kerjaan berikutnya. Yang udah kehitung nggak berubah.">{atur && <Ambil dari={aturan}>{(isi) => <Aturan key={isi.length} isi={isi} onUbah={ulang} />}</Ambil>}</Panel>
    </>
  );
}
