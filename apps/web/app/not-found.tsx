import { TombolTautan } from '@bantu/ui/components/tombol';
import { Sampul } from '@/komponen/sampul';

export default function TidakAda() {
  return (
    <>
      <Sampul judul="Halamannya nggak ketemu" gambar="dus" warna="krem">Mungkin alamatnya salah ketik, atau halamannya udah dipindah.</Sampul>
      <p className="isi"><TombolTautan teks="Kembali ke depan" href="/" size="lg" /></p>
    </>
  );
}
