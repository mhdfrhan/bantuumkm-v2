'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ImageIcon, PlusIcon } from 'lucide-react';
import { alamatArtikel, ARTIKEL_KOSONG, jumlahKata, TOPIK_ARTIKEL } from '@bantu/data/artikel';
import { kapan } from '@bantu/data/waktu';
import type { ArtikelAdmin, ArtikelLengkap, KirimArtikel } from '@bantu/data/tipe-admin';
import { Bilah, Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Gagal, Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Naskah } from '@bantu/ui/components/naskah';
import { Judul, Saring, TombolYakin } from '@/komponen/alat';
import { GalatUmum } from '@/komponen/galat-umum';
import { siapkanGambar } from '@/komponen/gambar';
import { alamatGambar, layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';
import { Editor } from './editor';

const STATUS = { draf: ['Draf', 'biasa'], dicek: ['Nunggu dicek', 'tunggu'], terbit: ['Terbit', 'aman'] } as const;
export function HalamanArtikel() {
  const tulis = useSearchParams().get('tulis');
  /* Artikel baru dapat nomornya setelah kesimpan. Editornya jangan ikut dimuat ulang. */
  const [baru, aturBaru] = useState<string | null>(null);
  return tulis ? <Buka key={tulis === baru ? 'baru' : tulis} id={tulis === 'baru' ? null : tulis} onJadi={aturBaru} /> : <Semua onMulai={() => aturBaru(null)} />;
}

function Semua({ onMulai }: { onMulai: () => void }) {
  const { sesi, boleh, jalankan } = useAdmin();
  const router = useRouter();
  const dari = useAmbil('artikel', () => layanan.daftarArtikel());
  const [saring, aturSaring] = useState<'semua' | keyof typeof STATUS | 'sampah'>('semua');
  const [teks, aturTeks] = useState('');
  const [sibuk, aturSibuk] = useState(false);
  const bolehUbah = (x: ArtikelAdmin) => boleh('artikel', 'atur') || x.penulis_id === sesi.anggota.id;
  const atur = async (x: ArtikelAdmin, apa: 'pulihkan' | 'buang', pesan: string) => { aturSibuk(true); const h = await jalankan(() => layanan.aturArtikel(x.id, apa)); aturSibuk(false); if (h.ok) { kabari(pesan); dari.ulang(); } else ingatkan(h.galat.pesan); };
  return (
    <>
      <Judul ket="Tulisan panjang yang tampil di situs. Cerita, tips, dan kabar terbaru.">Artikel</Judul>
      <Ambil dari={dari}>{(semua) => {
        const hidup = semua.filter((x) => !x.terhapus);
        const t = teks.trim().toLowerCase();
        const isi = semua.filter((x) => (saring === 'sampah' ? x.terhapus : !x.terhapus && (saring === 'semua' || x.status === saring)) && (!t || `${x.judul} ${x.penulis} ${x.topik}`.toLowerCase().includes(t))).toSorted((a, b) => b.diubah.localeCompare(a.diubah));
        const dicek = hidup.filter((x) => x.status === 'dicek').length;
        return (
          <>
            <Bilah>{hidup.length > 5 ? <Cari nilai={teks} onUbah={aturTeks} teks="Cari judul atau penulis" /> : <span className="flex-1" />}{boleh('artikel', 'ubah') && <Button onClick={() => { onMulai(); router.push('/artikel?tulis=baru'); }}><PlusIcon />Tulis artikel</Button>}</Bilah>
            <Saring label="Status artikel" nilai={saring} onUbah={aturSaring} opsi={[{ nilai: 'semua', teks: 'Semua' }, { nilai: 'draf', teks: 'Draf' }, { nilai: 'dicek', teks: dicek ? `Nunggu dicek (${dicek})` : 'Nunggu dicek' }, { nilai: 'terbit', teks: 'Terbit' }, { nilai: 'sampah', teks: 'Sampah' }]} />
            {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={x.terhapus ? undefined : () => { onMulai(); router.push(`/artikel?tulis=${x.id}`); }} judul={x.judul} ket={x.terhapus ? `Dihapus ${kapan(x.terhapus)}` : `${x.penulis}, ${x.status === 'terbit' && x.terbit ? `terbit ${kapan(x.terbit)}` : `diubah ${kapan(x.diubah)}`}`}
              depan={x.sampul ? <img src={alamatGambar(x.sampul)} alt="" className="size-14 shrink-0 rounded-2xl bg-abu object-cover" /> : <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-mint text-xl font-extrabold" aria-hidden>{x.judul.slice(0, 1).toUpperCase()}</span>}
              kanan={x.terhapus ? undefined : <Lencana nada={STATUS[x.status][1]}>{STATUS[x.status][0]}</Lencana>}
              bawah={x.terhapus && bolehUbah(x) ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={sibuk} onClick={() => void atur(x, 'pulihkan', 'Artikelnya balik jadi draf')}>Pulihkan</Button>{sesi.peran.id === 'utama' && <TombolYakin teks="Buang selamanya" yakin="Yakin? Ini nggak bisa dibalikin" onYakin={() => atur(x, 'buang', 'Artikelnya dibuang selamanya')} />}</div> : undefined} />)}</Daftar>
              : <Keadaan gambar={saring === 'sampah' ? 'dus' : 'laptop'} judul={saring === 'sampah' ? 'Sampahnya kosong' : t ? 'Nggak ketemu' : 'Belum ada tulisan'}>{saring === 'sampah' ? 'Artikel yang dihapus nunggu di sini.' : t ? `Nggak ada yang cocok sama “${teks}”.` : 'Tulisan pertamamu bakal muncul di sini.'}</Keadaan>}
          </>
        );
      }}</Ambil>
    </>
  );
}

