'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FlagIcon, MailIcon, MessageCircleIcon } from 'lucide-react';
import { Bilah, Cari } from '@bantu/ui/components/alat';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import type { FotoToko } from '@bantu/ui/toko/alat';
import { BingkaiToko } from '@bantu/ui/toko/bingkai';
import { Etalase } from '@bantu/ui/toko/etalase';
import { FotoPeraga } from '@bantu/ui/toko/foto-peraga';
import { tautanWa } from '@bantu/data/nota';
import { namaTujuan } from '@bantu/data/toko';
import type { BarangTampil, HalamanToko } from '@bantu/data/tipe';
import type { TokoTim } from '@bantu/data/tipe-admin';
import { kapan } from '@bantu/data/waktu';
import { Formulir, Saring, TombolYakin } from '@/komponen/alat';
import { DARI_SERVER, layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const STATUS = { menunggu: ['tunggu', 'Perlu dicek'], tampil: ['aman', 'Lagi tampil'], ditutup: ['biasa', 'Ditutup tim'] } as const;
const LAPORAN = { fraud: 'Penipuan', fake: 'Barangnya nggak sesuai', forbidden: 'Barang terlarang', other: 'Lainnya' } as const;
const Tanda = ({ x }: { x: TokoTim }) => (x.laporan.length ? <Lencana nada="penting">{x.laporan.length} laporan</Lencana> : <Lencana nada={STATUS[x.status][0]}>{STATUS[x.status][1]}</Lencana>);

/** Toko online yang nunggu dicek dan yang dilaporin pembeli. Yang perlu diurus selalu di atas. */
export function BagianToko() {
  const dari = useAmbil('toko', () => layanan.daftarToko());
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  const [saring, aturSaring] = useState<'urus' | 'tampil' | 'ditutup'>('urus');
  const [teks, aturTeks] = useState('');
  return (
    <Ambil dari={dari}>{(semua) => {
      const urus = (y: TokoTim) => y.status === 'menunggu' || y.laporan.length > 0, t = teks.trim().toLowerCase();
      const isi = semua.filter((y) => (saring === 'urus' ? urus(y) : y.status === saring) && (!t || `${y.nama_usaha} ${y.alamat} ${(y.diajukan ?? y.tampil)?.title ?? ''}`.toLowerCase().includes(t)));
      const x = semua.find((y) => y.id === buka);
      return <>
        <Bilah><Cari nilai={teks} onUbah={aturTeks} teks="Nama toko, usaha, atau alamatnya" /></Bilah>
        <Saring label="Status toko" nilai={saring} onUbah={aturSaring} opsi={[{ nilai: 'urus', teks: `Perlu diurus (${semua.filter(urus).length})` }, { nilai: 'tampil', teks: 'Lagi tampil' }, { nilai: 'ditutup', teks: 'Ditutup tim' }]} />
        {isi.length ? <Daftar>{isi.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} judul={(y.diajukan ?? y.tampil)?.title ?? y.nama_usaha} ket={`${y.nama_usaha}${y.dikirim ? `, dikirim ${kapan(y.dikirim)}` : y.alamat && `, ${y.alamat}`}`} kanan={<Tanda x={y} />} />)}</Daftar>
          : <Keadaan gambar="toko" judul={t ? 'Nggak ketemu' : saring === 'urus' ? 'Nggak ada yang nunggu' : 'Belum ada'}>{saring === 'urus' ? 'Toko yang baru pertama terbit, ganti nama, atau dilaporin muncul di sini.' : 'Coba lihat status yang lain.'}</Keadaan>}
        <Panel buka={!!x} onBuka={() => aturBuka(null)} judul={(x?.diajukan ?? x?.tampil)?.title ?? x?.nama_usaha ?? 'Toko online'} ket={x?.alamat}>{x && <Periksa key={`${x.id}${x.versi}`} x={x} onUbah={dari.ulang} />}</Panel>
      </>;
    }}</Ambil>
  );
}

