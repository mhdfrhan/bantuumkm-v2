'use client';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CopyIcon, MessageCircleIcon, QrCodeIcon, RefreshCwIcon } from 'lucide-react';
import { tautanWa } from '@bantu/data/nota';
import type { CobaWa, KeadaanWa, SambungWa } from '@bantu/data/tipe-admin';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { Formulir, Saklar, Saring, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

type Nada = 'aman' | 'tunggu' | 'penting' | 'biasa';
const lokal = (n: string) => n.replace(/^\+62/, '0').replace(/^(\d{4})(\d{4})(\d+)$/, '$1 $2 $3');
const SEBAB = {
  diblokir: { judul: 'Nomornya diblokir sementara', ket: 'WhatsApp nolak nomor ini buat sementara. Jangan ganti nomor terus diulang, karena bisa ikut keblokir. Ini waktunya pindah ke WA resmi.' },
  dibatasi: { judul: 'Nomornya lagi dibatasi', ket: 'WhatsApp ngebatasi nomor ini buat sementara. Diamkan dulu, jangan dipakai ngirim apa pun.' },
  keluar: { judul: 'Nomornya keluar sendiri', ket: 'Biasanya karena perangkat tertautnya dihapus di HP, atau HP-nya kelamaan mati. Sambungkan lagi nomornya.' },
  berganti: { judul: 'Nomornya berganti', ket: 'Yang nyambung sekarang beda dari sebelumnya. Pastiin ini nomormu, terus nyalain lagi.' },
  ditolak: { judul: 'Sambungannya ditolak WhatsApp', ket: 'Bisa jadi penghubungnya perlu diperbarui di server. Kabari yang ngurus server.' },
} as const;
function baca(k: KeadaanWa): { judul: string; ket: string; nada: Nada; label: string } {
  if (!k.terpasang) return { judul: 'Penghubungnya belum dipasang', ket: 'Program penghubung WA harus dipasang dulu di server. Sesudah itu nomornya disambungkan dari halaman ini.', nada: 'biasa', label: 'Belum siap' };
  if (k.berhenti) return { ...SEBAB[k.berhenti.sebab], nada: 'penting', label: 'Berhenti' };
  if (k.sambungan === 'kosong') return { judul: 'Belum ada nomor', ket: 'Siapin satu nomor khusus, terus sambungkan di sini.', nada: 'biasa', label: 'Belum ada' };
  if (k.sambungan === 'putus') return { judul: 'Sambungannya putus', ket: 'Biasanya nyambung sendiri. Kalau lama, cek HP-nya nyala dan ada internet.', nada: 'tunggu', label: 'Putus' };
  if (!k.nyala) return { judul: 'Udah nyambung, belum dinyalain', ket: 'Coba dulu nomornya. Kalau dibalas, baru nyalain buat pelanggan.', nada: 'tunggu', label: 'Siap' };
  return k.terpakai >= k.jatah ? { judul: 'Jatah hari ini habis', ket: 'Pelanggan diarahkan ke email sampai jatahnya ada lagi.', nada: 'tunggu', label: 'Jatah habis' } : { judul: 'Kode lewat WA jalan', ket: 'Pelanggan bisa minta kode lupa kata sandi lewat nomor ini.', nada: 'aman', label: 'Nyala' };
}
/** Selama batas dari WhatsApp belum habis, jangan ngirim apa pun. Server juga nolak. */
const dibatasi = (k: KeadaanWa) => !!k.berhenti?.sampai && new Date(k.berhenti.sampai) > new Date();
const ALAS: Record<Nada, string> = { aman: 'bg-mint', tunggu: 'bg-krem', penting: 'bg-peach', biasa: 'bg-white' };

export function NomorWa() {
  const { boleh, jalankan } = useAdmin();
  const dari = useAmbil('nomor-wa', () => layanan.keadaanWa());
  const [buka, aturBuka] = useState<'sambung' | 'coba' | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const bisa = boleh('sistem', 'atur');
  async function kerjakan(f: () => ReturnType<typeof layanan.lepasWa>, jadi: string) {
    aturSibuk(true);
    const h = await jalankan(f);
    aturSibuk(false);
    if (h.ok) kabari(jadi); else ingatkan(h.galat.pesan);
    dari.ulang();
  }
  return (
    <Ambil dari={dari}>{(k) => {
      const s = baca(k);
      return (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="grid gap-5">
            <section aria-label="Keadaan nomor WA" className={cn('grid gap-5 rounded-[2rem] p-6 sm:p-8', ALAS[s.nada])}>
              <div className="grid gap-2">
                <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 text-2xl font-extrabold tracking-[-0.03em]">{s.judul}</h2><span className="shrink-0 pt-0.5"><Lencana nada={s.nada}>{s.label}</Lencana></span></div>
                <p className="max-w-[60ch]">{s.ket}{k.berhenti?.sampai && <> Batasnya sampai <b>{kapan(k.berhenti.sampai)}</b>.</>}</p>
              </div>
              {k.nomor && <p className="text-[clamp(1.75rem,3.4vw,2.75rem)] leading-tight font-extrabold tracking-[-0.045em] tabular-nums">{lokal(k.nomor)}</p>}
              {k.terpasang && bisa && <div className="grid gap-3 sm:flex sm:items-center">
                {k.sambungan === 'kosong'
                  ? <Button size="lg" onClick={() => aturBuka('sambung')}><QrCodeIcon />Sambungkan nomor</Button>
                  : <><Button size="lg" disabled={k.sambungan !== 'jalan' || dibatasi(k)} onClick={() => aturBuka('coba')}><MessageCircleIcon />Coba nomornya</Button><TombolYakin teks="Lepas nomor" yakin="Yakin? Kodenya ikut mati" disabled={sibuk} onYakin={() => kerjakan(() => layanan.lepasWa(), 'Nomornya udah dilepas')} /></>}
              </div>}
            </section>
            {k.terpasang && <section aria-label="Pemakaian" className="grid gap-5 rounded-[2rem] bg-white p-6 sm:p-8">
              <Saklar nama="Kode lupa kata sandi lewat WA" ket={k.sambungan === 'kosong' ? 'Sambungkan nomornya dulu.' : k.nyala ? 'Kelihatan di halaman Lupa kata sandi.' : 'Pelanggan cuma lihat pilihan email.'} nyala={k.nyala} disabled={!bisa || sibuk || (!k.nyala && (k.sambungan !== 'jalan' || dibatasi(k)))} onUbah={(ya) => void kerjakan(() => layanan.nyalakanWa(ya), ya ? 'Kode lewat WA udah nyala' : 'Kode lewat WA udah mati')} />
              <dl className="grid gap-4 sm:grid-cols-2">
                <Fakta nama="Kode sehari terakhir">{k.terpakai} dari {k.jatah}{boleh('sistem') && <> <Link href="/sistem?cari=Jatah%20kode%20WA" className="font-bold text-hijau underline underline-offset-4">Ubah</Link></>}</Fakta>
                <Fakta nama="Akun yang nomornya udah dicek">{k.akun_dicek} dari {k.akun_semua}</Fakta>
                <Fakta nama="Balasan terakhir ke pelanggan">{k.balasan_terakhir ? kapan(k.balasan_terakhir) : 'Belum pernah'}</Fakta>
                <Fakta nama="Cadangan kalau WA berhenti">{k.email_siap ? 'Email' : 'Halaman Kontak aja, pengirim emailnya belum dipasang'}</Fakta>
                <Fakta nama="Terakhir dicoba tim">{k.tes_terakhir ? kapan(k.tes_terakhir) : 'Belum pernah'}</Fakta>
              </dl>
              <div className="grid gap-3 sm:flex sm:items-center"><Button variant="secondary" onClick={dari.ulang}><RefreshCwIcon />Cek lagi</Button><p className="text-center text-base text-sekunder">{k.sambungan === 'kosong' ? 'Belum ada nomor' : `${k.sambungan === 'jalan' ? 'Nyambung' : 'Putus'} sejak ${kapan(k.sejak).toLowerCase()}`}</p></div>
            </section>}
          </div>
          <div className="grid gap-5">
            <Petunjuk judul="Nyiapin nomornya" isi={[
              <>Beli satu nomor baru, khusus buat ini. Jangan pakai nomor pribadi atau nomor bantuan pelanggan.</>,
              <>Pasang WhatsApp atau WhatsApp Business di HP, terus isi nama dan foto BantuUMKM.</>,
              <>Pakai wajar dulu beberapa hari. Nomor yang baru banget lebih gampang dibatasi.</>,
              <>Tekan <b>Sambungkan nomor</b>, terus pindai QR-nya dari HP itu.</>,
              <>Tekan <b>Coba nomornya</b>. Kalau dibalas, nyalain kodenya.</>,
            ]} />
            <Petunjuk judul="Biar nomornya awet" bulat isi={[
              <>HP-nya tetap nyala dan nyambung internet. Kalau 14 hari nggak kebuka, sambungannya lepas sendiri.</>,
              <>Jangan dipakai ngirim promo, nota, atau pesan massal.</>,
              <>Kami cuma balas orang yang ngirim duluan, paling banyak tiga kali sejam tiap nomor.</>,
              <>Begitu ada peringatan dari WhatsApp, kodenya mati sendiri dan muncul di Beranda.</>,
              <>Ganti nomor: tekan <b>Lepas nomor</b>, terus sambungkan yang baru.</>,
            ]} />
          </div>
          {!bisa && <p className="text-sekunder">Peranmu cuma bisa lihat. Yang bisa ngatur punya izin penuh di Pengaturan sistem.</p>}
          <Panel buka={buka === 'sambung'} onBuka={(b) => { aturBuka(b ? 'sambung' : null); dari.ulang(); }} tengah judul="Sambungkan nomor">{buka === 'sambung' && <Sambung ulang={dari.ulang} jalan={k.sambungan === 'jalan'} onBeres={() => { aturBuka(null); kabari('Nomornya udah nyambung'); }} />}</Panel>
          <Panel buka={buka === 'coba'} onBuka={(b) => aturBuka(b ? 'coba' : null)} tengah judul="Coba nomornya">{buka === 'coba' && <Coba ulang={dari.ulang} terakhir={k.tes_terakhir} />}</Panel>
        </div>
      );
    }}</Ambil>
  );
}
const Fakta = ({ nama, children }: { nama: string; children: ReactNode }) => <div><dt className="text-base text-sekunder">{nama}</dt><dd className="font-bold">{children}</dd></div>;
function Petunjuk({ judul, isi, bulat }: { judul: string; isi: ReactNode[]; bulat?: boolean }) {
  return (
    <section aria-label={judul} className="rounded-[2rem] bg-white p-6 sm:p-8">
      <h2 className="pb-4 text-lg font-extrabold">{judul}</h2>
      <ol className="grid gap-3.5">{isi.map((x, n) => <li key={n} className="flex gap-3.5"><span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full bg-mint text-base font-extrabold tabular-nums', bulat ? 'mt-2.5 size-2.5 bg-hijau' : 'size-8')}>{!bulat && n + 1}</span><p className={cn(!bulat && 'pt-0.5')}>{x}</p></li>)}</ol>
    </section>
  );
}
/** Nunggu perubahan di HP. Berhenti sendiri begitu panelnya ditutup. */
function useTunggu(ulang: () => void, jalan: boolean) {
  const cek = useEffectEvent(ulang);
  useEffect(() => { if (!jalan) return; const t = setInterval(() => cek(), 4000); return () => clearInterval(t); }, [jalan]);
}
/** QR-nya cuma hidup sebentar, jadi diganti sendiri. Dibatasi supaya halaman yang ditinggal nggak nanya WhatsApp terus. */
const QR_ULANG = 6;
const CARA = [{ nilai: 'qr', teks: 'Pindai QR' }, { nilai: 'kode', teks: 'Pakai kode' }] as const;
function Sambung({ ulang, jalan, onBeres }: { ulang: () => void; jalan: boolean; onBeres: () => void }) {
  const [cara, aturCara] = useState<'qr' | 'kode'>('qr');
  const [isi, aturIsi] = useState<SambungWa | null>(null);
  const [basi, aturBasi] = useState(false);
  const [sisa, aturSisa] = useState(QR_ULANG);
  const { jalankan } = useAdmin();
  useTunggu(ulang, !!isi);
  const beres = useEffectEvent(onBeres);
  useEffect(() => { if (jalan) beres(); }, [jalan]);
  useEffect(() => { if (!isi) return; const t = setTimeout(() => aturBasi(true), isi.detik * 1000); return () => clearTimeout(t); }, [isi]);
  const mulai = (x: SambungWa) => { aturBasi(false); aturIsi(x); };
  const ganti = basi && cara === 'qr' && sisa > 0;
  const ambil = useEffectEvent(async (dipakai: () => boolean) => { const h = await jalankan(() => layanan.sambungkanWa('')); if (!dipakai()) return; aturSisa((n) => (h.ok ? n - 1 : 0)); if (h.ok) mulai(h.data); });
  useEffect(() => { if (!ganti) return; let hidup = true; void ambil(() => hidup); return () => { hidup = false; }; }, [ganti]);
  return (
    <div className="grid gap-5">
      <Saring label="Cara nyambungin" opsi={[...CARA]} nilai={cara} onUbah={(c) => { aturCara(c); aturIsi(null); aturSisa(QR_ULANG); }} />
      {isi?.gambar && !basi && <div className="grid justify-items-center gap-4 rounded-3xl bg-abu p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={isi.gambar} alt="Kode QR buat dipindai dari WhatsApp" className="w-full max-w-72 rounded-2xl bg-white p-3" />
        <p className="text-center">Di HP nomor itu, buka WhatsApp, pilih <b>Perangkat tertaut</b>, terus <b>Tautkan perangkat</b>.</p>
      </div>}
      {isi?.kode && !basi && <div className="grid gap-3 rounded-3xl bg-abu p-6 text-center">
        <p className="text-[clamp(2rem,8vw,2.75rem)] leading-tight font-extrabold tracking-[0.06em]">{isi.kode}</p>
        <p>Di HP nomor itu, buka WhatsApp, pilih <b>Perangkat tertaut</b>, <b>Tautkan perangkat</b>, terus <b>Tautkan dengan nomor telepon</b>. Ketik kode ini.</p>
      </div>}
      {ganti ? <p role="status" className="grid min-h-72 place-items-center rounded-3xl bg-abu p-6 text-center">Lagi ambil QR baru. Tunggu sebentar, ya.</p> : isi && !basi ? <p role="status" className="text-base text-sekunder">Nunggu nomornya nyambung. Halaman ini berubah sendiri.</p> : (
        <Formulir key={cara} tombol={basi ? (cara === 'qr' ? 'Ambil QR baru' : 'Minta kode baru') : cara === 'qr' ? 'Tampilkan QR' : 'Minta kodenya'} kirim={(d) => layanan.sambungkanWa(cara === 'qr' ? '' : d('nomor'))} onBeres={(x) => { aturSisa(QR_ULANG); mulai(x); }}>
          {(salah) => <>
            {basi && <p className="rounded-2xl bg-krem px-5 py-4">{cara === 'qr' ? 'QR-nya udah lewat waktunya.' : 'Kodenya udah lewat waktunya.'}</p>}
            {cara === 'qr' ? <p>QR-nya cuma sebentar, jadi siapin HP-nya dulu di menu <b>Perangkat tertaut</b>.</p> : <Isian label="Nomor WA yang disambungkan" name="nomor" type="tel" autoComplete="off" placeholder="0812 3456 7890" bantu="Dipakai kalau halaman ini dibuka di HP yang sama, jadi QR-nya nggak bisa dipindai." salah={salah.nomor} />}
          </>}
        </Formulir>
      )}
    </div>
  );
}
function Coba({ ulang, terakhir }: { ulang: () => void; terakhir: string | null }) {
  const [isi, aturIsi] = useState<CobaWa | null>(null);
  const [awal] = useState(terakhir);
  const dibalas = !!isi && terakhir !== awal;
  useTunggu(ulang, !!isi && !dibalas);
  if (dibalas) return <p role="status" className="rounded-3xl bg-mint p-6"><b className="block text-lg">Jalan!</b>Pesannya sampai dan udah kami balas. Cek balasannya di WA-mu. Kalau balasannya nggak masuk, jangan dinyalain dulu.</p>;
  if (!isi) return <Formulir tombol="Mulai coba" kirim={() => layanan.cobaWa()} onBeres={aturIsi}>{() => <p>Caranya sama kayak pelanggan: kamu kirim satu pesan dari WA pribadimu, terus nomor ini balas.</p>}</Formulir>;
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 rounded-2xl bg-abu py-2 pr-2 pl-4"><p className="min-w-0 flex-1 font-bold break-words">{isi.pesan}</p><button type="button" aria-label="Salin pesannya" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-mint" onClick={() => void navigator.clipboard.writeText(isi.pesan).then(() => kabari('Pesannya udah disalin'), () => ingatkan('Belum kesalin. Salin manual, ya.'))}><CopyIcon className="size-5" aria-hidden /></button></div>
      <Button asChild size="lg"><a href={tautanWa(isi.nomor, isi.pesan)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />Buka WhatsApp</a></Button>
      <p role="status" className="text-base text-sekunder">Kirim ke {lokal(isi.nomor)}. Nunggu pesanmu, paling lama 10 menit.</p>
    </div>
  );
}
