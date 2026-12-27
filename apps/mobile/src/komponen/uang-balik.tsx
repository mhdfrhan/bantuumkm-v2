import { useState } from 'react';
import { Linking, View } from 'react-native';
import { CheckIcon } from 'lucide-react-native';
import { idBaru } from '@bantu/data/hitung';
import { ALAMAT, PENGATURAN } from '@bantu/data/pengaturan';
import type { AlasanBalik, CairSaldo, Pembayaran, PermintaanBalik, RekeningKu, TujuanBalik, UangBalikKu, UntukBayar } from '@bantu/data/tipe';
import { ALASAN_BALIK, alasanBisa, aturanSebelumBayar, BANK, bisaMintaBalik, GERAK_SALDO, kabarBalik, lagiJalan, rekeningSiap, STATUS_BALIK, STATUS_CAIR, TANPA_CERITA } from '@bantu/data/uang-balik';
import { formatJam, formatPanjang } from '@/lib/format';
import { contoh, layanan } from '@/lib/layanan';
import { B, Galat, Judul, Kotak, T, Tautan, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian, IsianPilih, IsianSandi } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { Catatan, IsianUang, TombolYakin } from './alat';
import { Ambil, useAmbil, useRuang } from './ruang';

const kiri = { alignSelf: 'flex-start' } as const;
const useUangBalik = () => { const { bisnis } = useRuang(); return useAmbil('uang-balik', () => layanan.uangBalik(bisnis.id)); };

/** Satu baris yang dibaca sebelum bayar, sama di semua yang dijual. */
export const AturanBalik = ({ untuk }: { untuk: UntukBayar }) => <View><T s={16} w="sekunder">{aturanSebelumBayar(untuk)}</T><Tautan teks="Baca syaratnya" onTekan={() => void Linking.openURL(`${ALAMAT.web}/syarat`).catch(() => ingatkan('Halamannya belum bisa dibuka'))} /></View>;

/** Cuma muncul kalau saldonya cukup buat seluruh tagihan. */
export const PakaiSaldo = (d: { p: Pembayaran; mati: boolean; onPakai: () => void }) => (PENGATURAN.saldo.nyala ? <IsiPakaiSaldo {...d} /> : null);
function IsiPakaiSaldo({ p, mati, onPakai }: { p: Pembayaran; mati: boolean; onPakai: () => void }) {
  const { data } = useUangBalik();
  return data && Number(data.saldo) >= Number(p.total) ? <Kotak alas="mint" r={24} p={18} gap={12}><View><B>Saldomu cukup</B><T>Ada {rupiah(Number(data.saldo))}</T></View><Tombol gaya="putih" mati={mati} teks="Bayar pakai saldo" luar={kiri} onTekan={onPakai} /></Kotak> : null;
}

