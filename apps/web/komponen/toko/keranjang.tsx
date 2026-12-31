'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeftIcon, MessageCircleIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { cn } from '@bantu/ui/lib/utils';
import type { FotoToko } from '@bantu/ui/toko/alat';
import { idBaru } from '@bantu/data/hitung';
import { ALAMAT } from '@bantu/data/pengaturan';
import type { BarangTampil, HalamanToko, HasilHitung, HitungToko, LayananPembeli, PilihKurir, TautanToko } from '@bantu/data/tipe';
import { bukaTautan, CARA_TERIMA, pesanWaToko, type BarisKeranjang } from '@bantu/data/toko';
import { Jumlah } from './barang';
import { kunciBaru, type Gudang } from './gudang';

type Baris = BarisKeranjang & { b: BarangTampil; u: BarangTampil['units'][number] };
export const Bingkai = ({ judul, onKembali, children }: { judul: string; onKembali: () => void; children: ReactNode }) => (
  <main className="min-h-dvh bg-abu px-4 pt-4 pb-10"><div className="mx-auto grid max-w-[640px] gap-4">
    <header className="flex items-center gap-3"><Button variant="putih" size="icon" className="size-12" onClick={onKembali} aria-label="Kembali"><ArrowLeftIcon className="size-6" /></Button><h1 className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.04em]">{judul}</h1></header>
    {children}
  </div></main>
);
export const Kartu = ({ judul, children }: { judul?: string; children: ReactNode }) => <section className="grid gap-5 rounded-[2rem] bg-white p-6">{judul && <h2 className="text-xl font-extrabold tracking-[-0.03em]">{judul}</h2>}{children}</section>;
/** Rincian uang. Ongkir yang belum pasti selalu ditulis begitu, supaya totalnya nggak disangka udah semuanya. */
export const Uang = ({ goods, extra, extra_name, shipping, total, terima }: Pick<HasilHitung, 'goods' | 'extra' | 'extra_name' | 'shipping' | 'total'> & { terima: string }) => (
  <dl className="grid gap-2">
    {[['Harga barang', rupiah(Number(goods))], ...(Number(extra) ? [[extra_name || 'Biaya lain', rupiah(Number(extra))]] : []), ...(terima === 'pickup' ? [] : [['Ongkir', shipping === undefined ? 'Dikabari tokonya' : Number(shipping) ? rupiah(Number(shipping)) : 'Gratis']])].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-sekunder">{k}</dt><dd className="text-right font-bold tabular-nums">{v}</dd></div>)}
    <div className="flex items-baseline justify-between gap-4 border-t border-garis pt-3"><dt className="font-bold">{shipping === undefined && terima !== 'pickup' ? 'Total sebelum ongkir' : 'Total'}</dt><dd className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(Number(total))}</dd></div>
  </dl>
);

