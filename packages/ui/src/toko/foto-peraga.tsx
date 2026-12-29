import baju from '../../gambar/baju.webp';
import beras from '../../gambar/beras.webp';
import daya from '../../gambar/daya.webp';
import dudukan from '../../gambar/dudukan.webp';
import dus from '../../gambar/dus.webp';
import gunting from '../../gambar/gunting.webp';
import hp from '../../gambar/hp.webp';
import kamera from '../../gambar/kamera.webp';
import kertas from '../../gambar/kertas.webp';
import kopi from '../../gambar/kopi.webp';
import label from '../../gambar/label.webp';
import laci from '../../gambar/laci.webp';
import laptop from '../../gambar/laptop.webp';
import layar from '../../gambar/layar.webp';
import mi from '../../gambar/mi.webp';
import papanqr from '../../gambar/papanqr.webp';
import printer from '../../gambar/printer.webp';
import roti from '../../gambar/roti.webp';
import scanner from '../../gambar/scanner.webp';
import tablet from '../../gambar/tablet.webp';
import timbangan from '../../gambar/timbangan.webp';
import { cn } from '../lib/utils';
import type { FotoToko } from './alat';

const FOTO: Record<string, { src: string }> = { baju, beras, daya, dudukan, dus, gunting, hp, kamera, kertas, kopi, label, laci, laptop, layar, mi, papanqr, printer, roti, scanner, tablet, timbangan };
/** Foto toko karangan, pasangan packages/data/src/toko-peraga.ts. Gambarnya benda 3D tanpa latar, jadi selalu utuh dan nggak dipotong seperti foto asli. `--tk-bawah` ruang buat tulisan di atasnya. */
export const alamatPeraga = (id: string) => (FOTO[id] ?? dus).src;
export const FotoPeraga: FotoToko = ({ id, alt, segera, className }) => <img src={alamatPeraga(id)} alt={alt} loading={segera ? undefined : 'lazy'} decoding="async" draggable={false} style={{ paddingBottom: 'calc(9% + var(--tk-bawah, 0px))' }} className={cn(className, 'object-contain p-[9%]')} />;
