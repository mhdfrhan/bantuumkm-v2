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

const BESAR = { baju, beras, cuci, dus, gunting, kamera, koin, kopi, label, laptop, mi, pak, roti, servis, toko, truk };
const KECIL: Record<keyof typeof BESAR, typeof toko> = { baju: bajuKecil, beras: berasKecil, cuci: cuciKecil, dus: dusKecil, gunting: guntingKecil, kamera: kameraKecil, koin: koinKecil, kopi: kopiKecil, label: labelKecil, laptop: laptopKecil, mi: miKecil, pak: pakKecil, roti: rotiKecil, servis: servisKecil, toko: tokoKecil, truk: trukKecil };
export type NamaGambar = keyof typeof BESAR;

/** Benda 3D BantuUMKM. Hanya hiasan, jadi dilewati pembaca layar. */
export function Gambar({ nama, kecil, segera, ...sisa }: { nama: NamaGambar; kecil?: boolean; segera?: boolean } & ComponentProps<'img'>) {
  const g = (kecil ? KECIL : BESAR)[nama];
  return <img src={g.src} width={g.width} height={g.height} alt="" loading={segera ? undefined : 'lazy'} decoding="async" draggable={false} {...sisa} />;
}

export function Logo(props: ComponentProps<'img'>) {
  return <img src={logo.src} width={1013} height={250} alt="BantuUMKM" {...props} />;
}
