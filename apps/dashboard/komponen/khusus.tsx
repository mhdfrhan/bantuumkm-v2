'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Memuat } from '@bantu/ui/components/keadaan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import { KHUSUS } from '@bantu/data/langganan';
import type { Bantuan, Pembayaran, StatusKhusus } from '@bantu/data/tipe';
import { formatPanjang, Formulir, TombolYakin } from './alat';
import { BayarTagihan, MulaiBayar, RincianBayar } from './bayar-tagihan';
import { GalatUmum } from './galat-umum';
import { contoh, layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

const STATUS: Record<StatusKhusus, [string, 'aman' | 'tunggu' | 'biasa']> = { ditawarkan: ['Nunggu kamu', 'tunggu'], dibuat: ['Lagi dibikinin', 'tunggu'], siap: ['Udah siap', 'aman'], jalan: ['Lagi kepakai', 'aman'], ditolak: ['Belum cocok', 'biasa'], menunggu: ['Nunggu dibayar', 'tunggu'], dicoba: ['Bisa kamu coba', 'aman'], gagal: ['Nggak dilanjutin', 'biasa'] };

/** Tawaran modul khusus di dalam obrolannya. Bulan pertama dibayar waktu setuju, tapi masanya baru jalan waktu modulnya udah pas. */
export function TawaranModul({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const { bisnis, muatUlang, sesi: { langganan } } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [bayar, aturBayar] = useState(false);
  const [kurang, aturKurang] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);
  const k = t.tawaran;
  /* Udah dibayar tapi paket lamanya belum habis. */
  const nunggu = k?.status === 'jalan' && langganan.paket !== KHUSUS;
  const jawab = async (setuju: boolean) => { aturSibuk(true); aturGalat(null); const h = await layanan.jawabKhusus(bisnis.id, t.id, setuju); aturSibuk(false); if (!h.ok) { aturGalat(h.galat.pesan); return; } onUbah(); kabari(setuju ? 'Tinggal bayar bulan pertama' : 'Udah kami catat'); if (setuju && k?.bayar_dulu) aturBayar(true); };
  const langkah = async (apa: 'pas' | 'batal', pesan: string) => { const h = await layanan.langkahKhusus(bisnis.id, t.id, { apa }); if (!h.ok) { ingatkan(h.galat.pesan); onUbah(); return; } await muatUlang(); onUbah(); kabari(pesan); };
  /* Khusus versi percobaan: pura-pura jadi tim BantuUMKM. */
  const simulasi = contoh && (!k || k.status === 'dibuat' || k.status === 'ditolak') ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-krem p-5"><p>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</p><Button variant="putih" onClick={() => { contoh?.majukanKhusus(bisnis.id, t.id); onUbah(); }}>{k?.status === 'dibuat' ? 'Anggap udah jadi' : 'Lihat contoh tawaran'}</Button></div> : null;
  if (!k) return simulasi;
  if (bayar) return <BeliKhusus tiket={t.id} onBeres={async () => { aturBayar(false); await muatUlang(); onUbah(); kabari(k.status === 'menunggu' ? 'Udah dibayar, langsung kami bikin' : 'Paket Khusus udah dibayar'); }} />;
  const dibikin = k.bayar_dulu && ['dibuat', 'dicoba'].includes(k.status);
  return <>
    <section className="rounded-[2rem] bg-biru p-6" aria-label="Tawaran modul khusus">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-extrabold tracking-[-0.03em]">{k.nama}</h3><Lencana nada={STATUS[k.status][1]}>{nunggu ? 'Udah dibayar' : STATUS[k.status][0]}</Lencana></div>
      <p className="pt-4"><b className="block text-4xl font-extrabold tracking-[-0.05em]">{rupiah(Number(k.sewa))}</b>per bulan, disewa</p>
      {k.alur && <p className="pt-5">{k.alur}</p>}
      {dibikin && <p className="pt-6 font-bold">{k.jadi.length} dari {k.isi.length} udah jadi</p>}
      <ul className={cn('grid gap-3', dibikin ? 'pt-3' : 'pt-6')}>{[...k.isi, `${k.cabang} cabang, sampai ${k.karyawan} karyawan`].map((x, n) => { const beres = !dibikin || n >= k.isi.length || k.jadi.includes(n); return <li key={x} className="flex items-start gap-3"><span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', beres ? 'bg-terang' : 'bg-white')}>{beres && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span><span className="leading-snug">{x}{!beres && <span className="sr-only">, belum jadi</span>}</span></li>; })}</ul>
      {k.tidak_termasuk.length > 0 && <div className="pt-5"><b>Nggak termasuk</b><p>{k.tidak_termasuk.join(', ')}</p></div>}
      {k.tanggal_jadi && ['ditawarkan', 'menunggu', 'dibuat'].includes(k.status) && <p className="pt-5"><b className="block">Jadinya {formatPanjang(k.tanggal_jadi)}</b>Kalau lewat, kamu boleh minta uangnya balik penuh.</p>}
      {k.kabar && dibikin && <p className="mt-5 rounded-2xl bg-white px-5 py-4"><span className="block text-base text-sekunder">Kabar terakhir{k.kabar_pada && `, ${formatPanjang(k.kabar_pada)}`}</span>{k.kabar}</p>}
      {k.status === 'ditawarkan' && k.lewat && <p className="pt-6">Tawarannya udah lewat waktunya. Minta yang baru di obrolan ini, ya.</p>}
      {k.status === 'ditawarkan' && !k.lewat && <><p className="pt-6">{k.bayar_dulu ? `Setuju berarti bayar bulan pertama sekarang. Masanya baru dihitung waktu modulnya udah pas.${k.min_bulan > 1 ? ` Sewanya paling sebentar ${k.min_bulan} bulan.` : ''}` : 'Setuju dulu, bayarnya nanti waktu modulnya udah siap.'}</p>{k.berlaku && <p className="pt-1 text-base text-sekunder">Berlaku sampai {formatPanjang(k.berlaku)}.</p>}<div className="flex flex-wrap gap-2 pt-4"><Button disabled={sibuk} onClick={() => void jawab(true)}>Setuju, bikinin</Button><Button variant="putih" disabled={sibuk} onClick={() => void jawab(false)}>Belum cocok</Button></div></>}
      {(k.status === 'siap' || k.status === 'menunggu') && <Button className="mt-6" onClick={() => aturBayar(true)}>Bayar bulan pertama</Button>}
      {k.status === 'dicoba' && !kurang && <><p className="pt-6">Coba dulu{k.dicoba_sampai && ` sampai ${formatPanjang(k.dicoba_sampai)}`}. Kalau nggak ada kabar, kami anggap udah pas.</p><div className="flex flex-wrap gap-2 pt-4"><Button onClick={() => void langkah('pas', 'Paket Khusus udah jalan')}>Udah pas</Button><Button variant="putih" onClick={() => aturKurang(true)}>Belum pas</Button></div></>}
      {k.status === 'gagal' && k.titipan && <p className="pt-6">Uangmu kami balikin penuh. Lihat jalannya di Paket dan tagihan, bagian Uang balik.</p>}
    </section>
    {k.status === 'dicoba' && kurang && <Formulir<Bantuan> tombol="Kirim" onBeres={() => { aturKurang(false); onUbah(); kabari('Kami betulin dulu, ya'); }} kirim={(d) => layanan.langkahKhusus(bisnis.id, t.id, { apa: 'belum_pas', catatan: d('catatan') })}>{(salah) => <><IsianPanjang label="Yang belum pas apa?" name="catatan" rows={4} maxLength={500} salah={salah.catatan} /><Button type="button" variant="ghost" onClick={() => aturKurang(false)}>Kembali</Button></>}</Formulir>}
    {k.status === 'menunggu' && <TombolYakin teks="Nggak jadi" yakin="Yakin? Tekan lagi" onYakin={() => langkah('batal', 'Udah kami catat')} />}
    <GalatUmum pesan={galat} />
    {simulasi}
  </>;
}

/** Bayar sewa sebulan, buat mulai atau perpanjang. */
export function BeliKhusus({ tiket, onBeres }: { tiket: string; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [tagihan, aturTagihan] = useState<Pembayaran | null>(null);
  const dari = useAmbil(`tawar-khusus|${tiket}`, () => layanan.tawarKhusus(bisnis.id, tiket));
  if (tagihan) return <BayarTagihan key={tagihan.id} awal={tagihan} onLunas={onBeres} onUlang={() => { aturTagihan(null); dari.ulang(); }} />;
  const h = dari.data;
  return <>
    {h ? <><RincianBayar isi={h} label="Bayar hari ini" /><p className="text-sekunder">{h.titipan ? 'Uangnya kami pegang dulu. Masa sebulannya baru dihitung waktu modulnya udah pas, dan sisa paketmu sekarang jadi tambahan hari.' : <>{h.langsung ? 'Aktif' : `Jalan mulai ${formatPanjang(h.mulai)},`} sampai {formatPanjang(h.sampai)}. Nggak diperpanjang otomatis.{!h.langsung && ' Paketmu yang sekarang masih panjang, jadi dihabisin dulu. Mau lebih cepat? Kabarin kami di obrolannya.'}</>}</p></> : dari.galat ? null : <Memuat />}
    <GalatUmum pesan={dari.galat ? Object.values(dari.galat.isian)[0] ?? dari.galat.pesan : null} />
    <MulaiBayar untuk={{ jenis: 'khusus', tiket }} tawaran={h} onTagihan={aturTagihan} onBasi={dari.ulang} />
  </>;
}
