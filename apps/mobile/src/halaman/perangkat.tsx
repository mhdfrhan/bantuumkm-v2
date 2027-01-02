import { useState } from 'react';
import type { IsiStruk } from '@bantu/data/cetak';
import { View } from 'react-native';
import { kapan, kapanKecil } from '@/lib/format';
import { ADA_ALAT, cariPrinter, cetakStruk, type PrinterHp } from '@/lib/alat-hp';
import { antrean, aturPutus, BATAS_JAM, cobaLagi, kirimAntrean, perangkat, perangkatKini, rawat } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Kartu, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { ingatkan, kabari } from '@/ui/kabar';
import { Pilihan, Saklar } from '@/ui/pilihan';
import { KertasCetak } from '@/ui/struk';
import { W } from '@/ui/warna';
import { Catatan } from '@/komponen/alat';
import { SiapPutus } from '@/komponen/siap-putus';
import { DuaKolom, Halaman } from '@/komponen/kerangka';
import { BISA_GANTI, useKunci } from '@/komponen/kunci-layar';
import { Lipat } from '@/komponen/lipat';
import { useRuang } from '@/komponen/ruang';
import { PEMILIK } from '@bantu/data/peran';
import { IsianPilih } from '@/ui/isian';
import { Panel } from '@/ui/panel';
import { Tekan } from '@/ui/dasar';

