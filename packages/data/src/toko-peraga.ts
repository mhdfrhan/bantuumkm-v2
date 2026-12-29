/**
 * Toko karangan tiap template, dilihat calon pembeli fiturnya di dashboard dan di situs publik sebelum beli.
 * Semuanya data bohongan, jadi tampilannya selalu ditandai contoh. Fotonya gambar 3D dari packages/ui/gambar.
 */
import { ATURAN_TOKO, gantiTemplate } from './toko';
import type { BarangTampil, HalamanToko, IsiToko } from './tipe';

const barang = (id: string, name: string, category: string, foto: string, harga: [string, number, boolean?][], story: string, featured = false): BarangTampil => ({ id, name, category, story, images: foto ? [foto] : [], featured, links: [], units: harga.map(([n, h, habis]) => ({ id: `${id}-${n}`, name: n, price: String(h), available: !habis })) });
const MAKANAN = [
  barang('sobek', 'Roti Sobek Cokelat', 'Roti', 'roti', [['Loyang', 32000], ['Setengah', 17000]], 'Lembut, isinya cokelat batang asli. Sembilan potong seloyang.', true),
  barang('susu', 'Es Kopi Susu Gula Aren', 'Minuman', 'kopi', [['Gelas', 18000], ['Botol 1 liter', 75000]], 'Kopi robusta Lampung, susu segar, gula aren cair.', true),
  barang('goreng', 'Mi Goreng Kampung', 'Makanan', 'mi', [['Porsi', 22000]], 'Pakai telur dan sayur. Pedasnya bisa ditulis di catatan.', true),
  barang('hampers', 'Hampers Ulang Tahun', 'Paket', 'dus', [['Kotak', 145000]], 'Isi roti sobek, dua botol kopi, dan kartu ucapan.', true),
  barang('tawar', 'Roti Tawar Gandum', 'Roti', 'roti', [['Bungkus', 24000, true]], 'Tanpa pengawet.'),
  barang('beras', 'Beras Pandan 5 kg', 'Bahan', 'beras', [['Karung', 78000]], 'Pulen dan wangi, digiling minggu ini.'),
];
const KASIR = [
  barang('printer', 'Printer Nota Bluetooth', 'Cetak', 'printer', [['Unit', 385000]], 'Kertas 58 mm, tahan dipakai seharian.', true),
  barang('scanner', 'Scanner Barcode', 'Kasir', 'scanner', [['Kabel', 210000], ['Tanpa kabel', 345000]], 'Langsung kebaca, garansi toko setahun.', true),
  barang('timbangan', 'Timbangan Digital', 'Kasir', 'timbangan', [['Unit', 275000]], 'Sampai 30 kg, udah ditera.', true),
  barang('laci', 'Laci Uang', 'Kasir', 'laci', [['Unit', 420000]], 'Besi tebal, kebuka otomatis dari printer.', true),
  barang('kertas', 'Kertas Nota', 'Cetak', 'kertas', [['Isi 3', 18000], ['Isi 30', 165000]], 'Nggak cepat pudar.'),
  barang('dudukan', 'Dudukan Tablet', 'Meja', 'dudukan', [['Unit', 95000]], 'Kuat dan bisa diputar.'),
  barang('papan', 'Papan QR Meja', 'Meja', 'papanqr', [['Buah', 25000, true]], 'Akrilik, dicetak sesuai logomu.'),
];
const GADGET = [
  barang('kamera', 'Kamera Saku', 'Kamera', 'kamera', [['Unit', 1250000]], 'Bekas pilihan, udah dicek satu per satu.', true),
  barang('ponsel', 'Ponsel 128 GB', 'Ponsel', 'hp', [['Unit', 2150000]], 'Garansi toko 6 bulan.', true),
  barang('laptop', 'Laptop 14 inci', 'Laptop', 'laptop', [['Unit', 4900000]], 'Baterai baru, siap dipakai.', true),
  barang('daya', 'Baterai Cadangan', 'Aksesori', 'daya', [['10.000 mAh', 189000], ['20.000 mAh', 289000]], 'Bisa ngecas dua sekaligus.', true),
  barang('monitor', 'Monitor 24 inci', 'Laptop', 'layar', [['Unit', 1450000]], 'Warnanya udah dikalibrasi.'),
  barang('tablet', 'Tablet 10 inci', 'Ponsel', 'tablet', [['Unit', 2350000, true]], 'Lengkap sama dudukannya.'),
];
const JAHIT = [
  barang('kaos', 'Kaos Tebal Dua Warna', 'Pakaian', 'baju', [['M', 89000], ['L', 89000], ['XL', 95000]], 'Katun 24s, jahitan rapi, nggak gampang melar.', true),
  barang('kado', 'Kotak Kejutan', 'Paket', 'dus', [['Kotak', 120000]], 'Isinya dipilihin, dibungkus rapi.', true),
  barang('label', 'Label Nama Kain', 'Aksesori', 'label', [['Isi 50', 55000]], 'Nama atau logomu, siap dijahit.', true),
  barang('gunting', 'Gunting Jahit', 'Alat', 'gunting', [['Buah', 45000]], 'Tajam dan ringan.', true),
  barang('pesan', 'Kaos Pesanan', 'Pakaian', 'baju', [['Mulai 12 potong', 75000]], 'Kirim gambarmu, kami buatkan contohnya dulu.'),
];
const KOPI = [
  barang('seduh', 'Kopi Seduh Pagi', 'Kopi', 'kopi', [['Cangkir', 20000]], 'Digiling waktu kamu pesan.', true),
  barang('roti', 'Roti Panggang', 'Teman kopi', 'roti', [['Porsi', 18000], ['Loyang', 42000]], 'Mentega dan gula palem.', true),
  barang('kotak', 'Paket Kiriman', 'Paket', 'dus', [['Kotak', 135000]], 'Kopi dan roti buat seminggu.', true),
  barang('camilan', 'Mi Kering Pedas', 'Teman kopi', 'mi', [['Bungkus', 15000]], 'Renyah, pedasnya pas.', true),
  barang('beras', 'Beras Organik', 'Dapur', 'beras', [['5 kg', 98000]], 'Dari petani tetangga.'),
];
type Pemilik = [nama: string, tagline: string, barang: BarangTampil[], cerita?: string, pembuka?: [judul: string, teks: string]];
const PEMILIK: Record<string, Pemilik> = {
  segar: ['Dapur Rani', 'Roti dan kopi rumahan, dibuat tiap pagi', MAKANAN],
  bersih: ['Kasir Jaya', 'Alat kasir buat toko kecil', KASIR, 'Mulai dari satu rak di teras rumah. Sekarang barangnya lengkap, dan tetap kami cek satu per satu sebelum dikirim.', ['Alat kasir yang awet', 'Printer, scanner, sampai laci uang.']],
  hangat: ['Roti Mak Ijah', 'Resep keluarga sejak dulu', MAKANAN, 'Berawal dari pesanan tetangga, sekarang kami bikin 80 roti tiap pagi. Bahannya dibeli harian, jadi jumlahnya terbatas.'],
  berani: ['Kaos Jalanan', 'Sablon sendiri, stok dikit', JAHIT],
  butik: ['Rumah Sekar', 'Pakaian dan kerajinan tangan', JAHIT, 'Tiap potong dikerjakan satu orang, dari memilih kain sampai jahitan terakhir.'],
  pasar: ['Toko Bu Sari', 'Sembako lengkap, harga jelas', MAKANAN],
  malam: ['Lensa Malam', 'Kamera dan gadget pilihan', GADGET, 'Kami cuma jual yang berani kami pakai sendiri. Semuanya dicek, dibersihkan, dan dites seminggu.'],
  ceria: ['Jajan Cici', 'Jajanan dan hampers lucu', MAKANAN],
  studio: ['Studio Petak', 'Kaos, label, dan kemasan', JAHIT],
  rumah: ['Kopi Teras', 'Kopi dan roti dari teras rumah', KOPI, 'Kopinya kami sangrai sendiri tiap Senin, dalam jumlah kecil supaya selalu segar.', ['Ngopi santai di teras', 'Disangrai dan dipanggang di rumah kami.']],
};
/** Kalimat pembuka tiap template tetap dari contracts/toko.json, kecuali yang nggak nyambung sama barang karangannya. */
export function halamanPeraga(template: string): HalamanToko {
  const t = ATURAN_TOKO.template.find((x) => x.kunci === template) ?? ATURAN_TOKO.template[0]!, [nama, tagline, items, cerita, pembuka] = PEMILIK[t.kunci] ?? PEMILIK.segar!;
  const dasar: IsiToko = {
    title: nama, tagline, theme: t.tema, blocks: [], record: true, chat: true, ready_hours: 3, hours: 'Senin sampai Sabtu\n07.00 sampai 17.00', address: 'Jalan Melati 12, Bandung',
    links: [{ kind: 'whatsapp', value: '+6281200000000' }, { kind: 'instagram', value: 'https://www.instagram.com/tokocontoh' }, { kind: 'shopee', value: 'https://shopee.co.id/tokocontoh' }],
    receive: { pickup: true, courier: true, parcel: false, areas: [{ name: 'Coblong', fee: '8000' }, { name: 'Sukajadi', fee: '10000' }] },
  };
  const foto = [...new Set(items.flatMap((x) => x.images))], content = gantiTemplate(dasar, t.kunci);
  content.blocks = content.blocks.map((b) => ({ ...b, ...(b.kind === 'gallery' && { images: foto }), ...(b.kind === 'story' && cerita && { text: cerita }), ...(b.kind === 'banner' && pembuka && { title: pembuka[0], text: pembuka[1] }) }));
  return structuredClone({ slug: 'contoh', business: nama, open: true, orders: true, chat: true, pay_online: false, courier_rates: false, content, items });
}
