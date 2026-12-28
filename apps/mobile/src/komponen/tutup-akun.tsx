import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { UsahaTutup } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Formulir, Isian, IsianSandi } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Ambil, keluarAkun, useAmbil, useRuang } from './ruang';

/** Dipakai kabar di atas halaman dan di Akunku. */
export function useBatalTutup() {
  const { muatUlang } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  return { sibuk, batal: async (id?: string) => {
    aturSibuk(true);
    const h = await layanan.batalTutup(id);
    if (h.ok) { await muatUlang(); kabari('Usahamu jalan lagi'); } else ingatkan(h.galat.pesan);
    aturSibuk(false);
    return h.ok;
  } };
}
export function TutupAkun() {
  const [buka, aturBuka] = useState(false);
  return (
    <>
      <Tombol gaya="polos" teks="Tutup akun" luar={{ alignSelf: 'flex-start' }} onTekan={() => aturBuka(true)} />
      <Panel buka={buka} onBuka={aturBuka} judul="Tutup akun">{buka && <Isi onTutup={() => aturBuka(false)} />}</Panel>
    </>
  );
}
function Isi({ onTutup }: { onTutup: () => void }) {
  const dari = useAmbil('tutup-akun', layanan.bacaTutup);
  return <Ambil dari={dari}>{(semua) => (semua[0] ? <Usaha u={semua[0]} onTutup={onTutup} /> : <Akun />)}</Ambil>;
}
function Usaha({ u, onTutup }: { u: UsahaTutup; onTutup: () => void }) {
  const { muatUlang } = useRuang();
  const router = useRouter();
  const { sibuk, batal } = useBatalTutup();
  const ke = (alamat: string) => { onTutup(); router.push(alamat as Href); };
  if (u.hapus_pada) return (
    <View style={{ gap: 18 }}>
      <T><B>{u.nama}</B> lagi ditutup. Datanya dihapus {formatPanjang(u.hapus_pada)}. Sebelum itu kamu masih bisa lihat dan unduh catatannya.</T>
      <Tombol teks="Batal tutup" mati={sibuk} onTekan={async () => { if (await batal(u.id)) onTutup(); }} />
    </View>
  );
  const kurang = [
    ...(u.kasir_buka ? [{ teks: u.kasir_buka > 1 ? `${u.kasir_buka} kasir masih buka. Tutup dulu semuanya.` : 'Kasirnya masih buka. Tutup dulu.', ke: '/kas', tombol: 'Buka Kas' }] : []),
    ...(u.ada_uang ? [{ teks: 'Masih ada uangmu di kami. Cairin saldonya atau tunggu uang baliknya beres.', ke: '/paket', tombol: 'Lihat Paket' }] : []),
  ];
  const kartu = (teks: string, tombol: string, alamat: string, alas: 'krem' | 'abu') => <Kotak key={alamat} alas={alas} r={24} p={16} gap={12}><T>{teks}</T><Tombol gaya="kedua" u="kecil" teks={tombol} luar={{ alignSelf: 'flex-start' }} onTekan={() => ke(alamat)} /></Kotak>;
  return (
    <View style={{ gap: 18 }}>
      <T>Menutup akunmu berarti menutup <B>{u.nama}</B>. Begitu ditekan, ini yang terjadi:</T>
      <View style={{ gap: 10 }}>{[
        'Usahanya langsung berhenti, dan semua karyawan keluar.',
        'Tautan nota, menu meja, booking, dan layar dapur mati.',
        'Ada 30 hari buat berubah pikiran. Selama itu kamu masih bisa lihat dan unduh catatannya.',
        'Sesudah 30 hari, nama, nomor, alamat, dan foto dihapus. Catatan uangnya tinggal angka.',
        `Paketmu sampai ${formatPanjang(u.bayar_sampai)}. Sisanya nggak otomatis dibalikin.`,
      ].map((x) => <Kotak key={x} baris gap={10} style={{ alignItems: 'flex-start' }}><T w="sekunder">•</T><View style={{ flex: 1 }}><T>{x}</T></View></Kotak>)}</View>
      {kurang.length ? kurang.map((k) => kartu(k.teks, k.tombol, k.ke, 'krem')) : <>
        {kartu('Simpan dulu catatanmu. Unduhnya ada di tiap laporan.', 'Buka Laporan', '/laporan', 'abu')}
        <Formulir tombol="Tutup usaha ini" kirim={(d) => layanan.tutupAkun({ usaha_id: u.id, nama: d('nama'), kata_sandi: d('kata_sandi') })} onBeres={async () => { onTutup(); await muatUlang(); kabari('Usahanya ditutup. Masih bisa batal 30 hari'); }}>{(salah) => <>
          <Isian label={`Ketik ${u.nama}`} name="nama" salah={salah.nama} />
          <IsianSandi label="Kata sandimu" name="kata_sandi" salah={salah.kata_sandi} />
        </>}</Formulir>
      </>}
    </View>
  );
}
function Akun() {
  const router = useRouter();
  return (
    <View style={{ gap: 18 }}>
      <T>Akunmu langsung ditutup dan nggak bisa dibalikin. Nomormu dilepas, jadi bisa dipakai daftar lagi. Catatan kerjamu tetap ada di usaha tempat kamu kerja.</T>
      <Formulir tombol="Tutup akunku" kirim={(d) => layanan.tutupAkun({ usaha_id: null, nama: '', kata_sandi: d('kata_sandi') })} onBeres={() => void keluarAkun(router)}>{(salah) => <IsianSandi label="Kata sandimu" name="kata_sandi" salah={salah.kata_sandi} />}</Formulir>
    </View>
  );
}
