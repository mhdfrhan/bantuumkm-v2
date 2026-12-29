import berani from '../../gambar/toko/berani.webp';
import bersih from '../../gambar/toko/bersih.webp';
import butik from '../../gambar/toko/butik.webp';
import ceria from '../../gambar/toko/ceria.webp';
import hangat from '../../gambar/toko/hangat.webp';
import malam from '../../gambar/toko/malam.webp';
import pasar from '../../gambar/toko/pasar.webp';
import rumah from '../../gambar/toko/rumah.webp';
import segar from '../../gambar/toko/segar.webp';
import studio from '../../gambar/toko/studio.webp';

/** Potret tiap template, 390x780, diambil dari /toko/contoh-<template>. Template baru atau yang berubah dipotret lagi. */
export const POTRET: Record<string, string | undefined> = Object.fromEntries(Object.entries({ berani, bersih, butik, ceria, hangat, malam, pasar, rumah, segar, studio }).map(([k, v]) => [k, (v as { src: string }).src]));
