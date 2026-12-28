import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { PlusIcon } from 'lucide-react-native';
import { STATUS_BULANAN } from '@bantu/data/titip';
import type { Bulanan, Kerjaan } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, Petak, T, Tekan, Tombol } from '@/ui/dasar';
import { Keadaan, Lencana } from '@/ui/daftar';
import { Naik, rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar, W } from '@/ui/warna';
import type { Kerja } from '@/halaman/kerja/dasar';
import { Catatan, IsianUang } from './alat';
import { BiayaKerja, useTagihan } from './biaya';
import { Lipat } from './lipat';
import { Ambil, useAmbil, useRuang } from './ruang';

const TANGGAL = Array.from({ length: 31 }, (_, n) => ({ nilai: String(n + 1), teks: `Tanggal ${n + 1}` }));
/** Langganan yang ditagih tiap bulan. Tagihannya dibuat server, uangnya tetap diterima orang. */
export function DaftarBulanan({ isi, kerja }: { isi: Kerjaan[]; kerja: Kerja }) {
  const { cabang, modul } = kerja;
  const dari = useAmbil(`bulanan|${modul}|${cabang}`, () => layanan.bulanan(cabang, modul));
  const [buka, aturBuka] = useState<string | null>(null);
  const kolom = Math.max(1, Math.floor(useLayar().isi / 340));
  const tagihan = isi.filter((k) => k.bulanan_id);
  /* Bayaran dan tagihan baru datang lewat papannya, jadi daftarnya ikut diambil lagi. */
  const sidik = tagihan.map((k) => k.id + k.dibayar + !!k.dibatalkan).join();
  const lalu = useRef(sidik);
  useEffect(() => { if (lalu.current !== sidik) { lalu.current = sidik; dari.ulang(); } });
  const beres = (pesan: string) => { aturBuka(null); kabari(pesan); dari.ulang(); kerja.dari.ulang(); };
  const tambah = <Tombol Ikon={PlusIcon} teks="Langganan baru" onTekan={() => aturBuka('baru')} />;
  return <Ambil dari={dari}>{({ isi: semua }) => {
    const jalan = semua.filter((x) => x.status !== 'berhenti'), berhenti = semua.filter((x) => x.status === 'berhenti');
    const dibuka = semua.find((x) => x.id === buka);
    const kartu = (x: Bulanan, n: number) => {
      const [nada, teks] = STATUS_BULANAN[x.status], belum = Number(x.belum_bayar);
      const tertagih = tagihan.filter((k) => k.bulanan_id === x.id && !k.dibatalkan && k.status_bayar !== 'lunas');
      return (
        <Naik key={x.id} n={n}><Kotak alas="putih" r={28} p={20} gap={14}>
          <Kotak baris antara gap={12} style={{ alignItems: 'flex-start' }}><Kotak isi><T x s={20}>{x.pelanggan}</T><T s={16} w="sekunder">{x.judul}{x.petugas ? `, sama ${x.petugas}` : ''}</T></Kotak><Lencana nada={nada} teks={teks} /></Kotak>
          <View><T x s={28} angka>{rupiah(Number(x.harga))}</T><T>tiap tanggal {x.tanggal}</T></View>
          {x.status === 'jalan' && <T s={16} w="sekunder">Tagihan berikutnya {formatPanjang(`${x.berikutnya}T12:00:00`)}</T>}
          {belum > 0 ? <Kotak alas="krem" r={20} p={12} gap={8}><B>Belum dibayar {rupiah(belum)}</B>{tertagih.map((k) => (
            <Tekan key={k.id} skala={0.98} label={`${k.judul}, ${rupiah(Number(k.total) - Number(k.dibayar))}`} onTekan={() => kerja.aturBuka({ id: k.id, mode: kerja.bisaTerimaUang ? 'bayar' : 'lihat' })} style={{ minHeight: 48, borderRadius: 14, backgroundColor: W.putih, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}><T style={{ flex: 1 }}>{k.judul}</T><B angka>{rupiah(Number(k.total) - Number(k.dibayar))}</B></Tekan>))}</Kotak>
            : <B s={16}>Semua tagihannya lunas</B>}
          {x.status !== 'berhenti' && <Tombol gaya="kedua" teks="Atur" onTekan={() => aturBuka(x.id)} />}
        </Kotak></Naik>
      );
    };
    return (
      <>
        {!semua.length ? <Keadaan gambar="label" judul="Belum ada langganan" tindakan={tambah}>Tagihannya kami buatin tiap bulan. Kamu tinggal terima bayarannya.</Keadaan> : <>
          <View style={{ alignItems: 'flex-end' }}>{tambah}</View>
          <Petak kolom={kolom} gap={14}>{jalan.map(kartu)}</Petak>
          {berhenti.length > 0 && <Lipat judul={`Udah berhenti (${berhenti.length})`}><Petak kolom={kolom} gap={14}>{berhenti.map(kartu)}</Petak></Lipat>}
        </>}
        <Panel buka={buka === 'baru' || !!dibuka} onBuka={() => aturBuka(null)} judul={dibuka ? dibuka.pelanggan : 'Langganan baru'} ket={dibuka ? 'Harga baru dipakai mulai tagihan berikutnya.' : 'Tagihan bulan ini langsung dibuat.'}>
          {buka === 'baru' ? <FormBulanan kerja={kerja} onBeres={() => beres('Langganannya mulai, tagihan pertamanya udah ada')} /> : dibuka ? <FormBulanan key={dibuka.id} kerja={kerja} awal={dibuka} onBeres={() => beres('Langganannya udah diubah')} /> : null}
        </Panel>
      </>
    );
  }}</Ambil>;
}

function FormBulanan({ kerja, awal, onBeres }: { kerja: Kerja; awal?: Bulanan; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const { cabang, modul } = kerja;
  const kenal = useAmbil(`kenal|${bisnis.id}`, () => layanan.pelanggan(bisnis.id));
  const orang = useAmbil(`petugas|${cabang}`, () => layanan.petugas(cabang));
  const [harga, aturHarga] = useState(awal?.harga ?? '');
  const [status, aturStatus] = useState<Bulanan['status']>(awal?.status ?? 'jalan');
  const tagih = useTagihan(modul, Number(harga || 0), undefined, true);
  const petugas = [...new Set([...(orang.data ?? []), ...(awal?.petugas ? [awal.petugas] : [])])];
  return (
    <Formulir tombol={status === 'berhenti' ? 'Berhentiin langganannya' : awal ? 'Simpan' : 'Mulai langganan'} onBeres={onBeres} kirim={(d) => {
      const isi = { judul: d('judul'), petugas: d('petugas') || null, harga, tanggal: Number(d('tanggal')) };
      return awal ? layanan.ubahBulanan(cabang, awal.id, { ...isi, status }) : layanan.tambahBulanan(cabang, modul, { ...isi, pelanggan_id: d('pelanggan_id') });
    }}>
      {(salah) => <>
        {!awal && (kenal.data && !kenal.data.isi.length ? <Catatan>Belum ada pelanggan. Catat dulu orangnya di menu Pelanggan, ya.</Catatan>
          : <IsianPilih label="Siapa yang langganan?" name="pelanggan_id" awal="" opsi={(kenal.data?.isi ?? []).map((p) => ({ nilai: p.id, teks: p.nama }))} salah={salah.pelanggan_id} />)}
        <Isian label="Langganan apa?" name="judul" maks={120} contoh={modul === 'jadwal' ? 'Misalnya: Les matematika' : 'Misalnya: Rawat website'} awal={awal?.judul} salah={salah.judul} />
        <IsianUang label="Harganya sebulan" nilai={harga} onUbah={(t) => aturHarga(t.replace(/^0+/, ''))} salah={salah.harga} />
        <BiayaKerja t={tagih} />
        <IsianPilih label="Ditagih tiap tanggal" name="tanggal" awal={String(awal?.tanggal ?? new Date().getDate())} opsi={TANGGAL} bantu="Kalau bulannya lebih pendek, ditagih di hari terakhirnya." salah={salah.tanggal} />
        {petugas.length > 0 && <IsianPilih label="Siapa yang pegang?" opsional name="petugas" awal={awal?.petugas ?? ''} opsi={[{ nilai: '', teks: 'Belum ditentuin' }, ...petugas.map((n) => ({ nilai: n, teks: n }))]} salah={salah.petugas} />}
        {awal && <><Pilihan label="Lagi gimana?" opsi={[{ nilai: 'jalan', teks: 'Jalan' }, { nilai: 'jeda', teks: 'Jeda' }, { nilai: 'berhenti', teks: 'Berhenti' }]} nilai={status} onUbah={aturStatus} />
          {status !== 'jalan' && <Catatan>{status === 'jeda' ? 'Selama dijeda nggak ada tagihan baru, dan bulan yang lewat nggak ditagih belakangan.' : 'Nggak ada tagihan baru lagi, dan nggak bisa dijalanin lagi. Tagihan yang udah ada tetap bisa dibayar.'}</Catatan>}</>}
      </>}
    </Formulir>
  );
}