/* Fotonya belum tentu udah tampil ke umum, jadi diambil lewat layanan yang butuh masuk. */
const KOSONG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function useFoto(toko: string): FotoToko {
  return useMemo<FotoToko>(() => {
    if (!DARI_SERVER) return FotoPeraga;
    const laci = new Map<string, Promise<string>>();
    const ambil = (id: string) => { let isi = laci.get(id); if (!isi) { isi = layanan.fotoToko(toko, id).then((h) => (h.ok ? `data:image/jpeg;base64,${h.data.jpeg}` : KOSONG)); laci.set(id, isi); } return isi; };
    return function Foto({ id, alt, className }) {
      const [isi, atur] = useState(KOSONG);
      useEffect(() => { let hidup = true; void ambil(id).then((s) => { if (hidup) atur(s); }); return () => { hidup = false; }; }, [id]);
      return <img src={isi} alt={alt} draggable={false} className={className} />;
    };
  }, [toko]);
}

/** Balasannya dikirim tim sendiri dari WA atau email, jadi isinya bisa disesuaikan dulu. */
function Balas({ kontak, toko }: { kontak: string; toko: string }) {
  const surel = kontak.includes('@'), teks = `Halo, ini tim BantuUMKM. Makasih udah laporin toko ${toko}. Laporanmu udah kami cek. `;
  return <Button asChild variant="putih" size="sm"><a href={surel ? `mailto:${encodeURIComponent(kontak)}?subject=${encodeURIComponent(`Laporanmu soal toko ${toko}`)}&body=${encodeURIComponent(teks)}` : tautanWa(kontak, teks)} target="_blank" rel="noopener noreferrer">{surel ? <MailIcon /> : <MessageCircleIcon />}{surel ? 'Tulis email' : 'Buka WhatsApp'}</a></Button>;
}

