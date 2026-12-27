'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih, IsianSandi } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { idBaru } from '@bantu/data/hitung';
import { ALAMAT, PENGATURAN } from '@bantu/data/pengaturan';
import type { AlasanBalik, CairSaldo, Pembayaran, PermintaanBalik, RekeningKu, TujuanBalik, UangBalikKu, UntukBayar } from '@bantu/data/tipe';
import { ALASAN_BALIK, alasanBisa, aturanSebelumBayar, BANK, bisaMintaBalik, GERAK_SALDO, kabarBalik, lagiJalan, rekeningSiap, STATUS_BALIK, STATUS_CAIR, TANPA_CERITA } from '@bantu/data/uang-balik';
import { angkaSaja, formatJam, formatPanjang, Formulir, TombolYakin } from './alat';
import { contoh, layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

const TUJUAN = [{ nilai: 'rekening', teks: 'Rekening' }, { nilai: 'saldo', teks: 'Saldo' }] as const;
const useUangBalik = () => { const { bisnis } = useRuang(); return useAmbil('uang-balik', () => layanan.uangBalik(bisnis.id)); };

/** Satu baris yang dibaca sebelum bayar, sama di semua yang dijual. */
export const AturanBalik = ({ untuk }: { untuk: UntukBayar }) => <p className="text-base text-sekunder">{aturanSebelumBayar(untuk)} <a href={`${ALAMAT.web}/syarat`} target="_blank" rel="noopener noreferrer" className="font-bold text-hijau underline underline-offset-4">Baca syaratnya</a></p>;

/** Cuma muncul kalau saldonya cukup buat seluruh tagihan. */
export const PakaiSaldo = (d: { p: Pembayaran; sibuk: boolean; onPakai: () => void }) => (PENGATURAN.saldo.nyala ? <IsiPakaiSaldo {...d} /> : null);
function IsiPakaiSaldo({ p, sibuk, onPakai }: { p: Pembayaran; sibuk: boolean; onPakai: () => void }) {
  const { data } = useUangBalik();
  return data && Number(data.saldo) >= Number(p.total) ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-mint p-5"><p><b className="block">Saldomu cukup</b>Ada {rupiah(Number(data.saldo))}</p><Button variant="putih" disabled={sibuk} onClick={onPakai}>Bayar pakai saldo</Button></div> : null;
}

/** Di bawah tagihan yang udah dibayar: ajukan, atau lihat udah sampai mana. */
export function AjukanBalik({ p, onUbah }: { p: Pembayaran; onUbah?: () => void }) {
  const dari = useUangBalik();
  const [isi, aturIsi] = useState(false);
  if (!dari.data) return null;
  const kini = dari.data.daftar.find((b) => b.pembayaran === p.id && b.status !== 'dibatalin');
  if (isi) return <FormMinta p={p} onBatal={() => aturIsi(false)} onBeres={() => { aturIsi(false); dari.ulang(); onUbah?.(); kabari('Permintaanmu udah kami terima'); }} />;
  return <>
    {kini && <div className="rounded-3xl bg-krem p-5"><p className="flex flex-wrap items-center justify-between gap-2"><b>Uang balik</b><Lencana nada={STATUS_BALIK[kini.status][1]}>{STATUS_BALIK[kini.status][0]}</Lencana></p><p className="pt-1">{kabarBalik(kini, dari.data.rekening)}</p></div>}
    {bisaMintaBalik(p, dari.data.daftar) && <Button variant="ghost" className="justify-self-start" onClick={() => aturIsi(true)}>Minta uang balik</Button>}
  </>;
}
function FormMinta({ p, onBatal, onBeres }: { p: Pembayaran; onBatal: () => void; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const alasan = alasanBisa(p);
  const [pilih, aturPilih] = useState<AlasanBalik>(alasan[0]!);
  const [tujuan, aturTujuan] = useState<TujuanBalik>('rekening');
  return (
    <section className="rounded-[2rem] bg-abu p-5 sm:p-6" aria-label="Minta uang balik">
      <h3 className="pb-4 text-xl font-extrabold tracking-[-0.03em]">Minta uang balik</h3>
      <Formulir<UangBalikKu> tombol="Kirim permintaan" onBeres={onBeres} kirim={(d) => layanan.mintaBalik(bisnis.id, { pembayaran: p.id, alasan: pilih, cerita: d('cerita'), tujuan })}>
        {(salah) => <>
          <IsianPilih label="Kenapa?" value={pilih} onChange={(e) => aturPilih(e.target.value as AlasanBalik)} salah={salah.alasan}>{alasan.map((a) => <option key={a} value={a}>{ALASAN_BALIK[a]}</option>)}</IsianPilih>
          <IsianPanjang label="Ceritain dikit" opsional={TANPA_CERITA.includes(pilih)} name="cerita" rows={3} maxLength={1000} placeholder="Apa yang terjadi?" salah={salah.cerita} />
          {PENGATURAN.saldo.nyala && <Pilihan nama="tujuan_balik" label="Uangnya dikirim ke mana?" opsi={TUJUAN} nilai={tujuan} onUbah={aturTujuan} className="grid-cols-2 [&>legend]:col-span-2" />}
          {salah.tujuan && <p role="alert" className="font-bold text-bahaya">{salah.tujuan}</p>}
          <p className="text-base text-sekunder">Kami cek paling lama {PENGATURAN.balik.cekHari} hari. Jumlahnya kami hitung dari catatan bayarmu.</p>
          <Button type="button" variant="ghost" onClick={onBatal}>Kembali</Button>
        </>}
      </Formulir>
    </section>
  );
}

/** Rekening, saldo, dan semua permintaan uang balik. Cuma buat pemilik. */
export function UangBalikKuBagian({ onLihatBayar }: { onLihatBayar: () => void }) {
  const dari = useUangBalik();
  const [lihat, aturLihat] = useState<string | null>(null);
  const [atur, aturAtur] = useState<'rekening' | 'cair' | null>(null);
  const beres = (pesan: string) => { aturAtur(null); dari.ulang(); kabari(pesan); };
  return <Ambil dari={dari}>{(d) => {
    const b = d.daftar.find((x) => x.id === lihat), c = d.cair.find((x) => x.id === lihat);
    const adaSaldo = PENGATURAN.saldo.nyala || Number(d.saldo) > 0 || d.gerak.length > 0;
    return <div className="grid gap-4">
      <div className={cn('grid gap-4', adaSaldo && 'lg:grid-cols-2')}>
        {adaSaldo && <section className="flex animate-naik flex-col rounded-[2rem] bg-hijau p-7 text-white sm:p-9"><h2 className="font-bold">Saldo dari uang balik</h2><p className="text-5xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(Number(d.saldo))}</p><p className="pt-2 pb-6">Bisa buat bayar tagihan BantuUMKM, atau dicairkan ke rekeningmu.</p>{Number(d.saldo) > 0 && <Button variant="terang" className="mt-auto self-start" onClick={() => aturAtur(d.rekening ? 'cair' : 'rekening')}>Cairkan</Button>}</section>}
        <KartuRekening r={d.rekening} onAtur={() => aturAtur('rekening')} />
      </div>
      <h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Permintaanku</h2>
      {d.daftar.length ? <Daftar>{d.daftar.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} judul={x.judul} ket={`${ALASAN_BALIK[x.alasan]}, ${formatPanjang(x.dibuat)}`} kanan={<>{x.jumlah && <b>{rupiah(Number(x.jumlah))}</b>}<Lencana nada={STATUS_BALIK[x.status][1]}>{STATUS_BALIK[x.status][0]}</Lencana></>} onTekan={() => aturLihat(x.id)} />)}</Daftar>
        : <Keadaan gambar="koin" judul="Belum ada permintaan" tindakan={<Button onClick={onLihatBayar}>Lihat riwayat bayar</Button>}>Ada yang salah bayar atau nggak jadi? Buka tagihannya, terus tekan Minta uang balik.</Keadaan>}
      {d.cair.length > 0 && <><h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Pencairan</h2><Daftar>{d.cair.map((x) => <Baris key={x.id} judul={`${x.bank} ${x.akhir}`} ket={formatPanjang(x.dibuat)} kanan={<><b>{rupiah(Number(x.jumlah))}</b><Lencana nada={STATUS_CAIR[x.status][1]}>{STATUS_CAIR[x.status][0]}</Lencana></>} onTekan={() => aturLihat(x.id)} />)}</Daftar></>}
      {d.gerak.length > 0 && <><h2 className="px-2 pt-5 text-2xl font-extrabold tracking-[-0.035em]">Catatan saldo</h2><Daftar>{d.gerak.map((x) => <Baris key={`${x.waktu}${x.jenis}`} judul={GERAK_SALDO[x.jenis]} ket={`${x.ket ? `${x.ket}, ` : ''}${formatPanjang(x.waktu)}`} kanan={<b className="tabular-nums">{Number(x.jumlah) < 0 ? '-' : '+'}{rupiah(Math.abs(Number(x.jumlah)))}</b>} />)}</Daftar></>}
      <Panel buka={atur === 'rekening'} onBuka={() => aturAtur(null)} tengah judul={d.rekening ? 'Ganti rekening' : 'Isi rekening'} ket="Dipakai cuma buat ngirim uang ke kamu.">{atur === 'rekening' && <FormRekening r={d.rekening} onBeres={() => beres('Rekeningnya udah kesimpan')} />}</Panel>
      <Panel buka={atur === 'cair'} onBuka={() => aturAtur(null)} tengah judul="Cairkan saldo" ket={d.rekening ? `Ke ${d.rekening.bank} yang akhirannya ${d.rekening.akhir}` : undefined}>{atur === 'cair' && <FormCair saldo={d.saldo} onBeres={() => beres('Permintaannya udah masuk')} />}</Panel>
      <Panel buka={!!b || !!c} onBuka={() => aturLihat(null)} judul={b?.judul ?? 'Pencairan saldo'} ket={b?.nomor}>{b ? <RincianBalik key={b.versi} b={b} rekening={d.rekening} onUbah={dari.ulang} onRekening={() => { aturLihat(null); aturAtur('rekening'); }} /> : c && <RincianCair c={c} onUbah={dari.ulang} />}</Panel>
    </div>;
  }}</Ambil>;
}
const KartuRekening = ({ r, onAtur }: { r: RekeningKu | null; onAtur: () => void }) => (
  <section className={cn('flex animate-naik flex-wrap items-center justify-between gap-5 rounded-[2rem] p-7 sm:p-9', r ? 'bg-white' : 'bg-krem')}>
    <div><h2 className="text-2xl font-extrabold tracking-[-0.035em]">{r ? `${r.bank}, akhiran ${r.akhir}` : 'Rekeningmu belum diisi'}</h2><p className="pt-1 text-sekunder">{!r ? 'Isi dulu, biar uang baliknya bisa kami kirim.' : rekeningSiap(r) ? 'Uang balik dikirim ke sini.' : `Baru diganti. Bisa dipakai mulai ${formatPanjang(r.siap)}, jam ${formatJam(r.siap)}.`}</p></div>
    <Button variant={r ? 'secondary' : 'default'} onClick={onAtur}>{r ? 'Ganti' : 'Isi rekening'}</Button>
  </section>
);
function FormRekening({ r, onBeres }: { r: RekeningKu | null; onBeres: () => void }) {
  const { bisnis } = useRuang();
  return (
    <Formulir<UangBalikKu> tombol="Simpan rekening" onBeres={onBeres} kirim={(d) => layanan.aturRekening(bisnis.id, { bank: d('bank'), nomor: d('nomor'), pemilik: d('pemilik'), kata_sandi: d('kata_sandi') })}>
      {(salah) => <>
        <IsianPilih label="Bank atau dompet" name="bank" defaultValue={r?.bank ?? ''} salah={salah.bank}><option value="" disabled>Pilih dulu</option>{BANK.map((x) => <option key={x}>{x}</option>)}</IsianPilih>
        <Isian label="Nomornya" name="nomor" inputMode="numeric" autoComplete="off" maxLength={30} salah={salah.nomor} />
        <Isian label="Nama pemiliknya" name="pemilik" autoComplete="off" maxLength={80} bantu="Persis kayak yang muncul di aplikasi banknya." salah={salah.pemilik} />
        <IsianSandi label="Kata sandi BantuUMKM" name="kata_sandi" autoComplete="current-password" bantu="Biar yang ganti beneran kamu." salah={salah.kata_sandi} />
        {r && <p className="rounded-2xl bg-krem px-5 py-4">Demi keamanan, rekening baru bisa dikirimi sesudah {PENGATURAN.saldo.rekeningJam} jam.</p>}
      </>}
    </Formulir>
  );
}
function FormCair({ saldo, onBeres }: { saldo: string; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  return (
    <Formulir<UangBalikKu> tombol="Cairkan" onBeres={onBeres} kirim={(d) => layanan.cairkan(bisnis.id, { jumlah: angkaSaja(d('jumlah')), kata_sandi: d('kata_sandi'), id_kirim })}>
      {(salah) => <>
        <Isian label="Berapa?" name="jumlah" inputMode="numeric" defaultValue={saldo} bantu={`Saldomu ${rupiah(Number(saldo))}. Langsung ditahan sampai uangnya dikirim.`} salah={salah.jumlah} />
        <IsianSandi label="Kata sandi BantuUMKM" name="kata_sandi" autoComplete="current-password" salah={salah.kata_sandi} />
      </>}
    </Formulir>
  );
}

const LANGKAH = [['diajukan', 'Permintaan masuk'], ['dicek', 'Lagi dicek tim'], ['disetujui', 'Disetujui'], ['dikirim', 'Uangnya dikirim']] as const;
function RincianBalik({ b, rekening, onUbah, onRekening }: { b: PermintaanBalik; rekening: RekeningKu | null; onUbah: () => void; onRekening: () => void }) {
  const { bisnis } = useRuang();
  const [ulang, aturUlang] = useState(false);
  const langkah = async (isi: { apa: 'batal' | 'tujuan'; tujuan?: TujuanBalik }, pesan: string) => { const h = await layanan.langkahBalik(bisnis.id, b.id, { ...isi, versi: b.versi }); onUbah(); if (h.ok) kabari(pesan); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); };
  const ke = LANGKAH.findIndex(([k]) => k === b.status);
  const majukan = (tolak = false) => { if (!contoh?.majukanBalik(bisnis.id, b.id, tolak)) ingatkan('Isi rekeningnya dulu'); onUbah(); };
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">{b.jumlah ? <p className="text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(Number(b.jumlah))}</p> : <p>{ALASAN_BALIK[b.alasan]}</p>}<Lencana nada={STATUS_BALIK[b.status][1]}>{STATUS_BALIK[b.status][0]}</Lencana></div>
    <p className={cn('rounded-3xl p-5', b.status === 'dikirim' ? 'bg-mint' : 'bg-krem')}>{kabarBalik(b, rekening)}</p>
    {ke >= 0 && <ol className="grid gap-4">{LANGKAH.map(([k, t], n) => <li key={k} className={cn('flex items-center gap-4', n > ke && 'text-sekunder')}><span className={cn('grid size-7 shrink-0 place-items-center rounded-full', n <= ke ? 'bg-terang text-teks' : 'bg-abu')}>{n <= ke && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span><b>{t}</b></li>)}</ol>}
    {b.jawaban && <div><p className="text-base text-sekunder">Jawaban kami</p><p>{b.jawaban}</p></div>}
    {Number(b.potongan) > 0 && <p>Dipotong {rupiah(Number(b.potongan))}, biaya yang ditagih pemasoknya karena alatnya udah dibeli.</p>}
    {b.status === 'dikirim' && b.bukti && <p className="rounded-2xl bg-abu px-5 py-4"><b className="block">{b.cara}</b>Bukti {b.bukti}{b.dikirim && `, ${formatPanjang(b.dikirim)}`}</p>}
    {b.cerita && <div><p className="text-base text-sekunder">Ceritamu</p><p className="whitespace-pre-wrap">{b.cerita}</p></div>}
    {lagiJalan(b) && b.tujuan === 'rekening' && (!rekening || b.gagal) && <Button size="lg" onClick={onRekening}>{rekening ? 'Betulin rekening' : 'Isi rekening'}</Button>}
    {lagiJalan(b) && !b.terkunci && PENGATURAN.saldo.nyala && <Button variant="secondary" onClick={() => void langkah({ apa: 'tujuan', tujuan: b.tujuan === 'saldo' ? 'rekening' : 'saldo' }, 'Tujuannya udah diganti')}>{b.tujuan === 'saldo' ? 'Kirim ke rekening aja' : 'Masukin ke saldo aja'}</Button>}
    {b.bisa_ulang && !ulang && <Button variant="secondary" onClick={() => aturUlang(true)}>Minta cek ulang</Button>}
    {ulang && <Formulir<UangBalikKu> tombol="Kirim" onBeres={() => { onUbah(); kabari('Kami cek ulang, ya'); }} kirim={(d) => layanan.langkahBalik(bisnis.id, b.id, { apa: 'ulang', catatan: d('catatan'), versi: b.versi })}>{(salah) => <IsianPanjang label="Apa yang kelewat?" name="catatan" rows={3} maxLength={500} salah={salah.catatan} />}</Formulir>}
    {/* Khusus versi percobaan: langkah tim BantuUMKM. */}
    {contoh && lagiJalan(b) && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Masih simulasi</b>Langkah berikutnya nanti dikerjain tim kami.</p><div className="flex flex-wrap gap-2"><Button variant="putih" onClick={() => majukan()}>Lompat ke langkah berikutnya</Button>{b.status === 'dicek' && <Button variant="ghost" onClick={() => majukan(true)}>Anggap ditolak</Button>}</div></div>}
    {(b.status === 'diajukan' || b.status === 'dicek') && !b.oleh_tim && <TombolYakin teks="Batalin permintaan" yakin="Yakin? Tekan lagi buat batalin" onYakin={() => langkah({ apa: 'batal' }, 'Permintaannya dibatalin')} />}
  </>;
}
function RincianCair({ c, onUbah }: { c: CairSaldo; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const batal = async () => { const h = await layanan.batalCair(bisnis.id, c.id); onUbah(); if (h.ok) kabari('Balik lagi ke saldomu'); else ingatkan(h.galat.pesan); };
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-4xl font-extrabold tracking-[-0.05em] tabular-nums">{rupiah(Number(c.jumlah))}</p><Lencana nada={STATUS_CAIR[c.status][1]}>{STATUS_CAIR[c.status][0]}</Lencana></div>
    <p>Ke {c.bank}, akhiran {c.akhir}. Diminta {formatPanjang(c.dibuat)}.</p>
    {c.bukti && <p className="rounded-2xl bg-abu px-5 py-4"><b className="block">{c.cara}</b>Bukti {c.bukti}{c.dikirim && `, ${formatPanjang(c.dikirim)}`}</p>}
    {c.jawaban && <p className="rounded-3xl bg-krem p-5">{c.jawaban}</p>}
    {contoh && ['diminta', 'disetujui'].includes(c.status) && <div className="grid gap-3 rounded-3xl bg-krem p-5"><p><b className="block">Masih simulasi</b>Langkah berikutnya nanti dikerjain tim kami.</p><Button variant="putih" className="justify-self-start" onClick={() => { contoh?.majukanBalik(bisnis.id, c.id); onUbah(); }}>Lompat ke langkah berikutnya</Button></div>}
    {c.status === 'diminta' && <TombolYakin teks="Batalin pencairan" yakin="Yakin? Tekan lagi buat batalin" onYakin={batal} />}
  </>;
}
