'use client';
import { useCallback, useEffect, useState } from 'react';
import { MinusIcon, PlusIcon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Logo } from '@bantu/ui/components/gambar';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { barisTambahan, jumlahTambahan, tambahanKerja } from '@bantu/data/biaya-nota';
import { idBaru } from '@bantu/data/hitung';
import type { MenuMeja, PesananMeja } from '@bantu/data/tipe';
import { DaftarTambahan } from '@/komponen/biaya';
import { layanan } from '@/komponen/layanan';
import { tanyaMelar } from '@bantu/data/pendengar';

type Pilih = { barang_id: string; satuan_id: string; jumlah: number; catatan: string };
const kode = () => decodeURIComponent(location.hash.slice(1));
const SIMPAN = 'bantu-pesan-meja';
/* Nomor pesanannya cuma disimpan di HP ini, buat melihat jawabannya lagi sesudah halamannya ditutup. */
const bacaNomor = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SIMPAN) ?? 'null'); return x?.kode === kode() && Array.isArray(x.ids) ? x.ids.filter((n: unknown) => typeof n === 'string').slice(-5) : []; } catch { return []; } };
const simpanNomor = (ids: string[]) => { try { localStorage.setItem(SIMPAN, JSON.stringify({ kode: kode(), ids: ids.slice(-5) })); } catch { /* Penyimpanannya dimatikan. Pesanannya tetap kekirim. */ } };
const KATA = {
  menunggu: { teks: 'Nunggu diterima', nada: 'tunggu', isi: 'Pelayannya lagi ngecek pesananmu.' },
  diterima: { teks: 'Udah diterima', nada: 'aman', isi: 'Kalau di sini bayar dulu, langsung ke kasir ya. Kalau nggak, tinggal tunggu pesananmu datang.' },
  ditolak: { teks: 'Nggak bisa diterima', nada: 'penting', isi: '' },
  lewat: { teks: 'Nggak dijawab', nada: 'penting', isi: 'Udah lewat 2 jam. Panggil pelayannya, ya.' },
} as const;

function Jumlah({ nama, n, onUbah }: { nama: string; n: number; onUbah: (n: number) => void }) {
  if (!n) return <Button variant="secondary" size="icon" className="size-12 shrink-0" aria-label={`Tambah ${nama}`} onClick={() => onUbah(1)}><PlusIcon /></Button>;
  return <span className="flex shrink-0 items-center gap-1"><Button variant="secondary" size="icon" className="size-12" aria-label={`Kurangi ${nama}`} onClick={() => onUbah(n - 1)}><MinusIcon /></Button><b className="min-w-8 text-center text-lg tabular-nums" aria-live="polite">{n}</b><Button variant="secondary" size="icon" className="size-12" disabled={n >= 99} aria-label={`Tambah ${nama}`} onClick={() => onUbah(n + 1)}><PlusIcon /></Button></span>;
}

