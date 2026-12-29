import { TombolTautan } from '@bantu/ui/components/tombol';
import { Bingkai } from '@/komponen/bingkai';
import { Sampul } from '@/komponen/sampul';

export default function TidakAda() {
  return (
    <Bingkai>
      <Sampul judul="Halamannya nggak ketemu" gambar="dus" warna="krem">Mungkin alamatnya salah ketik, atau halamannya udah dipindah.</Sampul>
      <p className="isi"><TombolTautan teks="Kembali ke depan" href="/" size="lg" /></p>
    </Bingkai>
  );
}
