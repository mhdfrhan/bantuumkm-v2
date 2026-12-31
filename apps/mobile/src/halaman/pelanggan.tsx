import { useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { daftarWadah } from '@bantu/data/khas';
import { sisaPoin, tulisPoin } from '@bantu/data/poin';
import type { Pelanggan } from '@bantu/data/tipe';
import { kataTempo } from '@bantu/data/waktu';
import { angkaSaja, kapan, kapanKecil } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Besar, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana, Rinci } from '@/ui/daftar';
import { KepalaDaftar, useTampilan } from '@/ui/tampilan';
import { rupiah } from '@/ui/gerak';
import { Cari, Formulir, GalatUmum, Isian, IsianPilih } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { W } from '@/ui/warna';
import { IsianUang, TerimaBayaran, TombolYakin } from '@/komponen/alat';
import { Inisial, samarkan } from '@/komponen/foto-barang';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { useSampah } from '@/komponen/sampah';
import { PoinPelanggan } from '@/komponen/poin';
import { FormWadah, tulisWadah, WadahPelanggan } from '@/komponen/wadah';

export default function DaftarPelanggan() {
  const { bisnis, cabang, boleh, aktif } = useRuang();
  const tampilan = useTampilan('pelanggan');
  const dari = useAmbil(`pelanggan|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const [cari, aturCari] = useState('');
  const [tambah, aturTambah] = useState(false);
  const [dibuka, buka] = useState<{ p: Pelanggan; mode: 'lihat' | 'ubah' | 'bayar' | 'wadah' } | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);
  const beres = (pesan: string) => { aturTambah(false); buka(null); dari.ulang(); kabari(pesan); };
  const p = dibuka?.p;
  const jenisWadah = daftarWadah(bisnis);
  const sampah = useSampah('Balik ke pelanggan', { jenis: ['pelanggan'], kosong: 'Pelanggan yang kamu hapus nunggu di sini, jadi masih bisa dibalikin.', onBalik: dari.ulang }, boleh('pelanggan'));
  if (sampah.layar) return sampah.layar;
  return (
    <Halaman>
      <Kotak baris lipat gap={8}><Cari nilai={cari} onUbah={aturCari} teks="Cari nama" style={{ flexGrow: 100, flexShrink: 1, flexBasis: 160, minWidth: 160 }} />{boleh('pelanggan') && <Tombol Ikon={PlusIcon} teks="Tambah" luar={{ flexGrow: 1 }} onTekan={() => aturTambah(true)} />}</Kotak>
      <Ambil dari={dari}>{({ isi }) => {
        if (!isi.length) return <Keadaan gambar="label" judul="Belum ada pelanggan" tindakan={boleh('pelanggan') ? <Tombol teks="Tambah pelanggan" onTekan={() => aturTambah(true)} /> : undefined}>Simpan yang memang perlu dicatat aja, misalnya langganan tetap.</Keadaan>;
        const tampil = isi.filter((x) => x.nama.toLowerCase().includes(cari.trim().toLowerCase()));
        const diLuar = jenisWadah.map((w) => { const x = isi.flatMap((y) => y.wadah?.filter((z) => z.nama === w.nama) ?? []); return { nama: w.nama, sisa: x.reduce((a, y) => a + y.sisa, 0), jaminan: x.reduce((a, y) => a + y.jaminan, 0) }; }).filter((w) => w.sisa > 0);
        return tampil.length ? <>{diLuar.map((w) => <Kotak key={w.nama} alas="biru" r={26} px={20} py={15}><T>{w.nama} yang masih dibawa pelanggan</T><T x s={34}>{w.sisa}</T>{w.jaminan > 0 && <T>Jaminannya {rupiah(w.jaminan)}</T>}</Kotak>)}<KepalaDaftar dari={tampilan}>{`${tampil.length} pelanggan`}</KepalaDaftar><Daftar>{tampil.map((x, n) => <Baris key={x.id} n={n} lebar={x.nama.length > 9} ringkas={tampilan.ringkas} depan={<Inisial nama={x.nama} />} judul={x.nama} ket={tampilan.ringkas ? undefined : `${x.jatuh_tempo ? kataTempo(x.jatuh_tempo) : `Terakhir ${kapanKecil(x.terakhir).replace(/ [^ ]*$/, '')}`}${sisaPoin(x) > 0 ? `, ${tulisPoin(sisaPoin(x))}` : ''}`} kanan={Number(x.belum_bayar) > 0 ? <><B angka>{rupiah(Number(x.belum_bayar))}</B><Lencana nada="tunggu" teks="Belum bayar" /></> : Number(x.sisa_pesanan) > 0 ? <><B angka>{rupiah(Number(x.sisa_pesanan))}</B><Lencana nada="tunggu" teks="Sisa pesanan" /></> : <Lencana nada="aman" teks="Lunas semua" />} onTekan={() => { aturGalat(null); buka({ p: x, mode: 'lihat' }); }} />)}</Daftar></> : <T s={18} rata="center" style={{ paddingVertical: 36 }}>Nggak ketemu. Coba nama lain.</T>;
      }}</Ambil>
      {sampah.tombol}
      <Panel buka={tambah} onBuka={aturTambah} judul="Pelanggan baru"><FormPelanggan pakaiBatas={aktif('bayar_nanti')} kirim={(isi) => layanan.tambahPelanggan(bisnis.id, isi)} onBeres={(x) => beres(`${x.nama} udah masuk`)} /></Panel>
      <Panel buka={!!p} onBuka={() => buka(null)} judul={p?.nama ?? ''} ket={p ? samarkan(p.nomor_wa) : undefined}>
        {p && dibuka.mode === 'ubah' && <FormPelanggan awal={p} pakaiBatas={aktif('bayar_nanti')} kirim={(isi) => layanan.ubahPelanggan(bisnis.id, p.id, isi)} onBeres={(x) => beres(`${x.nama} udah diubah`)} />}
        {p && dibuka.mode === 'bayar' && <TerimaBayaran sisa={Number(p.belum_bayar)} kirim={(j, c) => layanan.bayarUtang(cabang, p.id, j, c)} onBeres={(x) => beres(Number(x.belum_bayar) ? `Kecatat. Sisa ${rupiah(Number(x.belum_bayar))}` : `${x.nama} udah lunas`)} />}
        {p && dibuka.mode === 'wadah' && <FormWadah pelanggan={[p]} awal={{ pelanggan_id: p.id }} onBeres={(x) => { dari.ulang(); buka({ p: x, mode: 'lihat' }); kabari(x.wadah?.length ? `${x.nama} sekarang bawa ${tulisWadah(x)}` : `Wadah ${x.nama} udah balik semua`); }} />}
        {p && dibuka.mode === 'lihat' && <>
          <Kotak alas={Number(p.belum_bayar) || Number(p.sisa_pesanan) ? 'krem' : 'mint'} r={24} px={20} py={16}><T>Belum dibayar</T><Besar nilai={Number(p.belum_bayar) + Number(p.sisa_pesanan ?? 0)} s={40} />{Number(p.sisa_pesanan) > 0 && <T>Termasuk {rupiah(Number(p.sisa_pesanan))} di pesanan. Terima bayarannya dari pesanannya, ya.</T>}{p.jatuh_tempo && <B>{kataTempo(p.jatuh_tempo)}</B>}{p.batas && <T>Batasnya {rupiah(Number(p.batas))}</T>}</Kotak>
          <Rinci isi={[['Terakhir ke sini', kapan(p.terakhir)], ...(p.kelompok ? [['Harganya', bisnis.kelompok_harga?.find((k) => k.id === p.kelompok)?.nama ?? ''] as const] : []), ...(p.alamat ? [['Alamat', p.alamat] as const] : []), ...(p.catatan ? [['Catatan', p.catatan] as const] : [])]} />
          <View style={{ gap: 8 }}>
            {Number(p.belum_bayar) > 0 && boleh('kas') && <Tombol u="besar" teks={`Terima bayaran ${rupiah(Number(p.belum_bayar))}`} onTekan={() => buka({ p, mode: 'bayar' })} />}
            {boleh('pelanggan') && <Kotak baris gap={8}><Tombol penuh gaya="kedua" teks="Ubah" onTekan={() => buka({ p, mode: 'ubah' })} /><View style={{ flex: 1 }}><TombolYakin gaya="abu" teks="Hapus" yakin="Yakin hapus?" onYakin={async () => { const h = await layanan.hapusPelanggan(bisnis.id, p.id); if (h.ok) beres(`${p.nama} dihapus`); else aturGalat(h.galat.pesan); }} /></View></Kotak>}
          </View>
          <GalatUmum pesan={galat} />
          {(aktif('poin') || sisaPoin(p) !== 0) && <PoinPelanggan p={p} />}
          {(jenisWadah.length > 0 || !!p.wadah?.length) && <WadahPelanggan p={p} onCatat={boleh('pelanggan') ? () => buka({ p, mode: 'wadah' }) : undefined} />}
          <Riwayat p={p} />
        </>}
      </Panel>
    </Halaman>
  );
}
/** Belanjaan dan kerjaan orang ini di semua cabang, sesuai akses yang membuka. */
function Riwayat({ p }: { p: Pelanggan }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`riwayat|${p.id}`, () => layanan.riwayatPelanggan(bisnis.id, p.id));
  const satu = (id: string, judul: string, ket: string, nilai: number, n: number) => <Kotak key={id} baris antara gap={14} style={{ paddingVertical: 12, borderTopWidth: n ? 2 : 0, borderColor: W.abu }}><Kotak isi><B>{judul}</B><T s={16} w="sekunder">{ket}</T></Kotak><B angka>{rupiah(nilai)}</B></Kotak>;
  return <View style={{ gap: 8 }}><B>Riwayatnya</B><Ambil dari={dari}>{(r) => (!r.nota.length && !r.kerjaan.length ? <T w="sekunder">Belum ada catatan belanja.</T> : <>
    {r.kali > 0 && <Kotak alas="abu" r={20} px={18} py={13}><T>{r.kali} kali belanja, semuanya <B>{rupiah(Number(r.total))}</B></T></Kotak>}
    <View>{r.kerjaan.map((k, n) => satu(k.id, k.judul, `${k.nomor}, ${k.dibatalkan ? 'dibatalin' : k.tahap}`, Number(k.total), n))}{r.nota.slice(0, 20).map((t, n) => satu(t.id, t.ringkas, `${t.nomor}, ${kapan(t.waktu)}`, Number(t.total), n + r.kerjaan.length))}</View>
    {r.nota.length > 20 && <T s={16} w="sekunder">Yang ditampilkan 20 nota terbaru.</T>}</>)}</Ambil></View>;
}
type IsiPelanggan = Parameters<typeof layanan.ubahPelanggan>[2];
function FormPelanggan({ awal, pakaiBatas, kirim, onBeres }: { awal?: Pelanggan; pakaiBatas: boolean; kirim: (isi: IsiPelanggan) => ReturnType<typeof layanan.ubahPelanggan>; onBeres: (p: Pelanggan) => void }) {
  const { bisnis, khusus } = useRuang();
  const kelompok = (bisnis.kelompok_harga ?? []).filter((k) => !k.asal);
  /* Batas utang dan harga khusus sama nilainya dengan ngasih potongan, jadi ikut izin ganti harga. */
  const atur = khusus('harga');
  return (
    <Formulir tombol="Simpan" kirim={(d) => kirim({ alamat: d('alamat'), catatan: d('catatan'), kelompok: kelompok.length && atur ? d('kelompok') || null : awal?.kelompok ?? null, nama: d('nama'), nomor_wa: d('nomor_wa') || null, batas: pakaiBatas && atur ? angkaSaja(d('batas')) || null : awal?.batas ?? null })} onBeres={onBeres}>
      {(salah) => <>
        <Isian label="Namanya" name="nama" maks={80} awal={awal?.nama} salah={salah.nama} />
        <Isian label="Nomor WA" opsional name="nomor_wa" jenis="tel" bantu="Minta izin dulu ke orangnya, ya." awal={awal?.nomor_wa ?? ''} salah={salah.nomor_wa} />
        {pakaiBatas && atur && <IsianUang label="Batas belum bayar" opsional name="batas" bantu="Kalau lewat batas ini, nggak bisa bayar nanti lagi." awal={awal?.batas ?? ''} salah={salah.batas} />}
        {kelompok.length > 0 && atur && <IsianPilih label="Pakai harga apa?" name="kelompok" awal={awal?.kelompok ?? ''} bantu="Kepakai sendiri waktu namanya dipilih di kasir." salah={salah.kelompok} opsi={[{ nilai: '', teks: 'Harga biasa' }, ...kelompok.map((k) => ({ nilai: k.id, teks: k.nama }))]} />}
        <Isian label="Alamat" opsional name="alamat" maks={200} awal={awal?.alamat} />
        <Isian label="Catatan" opsional name="catatan" maks={200} contoh="Misalnya: ambil tiap Jumat" awal={awal?.catatan} />
      </>}
    </Formulir>
  );
}
