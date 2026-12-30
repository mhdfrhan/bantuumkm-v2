'use client';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ClockIcon, CopyIcon, MessageCircleIcon, QrCodeIcon, RefreshCwIcon } from 'lucide-react';
import { tautanWa } from '@bantu/data/nota';
import type { CobaWa, JamObrolan, KeadaanObrolan, KeadaanWa, SambungWa } from '@bantu/data/tipe-admin';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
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
type Keadaan = KeadaanWa | KeadaanObrolan;
/** Nomor kode dan nomor obrolan pakai layar yang sama, tapi nomor dan catatannya selalu terpisah. */
const NOMOR = {
  kode: { keadaan: () => layanan.keadaanWa(), sambung: (n: string) => layanan.sambungkanWa(n), lepas: () => layanan.lepasWa(), nyala: (ya: boolean) => layanan.nyalakanWa(ya), coba: () => layanan.cobaWa(), sebut: 'Kode lewat WA', yakin: 'Yakin? Kodenya ikut mati' },
  obrolan: { keadaan: () => layanan.keadaanObrolan(), sambung: (n: string) => layanan.sambungkanObrolan(n), lepas: () => layanan.lepasObrolan(), nyala: (ya: boolean) => layanan.nyalakanObrolan(ya), coba: () => layanan.cobaObrolan(), sebut: 'Jawaban AI di WA', yakin: 'Yakin? Jawabannya ikut mati' },
} as const;
type Nomor = keyof typeof NOMOR;
function baca(k: Keadaan): { judul: string; ket: string; nada: Nada; label: string } {
  if (!k.terpasang) return { judul: 'Penghubungnya belum dipasang', ket: 'Program penghubung WA harus dipasang dulu di server. Sesudah itu nomornya disambungkan dari halaman ini.', nada: 'biasa', label: 'Belum siap' };
  if (k.berhenti) return { ...SEBAB[k.berhenti.sebab], nada: 'penting', label: 'Berhenti' };
  if (k.sambungan === 'kosong') return { judul: 'Belum ada nomor', ket: 'Siapin satu nomor khusus, terus sambungkan di sini.', nada: 'biasa', label: 'Belum ada' };
  if (k.sambungan === 'putus') return { judul: 'Sambungannya putus', ket: 'Biasanya nyambung sendiri. Kalau lama, cek HP-nya nyala dan ada internet.', nada: 'tunggu', label: 'Putus' };
  if ('ai_siap' in k) {
    if (!k.ai_siap) return { judul: 'Kunci AI belum dipasang', ket: 'Pasang dulu kuncinya di Sambungan luar, baru jawabannya bisa dinyalain.', nada: 'tunggu', label: 'Belum siap' };
    if (!k.nyala) return { judul: 'Udah nyambung, belum dinyalain', ket: 'Selama mati, nggak ada chat yang dibalas otomatis.', nada: 'tunggu', label: 'Siap' };
    if (!k.jam_jawab) return { judul: 'AI lagi istirahat', ket: 'Sekarang di luar jam yang kamu atur. Chat yang masuk nunggu dibalas tim dari HP-nya.', nada: 'biasa', label: 'Istirahat' };
    return k.terpakai >= k.jatah ? { judul: 'Jatah hari ini habis', ket: 'Chat yang masuk nggak dibalas otomatis sampai jatahnya ada lagi. Cek langsung di HP-nya.', nada: 'tunggu', label: 'Jatah habis' } : { judul: 'Jawaban AI jalan', ket: 'Chat ke nomor ini dijawab dari bahan yang udah kamu siapin.', nada: 'aman', label: 'Nyala' };
  }
  if (!k.nyala) return { judul: 'Udah nyambung, belum dinyalain', ket: 'Coba dulu nomornya. Kalau dibalas, baru nyalain buat pelanggan.', nada: 'tunggu', label: 'Siap' };
  return k.terpakai >= k.jatah ? { judul: 'Jatah hari ini habis', ket: 'Pelanggan diarahkan ke email sampai jatahnya ada lagi.', nada: 'tunggu', label: 'Jatah habis' } : { judul: 'Kode lewat WA jalan', ket: 'Pelanggan bisa minta kode lupa kata sandi lewat nomor ini.', nada: 'aman', label: 'Nyala' };
}
/** Selama batas dari WhatsApp belum habis, jangan ngirim apa pun. Server juga nolak. */
const dibatasi = (k: Keadaan) => !!k.berhenti?.sampai && new Date(k.berhenti.sampai) > new Date();
const ALAS: Record<Nada, string> = { aman: 'bg-mint', tunggu: 'bg-krem', penting: 'bg-peach', biasa: 'bg-white' };

