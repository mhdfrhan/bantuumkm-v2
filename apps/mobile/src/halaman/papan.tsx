import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ArrowLeftIcon, PlusIcon } from 'lucide-react-native';
import { kolomPapan, tetangga } from '@bantu/data/alur';
import type { Kerjaan } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Judul, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana } from '@/ui/daftar';
import { Lompat, Naik, rupiah } from '@/ui/gerak';
import { Cari } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Keping } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { LencanaBayar, NAMA_KERJA } from '@/komponen/kerjaan';
import { Cara } from '@/komponen/pilih-alur';
import { Halaman } from '@/komponen/kerangka';
import { Lipat } from '@/komponen/lipat';
import { Ambil, useRuang } from '@/komponen/ruang';
import { temaPola } from '@/komponen/tema';
import { PanelKerja, PanelTambah, sisaBayar, useKerja } from './kerja/dasar';

/** Papan tahap untuk alur yang belum punya layar sendiri, misalnya pesanan toko online. Tahapnya dari peta usaha. */
export function Papan({ modul, tahapSaja }: { modul: string; tahapSaja?: string[] }) {
  const kerja = useKerja(modul);
  const { dari, alur, aturBuka, bisaGerak, bisaAtur, bisaTerimaUang, cabang, taruh } = kerja;
  const { bisnis } = useRuang();
  const { isi: lebar, tepi } = useLayar();
  const [cari, aturCari] = useState('');
  const [dipilih, aturTahap] = useState<string | null>(null);
  const [tambah, aturTambah] = useState(false);
  const [baru, aturBaru] = useState<string | null>(null);
  async function pindah(k: Kerjaan, ke: string) {
    aturBaru(k.id); taruh({ ...k, tahap: ke });
    const h = await layanan.ubahTahap(cabang, k.id, ke);
    if (h.ok) { taruh(h.data); kabari(`${k.pelanggan ?? k.nomor} pindah ke ${ke}`); return; }
    taruh(k);
    /* Langsung dibukakan tempat membereskannya. */
    if (['belum_lunas', 'belum_muka'].includes(h.galat.kode) && bisaTerimaUang) aturBuka({ id: k.id, mode: 'bayar', lalu: ke, muka: h.galat.kode === 'belum_muka' });
    else { ingatkan(h.galat.pesan); if (h.galat.kode === 'bahan_belum') aturBuka({ id: k.id, mode: 'lihat' }); if (['belum_disetujui', 'belum_harga'].includes(h.galat.kode) && bisaAtur) aturBuka({ id: k.id, mode: 'ubah' }); }
  }
  return (
    <Halaman>
      <Kotak baris gap={8}><Cari nilai={cari} onUbah={aturCari} teks="Cari pesanan" />{bisaAtur && !tahapSaja && <Tombol teks="Tambah" Ikon={PlusIcon} onTekan={() => aturTambah(true)} />}</Kotak>
      <Ambil dari={dari}>{(d) => {
        if (!d.isi.length) return <Keadaan gambar={temaPola(bisnis.pola, bisnis.subkategori).gambar} judul="Belum ada kerjaan" tindakan={bisaAtur && <Tombol teks="Tambah yang pertama" onTekan={() => aturTambah(true)} />}>{`Yang kamu catat bakal jalan dari ${alur[0]} sampai ${alur.at(-1)}.`}</Keadaan>;
        const kolom = tahapSaja ?? kolomPapan(bisnis, cabang, modul, alur, d.isi), jajar = lebar >= kolom.length * 250;
        const kata = cari.trim().toLowerCase();
        const cocok = d.isi.filter((k) => `${k.judul} ${k.pelanggan} ${k.nomor}`.toLowerCase().includes(kata));
        const per = (t: string) => cocok.filter((k) => k.tahap === t && !k.dibatalkan);
        /* Di ponsel cuma satu tahap yang tampil, jadi mulai dari yang ada isinya. */
        const tahap = dipilih ?? kolom.find((t) => per(t).length) ?? kolom[0]!;
        const batal = tahapSaja ? [] : cocok.filter((k) => k.dibatalkan);
        const isi = (t: string) => {
          const n = alur.indexOf(t);
          return per(t).length ? per(t).map((k, j) => <Kartu key={k.id} k={k} n={j} lompat={k.id === baru} {...(bisaGerak && tetangga(bisnis.pola, k))} selesai={n === alur.length - 1} onPindah={(ke) => pindah(k, ke)} onBuka={() => aturBuka({ id: k.id, mode: 'lihat' })} />)
            : <Kotak alas="putih" r={24} py={24}><T rata="center" w="sekunder">{kata ? 'Nggak ada yang cocok' : `Belum ada yang di ${t}`}</T></Kotak>;
        };
        return (
          <>
            {jajar ? <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, gap: 14 }}>{kolom.map((t) => <View key={t} style={{ flex: 1, minWidth: 236, gap: 12 }}><Kotak baris antara gap={8} px={6}><Judul s={18}>{t}</Judul><B>{per(t).length}</B></Kotak>{isi(t)}</View>)}</ScrollView>
              : <><Keping label="Tahap" tepi={tepi} nyala="hijau" opsi={kolom.map((t) => ({ nilai: t, teks: per(t).length ? `${t} ${per(t).length}` : t }))} nilai={tahap} onUbah={aturTahap} />{isi(tahap)}</>}
            {batal.length > 0 && <Lipat judul="Yang dibatalin" ket={`${batal.length} kerjaan`}><Daftar>{batal.map((k, n) => <Baris key={k.id} n={n} judul={k.judul} ket={`${k.nomor}, ${k.dibatalkan!.alasan}, ${k.dibatalkan!.oleh}`} kanan={<Lencana nada="penting" teks="Batal" />} onTekan={() => aturBuka({ id: k.id, mode: 'lihat' })} />)}</Daftar></Lipat>}
          </>
        );
      }}</Ambil>
      <PanelTambah kerja={kerja} buka={tambah} onBuka={aturTambah} judul={`${NAMA_KERJA[modul] ?? 'Pesanan'} baru`} ket={`Langsung masuk ke ${alur[0]}.`} sesudah={(k) => { aturBaru(k.id); aturTahap(k.tahap); kabari(`${k.nomor} udah kecatat`); }} />
      <PanelKerja kerja={kerja} />
    </Halaman>
  );
}
function Kartu({ k, n, lompat, lanjut, mundur, selesai, onPindah, onBuka }: { k: Kerjaan; n: number; lompat: boolean; lanjut?: string; mundur?: string; selesai: boolean; onPindah: (ke: string) => void; onBuka: () => void }) {
  const lewat = !selesai && !!k.tenggat && +new Date(k.tenggat) < Date.now();
  const total = Number(k.total);
  const waktu = k.modul === 'jadwal' ? k.mulai : k.tenggat;
  const Masuk = lompat ? Lompat : Naik;
  return (
    <Masuk n={lompat ? 0 : n}><Kotak alas="putih" r={26} p={18} gap={14}>
      <Tekan skala={0.98} label={`Buka ${k.nomor}, ${k.judul}`} onTekan={onBuka} style={{ gap: 4 }}>
        <T s={16} w="sekunder" numberOfLines={1}>{[k.nomor, k.pelanggan, k.petugas].filter(Boolean).join(', ')}</T>
        <Cara k={k} />
        <T x s={19} numberOfLines={2}>{k.judul}</T>
        <Kotak baris lipat gap={8} style={{ paddingTop: 8 }}>
          {total > 0 ? <><T x s={19} angka>{rupiah(total)}</T><LencanaBayar k={k} /></> : k.modul !== 'produksi' && <Lencana teks="Biaya belum ada" />}
          {k.izin_harga?.status === 'menunggu' && <Lencana nada="tunggu" teks="Harganya nunggu disetujui" />}
          {waktu && !selesai && <Lencana nada={lewat ? 'penting' : 'biasa'} teks={`${lewat ? 'Lewat, ' : ''}${kapan(waktu)}`} />}
        </Kotak>
        {k.status_bayar === 'sebagian' && <T s={16} w="sekunder">Sisa {rupiah(sisaBayar(k))}</T>}
      </Tekan>
      {!!(lanjut || mundur) && <Kotak baris gap={10}>{mundur && <TombolIkon Ikon={ArrowLeftIcon} u={50} label={`Balikin ${k.judul} ke ${mundur}`} onTekan={() => onPindah(mundur)} />}{lanjut && <Tombol penuh gaya="kedua" teks={`Lanjut: ${lanjut}`} onTekan={() => onPindah(lanjut)} />}</Kotak>}
    </Kotak></Masuk>
  );
}
