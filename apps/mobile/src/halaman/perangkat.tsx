import { useState } from 'react';
import type { IsiStruk } from '@bantu/data/cetak';
import { View } from 'react-native';
import { kapan, kapanKecil } from '@/lib/format';
import { antrean, aturPutus, BATAS_JAM, beresinNota, kirimAntrean, perangkat, type AntreNota } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Pilihan, Saklar } from '@/ui/pilihan';
import { KertasCetak } from '@/ui/struk';
import { Catatan } from '@/komponen/alat';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { useKunci } from '@/komponen/kunci-layar';
import { Lipat } from '@/komponen/lipat';
import { useRuang } from '@/komponen/ruang';

const CONTOH = (nama: string): IsiStruk => ({ nama, ket: ['Contoh cetak'], baris: [{ judul: 'Beras', ket: '2,5 kg x Rp16.000', nilai: 'Rp40.000' }, { judul: 'Mi goreng', ket: '3 bungkus x Rp3.500', nilai: 'Rp10.500' }], total: [['Total', 'Rp50.500'], ['Dibayar pakai', 'Tunai']], bawah: [], penutup: 'Kalau tulisannya rapi, printernya cocok' });
const PRINTER = [{ nilai: '', teks: 'Belum ada' }, { nilai: '58', teks: '58 mm' }, { nilai: '80', teks: '80 mm' }] as const;
const KUNCI = [{ nilai: '0', teks: 'Nggak usah' }, { nilai: '15', teks: '15 menit' }, { nilai: '30', teks: '30 menit' }, { nilai: '60', teks: '1 jam' }] as const;
const BANTUAN: [string, string][] = [
  ['Internet mati, masih bisa jualan?', `Bisa, asal kasirnya udah dibuka. Terimanya tunai dulu, paling lama ${BATAS_JAM} jam. Notanya kekirim sendiri begitu nyambung lagi.`],
  ['Struknya gagal dicetak, uangnya gimana?', 'Notanya tetap kecatat. Buka Riwayat, pilih notanya, terus cetak ulang. Jangan dicatat dua kali.'],
  ['Uang di laci beda sama catatan?', 'Buka Kas, lihat rincian uang masuk dan keluarnya. Waktu tutup kasir, tulis jumlah aslinya. Selisihnya ikut kecatat.'],
  ['Barang yang dibeli mau dibalikin?', 'Buka Riwayat, pilih notanya, lalu tekan kembaliin atau tukar barang. Stok dan uangnya ikut disesuaikan.'],
];
/** Pengaturan HP yang sedang dipegang, bukan pengaturan usahanya. */
export default function HpIni() {
  const { bisnis, peran, cabang, khusus } = useRuang();
  const { putus, sejak, isi } = antrean.usePakai();
  const { printer, kunciSetelah } = perangkat.usePakai();
  const [contoh, aturContoh] = useState(false);
  const { kunciLayar, gantiPetugas } = useKunci();
  const [sibuk, aturSibuk] = useState(false);
  const punyaku = isi.filter((x) => x.bisnis === bisnis.id && x.peran === peran);
  /* Yang boleh ganti harga ikut melihat nota orang lain yang ditolak, supaya nggak ada uang yang nyangkut di HP. */
  const atasan = khusus('harga');
  const tampil = isi.filter((x) => punyaku.includes(x) || (atasan && x.bisnis === bisnis.id && x.status === 'periksa'));
  const lain = isi.length - tampil.length;
  async function kirim() {
    aturSibuk(true);
    const h = await kirimAntrean();
    aturSibuk(false);
    if (h.periksa) ingatkan(`${h.periksa} nota masih perlu dicek`); else kabari(h.terkirim ? `${h.terkirim} nota udah terkirim` : 'Nggak ada yang perlu dikirim');
  }
  async function beresin(x: AntreNota) {
    aturSibuk(true);
    const h = await beresinNota(x);
    aturSibuk(false);
    if (h.ok) kabari('Notanya udah masuk, sesuai uang yang diterima'); else ingatkan(h.galat.pesan);
  }
  return (
    <Halaman>
      <DuaKolom
        kiri={<>
          <Kartu alas={putus ? 'krem' : 'mint'}>
            <View><T>{putus && sejak ? `Sejak ${kapanKecil(sejak)}` : 'Internet'}</T><T x s={34}>{putus ? 'Lagi putus' : 'Nyambung'}</T></View>
            <T>{putus ? 'Kamu masih bisa jualan tunai. Notanya disimpan di HP ini dulu.' : tampil.some((x) => x.status === 'periksa') ? 'Ada nota yang ditahan dulu. Cek di bawah, ya.' : isi.length ? 'Nota yang ketinggalan lagi dikirim.' : 'Semua catatan udah terkirim.'}</T>
            <Saklar alas="putih" judul="Coba tanpa internet" ket="Simulasi, buat lihat cara kerjanya. Wifi HP-mu nggak dimatiin." nyala={putus} onUbah={(n) => { aturPutus(n); kabari(n ? 'Anggap aja internetnya mati' : 'Nyambung lagi'); }} />
          </Kartu>
          {isi.length > 0 && <Kartu n={1} judul={`${isi.length} nota belum terkirim`}>
            <View style={{ gap: 8 }}>{tampil.map((x) => (
              <Kotak key={x.id} alas="abu" r={22} p={16} gap={6}>
                <Kotak baris antara gap={12}><Kotak isi><B>{x.ringkas}</B><T s={16} w="sekunder">{kapan(x.waktu)}, {x.oleh}{x.cabang !== cabang && bisnis.cabang.length > 1 ? `, ${bisnis.cabang.find((c) => c.id === x.cabang)?.nama ?? ''}` : ''}</T></Kotak><B angka>{rupiah(Number(x.total))}</B></Kotak>
                <Lencana nada={x.status === 'periksa' ? 'penting' : 'tunggu'} teks={x.status === 'periksa' ? 'Perlu dicek' : x.status === 'kirim' ? 'Lagi dikirim' : 'Nunggu giliran'} />
                {x.pesan && <T>{x.pesan}</T>}
                {x.status === 'periksa' && !putus && atasan && <Tombol gaya="putih" mati={sibuk} teks={`Catat sesuai uangnya, ${rupiah(Number(x.total))}`} onTekan={() => void beresin(x)} />}
                {x.kode === 'harga_berubah' && !atasan && <B>Panggil pemilik atau manajer buat beresin dari HP ini.</B>}
              </Kotak>))}</View>
            {tampil.some((x) => x.status === 'periksa') && <T w="sekunder">Uangnya udah kamu terima, jadi jangan dicatat ulang. Betulin dulu masalahnya, terus coba kirim lagi.</T>}
            {lain > 0 && <Catatan>{lain} nota punya petugas lain. Baru dikirim waktu orangnya masuk lagi di HP ini.</Catatan>}
            {punyaku.length > 0 && <Tombol u="besar" teks={sibuk ? 'Lagi dikirim' : putus ? 'Nunggu internet' : 'Coba kirim lagi'} mati={putus || sibuk} onTekan={() => void kirim()} />}
          </Kartu>}
        </>}
        kanan={<>
          <Kartu n={1} judul="Printer nota"><Pilihan tanpaLabel label="Lebar kertas" opsi={PRINTER} nilai={(printer ?? '') as ''} onUbah={(p) => { perangkat.ubah((x) => ({ ...x, printer: (p || null) as '58' | '80' | null })); }} /><T s={16} w="sekunder">{printer === '58' ? 'Susunan struknya pas buat printer 58 mm, kayak CMT-58 (RPP02N) dan Iware C58BT-PRO. ' : ''}Sambungan Bluetooth-nya menyusul, jadi belum ada kertas yang keluar.</T>{printer && (contoh ? <KertasCetak kertas={printer} isi={CONTOH(bisnis.nama)} /> : null)}{printer && <Tombol gaya="kedua" teks={contoh ? 'Tutup contoh' : 'Lihat contoh cetak'} onTekan={() => aturContoh(!contoh)} />}</Kartu>
          <Kartu n={2} judul="Dipakai gantian">
            <Pilihan label="Kunci sendiri kalau didiemin" kolom={2} opsi={KUNCI} nilai={String(kunciSetelah) as '0'} onUbah={(m) => { perangkat.ubah((x) => ({ ...x, kunciSetelah: Number(m) })); }} />
            <Kotak baris gap={8}><Tombol penuh gaya="kedua" teks="Ganti petugas" style={{ paddingHorizontal: 10 }} onTekan={gantiPetugas} /><Tombol penuh gaya="abu" teks="Kunci layar" style={{ paddingHorizontal: 10 }} onTekan={kunciLayar} /></Kotak>
          </Kartu>
          <Kartu n={3} judul="Bantuan"><View style={{ gap: 8 }}>{BANTUAN.map(([t, j]) => <Lipat key={t} judul={t}><T>{j}</T></Lipat>)}</View></Kartu>
        </>} />
    </Halaman>
  );
}
