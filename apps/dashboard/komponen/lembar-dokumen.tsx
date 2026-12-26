import { rupiah } from '@bantu/ui/gerak';
import { DOKUMEN, jumlahNota } from '@bantu/data/nota';
import type { DokumenPublik } from '@bantu/data/tipe';
import { formatPanjang } from './alat';

export const balikTanggal = (t: string) => t.split('-').reverse().join('/');

/** Satu dokumen di kertas putih. Dipakai di layar, di cetakan, dan di halaman pembeli, jadi isinya pasti sama. */
export function LembarDokumen({ d, logo }: { d: Pick<DokumenPublik, 'jenis' | 'nomor' | 'versi' | 'isi' | 'berlaku' | 'dibuat' | 'disetujui'>; logo?: string }) {
  const { isi } = d;
  const harga = d.jenis !== 'serah_terima';
  return (
    <article className="grid gap-6 bg-white p-6 text-base break-words sm:p-9">
      <header className="grid gap-4 border-b-2 border-abu pb-5">
        <div className="flex items-start justify-between gap-5"><div className="min-w-0"><p className="text-xl font-extrabold tracking-[-0.03em]">{isi.usaha}</p>{isi.tempat && <p>{isi.tempat}</p>}{isi.telepon && <p>{isi.telepon}</p>}</div>
          {/* eslint-disable-next-line @next/next/no-img-element -- gambarnya udah menempel di alamatnya */}
          {logo && <img src={logo} alt={`Logo ${isi.usaha}`} className="max-h-16 max-w-32 shrink-0 object-contain" />}</div>
        <div><h2 className="text-3xl font-extrabold tracking-[-0.045em]">{DOKUMEN[d.jenis].nama}</h2><p>Nomor {d.nomor}{d.versi > 1 && `, versi ${d.versi}`}, {formatPanjang(d.dibuat)}</p>{isi.penerima && <p>Buat <b>{isi.penerima}</b></p>}<p>Pesanan {isi.nomor_pesanan}, {isi.judul}</p>{d.berlaku && <p>Berlaku sampai <b>{balikTanggal(d.berlaku)}</b></p>}</div>
      </header>
      {isi.baris.length > 0 && <ul className="grid gap-3">{isi.baris.map((b, n) => <li key={n} className="flex justify-between gap-5"><span className="min-w-0"><b>{b.nama}</b><span className="block">{b.ket}{harga && b.harga && ` x ${rupiah(Number(b.harga))}`}</span></span>{harga && <span className="shrink-0 tabular-nums">{rupiah(Number(b.nilai))}</span>}</li>)}</ul>}
      {harga && <dl className="grid gap-1.5 border-t-2 border-abu pt-4">{jumlahNota(isi).map(([l, n]) => <div key={l} className="flex items-baseline justify-between gap-5"><dt>{l}</dt><dd className={l === 'Total' ? 'text-2xl font-extrabold tracking-[-0.035em] tabular-nums' : 'tabular-nums'}>{rupiah(n)}</dd></div>)}</dl>}
      {isi.catatan && <section><h3 className="font-bold">Catatan</h3><p className="whitespace-pre-line">{isi.catatan}</p></section>}
      {isi.syarat && <section><h3 className="font-bold">Syarat</h3><p className="whitespace-pre-line">{isi.syarat}</p></section>}
      {d.jenis === 'penawaran' ? (isi.penanda || d.disetujui) && <p>{isi.penanda && <>Dibuat oleh <b>{isi.penanda}</b>. </>}{d.disetujui && <b>Disetujui pembeli {formatPanjang(d.disetujui)}.</b>}</p>
        : <div className="grid grid-cols-2 gap-6 pt-2 text-center"><p>{d.jenis === 'serah_terima' ? 'Yang nyerahin' : 'Yang ngerjain'}<span className="mt-16 block border-t-2 border-abu pt-1 font-bold">{isi.penanda || isi.usaha}</span></p><p>{d.jenis === 'serah_terima' ? 'Yang nerima' : 'Yang pesan'}<span className="mt-16 block border-t-2 border-abu pt-1 font-bold">{isi.penerima ?? '\u00a0'}</span></p></div>}
    </article>
  );
}
