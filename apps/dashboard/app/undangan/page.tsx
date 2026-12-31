'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianSandi } from '@bantu/ui/components/isian';
import { Memuat } from '@bantu/ui/components/keadaan';
import type { IsiUndangan } from '@bantu/data/tipe';
import { RuangAkun } from '@/komponen/akun';
import { GalatUmum } from '@/komponen/galat-umum';
import { layanan } from '@/komponen/layanan';

/** Kodenya ditaruh setelah tanda pagar, jadi nggak pernah ikut terkirim ke server atau catatan kunjungan. */
export default function Undangan() {
  const router = useRouter();
  const [kode, aturKode] = useState<string | null>(null);
  const [isi, aturIsi] = useState<IsiUndangan | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const [salah, aturSalah] = useState<string>();
  const [sibuk, aturSibuk] = useState(false);
  const cek = async (k: string) => { aturSibuk(true); aturGalat(null); const h = await layanan.lihatUndangan(k); aturSibuk(false); if (h.ok) { aturKode(k); aturIsi(h.data); } else { aturKode(''); aturGalat(h.galat.pesan); } };
  useEffect(() => { const k = decodeURIComponent(location.hash.slice(1)); history.replaceState(null, '', location.pathname); void Promise.resolve().then(() => (k ? cek(k) : aturKode(''))); }, []);
  async function gabung(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    aturSalah(undefined); aturGalat(null);
    aturSibuk(true);
    const h = await layanan.terimaUndangan(kode!, String(d.get('sandi')));
    aturSibuk(false);
    if (h.ok) router.replace('/ringkasan'); else if (h.galat.isian.kata_sandi) aturSalah(h.galat.isian.kata_sandi); else aturGalat(h.galat.pesan);
  }
  return (
    <RuangAkun judul={isi ? `Halo, ${isi.nama}!` : 'Punya undangan?'} ket={isi ? `${isi.usaha} ngajak kamu gabung.` : 'Masukin kode dari pemilik usahamu.'} gambar={['toko', 'label', 'koin']} alas="bg-krem">
      {isi ? <form method="post" onSubmit={gabung} noValidate className="grid gap-5">
        <dl className="rounded-3xl bg-abu px-5 py-2">{[['Tempatnya', isi.cabang], ['Kerja sebagai', isi.peran], ['Yang bisa kamu buka', isi.keterangan]].filter(([, n]) => n).map(([l, n]) => <div key={l} className="border-b-2 border-white py-3 last:border-0"><dt className="text-base text-sekunder">{l}</dt><dd className="font-bold">{n}</dd></div>)}</dl>
        <IsianSandi label="Kata sandi" name="sandi" autoComplete="new-password" bantu="Belum punya akun? Bikin baru, minimal 8 karakter. Udah punya? Pakai yang biasa." salah={salah} />
        <GalatUmum pesan={galat} />
        <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Sebentar' : 'Gabung'}</Button>
        <p className="text-base text-sekunder">Bukan kamu? Tutup aja halaman ini, dan kabarin yang ngirim.</p>
      </form> : kode === null ? <Memuat /> : <form method="post" onSubmit={(e) => { e.preventDefault(); void cek(String(new FormData(e.currentTarget).get('kode')).trim()); }} noValidate className="grid gap-5">
        <Isian label="Kode undangan" name="kode" autoComplete="off" autoCapitalize="characters" maxLength={24} />
        <GalatUmum pesan={galat} />
        <Button type="submit" size="lg" disabled={sibuk}>{sibuk ? 'Lagi dicek' : 'Cek undangan'}</Button>
      </form>}
    </RuangAkun>
  );
}
