import { Keadaan } from '@bantu/ui/components/keadaan';
import { TombolTautan } from '@bantu/ui/components/tombol';
export default function TidakKetemu() {
  return <main className="grid min-h-dvh place-content-center p-4"><Keadaan gambar="dus" judul="Halamannya nggak ketemu" tindakan={<TombolTautan href="/" teks="Balik ke beranda" />}>Mungkin alamatnya salah ketik.</Keadaan></main>;
}