/** Di bawah tagihan yang udah dibayar: ajukan, atau lihat udah sampai mana. */
export function AjukanBalik({ p, onUbah }: { p: Pembayaran; onUbah: () => void }) {
  const dari = useUangBalik();
  const [isi, aturIsi] = useState(false);
  if (!dari.data) return null;
  const kini = dari.data.daftar.find((b) => b.pembayaran === p.id && b.status !== 'dibatalin');
  if (isi) return <FormMinta p={p} onBatal={() => aturIsi(false)} onBeres={() => { aturIsi(false); dari.ulang(); onUbah(); kabari('Permintaanmu udah kami terima'); }} />;
  return <>
    {!!kini && <Kotak alas="krem" r={24} p={18} gap={6}><Kotak baris antara lipat gap={8}><B>Uang balik</B><Lencana nada={STATUS_BALIK[kini.status][1]} teks={STATUS_BALIK[kini.status][0]} /></Kotak><T>{kabarBalik(kini, dari.data.rekening)}</T></Kotak>}
    {bisaMintaBalik(p, dari.data.daftar) && <Tombol gaya="polos" teks="Minta uang balik" luar={kiri} onTekan={() => aturIsi(true)} />}
  </>;
}
function FormMinta({ p, onBatal, onBeres }: { p: Pembayaran; onBatal: () => void; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const alasan = alasanBisa(p);
  const [pilih, aturPilih] = useState<AlasanBalik>(alasan[0]!);
  const [tujuan, aturTujuan] = useState<TujuanBalik>('rekening');
  return <>
    <Judul>Minta uang balik</Judul>
    <Formulir<UangBalikKu> tombol="Kirim permintaan" onBeres={onBeres} kirim={(d) => layanan.mintaBalik(bisnis.id, { pembayaran: p.id, alasan: pilih, cerita: d('cerita'), tujuan })}>
      {(salah) => <>
        <IsianPilih label="Kenapa?" nilai={pilih} onUbah={aturPilih} salah={salah.alasan} opsi={alasan.map((a) => ({ nilai: a, teks: ALASAN_BALIK[a] }))} />
        <Isian panjang label="Ceritain dikit" opsional={TANPA_CERITA.includes(pilih)} name="cerita" maks={1000} contoh="Apa yang terjadi?" salah={salah.cerita} />
        {PENGATURAN.saldo.nyala && <Pilihan label="Uangnya dikirim ke mana?" opsi={[{ nilai: 'rekening', teks: 'Rekening' }, { nilai: 'saldo', teks: 'Saldo' }]} nilai={tujuan} onUbah={aturTujuan} />}
        <Galat>{salah.tujuan}</Galat>
        <T s={16} w="sekunder">Kami cek paling lama {PENGATURAN.balik.cekHari} hari. Jumlahnya kami hitung dari catatan bayarmu.</T>
      </>}
    </Formulir>
    <Tombol gaya="polos" teks="Kembali" onTekan={onBatal} />
  </>;
}

/** Rekening, saldo, dan semua permintaan uang balik. Cuma buat pemilik. */
export function UangBalikKuBagian({ onLihatBayar }: { onLihatBayar: () => void }) {
  const dari = useUangBalik();
  const [lihat, aturLihat] = useState<string | null>(null);
  const [atur, aturAtur] = useState<'rekening' | 'cair' | null>(null);
  const beres = (pesan: string) => { aturAtur(null); dari.ulang(); kabari(pesan); };
  const kepala = (t: string) => <Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>{t}</Judul>;
  return <Ambil dari={dari}>{(d) => {
    const b = d.daftar.find((x) => x.id === lihat), c = d.cair.find((x) => x.id === lihat), r = d.rekening;
    return <>
      {(PENGATURAN.saldo.nyala || Number(d.saldo) > 0 || d.gerak.length > 0) && <Kotak alas="hijau" r={28} p={22} gap={8}><B w="putih">Saldo dari uang balik</B><T x s={40} w="putih" angka>{rupiah(Number(d.saldo))}</T><T w="putih">Bisa buat bayar tagihan BantuUMKM, atau dicairkan ke rekeningmu.</T>{Number(d.saldo) > 0 && <Tombol gaya="terang" teks="Cairkan" luar={{ ...kiri, marginTop: 8 }} onTekan={() => aturAtur(r ? 'cair' : 'rekening')} />}</Kotak>}
      <Kartu alas={r ? 'putih' : 'krem'} judul={r ? `${r.bank}, akhiran ${r.akhir}` : 'Rekeningmu belum diisi'}><T w="sekunder">{!r ? 'Isi dulu, biar uang baliknya bisa kami kirim.' : rekeningSiap(r) ? 'Uang balik dikirim ke sini.' : `Baru diganti. Bisa dipakai mulai ${formatPanjang(r.siap)}, jam ${formatJam(r.siap)}.`}</T><Tombol gaya={r ? 'kedua' : 'utama'} teks={r ? 'Ganti' : 'Isi rekening'} luar={kiri} onTekan={() => aturAtur('rekening')} /></Kartu>
      {kepala('Permintaanku')}
      {d.daftar.length ? <Daftar>{d.daftar.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} judul={x.judul} ket={`${ALASAN_BALIK[x.alasan]}, ${formatPanjang(x.dibuat)}`} kanan={<>{!!x.jumlah && <B angka>{rupiah(Number(x.jumlah))}</B>}<Lencana nada={STATUS_BALIK[x.status][1]} teks={STATUS_BALIK[x.status][0]} /></>} onTekan={() => aturLihat(x.id)} />)}</Daftar>
        : <Keadaan gambar="koin" judul="Belum ada permintaan" tindakan={<Tombol teks="Lihat riwayat bayar" onTekan={onLihatBayar} />}>Ada yang salah bayar atau nggak jadi? Buka tagihannya, terus tekan Minta uang balik.</Keadaan>}
      {d.cair.length > 0 && <>{kepala('Pencairan')}<Daftar>{d.cair.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} judul={`${x.bank} ${x.akhir}`} ket={formatPanjang(x.dibuat)} kanan={<><B angka>{rupiah(Number(x.jumlah))}</B><Lencana nada={STATUS_CAIR[x.status][1]} teks={STATUS_CAIR[x.status][0]} /></>} onTekan={() => aturLihat(x.id)} />)}</Daftar></>}
      {d.gerak.length > 0 && <>{kepala('Catatan saldo')}<Daftar>{d.gerak.map((x) => <Baris key={`${x.waktu}${x.jenis}`} judul={GERAK_SALDO[x.jenis]} ket={`${x.ket ? `${x.ket}, ` : ''}${formatPanjang(x.waktu)}`} kanan={<B angka>{Number(x.jumlah) < 0 ? '-' : '+'}{rupiah(Math.abs(Number(x.jumlah)))}</B>} />)}</Daftar></>}
      <Panel buka={atur === 'rekening'} onBuka={() => aturAtur(null)} judul={r ? 'Ganti rekening' : 'Isi rekening'} ket="Dipakai cuma buat ngirim uang ke kamu.">{atur === 'rekening' && <FormRekening r={r} onBeres={() => beres('Rekeningnya udah kesimpan')} />}</Panel>
      <Panel buka={atur === 'cair'} onBuka={() => aturAtur(null)} judul="Cairkan saldo" ket={r ? `Ke ${r.bank} yang akhirannya ${r.akhir}` : undefined}>{atur === 'cair' && <FormCair saldo={d.saldo} onBeres={() => beres('Permintaannya udah masuk')} />}</Panel>
      <Panel buka={!!b || !!c} onBuka={() => aturLihat(null)} judul={b?.judul ?? 'Pencairan saldo'} ket={b?.nomor}>{b ? <RincianBalik key={b.versi} b={b} rekening={r} onUbah={dari.ulang} onRekening={() => { aturLihat(null); aturAtur('rekening'); }} /> : !!c && <RincianCair c={c} onUbah={dari.ulang} />}</Panel>
    </>;
  }}</Ambil>;
}
function FormRekening({ r, onBeres }: { r: RekeningKu | null; onBeres: () => void }) {
  const { bisnis } = useRuang();
  return (
    <Formulir<UangBalikKu> tombol="Simpan rekening" onBeres={onBeres} kirim={(d) => layanan.aturRekening(bisnis.id, { bank: d('bank'), nomor: d('nomor'), pemilik: d('pemilik'), kata_sandi: d('kata_sandi') })}>
      {(salah) => <>
        <IsianPilih label="Bank atau dompet" name="bank" awal={r?.bank} salah={salah.bank} opsi={[...(r ? [] : [{ nilai: '', teks: 'Pilih dulu' }]), ...BANK.map((x) => ({ nilai: x, teks: x }))]} />
        <Isian label="Nomornya" name="nomor" jenis="angka" maks={30} salah={salah.nomor} />
        <Isian label="Nama pemiliknya" name="pemilik" maks={80} bantu="Persis kayak yang muncul di aplikasi banknya." salah={salah.pemilik} />
        <IsianSandi label="Kata sandi BantuUMKM" name="kata_sandi" bantu="Biar yang ganti beneran kamu." salah={salah.kata_sandi} />
        {!!r && <Catatan>{`Demi keamanan, rekening baru bisa dikirimi sesudah ${PENGATURAN.saldo.rekeningJam} jam.`}</Catatan>}
      </>}
    </Formulir>
  );
}
function FormCair({ saldo, onBeres }: { saldo: string; onBeres: () => void }) {
  const { bisnis } = useRuang();
  const [id_kirim] = useState(idBaru);
  return (
    <Formulir<UangBalikKu> tombol="Cairkan" onBeres={onBeres} kirim={(d) => layanan.cairkan(bisnis.id, { jumlah: d('jumlah').replace(/\D/g, ''), kata_sandi: d('kata_sandi'), id_kirim })}>
      {(salah) => <>
        <IsianUang label="Berapa?" name="jumlah" awal={saldo} bantu={`Saldomu ${rupiah(Number(saldo))}. Langsung ditahan sampai uangnya dikirim.`} salah={salah.jumlah} />
        <IsianSandi label="Kata sandi BantuUMKM" name="kata_sandi" salah={salah.kata_sandi} />
      </>}
    </Formulir>
  );
}

