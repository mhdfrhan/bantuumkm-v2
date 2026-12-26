'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { PilihWaktu } from '@bantu/ui/components/pilih-waktu';
import { jadwalBaca, JEDA_PELANGGAN, kapanLokal, LANGKAH_ATUR, PILIHAN_WAKTU, sesiKini, sesiTelat } from '@bantu/data/atur-usaha';
import type { Bantuan, LangkahSesi, SesiAtur } from '@bantu/data/tipe';
import { Formulir, TombolYakin } from './alat';
import { contoh, layanan } from './layanan';
import { useRuang } from './ruang';

const STATUS: Record<SesiAtur['status'], [string, 'aman' | 'tunggu' | 'biasa']> = { pilih: ['Pilih jadwal', 'tunggu'], nunggu: ['Nunggu tim kami', 'biasa'], tawaran: ['Nunggu kamu', 'tunggu'], terjadwal: ['Udah dijadwalin', 'aman'], jalan: ['Lagi jalan', 'aman'], periksa: ['Nunggu kamu', 'tunggu'], selesai: ['Selesai', 'aman'], batal: ['Dibatalin', 'biasa'] };

/** Sesi Bantuan atur usaha di dalam obrolannya. */
export function SesiAturUsaha({ t, onUbah }: { t: Bantuan; onUbah: () => void }) {
  const semua = t.sesi ?? [], kini = sesiKini(semua);
  if (!semua.length) return null;
  return <>
    {semua.filter((s) => s !== kini && (s.status === 'selesai' || s.status === 'batal')).map((s) => <section key={s.id} className="grid gap-3 rounded-[2rem] bg-abu p-6"><Kepala s={s} banyak={semua.length} />{s.beres.length > 0 && <Hasil s={s} />}</section>)}
    {kini && <Jalan key={`${kini.id}|${kini.versi}`} t={t} s={kini} banyak={semua.length} onUbah={onUbah} />}
  </>;
}
const Kepala = ({ s, banyak }: { s: SesiAtur; banyak: number }) => <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-extrabold tracking-[-0.03em]">{banyak > 1 ? `Sesi ${s.urut} dari ${banyak}` : 'Sesi 60 menit'}</h3><Lencana nada={STATUS[s.status][1]}>{STATUS[s.status][0]}</Lencana></div>;
const Hasil = ({ s }: { s: SesiAtur }) => <><ul className="grid gap-2.5">{LANGKAH_ATUR.map((l) => { const ya = s.beres.includes(l.kunci); return <li key={l.kunci} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white">{ya && <CheckIcon className="size-4" strokeWidth={3.5} aria-hidden />}</span><span>{l.nama}{!ya && ', belum'}</span></li>; })}</ul>{s.catatan && <p>Catatan tim: {s.catatan}</p>}</>;

function Jalan({ t, s, banyak, onUbah }: { t: Bantuan; s: SesiAtur; banyak: number; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const [lain, aturLain] = useState(false);
  const [belum, aturBelum] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [kini] = useState(() => Date.now());
  const langkah = (isi: Omit<LangkahSesi, 'versi'>) => layanan.langkahSesi(bisnis.id, t.id, s.id, { ...isi, versi: s.versi });
  const tekan = async (isi: Omit<LangkahSesi, 'versi'>, kabar: string) => { aturSibuk(true); const h = await langkah(isi); aturSibuk(false); if (h.ok) { kabari(kabar); onUbah(); } else { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); if (h.galat.kode === 'berubah') onUbah(); } };
  const telat = sesiTelat(s, kini);
  return <>
    <section aria-label="Sesi bantuan" className="grid gap-5 rounded-[2rem] bg-biru p-6">
      <Kepala s={s} banyak={banyak} />
      {(s.status === 'pilih' || (s.status === 'tawaran' && lain)) && <Usul kirim={(waktu) => langkah({ apa: 'usul', waktu })} onBeres={() => { kabari('Jadwalnya udah dikirim'); onUbah(); }} />}
      {s.status === 'nunggu' && <><p>Tim kami pilih salah satu, terus ngabarin di sini.</p><ul className="grid gap-2">{s.pilihan.map((w) => <li key={w} className="rounded-2xl bg-white px-5 py-3 font-bold">{kapanLokal(w)}</li>)}</ul></>}
      {s.status === 'tawaran' && !lain && <><p>{s.tim} bisanya di waktu ini. Tekan yang cocok.</p><div className="grid gap-2">{s.pilihan.map((w) => <Button key={w} variant="putih" className="justify-start whitespace-normal" disabled={sibuk} onClick={() => void tekan({ apa: 'pilih', waktu: [w] }, 'Udah dijadwalin')}>{kapanLokal(w)}</Button>)}</div><Button variant="ghost" onClick={() => aturLain(true)}>Nggak ada yang cocok</Button></>}
      {s.status === 'terjadwal' && <>
        <p><b className="block text-2xl font-extrabold tracking-[-0.03em]">{kapanLokal(s.mulai!)}</b>Bareng {s.tim}, dihubungi lewat WA.</p>
        {s.minta_balik ? <p className="rounded-2xl bg-white px-5 py-4">Permintaan uang balikmu lagi diurus tim. Kalau berubah pikiran, pilih jadwal lagi aja.</p> : !telat && <p>Siapin daftar barang sama harganya. Tim kami ikut buka data usahamu, dan semuanya kecatat di Aktivitas.</p>}
        {telat ? <><p>Timnya belum mulai? Maaf, ya. Kamu boleh pilih jadwal lagi{s.dibayar && ' atau minta uangnya balik'}.</p><div className="flex flex-wrap gap-2"><Button disabled={sibuk} onClick={() => void tekan({ apa: 'jadwal_lagi' }, 'Pilih jadwal barunya, ya')}>Pilih jadwal lagi</Button>{s.dibayar && !s.minta_balik && <TombolYakin teks="Minta uang balik" yakin="Yakin? Tekan lagi" onYakin={() => tekan({ apa: 'minta_balik' }, 'Permintaannya udah dikirim')} />}</div></>
          : +new Date(s.mulai!) > kini && (s.ganti > 0 ? <TombolYakin teks="Ganti jadwal" yakin="Gratisnya cuma sekali. Tekan lagi buat ganti" onYakin={() => tekan({ apa: 'ganti' }, 'Pilih jadwal barunya, ya')} /> : <p>Mau ganti lagi? Tulis di obrolan, nanti tim kami yang bukain.</p>)}
      </>}
      {s.status === 'jalan' && <><p>{s.tim} lagi bantu kamu.</p>{s.beres.length > 0 && <Hasil s={s} />}</>}
      {s.status === 'periksa' && <><Hasil s={s} />
        {belum ? <Formulir tombol="Kirim" kirim={(d) => langkah({ apa: 'belum', catatan: d('catatan') })} onBeres={() => { kabari('Udah kami catat'); onUbah(); }}>{(salah) => <IsianPanjang label="Apa yang belum beres?" name="catatan" rows={3} maxLength={500} bantu={s.lanjut ? undefined : 'Sesi lanjutannya gratis.'} salah={salah.catatan} />}</Formulir>
          : <div className="flex flex-wrap gap-2"><Button disabled={sibuk} onClick={() => void tekan({ apa: 'beres' }, 'Sip, sesinya selesai')}>Udah beres</Button><Button variant="putih" disabled={sibuk} onClick={() => aturBelum(true)}>Belum</Button></div>}
      </>}
    </section>
    {contoh && (s.status === 'nunggu' || s.status === 'terjadwal') && <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-krem p-5"><p>Masih simulasi. Nanti tim kami yang ngerjain bagian ini.</p><Button variant="putih" onClick={() => { contoh?.majukanSesi(bisnis.id, t.id); onUbah(); }}>{s.status === 'nunggu' ? 'Anggap udah diambil' : 'Anggap sesinya selesai'}</Button></div>}
  </>;
}
function Usul({ kirim, onBeres }: { kirim: (w: string[]) => ReturnType<typeof layanan.langkahSesi>; onBeres: () => void }) {
  const [jadwal] = useState(() => jadwalBaca(Date.now(), JEDA_PELANGGAN));
  const [waktu, aturWaktu] = useState<string[]>(() => Array<string>(PILIHAN_WAKTU).fill(''));
  return <Formulir tombol="Kirim jadwal" kirim={() => kirim(waktu.filter(Boolean))} onBeres={onBeres}>{(salah) => <><p>Pilih tiga waktu yang kamu bisa. Tim kami ambil salah satunya.</p><PilihWaktu jadwal={jadwal} nilai={waktu} onUbah={aturWaktu} salah={salah.waktu} /></>}</Formulir>;
}