function Periksa({ x, onUbah }: { x: TokoTim; onUbah: () => void }) {
  const dari = useAmbil(`barang-toko|${x.id}`, () => layanan.barangToko(x.id));
  return <Ambil dari={dari}>{(barang) => <Isi {...{ x, barang, onUbah }} />}</Ambil>;
}
function Isi({ x, barang, onUbah }: { x: TokoTim; barang: BarangTampil[]; onUbah: () => void }) {
  const { boleh, jalankan } = useAdmin();
  const Foto = useFoto(x.id);
  const [putus, aturPutus] = useState<'tolak' | 'tutup' | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const isi = x.diajukan ?? x.tampil, ubah = boleh('usaha', 'ubah');
  const jalan = async (kerja: () => Promise<{ ok: true } | { ok: false; galat: { pesan: string } }>, pesan: string) => { aturSibuk(true); const h = await jalankan(kerja as () => ReturnType<typeof layanan.putuskanToko>); aturSibuk(false); if (h.ok) kabari(pesan); else ingatkan(h.galat.pesan); onUbah(); };
  const minta = x.laporan.some((l) => l.kontak), beres = () => jalan(() => layanan.cekLaporanToko(x.id), 'Laporannya ditandai beres');
  const putuskan = (putusan: 'setuju' | 'buka', pesan: string) => jalan(() => layanan.putuskanToko(x.id, { putusan, alasan: '', versi: x.versi }), pesan);
  const h: HalamanToko | null = isi && { slug: x.alamat, business: x.nama_usaha, open: true, orders: isi.record, chat: isi.chat, pay_online: false, courier_rates: false, content: isi, items: barang };
  const tautan = isi ? [...isi.links, ...barang.flatMap((b) => b.links)] : [];
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><Lencana nada={STATUS[x.status][0]}>{STATUS[x.status][1]}</Lencana><Button asChild variant="secondary" size="sm"><Link href={`/usaha/${x.usaha_id}`}>Buka data usahanya</Link></Button></div>
    {x.laporan.length > 0 && <section aria-label="Laporan pembeli" className="grid gap-4 rounded-3xl bg-peach p-5"><h3 className="flex items-center gap-2 text-lg font-extrabold"><FlagIcon className="size-5" aria-hidden />Laporan pembeli</h3><ul className="grid gap-3">{x.laporan.map((l) => <li key={l.id}><b>{LAPORAN[l.alasan]}</b>, {kapan(l.waktu)}{l.catatan && <span className="block wrap-anywhere">{l.catatan}</span>}{l.kontak && <span className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2"><span className="wrap-anywhere">Mau dikabari di <b>{l.kontak}</b></span>{ubah && <Balas kontak={l.kontak} toko={isi?.title ?? x.nama_usaha} />}</span>}</li>)}</ul>{ubah && minta && <p>Kabari pelapornya dulu. Begitu ditandai beres, kontaknya dihapus.</p>}{ubah && (minta ? <TombolYakin className="justify-self-start bg-white" teks="Udah dicek dan dikabari" yakin="Yakin? Kontaknya dihapus" disabled={sibuk} onYakin={beres} /> : <Button variant="putih" className="justify-self-start" disabled={sibuk} onClick={() => void beres()}>Udah dicek, aman</Button>)}</section>}
    {x.catatan && <p className="rounded-3xl bg-krem px-5 py-4"><b className="block">Pesan terakhir ke pemiliknya</b>{x.catatan}</p>}
    {x.diajukan && x.tampil && x.diajukan.title !== x.tampil.title && <p className="rounded-3xl bg-biru px-5 py-4">Namanya mau diganti dari <b>{x.tampil.title}</b> jadi <b>{x.diajukan.title}</b>. Yang lama masih tampil.</p>}
    {/* Pratinjaunya cuma buat dilihat, jadi tautan keluarnya ditahan. */}
    {h && <BingkaiToko nama="toko_dicek" label={`Halaman ${h.content.title}`} tinggi="h-[clamp(22rem,56dvh,36rem)]"><div onClickCapture={(e) => { if ((e.target as HTMLElement).closest('a')) e.preventDefault(); }}><Etalase h={h} Foto={Foto} aksi={{ barang: () => undefined, tekan: () => undefined, ...(h.chat && { chat: () => undefined }) }} /></div></BingkaiToko>}
    {tautan.length > 0 && <section aria-label="Tautan keluar"><h3 className="pb-3 text-lg font-extrabold">Tautan keluarnya</h3><ul className="grid gap-2">{tautan.map((l, n) => <li key={n} className="rounded-2xl bg-abu px-5 py-3"><b className="block">{namaTujuan(l.kind)}</b><span className="wrap-anywhere">{l.value}</span></li>)}</ul></section>}
    <section aria-label="Barang yang dipajang"><h3 className="pb-3 text-lg font-extrabold">Yang dijual ({barang.length})</h3>{barang.length ? <ul className="grid gap-3">{barang.map((b) => <li key={b.id} className="flex items-start gap-4">{b.images[0] ? <Foto id={b.images[0]} alt="" className="size-14 shrink-0 rounded-2xl bg-abu object-cover" /> : <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-mint text-xl font-extrabold">{b.name[0]?.toUpperCase()}</span>}<span className="min-w-0 leading-snug"><b className="block wrap-anywhere">{b.name}</b>{b.units[0] && rupiah(Number(b.units[0].price))}{b.story && <span className="block text-base wrap-anywhere text-sekunder">{b.story}</span>}</span></li>)}</ul> : <p className="text-sekunder">Belum ada barang yang dipajang.</p>}</section>
    {ubah && (putus ? <Formulir tombol={putus === 'tolak' ? 'Minta diperbaiki' : 'Tutup tokonya'} ragam={putus === 'tutup' ? 'destructive' : 'default'} kirim={(d) => layanan.putuskanToko(x.id, { putusan: putus, alasan: d('alasan'), versi: x.versi })} onBeres={() => { kabari(putus === 'tolak' ? 'Pemiliknya udah dikabari' : 'Tokonya ditutup'); aturPutus(null); onUbah(); }}>{(salah) => <><IsianPanjang label={putus === 'tolak' ? 'Apa yang harus diperbaiki?' : 'Kenapa ditutup?'} name="alasan" maxLength={300} bantu="Pemiliknya baca ini apa adanya." salah={salah.alasan} /><Button type="button" variant="ghost" onClick={() => aturPutus(null)}>Batal</Button></>}</Formulir>
      : <div className="flex flex-wrap gap-2">{x.status === 'menunggu' && <Button disabled={sibuk} onClick={() => void putuskan('setuju', 'Tokonya udah tampil')}>Setujui</Button>}{x.status === 'menunggu' && <Button variant="secondary" disabled={sibuk} onClick={() => aturPutus('tolak')}>Minta diperbaiki</Button>}{x.status === 'ditutup' ? <TombolYakin className="bg-hijau text-white" teks="Buka lagi" yakin="Yakin? Langsung bisa dibuka pembeli" disabled={sibuk} onYakin={() => putuskan('buka', 'Tokonya dibuka lagi')} /> : <Button variant="ghost" className="text-bahaya" disabled={sibuk} onClick={() => aturPutus('tutup')}>Tutup tokonya</Button>}</div>)}
  </>;
}