export function NomorWa({ nomor = 'kode' }: { nomor?: Nomor }) {
  const N = NOMOR[nomor];
  const { boleh, jalankan } = useAdmin();
  const dari = useAmbil<Keadaan>(`nomor-wa-${nomor}`, () => N.keadaan());
  const [buka, aturBuka] = useState<'sambung' | 'coba' | 'jam' | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const bisa = boleh('sistem', 'atur');
  async function kerjakan(f: () => ReturnType<typeof N.lepas>, jadi: string) {
    aturSibuk(true);
    const h = await jalankan(f);
    aturSibuk(false);
    if (h.ok) kabari(jadi); else ingatkan(h.galat.pesan);
    dari.ulang();
  }
  return (
    <Ambil dari={dari}>{(k) => {
      const s = baca(k);
      const obrolan = 'ai_siap' in k ? k : null;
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
                  : <><Button size="lg" disabled={k.sambungan !== 'jalan' || dibatasi(k)} onClick={() => aturBuka('coba')}><MessageCircleIcon />Coba nomornya</Button><TombolYakin teks="Lepas nomor" yakin={N.yakin} disabled={sibuk} onYakin={() => kerjakan(() => N.lepas(), 'Nomornya udah dilepas')} /></>}
              </div>}
            </section>
            {k.terpasang && <section aria-label="Pemakaian" className="grid gap-5 rounded-[2rem] bg-white p-6 sm:p-8">
              <Saklar nama={obrolan ? 'Jawab otomatis pakai AI' : 'Kode lupa kata sandi lewat WA'} ket={k.sambungan === 'kosong' ? 'Sambungkan nomornya dulu.' : obrolan ? (k.nyala ? 'Yang nggak ada bahannya diterusin ke tim.' : 'Chat yang masuk cuma kelihatan di HP nomornya.') : k.nyala ? 'Kelihatan di halaman Lupa kata sandi.' : 'Pelanggan cuma lihat pilihan email.'} nyala={k.nyala} disabled={!bisa || sibuk || (!k.nyala && (k.sambungan !== 'jalan' || dibatasi(k) || (!!obrolan && !obrolan.ai_siap)))} onUbah={(ya) => void kerjakan(() => N.nyala(ya), `${N.sebut} udah ${ya ? 'nyala' : 'mati'}`)} />
              <dl className="grid gap-4 sm:grid-cols-2">
                <Fakta nama={obrolan ? 'Balasan sehari terakhir' : 'Kode sehari terakhir'}>{k.terpakai} dari {k.jatah} <Link href={obrolan ? '/sistem?cari=WA%20obrolan' : '/sistem?cari=Jatah%20kode%20WA'} className="font-bold text-hijau underline underline-offset-4">Ubah</Link></Fakta>
                {!obrolan && 'akun_dicek' in k && <Fakta nama="Akun yang nomornya udah dicek">{k.akun_dicek} dari {k.akun_semua}</Fakta>}
                {obrolan && <Fakta nama="Nunggu dibalas tim">{obrolan.nunggu_tim ? `${obrolan.nunggu_tim} orang` : 'Nggak ada'}{obrolan.nunggu_tim > 0 && boleh('tiket') && <> <Link href="/tiket?bagian=wa" className="font-bold text-hijau underline underline-offset-4">Lihat</Link></>}</Fakta>}
                <Fakta nama="Balasan terakhir ke pelanggan">{k.balasan_terakhir ? kapan(k.balasan_terakhir) : 'Belum pernah'}</Fakta>
                {!obrolan && 'email_siap' in k && <Fakta nama="Cadangan kalau WA berhenti">{k.email_siap ? 'Email' : 'Halaman Kontak aja, pengirim emailnya belum dipasang'}</Fakta>}
                {obrolan && <Fakta nama="Pertanyaan belum terjawab">{obrolan.belum_terjawab || 'Nggak ada'}{obrolan.belum_terjawab > 0 && boleh('tulisan') && <> <Link href="/tulisan?bagian=ai" className="font-bold text-hijau underline underline-offset-4">Lihat</Link></>}</Fakta>}
                <Fakta nama="Terakhir dicoba tim">{k.tes_terakhir ? kapan(k.tes_terakhir) : 'Belum pernah'}</Fakta>
              </dl>
              <div className="grid gap-3 sm:flex sm:items-center"><Button variant="secondary" onClick={dari.ulang}><RefreshCwIcon />Cek lagi</Button><p className="text-center text-base text-sekunder">{k.sambungan === 'kosong' ? 'Belum ada nomor' : `${k.sambungan === 'jalan' ? 'Nyambung' : 'Putus'} sejak ${kapan(k.sejak).toLowerCase()}`}</p></div>
            </section>}
            {k.terpasang && obrolan && <section aria-label="Jam menjawab" className="grid gap-5 rounded-[2rem] bg-white p-6 sm:p-8">
              <div className="grid gap-1.5"><h2 className="text-lg font-extrabold">Kapan AI menjawab</h2><p className="text-2xl font-extrabold tracking-[-0.03em]">{sebutJam(obrolan.jam).judul}</p><p className="text-sekunder">{sebutJam(obrolan.jam).ket}</p></div>
              {boleh('sistem', 'ubah') && <div className="grid sm:flex"><Button variant="secondary" onClick={() => aturBuka('jam')}><ClockIcon />Atur jamnya</Button></div>}
            </section>}
          </div>
          <div className="grid gap-5">
            <Petunjuk judul="Nyiapin nomornya" isi={[
              nomor === 'obrolan' ? <>Siapin satu nomor buat obrolan. Harus beda dari nomor kode, dan jangan pakai nomor pribadi.</> : <>Beli satu nomor baru, khusus buat ini. Jangan pakai nomor pribadi atau nomor bantuan pelanggan.</>,
              <>Pasang WhatsApp atau WhatsApp Business di HP, terus isi nama dan foto BantuUMKM.</>,
              <>Pakai wajar dulu beberapa hari. Nomor yang baru banget lebih gampang dibatasi.</>,
              <>Tekan <b>Sambungkan nomor</b>, terus pindai QR-nya dari HP itu.</>,
              <>Tekan <b>Coba nomornya</b>. Kalau dibalas, nyalain {nomor === 'obrolan' ? 'jawabannya' : 'kodenya'}.</>,
            ]} />
            {nomor === 'obrolan' && <Petunjuk judul="Cara AI ngebalas" bulat isi={[
              <>Cuma ngebalas orang yang chat duluan, nggak pernah ngirim promo dan nggak masuk grup.</>,
              <>Jawabannya cuma dari bahan di Tulisan, bagian Jawaban AI. Kalau nggak ada bahannya, AI nggak nebak.</>,
              <>Kalau orangnya tulis <b>tim</b>, AI diam 12 jam dan nomornya muncul di Tiket.</>,
              <>Kalau kamu balas sendiri dari HP nomor itu, AI juga diam 12 jam buat orang itu.</>,
              <>Isi chatnya nggak kami simpan. Yang dicatat cuma pertanyaan yang belum terjawab.</>,
            ]} />}
            <Petunjuk judul="Biar nomornya awet" bulat isi={[
              <>HP-nya tetap nyala dan nyambung internet. Kalau 14 hari nggak kebuka, sambungannya lepas sendiri.</>,
              <>Jangan dipakai ngirim promo, nota, atau pesan massal.</>,
              ...(nomor === 'kode' ? [<>Kami cuma balas orang yang ngirim duluan, paling banyak tiga kali sejam tiap nomor.</>] : []),
              <>Begitu ada peringatan dari WhatsApp, {nomor === 'obrolan' ? 'jawabannya' : 'kodenya'} mati sendiri dan muncul di Beranda.</>,
              <>Ganti nomor: tekan <b>Lepas nomor</b>, terus sambungkan yang baru.</>,
            ]} />
          </div>
          {!bisa && <p className="text-sekunder">Peranmu cuma bisa lihat. Yang bisa ngatur punya izin penuh di Pengaturan sistem.</p>}
          <Panel buka={buka === 'sambung'} onBuka={(b) => { aturBuka(b ? 'sambung' : null); dari.ulang(); }} tengah judul="Sambungkan nomor">{buka === 'sambung' && <Sambung mulaiSambung={N.sambung} ulang={dari.ulang} jalan={k.sambungan === 'jalan'} onBeres={() => { aturBuka(null); kabari('Nomornya udah nyambung'); }} />}</Panel>
          <Panel buka={buka === 'jam'} onBuka={(b) => aturBuka(b ? 'jam' : null)} tengah judul="Kapan AI menjawab">{buka === 'jam' && obrolan && <AturJam kini={obrolan.jam} onBeres={() => { aturBuka(null); kabari('Jamnya udah diganti'); dari.ulang(); }} />}</Panel>
          <Panel buka={buka === 'coba'} onBuka={(b) => aturBuka(b ? 'coba' : null)} tengah judul="Coba nomornya">{buka === 'coba' && <Coba mulaiCoba={N.coba} ulang={dari.ulang} terakhir={k.tes_terakhir} />}</Panel>
        </div>
      );
    }}</Ambil>
  );
}
type Cara = 'terus' | 'luar' | 'jam';
const CARA_JAWAB = [{ nilai: 'terus', teks: 'Nyala terus' }, { nilai: 'luar', teks: 'Di luar jam kerja aja' }, { nilai: 'jam', teks: 'Di jam tertentu' }] as const;
/** Yang disimpan cuma jam mulai dan berhentinya AI. Yang lewat tengah malam ditampilkan sebagai di luar jam kerja. */
const caraJam = (j: JamObrolan): Cara => (j.mulai === j.sampai ? 'terus' : j.mulai > j.sampai || j.libur !== 'tidak' ? 'luar' : 'jam');
const pukul = (n: number) => `${String(n).padStart(2, '0')}.00`;
const LIBUR = { tidak: 'Nggak ada', minggu: 'Minggu', akhir_pekan: 'Sabtu dan Minggu' } as const;
function sebutJam(j: JamObrolan) {
  const cara = caraJam(j);
  if (cara === 'terus') return { judul: 'Nyala terus', ket: 'Siang malam, setiap hari.' };
  return { judul: cara === 'luar' ? 'Di luar jam kerja' : 'Di jam tertentu', ket: `Jam ${pukul(j.mulai)} sampai ${pukul(j.sampai)} WIB.${j.libur === 'tidak' ? '' : ` Hari ${LIBUR[j.libur]} seharian.`}` };
}
function AturJam({ kini, onBeres }: { kini: JamObrolan; onBeres: () => void }) {
  const [cara, aturCara] = useState<Cara>(caraJam(kini));
  const awal = kini.mulai === kini.sampai ? { ...kini, mulai: 17, sampai: 8 } : kini;
  const jam = (name: string, label: string, nilai: number, salah?: string) => <IsianPilih label={label} name={name} defaultValue={nilai} salah={salah}>{Array.from({ length: 24 }, (_, n) => <option key={n} value={n}>{pukul(n)}</option>)}</IsianPilih>;
  return (
    <Formulir tombol="Simpan" onBeres={onBeres} kirim={(d) => layanan.aturJamObrolan(cara === 'terus', cara === 'terus' ? { mulai: 0, sampai: 0, libur: 'tidak' } : { mulai: Number(d('mulai')), sampai: Number(d('sampai')), libur: cara === 'luar' ? d('libur') as JamObrolan['libur'] : 'tidak' })}>
      {(salah) => <>
        <Pilihan nama="cara" label="Kapan AI menjawab" labelTersembunyi opsi={CARA_JAWAB} nilai={cara} onUbah={aturCara} />
        {cara === 'terus' && <p>Paling cepat dibalas, tapi nomornya paling sering dipakai. Jatah hariannya tetap berlaku.</p>}
        {cara === 'luar' && <div key="luar" className="grid gap-6"><div className="grid grid-cols-2 items-start gap-3">{jam('sampai', 'Tim mulai kerja', awal.sampai, salah.sampai)}{jam('mulai', 'Tim selesai', awal.mulai, salah.mulai)}</div><IsianPilih label="Hari libur tim" name="libur" defaultValue={kini.libur} salah={salah.libur} bantu="Di hari libur, AI menjawab seharian.">{Object.entries(LIBUR).map(([n, teks]) => <option key={n} value={n}>{teks}</option>)}</IsianPilih></div>}
        {cara === 'jam' && <div key="jam" className="grid grid-cols-2 items-start gap-3">{jam('mulai', 'AI mulai', awal.mulai, salah.mulai)}{jam('sampai', 'AI berhenti', awal.sampai, salah.sampai)}</div>}
        {cara !== 'terus' && <p className="text-base text-sekunder">Jamnya WIB. Di luar itu, chat nunggu dibalas tim dari HP nomornya.</p>}
      </>}
    </Formulir>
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
function Sambung({ mulaiSambung, ulang, jalan, onBeres }: { mulaiSambung: (nomor: string) => ReturnType<typeof layanan.sambungkanWa>; ulang: () => void; jalan: boolean; onBeres: () => void }) {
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
  const ambil = useEffectEvent(async (dipakai: () => boolean) => { const h = await jalankan(() => mulaiSambung('')); if (!dipakai()) return; aturSisa((n) => (h.ok ? n - 1 : 0)); if (h.ok) mulai(h.data); });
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
        <Formulir key={cara} tombol={basi ? (cara === 'qr' ? 'Ambil QR baru' : 'Minta kode baru') : cara === 'qr' ? 'Tampilkan QR' : 'Minta kodenya'} kirim={(d) => mulaiSambung(cara === 'qr' ? '' : d('nomor'))} onBeres={(x) => { aturSisa(QR_ULANG); mulai(x); }}>
          {(salah) => <>
            {basi && <p className="rounded-2xl bg-krem px-5 py-4">{cara === 'qr' ? 'QR-nya udah lewat waktunya.' : 'Kodenya udah lewat waktunya.'}</p>}
            {cara === 'qr' ? <p>QR-nya cuma sebentar, jadi siapin HP-nya dulu di menu <b>Perangkat tertaut</b>.</p> : <Isian label="Nomor WA yang disambungkan" name="nomor" type="tel" autoComplete="off" placeholder="0812 3456 7890" bantu="Dipakai kalau halaman ini dibuka di HP yang sama, jadi QR-nya nggak bisa dipindai." salah={salah.nomor} />}
          </>}
        </Formulir>
      )}
    </div>
  );
}
function Coba({ mulaiCoba, ulang, terakhir }: { mulaiCoba: () => ReturnType<typeof layanan.cobaWa>; ulang: () => void; terakhir: string | null }) {
  const [isi, aturIsi] = useState<CobaWa | null>(null);
  const [awal] = useState(terakhir);
  const dibalas = !!isi && terakhir !== awal;
  useTunggu(ulang, !!isi && !dibalas);
  if (dibalas) return <p role="status" className="rounded-3xl bg-mint p-6"><b className="block text-lg">Jalan!</b>Pesannya sampai dan udah kami balas. Cek balasannya di WA-mu. Kalau balasannya nggak masuk, jangan dinyalain dulu.</p>;
  if (!isi) return <Formulir tombol="Mulai coba" kirim={mulaiCoba} onBeres={aturIsi}>{() => <p>Caranya sama kayak pelanggan: kamu kirim satu pesan dari WA pribadimu, terus nomor ini balas.</p>}</Formulir>;
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 rounded-2xl bg-abu py-2 pr-2 pl-4"><p className="min-w-0 flex-1 font-bold break-words">{isi.pesan}</p><button type="button" aria-label="Salin pesannya" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-mint" onClick={() => void navigator.clipboard.writeText(isi.pesan).then(() => kabari('Pesannya udah disalin'), () => ingatkan('Belum kesalin. Salin manual, ya.'))}><CopyIcon className="size-5" aria-hidden /></button></div>
      <Button asChild size="lg"><a href={tautanWa(isi.nomor, isi.pesan)} target="_blank" rel="noopener noreferrer"><MessageCircleIcon />Buka WhatsApp</a></Button>
      <p role="status" className="text-base text-sekunder">Kirim ke {lokal(isi.nomor)}. Nunggu pesanmu, paling lama 10 menit.</p>
    </div>
  );
}