/** Isi keranjang sampai pesanannya terkirim. Totalnya selalu dari server, dan kiriman ulang karena sinyal putus nggak pernah jadi dua pesanan. */
export function Keranjang({ h, toko, gudang, baris, cara, wa, Foto, onUbah, onKembali, onMuat, onJadi }: {
  h: HalamanToko; toko: LayananPembeli; gudang: Gudang; baris: Baris[]; cara: 'catat' | 'wa'; wa: TautanToko | null; Foto: FotoToko; onUbah: (k: BarisKeranjang[]) => void; onKembali: () => void; onMuat: () => Promise<unknown>; onJadi: (id: string) => void;
}) {
  const terima = h.content.receive, pilihan = (['pickup', 'courier', 'parcel'] as const).filter((x) => terima[x]);
  const orang = gudang.baca().orang;
  const [cara_, aturCara] = useState<HitungToko['receive']>(pilihan[0] ?? 'pickup');
  const [area, aturArea] = useState('');
  const [pos, aturPos] = useState('');
  const [kurir, aturKurir] = useState<PilihKurir | null>(null);
  const [bayar, aturBayar] = useState<'whatsapp' | 'online'>('whatsapp');
  const [hasil, aturHasil] = useState<HasilHitung | null>(null);
  const [masalah, aturMasalah] = useState<string | null>(null);
  const [salah, aturSalah] = useState<Record<string, string>>({});
  const [sibuk, aturSibuk] = useState(false);
  const ganti = (n: number, jumlah: number) => onUbah(baris.flatMap(({ b: _b, u: _u, ...k }, i) => (i !== n ? [k] : jumlah ? [{ ...k, quantity: jumlah }] : [])));

  const isi = JSON.stringify({ lines: baris.map((x) => ({ product_id: x.product_id, unit_id: x.unit_id, quantity: x.quantity, note: x.note })), receive: cara_, area: cara_ === 'courier' ? area : '', ...(cara_ === 'parcel' && /^\d{5}$/.test(pos) && { postal_code: pos }), ...(cara_ === 'parcel' && kurir && { courier: kurir }) } satisfies HitungToko);
  const siap = cara === 'catat' && baris.length > 0 && (cara_ !== 'courier' || !!area);
  const urut = useRef(0);
  const hitung = useCallback(async () => {
    const giliran = ++urut.current;
    const x = await toko.hitung(JSON.parse(isi) as HitungToko);
    if (giliran !== urut.current) return;
    if (x.ok) { aturHasil(x.data); aturMasalah(null); } else { aturHasil(null); aturMasalah(Object.values(x.galat.isian)[0] ?? x.galat.pesan); if (x.galat.kode === 'out_of_stock') void onMuat(); }
  }, [toko, isi, onMuat]);
  useEffect(() => {
    aturHasil(null); aturMasalah(null);
    if (!siap) { urut.current++; return; }
    const t = setTimeout(() => void hitung(), 300);
    return () => clearTimeout(t);
  }, [siap, hitung]);

  if (!baris.length) return <Bingkai judul="Keranjang" onKembali={onKembali}><Keadaan gambar="pak" judul="Keranjangmu kosong" tindakan={<Button onClick={onKembali}>Lihat barangnya</Button>}>Pilih dulu yang mau dibeli.</Keadaan></Bingkai>;
  const habis = baris.filter((x) => !x.u.available);
  const daftar = (
    <Kartu>
      <ul className="grid gap-5">{baris.map((x, n) => (
        <li key={`${x.product_id}${x.unit_id}${x.note}`} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3">
          {x.b.images[0] ? <Foto id={x.b.images[0]} alt="" className="size-16 rounded-2xl object-cover" /> : <span aria-hidden className="grid size-16 place-items-center rounded-2xl bg-mint text-2xl font-extrabold">{x.b.name[0]}</span>}
          <div className="min-w-0"><b className="leading-snug">{x.b.name}</b><p className="text-base text-sekunder">{x.b.units.length > 1 ? `${x.u.name}, ` : ''}{rupiah(Number(x.u.price))}{x.note && <span className="block">{x.note}</span>}</p>{!x.u.available && <p className="font-bold text-bahaya">Lagi habis</p>}</div>
          <div className="col-span-2 flex items-center justify-between gap-3"><Jumlah nama={x.b.name} nilai={x.quantity} nol onUbah={(j) => ganti(n, j)} /><b className="tabular-nums">{rupiah(Number(x.u.price) * x.quantity)}</b></div>
        </li>
      ))}</ul>
    </Kartu>
  );
  if (cara === 'wa') {
    const total = baris.reduce((n, x) => n + Number(x.u.price) * x.quantity, 0);
    return (
      <Bingkai judul="Keranjang" onKembali={onKembali}>
        {daftar}
        <Kartu><p className="flex items-baseline justify-between gap-4"><b>Kira-kira</b><b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(total)}</b></p><p className="text-sekunder">Pesannya udah kami tulis, tinggal kamu kirim. Total pasti, ongkir, dan cara bayarnya dijawab tokonya di WA.</p>
          {habis.length ? <p className="font-bold text-bahaya">Hapus dulu yang habis, ya.</p> : <Button asChild size="lg"><a href={bukaTautan(wa!, pesanWaToko(h, baris.map((x) => ({ nama: x.b.units.length > 1 ? `${x.b.name}, ${x.u.name}` : x.b.name, jumlah: x.quantity, harga: Number(x.u.price), catatan: x.note }))))} target="_blank" rel="noopener noreferrer nofollow" onClick={() => toko.tekan('whatsapp')}><MessageCircleIcon aria-hidden />Kirim lewat WA</a></Button>}</Kartu>
      </Bingkai>
    );
  }

  async function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = new FormData(form), ambil = (n: string) => String(d.get(n) ?? '').trim();
    if (cara_ === 'courier' && !area) { aturSalah({ area: 'Pilih wilayahmu dulu.' }); form.querySelector<HTMLElement>('[name=area]')?.focus(); return; }
    if (!hasil || sibuk) return;
    aturSibuk(true); aturSalah({});
    const jadi = (id: string, key: string, nomor: string, pada: string) => { const b = gudang.baca(); gudang.ubah({ kirim: undefined, pesanan: [{ id, key, nomor, pada }, ...b.pesanan.filter((x) => x.id !== id)] }); toko.tekan('order'); onJadi(id); };
    /* Kiriman sebelumnya mungkin udah masuk walau jawabannya nggak sampai. Dicek dulu supaya nggak pesan dua kali. */
    const lama = gudang.baca().kirim;
    if (lama) {
      const x = await toko.lihat(lama);
      if (x.ok) { aturSibuk(false); ingatkan('Pesananmu yang tadi ternyata udah masuk.'); jadi(lama.id, lama.key, x.data.number, x.data.at); return; }
      if (x.galat.kode !== 'not_found') { aturSibuk(false); ingatkan(x.galat.pesan); return; }
    }
    const kunci = lama ?? { id: idBaru(), key: kunciBaru() };
    gudang.ubah({ kirim: kunci, orang: { name: ambil('name'), phone: ambil('phone'), address: ambil('address') || (orang?.address ?? '') } });
    const x = await toko.pesan({ ...(JSON.parse(isi) as HitungToko), ...kunci, name: ambil('name'), phone: ambil('phone'), address: ambil('address'), note: ambil('note'), pay: bayar, total: hasil.total });
    aturSibuk(false);
    if (x.ok) { jadi(kunci.id, kunci.key, x.data.number, x.data.at); return; }
    if (x.galat.kode !== 'jaringan') gudang.ubah({ kirim: undefined });
    if (x.galat.kode === 'total_changed' || x.galat.kode === 'out_of_stock') { ingatkan(x.galat.pesan); await onMuat(); await hitung(); return; }
    aturSalah(x.galat.isian);
    const awal = Object.keys(x.galat.isian)[0], kolom = awal && form.querySelector<HTMLElement>(`[name="${awal}"]`);
    if (kolom) kolom.focus(); else ingatkan((awal && x.galat.isian[awal]) || x.galat.pesan);
  }
  const tarif = hasil?.rates ?? [];
  const pasti = hasil?.shipping !== undefined;
  return (
    <Bingkai judul="Pesan" onKembali={onKembali}>
      {daftar}
      <form method="post" onSubmit={kirim} noValidate className="grid gap-4">
        <Kartu judul="Barangnya sampai gimana?">
          {pilihan.length > 1 ? <Pilihan nama="receive" label="Cara terima" labelTersembunyi opsi={pilihan.map((x) => ({ nilai: x, teks: CARA_TERIMA[x]! }))} nilai={cara_} onUbah={(x) => { aturCara(x); aturKurir(null); }} /> : <p className="font-bold">{CARA_TERIMA[cara_]}</p>}
          {cara_ === 'pickup' && h.content.address && <p className="rounded-3xl bg-abu px-5 py-4 whitespace-pre-line"><b className="block">Ambil di sini</b>{h.content.address}{h.content.hours && `\n${h.content.hours}`}</p>}
          {cara_ === 'courier' && <IsianPilih label="Wilayahmu" name="area" value={area} onChange={(e) => aturArea(e.target.value)} salah={salah.area}><option value="" disabled>Pilih dulu</option>{terima.areas.map((a) => <option key={a.name} value={a.name}>{a.name}, {Number(a.fee) ? rupiah(Number(a.fee)) : 'gratis'}</option>)}</IsianPilih>}
          {cara_ !== 'pickup' && <IsianPanjang label="Alamat lengkap" name="address" maxLength={160} autoComplete="street-address" defaultValue={orang?.address} placeholder="Jalan, nomor rumah, dan patokannya" className="[&_textarea]:min-h-28" salah={salah.address} />}
          {cara_ === 'parcel' && h.courier_rates && <Isian label="Kode pos" name="postal_code" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={pos} onChange={(e) => { aturPos(e.target.value.replace(/\D/g, '')); aturKurir(null); }} bantu="Buat ngitung ongkirnya." salah={salah.postal_code} />}
          {cara_ === 'parcel' && tarif.length > 0 && <Pilihan nama="courier" label="Pilih kurirnya" opsi={tarif.map((t) => ({ nilai: `${t.company}|${t.service}`, teks: `${t.name}, ${rupiah(Number(t.fee))}${t.time ? `, ${t.time}` : ''}` }))} nilai={kurir ? `${kurir.company}|${kurir.service}` : ''} onUbah={(v) => { const [company, service] = v.split('|') as [string, string]; aturKurir({ company, service }); }} kelasOpsi="whitespace-normal" />}
          {salah.receive && <p role="alert" className="font-bold text-bahaya">{salah.receive}</p>}
        </Kartu>
        <Kartu judul="Buat siapa?">
          <Isian label="Namamu" name="name" maxLength={60} autoComplete="name" defaultValue={orang?.name} salah={salah.name} />
          <Isian label="Nomor WA" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} defaultValue={orang?.phone} placeholder="0812 3456 7890" bantu="Dipakai tokonya buat ngabarin pesanan ini." salah={salah.phone} />
          <Isian label="Catatan" opsional name="note" maxLength={200} autoComplete="off" salah={salah.note} />
        </Kartu>
        {h.pay_online && pasti && Number(hasil?.total) > 0 && <Kartu judul="Bayarnya gimana?"><Pilihan nama="pay" label="Cara bayar" labelTersembunyi opsi={[{ nilai: 'online', teks: 'Bayar QRIS sekarang' }, { nilai: 'whatsapp', teks: 'Diatur sama tokonya' }]} nilai={bayar} onUbah={aturBayar} />{salah.pay && <p role="alert" className="font-bold text-bahaya">{salah.pay}</p>}</Kartu>}
        <Kartu judul="Totalnya">
          {hasil ? <><Uang {...hasil} terima={cara_} />{bayar === 'whatsapp' && Number(hasil.deposit ?? 0) > 0 && <p className="rounded-3xl bg-krem px-5 py-4">Tokonya minta uang muka <b>{rupiah(Number(hasil.deposit))}</b>. Dibayar sesudah pesananmu diterima, baru barangnya disiapin.</p>}</> : masalah ? <div className="grid justify-items-start gap-3"><p role="alert" className="font-bold text-bahaya">{masalah}</p><Button type="button" variant="secondary" onClick={() => void hitung()}>Hitung lagi</Button></div> : <p role="status" className={cn('text-sekunder', siap && 'animate-denyut')}>{siap ? 'Lagi dihitung' : 'Pilih wilayahmu dulu, nanti totalnya muncul.'}</p>}
          {!(h.pay_online && bayar === 'online') && <p className="text-base text-sekunder">Belum bayar sekarang. Tokonya cek dulu, terus ngabarin cara bayarnya.</p>}
          <Button type="submit" size="lg" disabled={!hasil || sibuk || habis.length > 0}>{sibuk ? 'Lagi dikirim' : bayar === 'online' && h.pay_online && pasti ? 'Pesan dan bayar' : 'Kirim pesanan'}</Button>
          <p className="text-base text-sekunder">Nama, nomor, dan alamatmu dikirim ke toko ini. <a className="font-bold underline underline-offset-4" href={`${ALAMAT.web}/privasi`} target="_blank" rel="noreferrer">Cara kami jaga datamu</a></p>
        </Kartu>
      </form>
    </Bingkai>
  );
}