const CONTOH = (nama: string): IsiStruk => ({ nama, ket: ['Contoh cetak'], baris: [{ judul: 'Beras', ket: '2,5 kg x Rp16.000', nilai: 'Rp40.000' }, { judul: 'Mi goreng', ket: '3 bungkus x Rp3.500', nilai: 'Rp10.500' }], total: [['Total', 'Rp50.500'], ['Dibayar pakai', 'Tunai']], bawah: [], penutup: 'Kalau tulisannya rapi, printernya cocok' });
const PRINTER = [{ nilai: '', teks: 'Belum ada' }, { nilai: '58', teks: '58 mm' }, { nilai: '80', teks: '80 mm' }] as const;
const KUNCI = [{ nilai: '0', teks: 'Nggak usah' }, { nilai: '15', teks: '15 menit' }, { nilai: '30', teks: '30 menit' }, { nilai: '60', teks: '1 jam' }] as const;
const BANTUAN: [string, string][] = [
  ['Internet mati, masih bisa jualan?', `Bisa, asal kasirnya udah dibuka waktu masih nyambung. Terimanya tunai dulu, paling lama ${BATAS_JAM} jam. Notanya kekirim sendiri begitu nyambung lagi.`],
  ['Struknya gagal dicetak, uangnya gimana?', 'Notanya tetap kecatat. Buka Riwayat, pilih notanya, terus cetak ulang. Jangan dicatat dua kali.'],
  ['Uang di laci beda sama catatan?', 'Buka Kas, lihat rincian uang masuk dan keluarnya. Waktu tutup kasir, tulis jumlah aslinya. Selisihnya ikut kecatat.'],
  ['Barang yang dibeli mau dibalikin?', 'Buka Riwayat, pilih notanya, lalu tekan kembaliin atau tukar barang. Stok dan uangnya ikut disesuaikan.'],
];
/** Pengaturan HP yang sedang dipegang, bukan pengaturan usahanya. */
export default function HpIni() {
  const { bisnis, peran, cabang, user, boleh } = useRuang();
  const { putus, sejak, isi, hasil, halangan, macet } = antrean.usePakai();
  const { printer, kunciSetelah, alamat, sebagai, otomatis } = perangkat.usePakai();
  const [contoh, aturContoh] = useState(false);
  const { kunciLayar, gantiPetugas } = useKunci();
  const [sibuk, aturSibuk] = useState(false);
  const [cari, aturCari] = useState<{ isi: PrinterHp[]; galat?: string } | null>(null);
  const [nyari, aturNyari] = useState(false);
  const punyaku = isi.filter((x) => x.user === user);
  /* Pemilik ikut melihat nota orang lain, supaya nggak ada uang yang nyangkut di HP kalau orangnya udah nggak bisa masuk. */
  const pemilik = peran === PEMILIK;
  const tampil = pemilik ? isi : punyaku;
  const lain = isi.length - punyaku.length;
  const alatnya = bisnis.cabang.find((c) => c.id === cabang)?.perangkat ?? [];
  const dicek = hasil.filter((x) => x.status === 'dicek');
  async function kirim() {
    aturSibuk(true);
    const h = await cobaLagi();
    aturSibuk(false);
    if (h.periksa) ingatkan(`${h.periksa} nota masih perlu dicek`); else if (h.dicek) ingatkan(`${h.dicek} nota nunggu dicek pemilik`); else kabari(h.terkirim ? `${h.terkirim} nota udah terkirim` : 'Nggak ada yang perlu dikirim');
  }
  /* Selalu masuk daftar tunggu dulu, nggak pernah langsung kecatat. */
  async function selamatkan() {
    aturSibuk(true);
    const h = await kirimAntrean(true);
    aturSibuk(false);
    if (h.dicek + h.terkirim) kabari('Udah dikirim. Cek di menu Permintaan, ya.'); else ingatkan(antrean.baca().macet ?? 'Belum bisa dikirim. Coba lagi, ya.');
  }
  async function cariAlat() { aturNyari(true); const h = await cariPrinter(); aturNyari(false); aturCari(h); }
  async function tes() {
    if (!alamat || !printer) return;
    aturSibuk(true);
    const h = await cetakStruk(alamat.id, CONTOH(bisnis.nama), printer);
    aturSibuk(false);
    if (h) ingatkan(h); else kabari('Contohnya udah dikirim ke printer');
  }
  return (
    <Halaman>
      <DuaKolom
        kiri={<>
          <Kartu alas={putus ? 'krem' : 'mint'}>
            <View><T>{putus && sejak ? `Sejak ${kapanKecil(sejak)}` : 'Internet'}</T><T x s={34}>{putus ? 'Lagi putus' : 'Nyambung'}</T></View>
            <T>{putus ? halangan && boleh('kasir') ? halangan : 'Kamu masih bisa jualan tunai. Notanya disimpan di HP ini dulu.' : tampil.some((x) => x.status === 'periksa') ? 'Ada nota yang ditahan dulu. Cek di bawah, ya.' : isi.length ? 'Nota yang ketinggalan lagi dikirim.' : 'Semua catatan udah terkirim.'}</T>
            {!!macet && <B>{macet}</B>}
            {aturPutus && <Saklar alas="putih" judul="Coba tanpa internet" ket="Simulasi, buat lihat cara kerjanya. Wifi HP-mu nggak dimatiin." nyala={putus} onUbah={(n) => { aturPutus?.(n); kabari(n ? 'Anggap aja internetnya mati' : 'Nyambung lagi'); }} />}
          </Kartu>
          {isi.length > 0 && <Kartu n={1} judul={`${isi.length} nota belum terkirim`}>
            <View style={{ gap: 8 }}>{tampil.map((x) => (
              <Kotak key={x.id} alas="abu" r={22} p={16} gap={6}>
                <Kotak baris antara gap={12}><Kotak isi><B>{x.ringkas}</B><T s={16} w="sekunder">{kapan(x.waktu)}, {x.oleh}{x.cabang !== cabang && bisnis.cabang.length > 1 ? `, ${bisnis.cabang.find((c) => c.id === x.cabang)?.nama ?? ''}` : ''}</T></Kotak><B angka>{rupiah(Number(x.total))}</B></Kotak>
                <Lencana nada={x.status === 'periksa' ? 'penting' : 'tunggu'} teks={x.status === 'periksa' ? 'Perlu dicek' : x.status === 'kirim' ? 'Lagi dikirim' : 'Nunggu giliran'} />
                {x.pesan && <T>{x.pesan}</T>}
              </Kotak>))}</View>
            {tampil.some((x) => x.status === 'periksa') && <T w="sekunder">Uangnya udah kamu terima, jadi jangan dicatat ulang. Betulin dulu masalahnya, terus coba kirim lagi.</T>}
            {lain > 0 && <Catatan>{`${lain} nota punya petugas lain. Dikirim sendiri waktu orangnya masuk lagi di HP ini.`}</Catatan>}
            {lain > 0 && pemilik && <View style={{ gap: 6 }}><T s={16} w="sekunder">Orangnya udah nggak bisa masuk? Kirim notanya ke Permintaan, nanti kamu yang nentuin masuk atau nggak.</T><Tombol gaya="kedua" mati={putus || sibuk} teks="Kirim buat dicek" luar={{ alignSelf: 'flex-start' }} onTekan={() => void selamatkan()} /></View>}
            {punyaku.length > 0 && <Tombol u="besar" teks={sibuk ? 'Lagi dikirim' : putus ? 'Nunggu internet' : 'Coba kirim lagi'} mati={putus || sibuk} onTekan={() => void kirim()} />}
          </Kartu>}
          {dicek.length > 0 && <Kartu n={2} alas="krem" judul={`${dicek.length} nota nunggu dicek`}><T>Uang dan notanya udah sampai di server. {pemilik ? 'Putusin di menu Permintaan, ya.' : 'Tinggal nunggu pemilik atau manajermu.'}</T><View style={{ gap: 8 }}>{dicek.slice(0, 5).map((x) => <Kotak key={x.id} alas="putih" r={22} p={16} gap={4}><Kotak baris antara gap={12}><B style={{ flex: 1 }}>{x.ringkas}</B><B angka>{rupiah(Number(x.total))}</B></Kotak><T s={16} w="sekunder">{kapan(x.waktu)}</T>{!!x.pesan && <T>{x.pesan}</T>}</Kotak>)}</View></Kartu>}
        </>}
        kanan={<>
          {alatnya.length < 1 && <SiapPutus />}
          {boleh('kasir') && alatnya.length > 1 && <Kartu judul="HP ini dipakai sebagai apa?"><IsianPilih label="Perangkat kasir" nilai={perangkatKini(cabang, alatnya) ?? ''} onUbah={(id) => { perangkat.ubah((x) => ({ ...x, sebagai: { ...sebagai, [cabang]: id } })); void rawat(); }} opsi={alatnya.map((x) => ({ nilai: x.id, teks: x.nama }))} bantu="Dipakai buat nyatet nota waktu internetnya mati." /></Kartu>}
          <Kartu n={1} judul="Printer nota"><Pilihan tanpaLabel label="Lebar kertas" opsi={PRINTER} nilai={(printer ?? '') as ''} onUbah={(p) => { perangkat.ubah((x) => ({ ...x, printer: (p || null) as '58' | '80' | null })); }} />{!!printer && <>
            {printer === '58' && <T s={16} w="sekunder">Pas buat printer 58 mm, kayak CMT-58 (RPP02N) dan Iware C58BT-PRO.</T>}
            {ADA_ALAT ? alamat ? <Kotak alas="mint" r={22} p={16} gap={12}><View><B>{alamat.nama}</B><T s={16}>Dipakai buat nyetak nota dari HP ini</T></View><Kotak baris lipat gap={8}><Tombol gaya="putih" mati={sibuk} teks={sibuk ? 'Lagi nyetak' : 'Tes cetak'} onTekan={() => void tes()} /><Tombol gaya="polos" teks="Ganti printer" onTekan={() => void cariAlat()} /></Kotak></Kotak>
              : <Tombol gaya="kedua" mati={nyari} teks={nyari ? 'Lagi nyari' : 'Sambungin printer'} onTekan={() => void cariAlat()} /> : null}
            {ADA_ALAT && !!alamat && <Saklar judul="Langsung cetak habis bayar" nyala={!!otomatis} onUbah={(n) => { perangkat.ubah((x) => ({ ...x, otomatis: n })); }} />}
            {contoh ? <KertasCetak kertas={printer} isi={CONTOH(bisnis.nama)} /> : null}
            <Tombol gaya="polos" teks={contoh ? 'Tutup contoh' : 'Lihat contoh cetak'} onTekan={() => aturContoh(!contoh)} />
          </>}</Kartu>
          {BISA_GANTI && <Kartu n={2} judul="Dipakai gantian">
            <Pilihan label="Kunci sendiri kalau didiemin" kolom={2} opsi={KUNCI} nilai={String(kunciSetelah) as '0'} onUbah={(m) => { perangkat.ubah((x) => ({ ...x, kunciSetelah: Number(m) })); }} />
            <Kotak baris gap={8}><Tombol penuh gaya="kedua" teks="Ganti petugas" style={{ paddingHorizontal: 10 }} onTekan={gantiPetugas} /><Tombol penuh gaya="abu" teks="Kunci layar" style={{ paddingHorizontal: 10 }} onTekan={kunciLayar} /></Kotak>
          </Kartu>}
          <Kartu n={3} judul="Bantuan"><View style={{ gap: 8 }}>{BANTUAN.map(([t, j]) => <Lipat key={t} judul={t}><T>{j}</T></Lipat>)}</View></Kartu>
        </>} />
      <Panel buka={!!cari} onBuka={() => aturCari(null)} judul="Pilih printernya">{!!cari && <>
        {cari.isi.map((x) => <Tekan key={x.id} skala={0.98} onTekan={() => { perangkat.ubah((s) => ({ ...s, alamat: x })); aturCari(null); kabari(`${x.nama} udah dipilih`); }} style={{ minHeight: 60, borderRadius: 20, backgroundColor: W.abu, paddingHorizontal: 18, justifyContent: 'center' }}><B>{x.nama}</B></Tekan>)}
        {!!cari.galat && <T>{cari.galat}</T>}
        <Tombol gaya="kedua" mati={nyari} teks={nyari ? 'Lagi nyari' : 'Cari lagi'} onTekan={() => void cariAlat()} />
      </>}</Panel>
    </Halaman>
  );
}
