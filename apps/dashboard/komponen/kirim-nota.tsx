'use client';
import { useEffect, useState } from 'react';
import { CopyIcon, MessageCircleIcon, SendIcon, Share2Icon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { rapikanWa } from '@bantu/data/hitung';
import { nomorOrang, pesanNota, tautanWa } from '@bantu/data/nota';
import type { Transaksi } from '@bantu/data/tipe';
import { TombolYakin } from './alat';
import { layanan } from './layanan';
import { useAmbil, useRuang } from './ruang';

type Untuk = { jenis: 'dokumen'; nota: { id: string; kerjaan_id: string; nama: string; nomor: string; pelanggan: string | null } } | { jenis: 'transaksi'; nota: Transaksi } | { jenis: 'kerjaan'; nota: { id: string; nomor: string; pelanggan: string | null } };
type Props = Untuk & { teks: string; /** Buat tautan yang terlanjur nyasar ke orang lain. */ bisaMatiin?: boolean };

/** Nota atau status pesanan digital buat pelanggan. Isiannya kebuka di bawah tombolnya, selebar tempatnya. */
export function KirimNota({ teks, ...sisa }: Props) {
  const [buka, aturBuka] = useState(false);
  return <>
    <Button type="button" variant="secondary" aria-expanded={buka} onClick={() => aturBuka(!buka)}><SendIcon />{teks}</Button>
    {buka && <IsiKirim {...sisa} onMati={() => aturBuka(false)} />}
  </>;
}

function IsiKirim({ jenis, nota, bisaMatiin, onMati }: Omit<Props, 'teks'> & { onMati: () => void }) {
  const { cabang, bisnis, hak } = useRuang();
  /* Tautannya disiapkan begitu dibuka. Kalau baru diminta waktu tombol WA ditekan, browser menganggapnya iklan dan menutupnya.
     Sengaja nggak diingat, supaya tautan yang udah dimatiin nggak pernah kekirim lagi. */
  const [siap, aturSiap] = useState<{ kode?: string; nomor?: string; galat?: string } | null>(null);
  const [putaran, putar] = useState(0);
  useEffect(() => {
    let hidup = true;
    (jenis === 'dokumen' ? layanan.bagikanDokumen(cabang, (nota as { kerjaan_id: string }).kerjaan_id, nota.id) : layanan.bagikanNota(cabang, jenis, nota.id)).then((h) => (h.ok ? h.data : { galat: h.galat.pesan }), () => ({ galat: 'Koneksinya lagi bermasalah. Coba lagi, ya.' })).then((h) => { if (hidup) aturSiap(h); });
    return () => { hidup = false; };
  }, [cabang, jenis, nota, putaran]);
  const [ketik, aturKetik] = useState<string | null>(null);
  const [salah, aturSalah] = useState<string>();
  const lihatOrang = hak('pelanggan') !== null;
  const kenal = useAmbil(`kenal|${bisnis.id}`, async () => (lihatOrang ? layanan.pelanggan(bisnis.id) : { ok: true as const, data: { isi: [], berikutnya: null } }));
  const nomor = ketik ?? siap?.nomor ?? nomorOrang(kenal.data?.isi ?? [], { id: 'pelanggan_id' in nota ? nota.pelanggan_id : null, nama: nota.pelanggan });
  const rapi = rapikanWa(nomor);
  const url = siap?.kode && `${location.origin}/${jenis === 'dokumen' ? 'dokumen' : 'nota'}#${siap.kode}`;
  const pesan = url && pesanNota(bisnis.nama, jenis === 'transaksi' ? { jenis, nota: nota as Transaksi } : jenis === 'dokumen' ? { jenis, nomor: nota.nomor, nama: (nota as { nama: string }).nama } : { jenis, nomor: nota.nomor }, url);
  const salin = () => void navigator.clipboard.writeText(url!).then(() => kabari('Tautannya udah disalin'), () => ingatkan('Belum bisa disalin dari browser ini.'));
  const lain = () => void navigator.share({ title: `${jenis === 'dokumen' ? (nota as { nama: string }).nama : 'Nota'} ${bisnis.nama}`, text: pesan! }).catch((g: Error) => { if (g.name !== 'AbortError') ingatkan('Belum bisa dibagikan dari browser ini.'); });
  return (
    <section className="col-span-full grid w-full animate-naik gap-4 rounded-3xl bg-biru p-5" aria-label="Kirim ke pelanggan">
      {jenis === 'kerjaan' && <p>Pelangganmu dapat tautan buat lihat nota dan pesanannya udah sampai mana. {siap?.nomor ? 'Yang pesan dari toko online udah bisa lihat dari halaman pesanannya sendiri, jadi ini boleh dilewati.' : ''}</p>}
      <Isian label="Nomor WA pelanggan" type="tel" inputMode="tel" autoComplete="off" maxLength={20} placeholder="0812 3456 7890" value={nomor} salah={salah} onChange={(e) => { aturKetik(e.target.value); aturSalah(undefined); }} bantu="Boleh kosong, nanti pilih kontaknya di WA." />
      {pesan ? <Button size="lg" asChild><a href={tautanWa(rapi, pesan)} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (nomor.trim() && !rapi) { e.preventDefault(); aturSalah('Nomornya belum pas. Contohnya 0812 3456 7890.'); } }}><MessageCircleIcon />Kirim lewat WA</a></Button>
        : siap?.galat ? <div className="grid gap-3"><p role="alert" className="font-bold text-bahaya">{siap.galat}</p><Button variant="putih" onClick={() => { aturSiap(null); putar(putaran + 1); }}>Coba lagi</Button></div>
        : <Button size="lg" disabled>Nyiapin tautannya</Button>}
      {pesan && <div className="flex flex-wrap gap-2">
        <Button type="button" variant="putih" onClick={salin}><CopyIcon />Salin tautan</Button>
        {'share' in navigator && <Button type="button" variant="putih" onClick={lain}><Share2Icon />Kirim ke lain</Button>}
        {bisaMatiin && <TombolYakin teks="Matiin tautan" yakin="Yakin? Yang udah kekirim nggak bisa dibuka lagi" onYakin={async () => { const h = await (jenis === 'dokumen' ? layanan.cabutDokumen(cabang, (nota as { kerjaan_id: string }).kerjaan_id, nota.id) : layanan.cabutNota(cabang, jenis, nota.id)); if (h.ok) { kabari('Tautan lamanya udah mati'); onMati(); } else ingatkan(h.galat.pesan); }} />}
      </div>}
    </section>
  );
}
