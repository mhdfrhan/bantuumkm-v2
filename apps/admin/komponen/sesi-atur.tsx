'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Centang } from '@bantu/ui/components/checkbox';
import { Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { PilihWaktu } from '@bantu/ui/components/pilih-waktu';
import { DIAM, jadwalBaca, JEDA_TIM, kapanLokal, LANGKAH_ATUR, PILIHAN_WAKTU, sesiKini, TELAT_TIM } from '@bantu/data/atur-usaha';
import type { AturSesi, Tiket } from '@bantu/data/tipe-admin';
import type { SesiAtur } from '@bantu/data/tipe';
import { Formulir } from './alat';
import { layanan } from './layanan';
import { useAdmin } from './ruang';

const STATUS: Record<SesiAtur['status'], [string, 'aman' | 'tunggu' | 'biasa' | 'penting']> = { pilih: ['Pelanggan milih jadwal', 'biasa'], nunggu: ['Ambil jadwalnya', 'penting'], tawaran: ['Nunggu pelanggan', 'biasa'], terjadwal: ['Udah dijadwalin', 'aman'], jalan: ['Lagi jalan', 'tunggu'], periksa: ['Nunggu pelanggan', 'biasa'], selesai: ['Selesai', 'aman'], batal: ['Dibatalin', 'biasa'] };

/** Sesi Bantuan atur usaha di dalam tiketnya. Semua langkahnya ikut kebaca pelanggan. */
export function SesiAturUsaha({ t, bisa, onUbah }: { t: Tiket; bisa: boolean; onUbah: () => void }) {
  const semua = t.sesi ?? [], s = sesiKini(semua) ?? semua.at(-1);
  return s ? <Jalan key={`${s.id}|${s.versi}`} s={s} banyak={semua.length} bisa={bisa} onUbah={onUbah} /> : null;
}
function Jalan({ s, banyak, bisa, onUbah }: { s: SesiAtur; banyak: number; bisa: boolean; onUbah: () => void }) {
  const { jalankan } = useAdmin();
  const [kini] = useState(() => Date.now());
  const [sibuk, aturSibuk] = useState(false);
  const [beres, aturBeres] = useState(s.beres);
  const [form, aturForm] = useState<'tawar' | 'ulang' | null>(null);
  const langkah = (isi: Omit<AturSesi, 'versi'>) => layanan.aturSesi(s.id, { ...isi, versi: s.versi });
  const tekan = async (isi: Omit<AturSesi, 'versi'>, kabar: string) => { aturSibuk(true); const h = await jalankan(() => langkah(isi)); aturSibuk(false); if (h.ok) { kabari(kabar); onUbah(); } else { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); if (h.galat.kode === 'sudah_berubah') onUbah(); } };
  const selesai = (kabar: string) => () => { kabari(kabar); onUbah(); };
  const bolehTutup = s.status === 'periksa' && !!s.beres_pada && kini > +new Date(s.beres_pada) + DIAM;
  return (
    <section aria-label="Sesi bantuan" className="grid gap-5 rounded-[2rem] bg-biru p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-extrabold tracking-[-0.03em]">{banyak > 1 ? `Sesi ${s.urut} dari ${banyak}` : 'Sesi 60 menit'}</h3><Lencana nada={STATUS[s.status][1]}>{STATUS[s.status][0]}</Lencana></div>
      {s.mulai && s.status !== 'batal' && <p><b className="block text-2xl font-extrabold tracking-[-0.03em]">{kapanLokal(s.mulai)}</b>Dipegang {s.tim}</p>}
      {s.minta_balik && <p className="rounded-2xl bg-white px-5 py-4 font-bold">Pelanggannya minta uang balik karena timnya nggak datang. Balikin dari halaman Tagihan, atau buka jadwal lagi kalau udah sepakat.</p>}
      {s.status === 'nunggu' && <div className="grid gap-2">{s.pilihan.map((w) => <Button key={w} variant="putih" className="justify-start whitespace-normal" disabled={!bisa || sibuk || +new Date(w) < kini} onClick={() => void tekan({ apa: 'ambil', waktu: [w] }, 'Jadwalnya kamu ambil')}>Ambil {kapanLokal(w)}</Button>)}</div>}
      {s.status === 'tawaran' && <ul className="grid gap-2">{s.pilihan.map((w) => <li key={w} className="rounded-2xl bg-white px-5 py-3">{kapanLokal(w)}</li>)}</ul>}
      {bisa && (s.status === 'nunggu' || s.status === 'pilih') && (form === 'tawar' ? <Tawar kirim={(waktu) => langkah({ apa: 'tawar', waktu })} onBeres={selesai('Tawarannya dikirim')} /> : <Button variant="ghost" onClick={() => aturForm('tawar')}>Tawarin waktu lain</Button>)}
      {bisa && s.status === 'terjadwal' && !s.minta_balik && <Button disabled={sibuk || +new Date(s.mulai!) > kini + TELAT_TIM} onClick={() => void tekan({ apa: 'mulai' }, 'Sesinya dimulai')}>{+new Date(s.mulai!) > kini + TELAT_TIM ? 'Bisa dimulai 15 menit sebelumnya' : 'Mulai sesi'}</Button>}
      {s.status === 'jalan' && <Formulir tombol="Selesai, minta dicek pelanggan" kirim={(d) => langkah({ apa: 'beres', beres, catatan: d('catatan') })} onBeres={selesai('Nunggu jawaban pelanggan')}>{(salah) => <>
        <div className="grid gap-2">{LANGKAH_ATUR.map((l) => <Centang key={l.kunci} nyala={beres.includes(l.kunci)} onUbah={(ya) => aturBeres(ya ? [...beres, l.kunci] : beres.filter((k) => k !== l.kunci))} className="rounded-2xl bg-white p-4">{l.nama}</Centang>)}</div>
        <Button type="button" variant="putih" disabled={!bisa || sibuk} onClick={() => void tekan({ apa: 'centang', beres }, 'Centangannya disimpan')}>Simpan dulu</Button>
        <IsianPanjang label="Yang belum beres" name="catatan" rows={3} maxLength={500} opsional={beres.length === LANGKAH_ATUR.length} bantu="Pelanggan ikut baca." salah={salah.catatan} />
      </>}</Formulir>}
      {(s.status === 'periksa' || s.status === 'selesai') && <p>Beres {s.beres.length} dari {LANGKAH_ATUR.length}.{s.catatan && ` ${s.catatan}`}</p>}
      {bisa && ['terjadwal', 'jalan', 'periksa'].includes(s.status) && (form === 'ulang' ? <Formulir tombol="Buka jadwal lagi" kirim={(d) => langkah({ apa: 'ulang', karena: d('karena') as AturSesi['karena'], catatan: d('catatan') })} onBeres={selesai('Pelanggannya bisa pilih jadwal lagi')}>{(salah) => <>
        <IsianPilih label="Karena apa?" name="karena" salah={salah.karena}><option value="tim">Dari kita</option><option value="pelanggan">Pelanggannya nggak datang, kehitung ganti jadwal</option><option value="lain">Lainnya</option></IsianPilih>
        <IsianPanjang label="Penjelasannya" name="catatan" rows={3} maxLength={500} bantu="Pelanggan ikut baca." salah={salah.catatan} />
      </>}</Formulir> : <Button variant="ghost" onClick={() => aturForm('ulang')}>Buka jadwal lagi</Button>)}
      {bisa && bolehTutup && <Button variant="putih" disabled={sibuk} onClick={() => void tekan({ apa: 'tutup' }, 'Sesinya ditutup')}>Tutup, udah 7 hari nggak dijawab</Button>}
    </section>
  );
}
function Tawar({ kirim, onBeres }: { kirim: (w: string[]) => ReturnType<typeof layanan.aturSesi>; onBeres: () => void }) {
  const [jadwal] = useState(() => jadwalBaca(Date.now(), JEDA_TIM));
  const [waktu, aturWaktu] = useState<string[]>(() => Array<string>(PILIHAN_WAKTU).fill(''));
  return <Formulir tombol="Kirim tawaran" kirim={() => kirim(waktu.filter(Boolean))} onBeres={onBeres}>{(salah) => <PilihWaktu jadwal={jadwal} nilai={waktu} onUbah={aturWaktu} salah={salah.waktu} />}</Formulir>;
}
