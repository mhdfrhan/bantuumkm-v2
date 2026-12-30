'use client';
import { useState } from 'react';
import { BookOpenIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import type { BahanAdmin, BahanDipakai, JawabanAi, KeadaanBahan } from '@bantu/data/tipe-admin';
import { Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Gelembung, KetikPesan, Mikir } from '@bantu/ui/components/obrolan';
import { Panel } from '@bantu/ui/components/panel';
import { FormKoleksi, KelolaKoleksi, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, usePilihan } from '@/komponen/ruang';
import { PertanyaanWa } from './tanya-wa';

const HASIL: Record<JawabanAi['hasil'], { teks: string; nada: 'aman' | 'tunggu' | 'biasa' }> = {
  jawab: { teks: 'Dijawab', nada: 'aman' }, sapa: { teks: 'Salam aja', nada: 'biasa' }, luar: { teks: 'Di luar topik', nada: 'biasa' }, tim: { teks: 'Diterusin ke tim', nada: 'tunggu' },
};
const CONTOH = ['Harga paketnya berapa?', 'Bisa buat laundry?', 'Kalau internet mati gimana?'];
type Coba = { tanya: string; jawab: JawabanAi | null; gagal: string };

export function JawabanAiAdmin() {
  const dari = useAmbil('bahan-ai', () => layanan.bahanAi());
  return (
    <div className="grid gap-9">
      <Ambil dari={dari}>{(k) => <CobaTanya k={k} />}</Ambil>
      <BelumTerjawab onUbah={dari.ulang} />
      <BahanTim onUbah={dari.ulang} />
    </div>
  );
}

function CobaTanya({ k }: { k: KeadaanBahan }) {
  const { boleh, jalankan } = useAdmin();
  const [teks, aturTeks] = useState('');
  const [coba, aturCoba] = useState<Coba | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const [lihat, aturLihat] = useState<{ judul: string; isi: BahanDipakai[] } | null>(null);
  const [buka, aturBuka] = useState(false);
  const tampilkan = (judul: string, isi: BahanDipakai[]) => { aturLihat({ judul, isi }); aturBuka(true); };
  const bisa = k.siap && boleh('tulisan', 'ubah');
  async function tanya(t: string) {
    if (sibuk || !t.trim()) return;
    aturSibuk(true); aturTeks(''); aturCoba({ tanya: t.trim(), jawab: null, gagal: '' });
    const h = await jalankan(() => layanan.cobaAi(t.trim()));
    aturSibuk(false);
    aturCoba({ tanya: t.trim(), jawab: h.ok ? h.data : null, gagal: h.ok ? '' : h.galat.pesan });
    if (!h.ok) aturTeks(t);
  }
  const j = coba?.jawab;
  return (
    <section aria-label="Coba tanya" className="grid gap-5 rounded-[2rem] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-64"><h2 className="text-2xl font-extrabold tracking-[-0.03em]">Coba tanya</h2><p className="max-w-[60ch] pt-1 text-sekunder">Tulis kayak pelanggan nanya di WA. Ini cuma percobaan, nggak ada yang dikirim ke siapa pun.</p></div>
        <Button variant="secondary" onClick={() => tampilkan('Semua yang dibaca AI', k.bahan)}><BookOpenIcon />Lihat {k.bahan.length} bahan</Button>
      </div>
      <div aria-live="polite" className="grid gap-3">
        {coba ? <>
          <Gelembung dari="kamu">{coba.tanya}</Gelembung>
          {sibuk && <Mikir tahap={['Lagi nyari bahannya', 'Lagi ngecek jawabannya']} />}
          {coba.gagal && <Gelembung dari="kami" alas="bg-peach" role="alert">{coba.gagal}</Gelembung>}
          {j && <>
            <Gelembung dari="kami" className="whitespace-pre-wrap">{j.teks}</Gelembung>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
              <Lencana nada={HASIL[j.hasil].nada}>{HASIL[j.hasil].teks}</Lencana>
              {j.bahan.length > 0 && <button type="button" onClick={() => tampilkan('Sumber jawabannya', j.bahan)} className="inline-flex min-h-11 items-center gap-1 text-left font-bold text-hijau underline underline-offset-4">Lihat sumbernya<ChevronRightIcon className="size-5 shrink-0" aria-hidden /></button>}
            </div>
          </>}
        </> : bisa && <div className="flex flex-wrap gap-2">{CONTOH.map((c) => <button key={c} type="button" onClick={() => void tanya(c)} className="min-h-11 rounded-full bg-abu px-5 text-left font-bold transition-[scale] duration-200 ease-pegas active:scale-95">{c}</button>)}</div>}
      </div>
      {bisa ? <KetikPesan label="Pertanyaan" contoh="Tulis pertanyaannya" nilai={teks} onUbah={aturTeks} onKirim={() => void tanya(teks)} sibuk={sibuk} maks={500} paling={2} alas="bg-abu" />
        : <p className="rounded-3xl bg-krem px-5 py-4">{k.siap ? 'Peranmu cuma bisa lihat bahannya.' : 'Kunci AI belum dipasang. Pasang dulu di menu Sistem, bagian Sambungan.'}</p>}
      <Panel buka={buka} onBuka={aturBuka} judul={lihat?.judul ?? ''} ket={lihat && lihat.isi.length > 5 ? 'Harga, isi paket, jenis usaha, dan artikel kebaca sendiri dari menunya masing-masing.' : undefined}>{lihat && <DaftarBahan isi={lihat.isi} />}</Panel>
    </section>
  );
}

function DaftarBahan({ isi }: { isi: BahanDipakai[] }) {
  const [teks, aturTeks] = useState('');
  const t = teks.trim().toLowerCase();
  const grup = Map.groupBy(isi.filter((b) => !t || `${b.judul} ${b.isi}`.toLowerCase().includes(t)), (b) => b.kelompok);
  return (
    <div className="grid gap-5">
      {isi.length > 5 && <Cari nilai={teks} onUbah={aturTeks} teks="Cari bahan" className="[&_input]:bg-abu" />}
      {!grup.size && <p className="text-sekunder">Nggak ada yang cocok sama “{teks}”.</p>}
      {[...grup].map(([g, semua]) => (
        <section key={g} aria-label={g} className="grid gap-3">
          <h3 className="text-xl font-extrabold tracking-[-0.03em]">{g}</h3>
          {semua.map((b) => (
            <article key={b.kode} className="grid gap-2 rounded-3xl bg-abu p-5">
              <h4 className="font-bold">{b.judul}</h4>
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{b.isi}</p>
              <p className="text-base text-sekunder">{b.apa_adanya ? 'Dikirim persis begini. ' : ''}Diubah di {b.ubah_di}.</p>
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

const BAHAN_KOSONG = { judul: '', isi: '', kata: '', kelompok: '', apa_adanya: true };
/** Pertanyaan dari WA yang nggak ada bahannya. Dari sini bisa langsung dibikinin. */
function BelumTerjawab({ onUbah }: { onUbah: () => void }) {
  const { boleh } = useAdmin();
  const kolom = useKolomBahan();
  const [tanya, aturTanya] = useState<string | null>(null);
  return (
    <section aria-label="Belum terjawab">
      <h2 className="pb-1 text-2xl font-extrabold tracking-[-0.03em]">Belum terjawab</h2>
      <p className="max-w-[60ch] pb-5 text-sekunder">Pertanyaan di WA yang nggak bisa dijawab AI. Bikinin bahannya biar lain kali kejawab.</p>
      <PertanyaanWa pilih={(x) => x.sebab !== 'minta_tim'} kosong={<p className="rounded-3xl bg-white px-6 py-5">Nggak ada pertanyaan yang nyangkut.</p>}
        tambahan={(x, tutup) => boleh('tulisan', 'ubah') && <Button onClick={() => { tutup(); aturTanya(x.tanya); }}><PlusIcon />Bikin bahannya</Button>} />
      <Panel buka={tanya !== null} onBuka={() => aturTanya(null)} judul="Tambah bahan">{tanya !== null && <FormKoleksi koleksi="bahan" awal={null} kosong={{ ...BAHAN_KOSONG, kata: tanya.slice(0, 400) }} kolom={kolom} onBeres={() => { aturTanya(null); onUbah(); }} />}</Panel>
    </section>
  );
}

function useKolomBahan(): Kolom<BahanAdmin>[] {
  const kelompok = [...new Set(usePilihan('bahan').map((b) => b.kelompok))];
  return [
    { n: 'judul', label: 'Judul', jenis: 'teks', maks: 80, bantu: 'Topiknya apa, misalnya Cara daftar.' },
    { n: 'isi', label: 'Isinya', jenis: 'panjang', maks: 600, bantu: 'Tulis yang udah pasti aja, AI cuma tahu dari sini. {trial_hari} dan {tenggang_hari} diganti angka dari Pengaturan sistem.' },
    { n: 'kata', label: 'Cara lain orang nanyain', jenis: 'panjang', maks: 400, opsional: true, bantu: 'Pisahin pakai koma. Ini nggak ikut dikirim.' },
    { n: 'kelompok', label: 'Kelompok', jenis: 'teks', maks: 40, bantu: kelompok.length ? `Yang udah ada: ${kelompok.join(', ')}.` : undefined },
    { n: 'apa_adanya', label: 'Kirim persis, jangan ditulis ulang AI', jenis: 'saklar', bantu: 'Nyalain buat soal uang, akun, dan janji.' },
  ];
}

function BahanTim({ onUbah }: { onUbah: () => void }) {
  const kolom = useKolomBahan();
  return (
    <section aria-label="Bahan dari tim">
      <h2 className="pb-1 text-2xl font-extrabold tracking-[-0.03em]">Bahan dari tim</h2>
      <p className="max-w-[60ch] pb-5 text-sekunder">Begitu disimpan, AI langsung pakai yang baru. Yang dihapus masuk Sampah.</p>
      <KelolaKoleksi koleksi="bahan" tambah="Tambah bahan" kosong={BAHAN_KOSONG} kolom={() => kolom} cari={(b) => `${b.judul} ${b.isi} ${b.kata}`} kelompok={(b) => b.kelompok} onUbah={onUbah}
        tabel={[{ judul: 'Judul', isi: (b) => b.judul, lebar: 'w-1/3' }, { judul: 'Isinya', isi: (b) => b.isi }]} />
    </section>
  );
}
