import { useState } from 'react';
import { useRouter } from 'expo-router';
import type { IsiUndangan } from '@bantu/data/tipe';
import { layanan } from '@/lib/layanan';
import { Kotak, T, Tombol } from '@/ui/dasar';
import { Rinci } from '@/ui/daftar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { RuangAkun } from '@/komponen/akun';

/** Karyawan masuk pakai kode dari pemilik, lalu bikin kata sandinya sendiri. */
export default function Undangan() {
  const router = useRouter();
  const [isi, aturIsi] = useState<(IsiUndangan & { kode: string }) | null>(null);
  return (
    <RuangAkun judul={isi ? `Halo, ${isi.nama}!` : 'Punya undangan?'} ket={isi ? `${isi.usaha} ngajak kamu gabung.` : 'Masukin kode dari pemilik usahamu.'} gambar={['toko', 'label', 'koin']} alas="krem">
      {isi ? <>
        <Formulir key="gabung" tombol="Gabung" kirim={(d) => layanan.terimaUndangan(isi.kode, d('kata_sandi'))} onBeres={() => router.replace('/ringkasan' as never)}>{(salah) => <>
          <Kotak alas="abu" r={24} px={18} py={10}><Rinci isi={([['Tempatnya', isi.cabang], ['Kerja sebagai', isi.peran]] as const).filter(([, n]) => n)} />{!!isi.keterangan && <T s={16} w="sekunder" style={{ paddingBottom: 6 }}>{isi.keterangan}</T>}</Kotak>
          <IsianSandi baru label="Bikin kata sandi" name="kata_sandi" salah={salah.kata_sandi} />
        </>}</Formulir>
        <T s={16} w="sekunder" style={{ paddingTop: 14 }}>Bukan kamu? Tutup aja, dan kabarin yang ngirim.</T>
      </> : <Formulir key="cek" tombol="Cek undangan" kirim={async (d) => { const h = await layanan.lihatUndangan(d('kode')); return h.ok ? { ok: true as const, data: { ...h.data, kode: d('kode') } } : h; }} onBeres={aturIsi}>{() => <Isian label="Kode undangan" name="kode" maks={20} />}</Formulir>}
      <Tombol gaya="polos" teks="Balik ke halaman masuk" luar={{ marginTop: 10 }} onTekan={() => router.replace('/masuk')} />
    </RuangAkun>
  );
}
