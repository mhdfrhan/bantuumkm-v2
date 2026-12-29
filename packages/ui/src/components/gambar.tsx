import type { ComponentProps } from 'react';
import logo from '../../gambar/logo.svg';
import baju from '../../gambar/baju.webp';
import bajuKecil from '../../gambar/baju-kecil.webp';
import beras from '../../gambar/beras.webp';
import berasKecil from '../../gambar/beras-kecil.webp';
import cuci from '../../gambar/cuci.webp';
import cuciKecil from '../../gambar/cuci-kecil.webp';
import dus from '../../gambar/dus.webp';
import dusKecil from '../../gambar/dus-kecil.webp';
import gunting from '../../gambar/gunting.webp';
import guntingKecil from '../../gambar/gunting-kecil.webp';
import kamera from '../../gambar/kamera.webp';
import kameraKecil from '../../gambar/kamera-kecil.webp';
import koin from '../../gambar/koin.webp';
import koinKecil from '../../gambar/koin-kecil.webp';
import kopi from '../../gambar/kopi.webp';
import kopiKecil from '../../gambar/kopi-kecil.webp';
import label from '../../gambar/label.webp';
import labelKecil from '../../gambar/label-kecil.webp';
import laptop from '../../gambar/laptop.webp';
import laptopKecil from '../../gambar/laptop-kecil.webp';
import mi from '../../gambar/mi.webp';
import miKecil from '../../gambar/mi-kecil.webp';
import pak from '../../gambar/pak.webp';
import pakKecil from '../../gambar/pak-kecil.webp';
import roti from '../../gambar/roti.webp';
import rotiKecil from '../../gambar/roti-kecil.webp';
import servis from '../../gambar/servis.webp';
import servisKecil from '../../gambar/servis-kecil.webp';
import toko from '../../gambar/toko.webp';
import tokoKecil from '../../gambar/toko-kecil.webp';
import truk from '../../gambar/truk.webp';
import trukKecil from '../../gambar/truk-kecil.webp';
import hp from '../../gambar/hp.webp';
import hpKecil from '../../gambar/hp-kecil.webp';
import tablet from '../../gambar/tablet.webp';
import tabletKecil from '../../gambar/tablet-kecil.webp';
import printer from '../../gambar/printer.webp';
import printerKecil from '../../gambar/printer-kecil.webp';
import laci from '../../gambar/laci.webp';
import laciKecil from '../../gambar/laci-kecil.webp';
import scanner from '../../gambar/scanner.webp';
import scannerKecil from '../../gambar/scanner-kecil.webp';
import timbangan from '../../gambar/timbangan.webp';
import timbanganKecil from '../../gambar/timbangan-kecil.webp';
import papanqr from '../../gambar/papanqr.webp';
import papanqrKecil from '../../gambar/papanqr-kecil.webp';
import kertas from '../../gambar/kertas.webp';
import kertasKecil from '../../gambar/kertas-kecil.webp';
import dudukan from '../../gambar/dudukan.webp';
import dudukanKecil from '../../gambar/dudukan-kecil.webp';
import layar from '../../gambar/layar.webp';
import layarKecil from '../../gambar/layar-kecil.webp';
import daya from '../../gambar/daya.webp';
import dayaKecil from '../../gambar/daya-kecil.webp';
import setringkas from '../../gambar/setringkas.webp';
import setringkasKecil from '../../gambar/setringkas-kecil.webp';
import settoko from '../../gambar/settoko.webp';
import settokoKecil from '../../gambar/settoko-kecil.webp';
import settimbang from '../../gambar/settimbang.webp';
import settimbangKecil from '../../gambar/settimbang-kecil.webp';
import setkafe from '../../gambar/setkafe.webp';
import setkafeKecil from '../../gambar/setkafe-kecil.webp';
import setbengkel from '../../gambar/setbengkel.webp';
import setbengkelKecil from '../../gambar/setbengkel-kecil.webp';
import setgudang from '../../gambar/setgudang.webp';
import setgudangKecil from '../../gambar/setgudang-kecil.webp';

const BESAR = { baju, beras, cuci, dus, gunting, kamera, koin, kopi, label, laptop, mi, pak, roti, servis, toko, truk, hp, tablet, printer, laci, scanner, timbangan, papanqr, kertas, dudukan, layar, daya, setringkas, settoko, settimbang, setkafe, setbengkel, setgudang };
const KECIL: Record<keyof typeof BESAR, typeof toko> = { baju: bajuKecil, beras: berasKecil, cuci: cuciKecil, dus: dusKecil, gunting: guntingKecil, kamera: kameraKecil, koin: koinKecil, kopi: kopiKecil, label: labelKecil, laptop: laptopKecil, mi: miKecil, pak: pakKecil, roti: rotiKecil, servis: servisKecil, toko: tokoKecil, truk: trukKecil, hp: hpKecil, tablet: tabletKecil, printer: printerKecil, laci: laciKecil, scanner: scannerKecil, timbangan: timbanganKecil, papanqr: papanqrKecil, kertas: kertasKecil, dudukan: dudukanKecil, layar: layarKecil, daya: dayaKecil, setringkas: setringkasKecil, settoko: settokoKecil, settimbang: settimbangKecil, setkafe: setkafeKecil, setbengkel: setbengkelKecil, setgudang: setgudangKecil };
export type NamaGambar = keyof typeof BESAR;

/** Benda 3D BantuUMKM. Hanya hiasan, jadi dilewati pembaca layar. `sizes` diisi lebar tampilnya, supaya HP mengambil yang kecil dan layar lebar mengambil yang besar. */
export function Gambar({ nama, kecil, segera, ...sisa }: { nama: NamaGambar; kecil?: boolean; segera?: boolean } & ComponentProps<'img'>) {
  const g = (kecil ? KECIL : BESAR)[nama];
  const pilihan = sisa.sizes && !kecil ? `${KECIL[nama].src} ${KECIL[nama].width}w, ${g.src} ${g.width}w` : undefined;
  return <img srcSet={pilihan} src={g.src} width={g.width} height={g.height} alt="" loading={segera ? undefined : 'lazy'} decoding="async" fetchPriority="low" draggable={false} {...sisa} />;
}

export function Logo(props: ComponentProps<'img'>) {
  return <img src={logo.src} width={1013} height={250} alt="BantuUMKM" {...props} />;
}
