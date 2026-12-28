import { useState } from 'react';
import { View } from 'react-native';
import { jumlahNota, DOKUMEN } from '@bantu/data/nota';
import type { Dokumen, JenisDokumen, Kerjaan } from '@bantu/data/tipe';
import { balikTanggal, formatPanjang, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianTanggal, keTanggal } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { TombolYakin } from './alat';
import { bagikan } from './struk-nota';
import { KirimNota } from './kirim-nota';
import { Ambil, useAmbil, useRuang } from './ruang';

const JENIS = Object.keys(DOKUMEN) as JenisDokumen[];
const nantinya = (hari: number) => keTanggal(new Date(Date.now() + hari * 86400000));

/** Dokumen dari satu pesanan. Cetaknya lewat tautan webnya, jadi kertasnya sama persis dengan yang dilihat pembeli. */
export function DokumenKerjaan({ k, onBalik }: { k: Kerjaan; onBalik: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`dokumen|${cabang}|${k.id}`, () => layanan.dokumen(cabang, k.id));
  const [bikin, aturBikin] = useState<JenisDokumen | null>(null);
  return <>
    <Ambil dari={dari}>{({ isi, syarat }) => {
      const terbaru = (j: JenisDokumen) => isi.find((d) => d.jenis === j);
      if (bikin) return <FormDokumen k={k} jenis={bikin} lama={terbaru(bikin)} syarat={syarat} onBeres={(d) => { aturBikin(null); dari.ulang(); kabari(`${DOKUMEN[d.jenis].nama} ${d.nomor} udah jadi`); }} />;
      return <View style={{ gap: 12 }}>{JENIS.map((j) => {
        const d = terbaru(j);
        return d ? <KartuDokumen key={d.id} k={k} d={d} lama={isi.filter((x) => x.jenis === j && x !== d)} onBaru={() => aturBikin(j)} onUbah={dari.ulang} />
          : <Kotak key={j} alas="abu" r={24} p={16} gap={12}><View><B s={18}>{DOKUMEN[j].nama}</B><T w="sekunder">{DOKUMEN[j].guna}</T></View>{!k.dibatalkan && <Tombol gaya="putih" teks="Bikin" onTekan={() => aturBikin(j)} />}</Kotak>;
      })}</View>;
    }}</Ambil>
    <Tombol gaya="kedua" teks="Balik" onTekan={() => (bikin ? aturBikin(null) : onBalik())} />
  </>;
}
function KartuDokumen({ k, d, lama, onBaru, onUbah }: { k: Kerjaan; d: Dokumen; lama: Dokumen[]; onBaru: () => void; onUbah: () => void }) {
  const [buka, aturBuka] = useState(false);
  const lewat = !!d.berlaku && d.berlaku < nantinya(0) && !d.disetujui;
  return (
    <Kotak alas="abu" r={24} p={16} gap={12}>
      <View><B s={18}>{DOKUMEN[d.jenis].nama} {d.nomor}</B><T s={16} w="sekunder">{d.versi > 1 ? `Versi ${d.versi}, ` : ''}{kapan(d.dibuat)}, {d.oleh}</T></View>
      {d.disetujui ? <Lencana nada="aman" teks={`Disetujui ${kapan(d.disetujui)}`} /> : !!d.berlaku && <Lencana nada={lewat ? 'penting' : 'biasa'} teks={`${lewat ? 'Udah lewat' : 'Berlaku sampai'} ${balikTanggal(d.berlaku)}`} />}
      {d.jenis !== 'serah_terima' && d.isi.total !== k.total && <Kotak alas="krem" r={16} px={14} py={10}><T>Harga pesanannya udah berubah. Bikin versi baru biar pembeli lihat harga yang bener.</T></Kotak>}
      <AksiDokumen k={k} d={d} onUbah={onUbah} />
      {!k.dibatalkan && <Tombol gaya="putih" teks="Bikin versi baru" onTekan={onBaru} />}
      {lama.length > 0 && <Tombol gaya="polos" teks={buka ? 'Tutup versi sebelumnya' : `Versi sebelumnya (${lama.length})`} onTekan={() => aturBuka(!buka)} />}
      {buka && lama.map((x) => <View key={x.id} style={{ gap: 8 }}><T>Versi {x.versi}, {kapan(x.dibuat)}{x.disetujui ? `, disetujui ${formatPanjang(x.disetujui)}` : ''}</T><AksiDokumen k={k} d={x} onUbah={onUbah} /></View>)}
    </Kotak>
  );
}
function AksiDokumen({ k, d, onUbah }: { k: Kerjaan; d: Dokumen; onUbah: () => void }) {
  const { cabang } = useRuang();
  const [lihat, aturLihat] = useState(false);
  const [nota] = useState(() => ({ id: d.id, kerjaan_id: k.id, nama: DOKUMEN[d.jenis].nama, nomor: d.nomor, pelanggan: k.pelanggan }));
  const mati = async () => { const h = await layanan.cabutDokumen(cabang, k.id, d.id); if (h.ok) { onUbah(); kabari('Tautan lamanya udah mati'); } else ingatkan(h.galat.pesan); };
  return <View style={{ gap: 8 }}>
    <Tombol gaya="putih" teks={lihat ? 'Tutup' : 'Lihat'} onTekan={() => aturLihat(!lihat)} />
    {lihat && <IsiDokumen d={d} />}
    <KirimNota bisaMatiin jenis="dokumen" nota={nota} teks="Kirim atau cetak" onKirim={bagikan} />
    {d.dibagikan && <TombolYakin gaya="putih" teks="Matiin tautan" yakin="Yakin? Yang udah kekirim nggak bisa dibuka lagi" onYakin={mati} />}
  </View>;
}
function IsiDokumen({ d }: { d: Dokumen }) {
  const harga = d.jenis !== 'serah_terima';
  const { isi } = d;
  return (
    <Kartu><View style={{ gap: 12 }}>
      <View><B s={18}>{isi.usaha}</B>{!!isi.tempat && <T>{isi.tempat}</T>}{!!isi.penerima && <T>Buat <B>{isi.penerima}</B></T>}<T>Pesanan {isi.nomor_pesanan}, {isi.judul}</T></View>
      {isi.baris.map((b, n) => <Kotak key={n} baris antara gap={12}><Kotak isi><B>{b.nama}</B><T s={16} w="sekunder">{b.ket}{harga && b.harga ? ` x ${rupiah(Number(b.harga))}` : ''}</T></Kotak>{harga && <T angka>{rupiah(Number(b.nilai))}</T>}</Kotak>)}
      {harga && jumlahNota(isi).map(([l, n]) => <Kotak key={l} baris antara gap={12}><T>{l}</T><B angka>{rupiah(n)}</B></Kotak>)}
      {!!isi.catatan && <View><B>Catatan</B><T>{isi.catatan}</T></View>}
      {!!isi.syarat && <View><B>Syarat</B><T>{isi.syarat}</T></View>}
    </View></Kartu>
  );
}
function FormDokumen({ k, jenis, lama, syarat, onBeres }: { k: Kerjaan; jenis: JenisDokumen; lama?: Dokumen; syarat: string; onBeres: (d: Dokumen) => void }) {
  const { cabang } = useRuang();
  return <>
    <Kotak alas="krem" r={24} p={16}><B>{DOKUMEN[jenis].nama}{lama ? `, versi ${lama.versi + 1}` : ''}</B><T>Barang{jenis === 'serah_terima' ? '' : ' dan harganya'} diambil dari pesanan. Sesudah jadi, isinya terkunci.</T></Kotak>
    <Formulir tombol={lama ? 'Bikin versi baru' : 'Bikin'} kirim={(d) => layanan.buatDokumen(cabang, k.id, { jenis, catatan: d('catatan'), syarat: d('syarat'), berlaku: jenis === 'penawaran' ? d('berlaku') || null : null, versi: lama?.versi ?? 0 })} onBeres={onBeres}>
      {(salah) => <>
        {jenis === 'penawaran' && <IsianTanggal label="Berlaku sampai" name="berlaku" awal={nantinya(14)} salah={salah.berlaku} />}
        <Isian label="Catatan" opsional panjang name="catatan" maks={1000} awal={lama?.isi.catatan ?? ''} salah={salah.catatan} />
        <Isian label="Syarat" opsional panjang name="syarat" maks={1000} awal={lama?.isi.syarat ?? syarat} bantu="Isi bawaannya bisa diatur pemilik di Pengaturan." salah={salah.syarat} />
      </>}
    </Formulir>
  </>;
}
export function AturDokumen() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`aturan-dokumen|${bisnis.id}`, () => layanan.aturanDokumen(bisnis.id));
  return <Kartu judul="Dokumen">
    <T w="sekunder">Kepakai di penawaran, surat kerja, dan serah terima yang baru. Nama, alamat, dan logonya ikut Atur nota.</T>
    <Ambil dari={dari}>{(a) => <Formulir key={a.versi} tombol="Simpan" kirim={(d) => layanan.aturDokumen(bisnis.id, { syarat: d('syarat'), penanda: d('penanda'), versi: a.versi })} onBeres={() => { dari.ulang(); kabari('Isi dokumennya disimpan'); }}>{(salah) => <>
      <Isian label="Nama yang tanda tangan" opsional name="penanda" maks={60} awal={a.penanda} salah={salah.penanda} />
      <Isian label="Syarat" opsional panjang name="syarat" maks={1000} awal={a.syarat} contoh="Misalnya: uang muka separuh, sisanya waktu selesai." salah={salah.syarat} />
    </>}</Formulir>}</Ambil>
  </Kartu>;
}