const LANGKAH = [['diajukan', 'Permintaan masuk'], ['dicek', 'Lagi dicek tim'], ['disetujui', 'Disetujui'], ['dikirim', 'Uangnya dikirim']] as const;
function RincianBalik({ b, rekening, onUbah, onRekening }: { b: PermintaanBalik; rekening: RekeningKu | null; onUbah: () => void; onRekening: () => void }) {
  const { bisnis } = useRuang();
  const [ulang, aturUlang] = useState(false);
  const langkah = async (isi: { apa: 'batal' | 'tujuan'; tujuan?: TujuanBalik }, pesan: string) => { const h = await layanan.langkahBalik(bisnis.id, b.id, { ...isi, versi: b.versi }); onUbah(); if (h.ok) kabari(pesan); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); };
  const ke = LANGKAH.findIndex(([k]) => k === b.status);
  const majukan = (tolak = false) => { if (!contoh?.majukanBalik(bisnis.id, b.id, tolak)) ingatkan('Isi rekeningnya dulu'); onUbah(); };
  return <>
    <Kotak baris antara lipat gap={10}>{b.jumlah ? <T x s={34} angka>{rupiah(Number(b.jumlah))}</T> : <T style={{ flexShrink: 1 }}>{ALASAN_BALIK[b.alasan]}</T>}<Lencana nada={STATUS_BALIK[b.status][1]} teks={STATUS_BALIK[b.status][0]} /></Kotak>
    <Catatan alas={b.status === 'dikirim' ? 'mint' : 'krem'}>{kabarBalik(b, rekening)}</Catatan>
    {ke >= 0 && <View style={{ gap: 14 }}>{LANGKAH.map(([k, t], n) => <Kotak key={k} baris gap={14}><Kotak tengah alas={n <= ke ? 'terang' : 'abu'} r={14} style={{ width: 28, height: 28 }}>{n <= ke && <CheckIcon size={16} color={W.teks} strokeWidth={3.5} />}</Kotak><B w={n > ke ? 'sekunder' : 'teks'}>{t}</B></Kotak>)}</View>}
    {!!b.jawaban && <View><T s={16} w="sekunder">Jawaban kami</T><T>{b.jawaban}</T></View>}
    {Number(b.potongan) > 0 && <T>Dipotong {rupiah(Number(b.potongan))}, biaya yang ditagih pemasoknya karena alatnya udah dibeli.</T>}
    {b.status === 'dikirim' && !!b.bukti && <Catatan alas="abu">{`${b.cara}. Bukti ${b.bukti}${b.dikirim ? `, ${formatPanjang(b.dikirim)}` : ''}`}</Catatan>}
    {!!b.cerita && <View><T s={16} w="sekunder">Ceritamu</T><T>{b.cerita}</T></View>}
    {lagiJalan(b) && b.tujuan === 'rekening' && (!rekening || !!b.gagal) && <Tombol u="besar" teks={rekening ? 'Betulin rekening' : 'Isi rekening'} onTekan={onRekening} />}
    {lagiJalan(b) && !b.terkunci && PENGATURAN.saldo.nyala && <Tombol gaya="kedua" teks={b.tujuan === 'saldo' ? 'Kirim ke rekening aja' : 'Masukin ke saldo aja'} onTekan={() => void langkah({ apa: 'tujuan', tujuan: b.tujuan === 'saldo' ? 'rekening' : 'saldo' }, 'Tujuannya udah diganti')} />}
    {b.bisa_ulang && !ulang && <Tombol gaya="kedua" teks="Minta cek ulang" onTekan={() => aturUlang(true)} />}
    {ulang && <Formulir<UangBalikKu> tombol="Kirim" onBeres={() => { onUbah(); kabari('Kami cek ulang, ya'); }} kirim={(d) => layanan.langkahBalik(bisnis.id, b.id, { apa: 'ulang', catatan: d('catatan'), versi: b.versi })}>{(salah) => <Isian panjang label="Apa yang kelewat?" name="catatan" maks={500} salah={salah.catatan} />}</Formulir>}
    {/* Khusus versi percobaan: langkah tim BantuUMKM. */}
    {!!contoh && lagiJalan(b) && <Kotak alas="krem" r={24} p={18} gap={12}><View><B>Masih simulasi</B><T>Langkah berikutnya nanti dikerjain tim kami.</T></View><Kotak baris lipat gap={8}><Tombol gaya="putih" teks="Lompat ke langkah berikutnya" onTekan={() => majukan()} />{b.status === 'dicek' && <Tombol gaya="polos" teks="Anggap ditolak" onTekan={() => majukan(true)} />}</Kotak></Kotak>}
    {(b.status === 'diajukan' || b.status === 'dicek') && !b.oleh_tim && <TombolYakin teks="Batalin permintaan" yakin="Yakin? Tekan lagi buat batalin" onYakin={() => langkah({ apa: 'batal' }, 'Permintaannya dibatalin')} />}
  </>;
}
function RincianCair({ c, onUbah }: { c: CairSaldo; onUbah: () => void }) {
  const { bisnis } = useRuang();
  const batal = async () => { const h = await layanan.batalCair(bisnis.id, c.id); onUbah(); if (h.ok) kabari('Balik lagi ke saldomu'); else ingatkan(h.galat.pesan); };
  return <>
    <Kotak baris antara lipat gap={10}><T x s={34} angka>{rupiah(Number(c.jumlah))}</T><Lencana nada={STATUS_CAIR[c.status][1]} teks={STATUS_CAIR[c.status][0]} /></Kotak>
    <T>Ke {c.bank}, akhiran {c.akhir}. Diminta {formatPanjang(c.dibuat)}.</T>
    {!!c.bukti && <Catatan alas="abu">{`${c.cara}. Bukti ${c.bukti}${c.dikirim ? `, ${formatPanjang(c.dikirim)}` : ''}`}</Catatan>}
    {!!c.jawaban && <Catatan>{c.jawaban}</Catatan>}
    {!!contoh && ['diminta', 'disetujui'].includes(c.status) && <Kotak alas="krem" r={24} p={18} gap={12}><View><B>Masih simulasi</B><T>Langkah berikutnya nanti dikerjain tim kami.</T></View><Tombol gaya="putih" teks="Lompat ke langkah berikutnya" luar={kiri} onTekan={() => { contoh?.majukanBalik(bisnis.id, c.id); onUbah(); }} /></Kotak>}
    {c.status === 'diminta' && <TombolYakin teks="Batalin pencairan" yakin="Yakin? Tekan lagi buat batalin" onYakin={batal} />}
  </>;
}