const KOSONG: KirimArtikel = { alamat: '', judul: '', ringkas: '', topik: '', sampul: null, sampul_teks: '', isi: ARTIKEL_KOSONG, versi: 0 };
/** Selalu diambil baru, supaya nggak nulis di atas isi yang udah basi. */
function Buka({ id, onJadi }: { id: string | null; onJadi: (id: string) => void }) {
  const { jalankan } = useAdmin();
  const [awal] = useState(id);
  const [isi, aturIsi] = useState<ArtikelLengkap | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [putaran, putar] = useState(0);
  useEffect(() => {
    if (!awal) return;
    let hidup = true;
    void jalankan(() => layanan.bukaArtikel(awal)).then((h) => { if (!hidup) return; if (h.ok) { aturIsi(h.data); aturGalat(null); } else aturGalat(h.galat.pesan); });
    return () => { hidup = false; };
  }, [awal, jalankan, putaran]);
  if (galat) return <Gagal pesan={galat} onUlang={() => putar((n) => n + 1)} />;
  return !awal || isi ? <Meja awal={isi} onJadi={onJadi} /> : <Memuat />;
}

function Meja({ awal, onJadi }: { awal: ArtikelLengkap | null; onJadi: (id: string) => void }) {
  const { sesi, boleh, jalankan } = useAdmin();
  const router = useRouter();
  const editor = boleh('artikel', 'atur');
  const [a, aturA] = useState(awal);
  const [x, aturX] = useState<KirimArtikel>(() => (awal ? { alamat: awal.alamat, judul: awal.judul, ringkas: awal.ringkas, topik: awal.topik, sampul: awal.sampul, sampul_teks: awal.sampul_teks, isi: awal.isi, versi: awal.versi } : KOSONG));
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [umum, aturUmum] = useState<string | null>(null);
  const [keadaan, aturKeadaan] = useState<'aman' | 'belum' | 'simpan' | 'gagal'>('aman');
  const [lihat, aturLihat] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const berkas = useRef<HTMLInputElement>(null);
  /* Yang diketik selama masih menyimpan ikut disimpan di putaran berikutnya. */
  const kini = useRef(x);
  const punya = useRef(a);
  const jalan = useRef<Promise<boolean> | null>(null);
  const kotor = useRef(false);
  const status = a?.status ?? 'draf';
  const bisa = boleh('artikel', 'ubah') && (editor || !a || (a.penulis_id === sesi.anggota.id && status !== 'terbit'));

  function simpan(): Promise<boolean> {
    if (jalan.current) return jalan.current;
    const kerja = async () => {
      while (kotor.current) {
        kotor.current = false;
        aturKeadaan('simpan');
        const h = await jalankan(() => layanan.simpanArtikel(punya.current?.id ?? null, { ...kini.current, versi: punya.current?.versi ?? 0 }));
        if (!h.ok) { kotor.current = true; aturKeadaan('gagal'); aturSalah(h.galat.isian); aturUmum(h.galat.pesan); return false; }
        const baru = !punya.current;
        punya.current = h.data; aturA(h.data); aturSalah({}); aturUmum(null);
        if (baru) { onJadi(h.data.id); history.replaceState(null, '', `/artikel?tulis=${h.data.id}`); }
      }
      aturKeadaan('aman');
      return true;
    };
    const janji = kerja().finally(() => { jalan.current = null; });
    jalan.current = janji;
    return janji;
  }
  const simpanTerbaru = useRef(simpan);
  useEffect(() => { simpanTerbaru.current = simpan; });
  function ubah(p: Partial<KirimArtikel>) {
    kini.current = { ...kini.current, ...p };
    kotor.current = true;
    aturX(kini.current); aturKeadaan((k) => (k === 'simpan' ? k : 'belum'));
  }
  /* Draf kesimpan sendiri. Yang udah terbit nggak, supaya kalimat setengah jadi nggak langsung tayang. */
  useEffect(() => {
    if (keadaan !== 'belum' || status === 'terbit' || !x.judul.trim()) return;
    const t = setTimeout(() => void simpanTerbaru.current(), 1500);
    return () => clearTimeout(t);
  }, [x, keadaan, status]);
  useEffect(() => {
    const tahan = (e: BeforeUnloadEvent) => { if (kotor.current || jalan.current) e.preventDefault(); };
    addEventListener('beforeunload', tahan);
    return () => removeEventListener('beforeunload', tahan);
  }, []);
  async function unggah(f: File): Promise<string | null> {
    const jpeg = await siapkanGambar(f);
    if (!jpeg) { ingatkan('Gambarnya nggak bisa dibuka. Coba pakai JPG atau PNG.'); return null; }
    const h = await jalankan(() => layanan.unggahGambar(jpeg));
    if (h.ok) return h.data.id;
    ingatkan(h.galat.pesan);
    return null;
  }
  async function atur(apa: 'kirim' | 'terbit' | 'tarik' | 'hapus', pesan: string) {
    /* Isi editor dikirim ke sini 0,4 detik setelah ketikan terakhir. */
    await new Promise((r) => setTimeout(r, 450));
    aturSibuk(true);
    if (apa !== 'hapus' && kotor.current && !x.judul.trim()) { aturSalah({ judul: 'Isi dulu judulnya.' }); aturSibuk(false); return; }
    if (apa === 'hapus' || !kotor.current || (await simpan())) {
      const h = punya.current && (await jalankan(() => layanan.aturArtikel(punya.current!.id, apa)));
      if (h?.ok) {
        kabari(pesan);
        if (apa === 'hapus') { kotor.current = false; router.replace('/artikel'); return; }
        const n = await layanan.bukaArtikel(punya.current!.id);
        if (n.ok) { punya.current = n.data; aturA(n.data); }
        aturSalah({}); aturUmum(null);
      } else if (h) { aturSalah(h.galat.isian); aturUmum(h.galat.pesan); aturLihat(false); }
    }
    aturSibuk(false);
  }
  const kembali = async () => { if (kotor.current && status !== 'terbit' && x.judul.trim() && !(await simpan())) return; if (kotor.current && (status === 'terbit' || jumlahKata(x.isi) > 3) && !confirm('Yang barusan diubah belum kesimpan. Tetap keluar?')) return; router.push('/artikel'); };
  const kabar = keadaan === 'simpan' ? 'Lagi disimpan' : keadaan === 'gagal' ? 'Belum kesimpan' : keadaan === 'belum' ? (status === 'terbit' ? 'Ada yang belum disimpan' : x.judul.trim() ? 'Sebentar lagi disimpan' : 'Kasih judul dulu, nanti kesimpan sendiri') : a ? 'Udah kesimpan' : 'Kesimpan sendiri selama kamu nulis';
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <Button variant="putih" onClick={() => void kembali()}><ArrowLeftIcon /><span className="max-sm:sr-only">Artikel</span></Button>
        <div className="flex items-center gap-3 max-sm:order-last max-sm:basis-full sm:contents">
          <Lencana nada={STATUS[status][1]}>{STATUS[status][0]}</Lencana>
          <span role="status" className="min-w-0 flex-1 text-base text-sekunder">{bisa ? kabar : 'Kamu cuma bisa baca yang ini'}</span>
        </div>
        {bisa && <Button variant="secondary" className="max-sm:ml-auto" aria-pressed={lihat} onClick={() => aturLihat(!lihat)}>{lihat ? 'Balik nulis' : <span>Lihat<span className="max-sm:sr-only"> jadinya</span></span>}</Button>}
        {bisa && (keadaan === 'gagal' || (status === 'terbit' && keadaan === 'belum')) && <Button disabled={sibuk} onClick={() => void simpan().then((ya) => { if (ya) kabari('Udah kesimpan'); })}>{status === 'terbit' ? 'Simpan perubahan' : 'Coba simpan lagi'}</Button>}
        {bisa && status !== 'terbit' && (editor ? <Button disabled={sibuk} onClick={() => void atur('terbit', 'Artikelnya udah tayang di situs')}>Terbitkan</Button> : status === 'draf' ? <Button disabled={sibuk} onClick={() => void atur('kirim', 'Udah dikirim, tinggal nunggu dicek')}>Kirim buat dicek</Button> : null)}
      </div>
      <GalatUmum pesan={umum} />
      <div className="mt-3 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <article className="min-w-0 rounded-[2rem] bg-white p-5 sm:p-10">
          <div className="mx-auto max-w-[44rem]">
            {(lihat || !bisa) && <>{x.sampul && <img src={alamatGambar(x.sampul)} alt={x.sampul_teks} className="mb-8 aspect-[16/9] w-full rounded-[1.75rem] bg-abu object-cover" />}<h1 className="text-[clamp(2rem,4vw,3rem)] leading-[1.1] font-extrabold tracking-[-0.04em] text-balance">{x.judul || 'Belum ada judul'}</h1><p className="py-6 text-xl text-sekunder">{x.ringkas}</p><Naskah isi={x.isi} alamat={alamatGambar} /></>}
            {/* Editornya disembunyiin aja, supaya kursor dan urungkannya nggak hilang. */}
            {bisa && <div hidden={lihat}>
              <textarea aria-label="Judul artikel" name="judul" rows={1} maxLength={120} placeholder="Judul artikelnya" autoFocus={!awal} value={x.judul} onChange={(e) => ubah({ judul: e.target.value.replace(/\n/g, ' ') })} className="field-sizing-content w-full resize-none overflow-hidden bg-transparent text-[clamp(1.875rem,3.6vw,2.75rem)] leading-[1.15] font-extrabold tracking-[-0.04em] outline-none placeholder:text-sekunder/70" />
              <p role="alert" className="pb-5 font-bold text-bahaya">{salah.judul}</p>
              <Editor awal={x.isi} onUbah={(isi) => ubah({ isi })} unggah={unggah} salah={salah.isi} />
            </div>}
          </div>
        </article>
        {bisa && <aside aria-label="Keterangan artikel" className="grid gap-6 rounded-[2rem] bg-white p-6">
          <div><p className="pb-2 font-bold">Gambar sampul</p>
            <button type="button" onClick={() => berkas.current?.click()} className="grid aspect-[16/9] w-full place-items-center overflow-hidden rounded-3xl bg-abu text-sekunder transition-[scale] ease-pegas active:scale-98">{x.sampul ? <img src={alamatGambar(x.sampul)} alt={x.sampul_teks} className="size-full object-cover" /> : <span className="grid justify-items-center gap-1 font-bold"><ImageIcon className="size-7" aria-hidden />Pilih gambar</span>}</button>
            <input ref={berkas} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const id = f && (await unggah(f)); if (id) ubah({ sampul: id }); }} />
            {x.sampul && <><Isian className="pt-4" label="Gambarnya tentang apa?" name="sampul_teks" maxLength={160} value={x.sampul_teks} onChange={(e) => ubah({ sampul_teks: e.target.value })} salah={salah.sampul_teks} /><Button variant="ghost" size="sm" onClick={() => ubah({ sampul: null, sampul_teks: '' })}>Lepas gambarnya</Button></>}
          </div>
          <IsianPanjang label="Ringkasan" name="ringkas" maxLength={220} className="[&_textarea]:min-h-28" value={x.ringkas} onChange={(e) => ubah({ ringkas: e.target.value })} salah={salah.ringkas} bantu="Satu atau dua kalimat. Muncul di daftar artikel dan Google." />
          <div><Isian label="Topik" name="topik" opsional maxLength={40} list="topik" value={x.topik} onChange={(e) => ubah({ topik: e.target.value })} salah={salah.topik} /><datalist id="topik">{TOPIK_ARTIKEL.map((t) => <option key={t}>{t}</option>)}</datalist></div>
          {a?.terbit ? <p className="text-base text-sekunder">Alamatnya <b className="break-all text-teks">/artikel/{a.alamat}</b>. Udah pernah terbit, jadi nggak bisa diganti supaya tautan yang kesebar tetap jalan.</p> : <Isian label="Alamat halaman" name="alamat" opsional maxLength={80} autoCapitalize="none" value={x.alamat} placeholder={alamatArtikel(x.judul)} onChange={(e) => ubah({ alamat: e.target.value })} salah={salah.alamat} bantu="Kosongin aja kalau mau ikut judulnya." />}
          <p className="text-base text-sekunder tabular-nums">{jumlahKata(x.isi).toLocaleString('id-ID')} kata{a && `, ditulis ${a.penulis}`}</p>
          {a && <div className="grid justify-items-start gap-1">{status !== 'draf' && <Button variant="secondary" size="sm" disabled={sibuk} onClick={() => void atur('tarik', status === 'terbit' ? 'Artikelnya udah ditarik dari situs' : 'Balik jadi draf')}>{status === 'terbit' ? 'Tarik dari situs' : editor ? 'Balikin ke penulisnya' : 'Batal kirim'}</Button>}<TombolYakin teks="Hapus artikel" yakin={status === 'terbit' ? 'Yakin? Hilang juga dari situs' : 'Yakin? Nanti masuk Sampah'} disabled={sibuk} onYakin={() => atur('hapus', 'Artikelnya masuk Sampah')} /></div>}
        </aside>}
      </div>
    </>
  );
}