/** Buat pembeli yang duduk di meja. Nggak minta nama atau nomor, dan belum masuk dapur sebelum disetujui staf. */
export default function PesanMeja() {
  const [isi, aturIsi] = useState<MenuMeja | null>(null);
  const [galat, aturGalat] = useState<{ kode: string; pesan: string } | null>(null);
  const [pilih, aturPilih] = useState<Pilih[]>([]);
  const [cek, aturCek] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  const [nomor, aturNomor] = useState<string | null>(null);
  const [kiriman, aturKiriman] = useState<PesananMeja[]>([]);

  const muat = useCallback(async () => { const h = await layanan.menuMeja(kode()); if (h.ok) { aturIsi(h.data); aturGalat(null); } else aturGalat(h.galat); }, []);
  const lihat = useCallback(async () => {
    const h = await Promise.all(bacaNomor().map((id) => layanan.pesananMeja(kode(), id)));
    aturKiriman(h.flatMap((x) => (x.ok ? [x.data] : [])).reverse());
  }, []);
  useEffect(() => { void muat(); void lihat(); }, [muat, lihat]);
  const nunggu = kiriman.some((k) => k.status === 'menunggu');
  useEffect(() => (nunggu ? tanyaMelar(() => void lihat(), 8000, 30000) : undefined), [nunggu, lihat]);

  if (galat && !isi) return <main className="grid min-h-dvh place-items-center p-4"><Keadaan gambar="kopi" judul={galat.kode === 'meja_tidak_ada' ? 'Kodenya nggak dipakai lagi' : 'Belum bisa pesan dari sini'} tindakan={<Button onClick={() => void muat()}><RefreshCwIcon />Coba lagi</Button>}>{galat.pesan}</Keadaan></main>;
  if (!isi) return <main className="grid min-h-dvh place-items-center"><Memuat /></main>;

  const cari = (x: Pilih) => { const m = isi.menu.find((y) => y.id === x.barang_id); const s = m?.satuan.find((y) => y.id === x.satuan_id); return m && s ? { nama: m.nama, satuan: s.nama, harga: Number(s.harga) } : null; };
  const dipesan = pilih.filter(cari);
  const barangnya = dipesan.reduce((a, x) => a + cari(x)!.harga * x.jumlah, 0), tambahan = tambahanKerja(isi.biaya, 'dapur', barangnya);
  const total = barangnya + jumlahTambahan(tambahan);
  const banyak = dipesan.reduce((a, x) => a + x.jumlah, 0);
  const ubah = (barang_id: string, satuan_id: string, jumlah: number) => { aturNomor(null); aturPilih((p) => (jumlah < 1 ? p.filter((x) => x.satuan_id !== satuan_id || x.barang_id !== barang_id) : p.some((x) => x.satuan_id === satuan_id && x.barang_id === barang_id) ? p.map((x) => (x.satuan_id === satuan_id && x.barang_id === barang_id ? { ...x, jumlah } : x)) : p.length >= 30 ? p : [...p, { barang_id, satuan_id, jumlah, catatan: '' }])); };
  async function kirim() {
    /* Nomor yang sama dipakai lagi kalau kirimannya gagal di jalan, jadi nggak dobel. */
    const id = nomor ?? idBaru();
    aturNomor(id); aturSibuk(true);
    const h = await layanan.pesanMeja({ kode: kode(), id, baris: dipesan, total: String(total) });
    aturSibuk(false);
    if (!h.ok) { ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); if (h.galat.kode === 'harga_berubah' || h.galat.kode === 'stok_kurang') { aturNomor(null); await muat(); } return; }
    simpanNomor([...bacaNomor(), id]); aturNomor(null); aturPilih([]); aturCek(false); kabari('Pesanannya udah dikirim'); scrollTo({ top: 0 }); await lihat();
  }
  const kelompok = [...new Set(isi.menu.map((m) => m.kelompok))];
  return (
    <main className="mx-auto grid w-full max-w-[720px] gap-5 px-4 pt-6 pb-36">
      <header className="animate-naik rounded-[2rem] bg-krem p-7"><p className="font-bold">{isi.usaha}</p><h1 className="pt-1 text-5xl font-extrabold tracking-[-0.05em]">Meja {isi.meja}</h1><p className="pt-3">Pilih menunya, terus kirim. Pelayan ngecek dulu sebelum dibikin.</p></header>
      {kiriman.map((k) => <section key={k.id} aria-live="polite" className="animate-naik grid gap-2 rounded-[2rem] bg-white p-6"><div className="flex items-start justify-between gap-3"><b className="text-lg">{k.baris.map((b) => `${b.nama} ${b.jumlah}`).join(', ')}</b><Lencana nada={KATA[k.status].nada}>{KATA[k.status].teks}</Lencana></div><p className="text-sekunder">{k.status === 'ditolak' ? k.alasan : KATA[k.status].isi}</p></section>)}
      {!isi.menu.length && <Keadaan gambar="kopi" judul="Menunya lagi kosong">Panggil pelayannya, ya.</Keadaan>}
      {kelompok.map((g) => <section key={g} className="animate-naik rounded-[2rem] bg-white p-6">{(g || kelompok.length > 1) && <h2 className="pb-2 text-2xl font-extrabold tracking-[-0.04em]">{g || 'Lainnya'}</h2>}
        <ul className="divide-y-2 divide-abu">{isi.menu.filter((m) => m.kelompok === g).flatMap((m) => m.satuan.map((s) => <li key={m.id + s.id} className="flex min-h-20 items-center gap-3 py-3"><span className="min-w-0 flex-1"><b className="block text-lg leading-snug">{m.nama}{m.satuan.length > 1 && `, ${s.nama}`}</b><span className="tabular-nums">{rupiah(Number(s.harga))}</span></span><Jumlah nama={m.nama} n={pilih.find((x) => x.barang_id === m.id && x.satuan_id === s.id)?.jumlah ?? 0} onUbah={(n) => ubah(m.id, s.id, n)} /></li>))}</ul></section>)}
      <p className="flex items-center justify-center gap-2 pt-2 text-base text-sekunder">Dibuat pakai <Logo className="h-5 w-auto" /></p>
      {banyak > 0 && <div className="fixed inset-x-0 bottom-0 z-20 p-4"><Button size="lg" className="mx-auto flex min-h-16 w-full max-w-[688px] justify-between px-7" onClick={() => aturCek(true)}><span>Cek pesanan ({banyak})</span><span className="tabular-nums">{rupiah(total)}</span></Button></div>}
      <Panel buka={cek && banyak > 0} onBuka={aturCek} judul="Pesananmu" ket={`Meja ${isi.meja}`}>
        <ul className="grid gap-2">{dipesan.map((x) => { const y = cari(x)!; return <li key={x.barang_id + x.satuan_id} className="grid gap-2 rounded-3xl bg-abu p-4"><div className="flex items-center gap-3"><span className="min-w-0 flex-1"><b className="block leading-snug">{y.nama}</b><span className="tabular-nums">{rupiah(y.harga * x.jumlah)}</span></span><Jumlah nama={y.nama} n={x.jumlah} onUbah={(n) => ubah(x.barang_id, x.satuan_id, n)} /></div><input aria-label={`Catatan ${y.nama}`} placeholder="Catatan, misalnya: nggak pedas" maxLength={100} value={x.catatan} onChange={(e) => { aturNomor(null); aturPilih(pilih.map((z) => (z === x ? { ...z, catatan: e.target.value } : z))); }} className="h-12 w-full rounded-xl border-2 border-transparent bg-white px-3 focus:border-hijau" /></li>; })}</ul>
        <DaftarTambahan className="px-5" isi={barisTambahan(tambahan).length ? [['Harga menu', barangnya], ...barisTambahan(tambahan)] : []} />
        <p className="flex items-baseline justify-between gap-4 rounded-3xl bg-krem px-5 py-4">Total<b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(total)}</b></p>
        <Button size="lg" disabled={sibuk} onClick={() => void kirim()}>{sibuk ? 'Lagi dikirim' : 'Kirim pesanan'}</Button>
        <p className="text-base text-sekunder">Bayarnya tetap ke kasir. Di halaman ini nggak ada pembayaran.</p>
      </Panel>
    </main>
  );
}
