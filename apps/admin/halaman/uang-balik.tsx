'use client';
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckIcon, MinusIcon, XIcon } from 'lucide-react';
import { angkaSaja } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { BukaBalik, HasilUsulan, Pencairan, PengajuanBalik, RekeningTerbuka, StatusBalik } from '@bantu/data/tipe-admin';
import { ALASAN_BALIK } from '@bantu/data/uang-balik';
import { formatJam, formatPanjang, kapan } from '@bantu/data/waktu';
import { Formulir, Saklar, Saring, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

type Nada = 'aman' | 'tunggu' | 'penting' | 'biasa';
const STATUS: Record<StatusBalik, [Nada, string]> = { diajukan: ['penting', 'Perlu dicek'], dicek: ['tunggu', 'Lagi dicek'], kedua: ['penting', 'Nunggu orang kedua'], disetujui: ['penting', 'Perlu dikirim'], dikirim: ['aman', 'Udah dikirim'], ditolak: ['biasa', 'Ditolak'], dibatalin: ['biasa', 'Dibatalin'] };
const USUL: Record<HasilUsulan, [string, string]> = { layak: ['Layak dibalikin', 'bg-mint'], cek: ['Perlu dilihat dulu', 'bg-krem'], tidak: ['Nggak masuk aturan', 'bg-peach'] };
const JALAN: StatusBalik[] = ['diajukan', 'dicek', 'kedua', 'disetujui'];
const Tanda = ({ x }: { x: PengajuanBalik }) => <Lencana nada={x.telat ? 'penting' : STATUS[x.status][0]}>{x.telat ? `Telat, ${STATUS[x.status][1].toLowerCase()}` : STATUS[x.status][1]}</Lencana>;
const Isi2 = ({ nama, children }: { nama: string; children: ReactNode }) => <div className="flex justify-between gap-5"><dt className="text-sekunder">{nama}</dt><dd className="text-right font-bold">{children}</dd></div>;

/** Antrean uang balik. Yang paling lama nunggu selalu di atas. */
export function BagianUangBalik() {
  const dari = useAmbil('uang-balik', () => layanan.daftarUangBalik());
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  const [saring, aturSaring] = useState<'jalan' | 'kirim' | 'beres'>('jalan');
  return (
    <Ambil dari={dari}>{(semua) => {
      const isi = semua.filter((x) => (saring === 'kirim' ? x.status === 'disetujui' : saring === 'beres' ? !JALAN.includes(x.status) : JALAN.includes(x.status)));
      const urut = saring === 'beres' ? isi : isi.toSorted((a, b) => a.batas.localeCompare(b.batas));
      const x = semua.find((y) => y.id === buka);
      return <>
        <Saring label="Status uang balik" nilai={saring} onUbah={aturSaring} opsi={[{ nilai: 'jalan', teks: `Perlu diurus (${semua.filter((y) => JALAN.includes(y.status)).length})` }, { nilai: 'kirim', teks: 'Tinggal dikirim' }, { nilai: 'beres', teks: 'Udah beres' }]} />
        {urut.length ? <Daftar>{urut.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} judul={y.usaha} ket={`${ALASAN_BALIK[y.alasan]}, ${y.nomor}${JALAN.includes(y.status) && y.status !== 'disetujui' ? `. Janji ${formatPanjang(y.batas)}` : ''}`} kanan={<><b>{rupiah(Number(y.jumlah ?? y.total))}</b><Tanda x={y} /></>} />)}</Daftar> : <Keadaan gambar="koin" judul={saring === 'beres' ? 'Belum ada yang beres' : 'Nggak ada yang nunggu'}>Permintaan uang balik dari pelanggan muncul di sini.</Keadaan>}
        <Panel buka={!!x} onBuka={() => aturBuka(null)} judul={x?.usaha ?? 'Uang balik'} ket={x?.judul}>{x && <Kasus key={x.id} id={x.id} tanda={`${x.status}${x.versi}`} onUbah={dari.ulang} />}</Panel>
      </>;
    }}</Ambil>
  );
}
function Kasus({ id, tanda, onUbah }: { id: string; tanda: string; onUbah: () => void }) {
  const dari = useAmbil(`uang-balik|${id}|${tanda}`, () => layanan.bukaUangBalik(id));
  return <Ambil dari={dari}>{(d) => <IsiKasus d={d} onUbah={() => { dari.ulang(); onUbah(); }} />}</Ambil>;
}
function IsiKasus({ d, onUbah }: { d: BukaBalik; onUbah: () => void }) {
  const { boleh, jalankan } = useAdmin();
  const x = d.pengajuan;
  const atur = boleh('tagihan', 'atur');
  const [putus, aturPutus] = useState<'setuju' | 'tolak' | 'kembali' | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const jalan = async (kerja: () => ReturnType<typeof layanan.ambilUangBalik>, pesan: string) => { aturSibuk(true); const h = await jalankan(kerja); aturSibuk(false); if (h.ok) { kabari(pesan); aturPutus(null); } else ingatkan(h.galat.pesan); onUbah(); };
  const kedua = x.status === 'kedua';
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(x.jumlah ?? x.total))}</p><Tanda x={x} /></div>
    <dl className="grid gap-3 rounded-3xl bg-abu p-5">
      <Isi2 nama="Alasan">{ALASAN_BALIK[x.alasan]}</Isi2><Isi2 nama="Tagihan">{x.nomor}, {rupiah(Number(x.total))}</Isi2><Isi2 nama="Diminta">{x.oleh_tim ? 'Tim' : 'Pelanggan'}, {kapan(x.dibuat)}</Isi2>
      {JALAN.includes(x.status) && <Isi2 nama="Dijanjikan">{formatPanjang(x.batas)}</Isi2>}{x.pegang && <Isi2 nama="Yang ngecek">{x.pegang}</Isi2>}
      <Isi2 nama="Dikirim ke">{x.tujuan === 'saldo' ? 'Saldo' : x.rekening ? `${x.rekening.bank}, akhiran ${x.rekening.akhir}` : 'Rekening belum diisi'}</Isi2>
      {Number(x.potongan) > 0 && <Isi2 nama="Biaya pemasok">{rupiah(Number(x.potongan))}</Isi2>}
    </dl>
    {x.cerita && <div><p className="text-base text-sekunder">Ceritanya</p><p className="wrap-anywhere whitespace-pre-wrap">{x.cerita}</p></div>}
    {x.ulang && <p className="rounded-3xl bg-krem p-5"><b className="block">Minta dicek ulang</b>{x.catatan_ulang}</p>}
    <section aria-label="Yang kecatat"><h3 className="pb-3 text-lg font-extrabold">Yang kecatat</h3><ul className="grid gap-3">{d.fakta.map((f) => <li key={f.nama} className="flex items-start gap-3"><span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', f.cocok === null ? 'bg-abu' : f.cocok ? 'bg-terang' : 'bg-peach')}>{f.cocok === null ? <MinusIcon className="size-3.5" aria-hidden /> : f.cocok ? <CheckIcon className="size-3.5" strokeWidth={3.5} aria-label="Cocok" /> : <XIcon className="size-3.5" strokeWidth={3.5} aria-label="Nggak cocok" />}</span><span className="leading-snug"><span className="block text-base text-sekunder">{f.nama}</span>{f.isi}</span></li>)}</ul></section>
    {['diajukan', 'dicek', 'kedua'].includes(x.status) && <p className={cn('rounded-3xl p-5', USUL[d.usulan.hasil][1])}><b className="block">{USUL[d.usulan.hasil][0]}</b>{Number(d.usulan.jumlah) > 0 ? `Usulannya ${rupiah(Number(d.usulan.jumlah))}. ` : d.usulan.hasil === 'cek' ? 'Jumlahnya kamu yang tentuin. ' : ''}Paling banyak {rupiah(Number(d.usulan.paling_banyak))}.</p>}
    <Ringkas d={d} onUbah={onUbah} />
    {x.jawaban && <div><p className="text-base text-sekunder">Jawaban ke pelanggan{x.diputus && `, dari ${x.diputus.oleh}`}{x.kedua && ` dan ${x.kedua}`}</p><p>{x.jawaban}</p>{x.sendiri && <p className="pt-1 text-base text-sekunder">Diputusin sendirian karena belum ada orang lain yang punya izinnya.</p>}</div>}
    {(x.status === 'diajukan' || (x.status === 'dicek' && !x.pegang)) && boleh('tagihan', 'ubah') && <Button size="lg" disabled={sibuk} onClick={() => void jalan(() => layanan.ambilUangBalik(x.id, x.versi), 'Sekarang kamu yang ngecek')}>Ambil dan cek</Button>}
    {(x.status === 'dicek' || kedua) && !atur && <p className="rounded-2xl bg-abu px-5 py-4">Yang bisa mutusin cuma peran dengan izin atur tagihan.</p>}
    {kedua && atur && !putus && <p className="rounded-2xl bg-krem px-5 py-4">Jumlahnya {rupiah(Number(d.batas_dua_orang))} atau lebih, jadi perlu dua orang. {x.olehku && d.ada_orang_lain ? 'Kamu yang pertama, tinggal nunggu temanmu.' : 'Cek lagi, baru setujui.'}</p>}
    {(x.status === 'dicek' || kedua) && atur && !putus && <div className="flex flex-wrap gap-2">{kedua ? (!x.olehku || !d.ada_orang_lain) && <TombolYakin className="bg-hijau text-white" teks="Setujui juga" yakin={`Yakin? ${rupiah(Number(x.jumlah))}`} onYakin={() => jalan(() => layanan.putuskanUangBalik(x.id, { apa: 'setuju', alasan: '', versi: x.versi }), 'Disetujui, tinggal dikirim')} /> : <Button onClick={() => aturPutus('setuju')}>Setujui</Button>}{kedua && <Button variant="secondary" onClick={() => aturPutus('kembali')}>Minta cek lagi</Button>}<Button variant="ghost" className="text-bahaya" onClick={() => aturPutus('tolak')}>Tolak</Button></div>}
    {putus && <Putuskan key={putus} d={d} apa={putus} onBatal={() => aturPutus(null)} onBeres={(p) => { aturPutus(null); kabari(p); onUbah(); }} />}
    {x.status === 'disetujui' && x.balik_id && <Kirim x={x} atur={atur} onUbah={onUbah} />}
    {x.status === 'dikirim' && <section className="grid gap-3 rounded-3xl bg-mint p-5"><p><b className="block">Udah dikirim lewat {x.cara || 'Saldo'}</b>{x.bukti && `Bukti ${x.bukti}`}{x.dikirim && `, ${kapan(x.dikirim)}`}</p>{atur && x.tujuan === 'rekening' && x.balik_id && <TombolYakin className="justify-self-start px-0" teks="Transfernya gagal?" yakin="Ya, harus dikirim lagi" onYakin={() => jalan(async () => { const h = await layanan.ulangUangBalik(x.balik_id!); return h.ok ? { ok: true, data: x } : h; }, 'Balik ke yang perlu dikirim')} />}</section>}
  </>;
}
/** Ringkasan AI cuma bantuan baca. Kalau beda sama usulan server, dibilang terang-terangan. */
function Ringkas({ d, onUbah }: { d: BukaBalik; onUbah: () => void }) {
  const { boleh } = useAdmin();
  const r = d.ringkasan;
  const isi = (judul: string, b: string[]) => b.length > 0 && <div><b>{judul}</b><ul className="grid list-disc gap-1.5 pt-1.5 pl-5">{b.map((t) => <li key={t}>{t}</li>)}</ul></div>;
  if (!r && !(d.bisa_ringkas && boleh('tagihan', 'ubah'))) return null;
  return (
    <section aria-label="Ringkasan AI" className="grid gap-4 rounded-3xl bg-biru p-5">
      <p><b className="block">Ringkasan AI</b>{r ? r.ringkas : 'Biar cepat paham kasusnya. Yang mutusin tetap kamu.'}</p>
      {r && <>{isi('Yang mendukung', r.mendukung)}{isi('Yang perlu dicek', r.perlu_dicek)}{isi('Tanyain ke pelanggannya', r.tanya)}
        <p><b>Saran AI: {USUL[r.saran][0].toLowerCase()}.</b> {r.saran !== d.usulan.hasil ? 'Ini beda sama hitungan dari catatan. Percaya catatannya dulu, terus cek lagi.' : 'Sama kayak hitungan dari catatan.'}</p>
        <p className="text-base text-sekunder">{r.basi ? 'Datanya udah berubah sejak diringkas.' : `Diringkas ${kapan(r.dibuat)}.`} AI bisa salah.</p></>}
      {d.bisa_ringkas && boleh('tagihan', 'ubah') && <Formulir tombol={r ? 'Ringkasin lagi' : 'Ringkasin'} ragam="secondary" kirim={() => layanan.ringkasUangBalik(d.pengajuan.id)} onBeres={() => { kabari('Ringkasannya udah jadi'); onUbah(); }}>{() => null}</Formulir>}
    </section>
  );
}
function Putuskan({ d, apa, onBatal, onBeres }: { d: BukaBalik; apa: 'setuju' | 'tolak' | 'kembali'; onBatal: () => void; onBeres: (pesan: string) => void }) {
  const x = d.pengajuan;
  const alat = x.alasan === 'batal_alat' || x.alasan === 'alat_rusak';
  const tarik = !alat && !['dobel', 'ditahan'].includes(x.alasan);
  const [cabut, aturCabut] = useState(!alat && x.alasan !== 'dobel');
  const [jumlah, aturJumlah] = useState(Number(d.usulan.jumlah) > 0 ? d.usulan.jumlah : '');
  const beda = apa === 'setuju' && d.usulan.hasil === 'tidak';
  return <div className="grid gap-3 rounded-3xl bg-abu p-5">
    <Formulir<PengajuanBalik> tombol={{ setuju: `Setujui ${jumlah ? rupiah(Number(jumlah)) : ''}`, tolak: 'Tolak permintaannya', kembali: 'Balikin buat dicek' }[apa]} ragam={apa === 'tolak' ? 'destructive' : 'default'} onBeres={(h) => onBeres(apa === 'tolak' ? 'Pelanggannya udah dikabarin' : apa === 'kembali' ? 'Balik ke yang lagi dicek' : h.status === 'kedua' ? 'Tinggal nunggu orang kedua' : h.status === 'dikirim' ? 'Udah masuk ke Saldonya' : 'Disetujui, tinggal dikirim')}
      kirim={(f) => layanan.putuskanUangBalik(x.id, { apa, alasan: f('alasan'), versi: x.versi, ...(apa === 'setuju' && { jumlah, potongan: angkaSaja(f('potongan')) || '0', cabut }) })}>{(s) => <>
      {beda && <p className="rounded-2xl bg-peach px-5 py-4">Menurut catatan ini nggak masuk aturan. Kalau tetap disetujui, tulis alasan yang jelas.</p>}
      {apa === 'setuju' && <><Isian label="Berapa yang dibalikin?" name="jumlah" inputMode="numeric" value={jumlah && rupiah(Number(jumlah))} onChange={(e) => aturJumlah(angkaSaja(e.target.value).slice(0, 12))} bantu={`Paling banyak ${rupiah(Number(d.usulan.paling_banyak))}.`} salah={s.jumlah} />
        {x.alasan === 'batal_alat' && <Isian label="Biaya dari pemasok" opsional name="potongan" inputMode="numeric" bantu="Cuma kalau alatnya udah dibeli dan pemasoknya beneran motong. Pelanggan ikut lihat." salah={s.potongan} />}
        {alat && <Saklar nama="Barangnya udah balik ke kamu" ket="Nyalain kalau barangnya sempat dikirim. Stoknya ikut balik." nyala={cabut} onUbah={aturCabut} />}
        {tarik && <Saklar nama="Tarik juga yang dibeli" ket="Berlaku kalau uangnya dibalikin semua." nyala={cabut} onUbah={aturCabut} />}
        {s.cabut && <p role="alert" className="font-bold text-bahaya">{s.cabut}</p>}</>}
      <IsianPanjang label={apa === 'kembali' ? 'Apa yang perlu dicek lagi?' : 'Penjelasan buat pelanggan'} name="alasan" maxLength={300} salah={s.alasan} />
    </>}</Formulir>
    <Button variant="ghost" onClick={onBatal}>Kembali</Button>
  </div>;
}
/** Nomornya dibuka dulu, baru bisa bilang udah dikirim. Siapa yang buka ikut tercatat. */
function BukaNomor({ id, ket, onBuka }: { id: string; ket: string; onBuka: () => void }) {
  const [r, aturR] = useState<RekeningTerbuka | null>(null);
  return r ? <dl className="grid gap-3 rounded-2xl bg-white p-5"><Isi2 nama="Bank">{r.bank}</Isi2><Isi2 nama="Nomor"><span className="text-xl tabular-nums select-all">{r.nomor}</span></Isi2><Isi2 nama="Atas nama">{r.pemilik}</Isi2><Isi2 nama="Kirim pas">{rupiah(Number(r.jumlah))}</Isi2></dl>
    : <Formulir tombol="Buka nomor rekening" ragam="secondary" kirim={() => layanan.bukaRekening(id)} onBeres={(h) => { aturR(h); onBuka(); }}>{() => <p className="text-base">{ket}</p>}</Formulir>;
}
const Bukti = ({ s }: { s: Record<string, string> }) => <><Isian label="Dikirim lewat" name="cara" maxLength={40} placeholder="Transfer BCA" salah={s.cara} /><Isian label="Nomor bukti" name="bukti" maxLength={60} autoComplete="off" salah={s.bukti} bantu="Dari bukti transfer. Pelanggan ikut lihat." /></>;
function Kirim({ x, atur, onUbah }: { x: PengajuanBalik; atur: boolean; onUbah: () => void }) {
  const { jalankan } = useAdmin();
  const [buka, aturBuka] = useState(false);
  const batal = async () => { const h = await jalankan(() => layanan.batalUangBalik(x.balik_id!)); if (h.ok) kabari('Uang baliknya dibatalin'); else ingatkan(h.galat.pesan); onUbah(); };
  const r = x.rekening;
  return (
    <section aria-label="Kirim uangnya" className="grid gap-5 rounded-3xl bg-krem p-5">
      <p><b className="block">Kirim {rupiah(Number(x.jumlah))}</b>{x.gagal ? 'Kiriman sebelumnya gagal. Pastiin rekeningnya udah dibetulin.' : !r ? 'Pelanggannya belum ngisi rekening. Udah dikabarin di halamannya.' : !r.siap ? `Rekeningnya baru diganti. Bisa dikirim mulai ${formatPanjang(r.siap_pada)}, jam ${formatJam(r.siap_pada)}.` : 'Transfer sendiri dulu, baru isi buktinya.'}</p>
      {atur && r?.siap && <><BukaNomor id={x.id} ket="Yang buka nomornya ikut kecatat." onBuka={() => aturBuka(true)} />{buka && <Formulir tombol="Udah aku kirim" kirim={(d) => layanan.kirimUangBalik(x.balik_id!, d('cara'), d('bukti'))} onBeres={() => { kabari('Pelanggannya udah dikabarin'); onUbah(); }}>{(s) => <Bukti s={s} />}</Formulir>}</>}
      {atur && <TombolYakin className="justify-self-start px-0" teks="Nggak jadi dibalikin" yakin="Ya, nggak jadi" onYakin={batal} />}
    </section>
  );
}

const CAIR: Record<Pencairan['status'], [Nada, string]> = { diminta: ['penting', 'Perlu dicek'], disetujui: ['penting', 'Perlu dikirim'], dikirim: ['aman', 'Udah dikirim'], ditolak: ['biasa', 'Ditolak'], gagal: ['biasa', 'Gagal dikirim'], dibatalin: ['biasa', 'Dibatalin'] };
/** Saldo yang mau dicairkan. Totalnya utang ke pelanggan, bukan untung. */
export function BagianPencairan() {
  const dari = useAmbil('pencairan', () => layanan.daftarPencairan());
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  return (
    <Ambil dari={dari}>{(d) => {
      const x = d.daftar.find((y) => y.id === buka);
      const lewat = Number(d.awas) > 0 && Number(d.total_saldo) >= Number(d.awas);
      return <>
        <section className={cn('mb-5 rounded-[2rem] p-7', lewat ? 'bg-peach' : 'bg-white')}><h2 className="font-bold">Saldo pelanggan yang kita pegang</h2><p className="text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(Number(d.total_saldo))}</p><p className="pt-1 text-sekunder">{lewat ? `Udah lewat ${rupiah(Number(d.awas))}. Tanyain izinnya ke orang hukum dulu sebelum nambah.` : 'Ini uang mereka, bukan pendapatan kita.'}{!d.nyala && ' Saldo lagi dimatiin di Pengaturan.'}</p></section>
        {d.daftar.length ? <Daftar>{d.daftar.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} judul={y.usaha} ket={`${y.bank}, akhiran ${y.akhir}. ${kapan(y.dibuat)}`} kanan={<><b>{rupiah(Number(y.jumlah))}</b><Lencana nada={CAIR[y.status][0]}>{CAIR[y.status][1]}</Lencana></>} />)}</Daftar> : <Keadaan gambar="koin" judul="Belum ada pencairan">Pelanggan yang mau narik Saldonya muncul di sini.</Keadaan>}
        <Panel buka={!!x} onBuka={() => aturBuka(null)} judul={x?.usaha ?? 'Pencairan'} ket={x && `${x.bank}, akhiran ${x.akhir}`}>{x && <IsiCair key={x.id + x.status} x={x} onUbah={dari.ulang} />}</Panel>
      </>;
    }}</Ambil>
  );
}
function IsiCair({ x, onUbah }: { x: Pencairan; onUbah: () => void }) {
  const { boleh } = useAdmin();
  const [buka, aturBuka] = useState(false);
  const [tolak, aturTolak] = useState(false);
  const atur = boleh('tagihan', 'atur');
  const beres = (p: string) => { kabari(p); onUbah(); };
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-3xl font-extrabold tracking-[-0.045em] tabular-nums">{rupiah(Number(x.jumlah))}</p><Lencana nada={CAIR[x.status][0]}>{CAIR[x.status][1]}</Lencana></div>
    {x.diputus && <p className="text-sekunder">Diputusin {x.diputus.oleh}, {kapan(x.diputus.waktu)}.{x.sendiri && ' Sendirian, karena belum ada orang lain.'}</p>}
    {x.jawaban && <p className="rounded-2xl bg-abu px-5 py-4">{x.jawaban}</p>}
    {x.dikirim && <p className="rounded-3xl bg-mint p-5"><b className="block">Dikirim lewat {x.cara}</b>Bukti {x.bukti}, {kapan(x.dikirim.waktu)}, dicatat {x.dikirim.oleh}.</p>}
    {x.status === 'diminta' && atur && !tolak && <Formulir tombol="Setujui" kirim={() => layanan.putuskanPencairan(x.id, { setuju: true, alasan: '', versi: x.versi })} onBeres={() => beres('Disetujui, tinggal dikirim')}>{() => <p>Uangnya udah ditahan dari Saldonya, jadi nggak bisa dipakai dua kali.</p>}</Formulir>}
    {x.status === 'disetujui' && atur && !tolak && <section className="grid gap-5 rounded-3xl bg-krem p-5"><BukaNomor id={x.id} ket="Transfer sendiri dulu, baru isi buktinya. Yang buka nomornya ikut kecatat." onBuka={() => aturBuka(true)} />{buka && <Formulir tombol="Udah aku kirim" kirim={(d) => layanan.kirimPencairan(x.id, { cara: d('cara'), bukti: d('bukti'), versi: x.versi })} onBeres={() => beres('Pelanggannya udah dikabarin')}>{(s) => <Bukti s={s} />}</Formulir>}</section>}
    {['diminta', 'disetujui', 'dikirim'].includes(x.status) && atur && (tolak ? <Formulir tombol={x.status === 'diminta' ? 'Tolak' : 'Tandai gagal'} ragam="destructive" kirim={(d) => (x.status === 'diminta' ? layanan.putuskanPencairan(x.id, { setuju: false, alasan: d('alasan'), versi: x.versi }) : layanan.gagalPencairan(x.id, d('alasan'), x.versi))} onBeres={() => beres('Uangnya balik ke Saldo pelanggan')}>{(s) => <IsianPanjang label="Kenapa?" name="alasan" bantu="Pelanggan bisa baca ini." maxLength={300} salah={s.alasan} />}</Formulir> : <Button variant="ghost" className="text-bahaya" onClick={() => aturTolak(true)}>{x.status === 'diminta' ? 'Tolak' : 'Transfernya gagal'}</Button>)}
  </>;
}
