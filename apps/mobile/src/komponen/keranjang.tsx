import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ChevronRightIcon, MinusIcon, PlusIcon, SlidersHorizontalIcon, TagIcon, Trash2Icon } from 'lucide-react-native';
import { barisTambahan } from '@bantu/data/biaya-nota';
import { nilaiAwal, tambahanBaris } from '@bantu/data/harga';
import { angkaBiasa, dariRibu, kaliModal, kaliRupiah, keRibu } from '@bantu/data/hitung';
import { cariKhas, khas, PESANAN_APP } from '@bantu/data/khas';
import type { BarisNota, Pelanggan, Tahanan } from '@bantu/data/tipe';
import { angkaSaja, desimal, kapan } from '@/lib/format';
import { jumlahSah, rapikanPotongan, satuanBaris, tambahSatu, type AturanNota, type BarisKeranjang, type HitunganKeranjang } from '@/lib/keranjang';
import { B, Kotak, T, Tekan, Tombol, TombolIkon } from '@/ui/dasar';
import { Baris, Daftar, Lencana } from '@/ui/daftar';
import { Gambar } from '@/ui/gambar';
import { rupiah, Samping } from '@/ui/gerak';
import { Isian, IsianPilih, Ketikan } from '@/ui/isian';
import { Panel } from '@/ui/panel';
import { Keping } from '@/ui/pilihan';
import { W } from '@/ui/warna';
import { TombolYakin } from './alat';
import { DaftarTambahan } from './biaya';
import { PanelJumlah } from './papan-angka';
import { IsianPotongan, Untung } from './potongan';
import { useRuang } from './ruang';

const JENIS: Record<string, string> = { grosir: 'Harga grosir', kelompok: 'Harga langganan', aplikasi: 'Harga aplikasi', promo: 'Harga promo', ramai: 'Harga jam ramai' };
const caraHarga = (n: BarisNota) => (n.jenis_harga === 'gratis' ? `Bayar ${angkaBiasa(n.ditagih!)}, sisanya gratis` : `${JENIS[n.jenis_harga!]} ${rupiah(Number(n.harga))}`);
type Ubah = (i: number, b: Partial<BarisKeranjang> | null) => void;

export const KeranjangKosong = () => <Kotak tengah gap={10} py={28}><Gambar nama="dus" u={96} style={{ opacity: 0.85 }} /><T rata="center" w="sekunder" style={{ maxWidth: 220 }}>Masih kosong. Tekan barang yang mau dibeli, ya.</T></Kotak>;

/** Isi keranjang tanpa kakinya. Jumlah diketik lewat papan angka sendiri, jadi papan ketik HP tidak menutupi layar. */
export function IsiKeranjang({ isi, hitung, aturan, onAturan, onUbah, pelanggan, petugas, pesanan }: { isi: BarisKeranjang[]; hitung: HitunganKeranjang; aturan: AturanNota; /** Kosong untuk tambahan pesanan: diskonnya diatur di tagihannya. */ onAturan?: (a: AturanNota) => void; /** Pesanan makan: tiap menu bisa dikasih pesan buat dapur. */ pesanan?: boolean; onUbah: Ubah; pelanggan: Pelanggan[]; petugas: string[] }) {
  const { bisnis } = useRuang();
  const [atur, aturAtur] = useState<number | null>(null);
  const [ketik, aturKetik] = useState<number | null>(null);
  const [nota, aturNota] = useState(false);
  const { baris } = hitung;
  const minta = khas(bisnis.subkategori).catatan;
  const app = cariKhas(bisnis.subkategori, PESANAN_APP);
  const kelompok = pelanggan.find((p) => p.id === aturan.pelanggan)?.kelompok;
  const tanda = [rapikanPotongan(aturan.diskon) && 'diskon nota', aturan.pelanggan && pelanggan.find((p) => p.id === aturan.pelanggan)?.nama, aturan.asal && bisnis.kelompok_harga?.find((k) => k.id === aturan.asal)?.nama, aturan.sales && `sales ${aturan.sales}`, Number(aturan.ongkir) > 0 && 'ongkir'].filter(Boolean).join(', ');
  const diketik = ketik === null ? undefined : isi[ketik];
  return (
    <View style={{ gap: 4 }}>
      {isi.map((b, i) => {
        const n = baris[i]!;
        const beda = Number(n.total) - nilaiAwal(n);
        const ket = [n.jenis_harga && !b.harga && caraHarga(n), b.senilai && `Beli seharga ${rupiah(Number(b.senilai))}`, n.ditagih && n.jenis_harga !== 'gratis' && `Ditagih minimal ${angkaBiasa(n.ditagih)} ${n.satuan}`, beda < 0 && `Hemat ${rupiah(-beda)}`, tambahanBaris(n) > 0 && `Tambahan harga ${rupiah(tambahanBaris(n))}`].filter(Boolean).join(', ');
        const satu = b.jumlah === '1' || !!b.senilai || keRibu(desimal(jumlahSah(b.jumlah) ? b.jumlah : '0')) <= 1000;
        return (
          <Samping key={b.barang.id + b.satuan} style={{ gap: 8, paddingVertical: 11, borderBottomWidth: 2, borderColor: W.abu }}>
            <Tekan skala={0.98} label={`Atur harga ${b.barang.nama}`} onTekan={() => aturAtur(i)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Kotak isi><Kotak baris gap={7}><B style={{ flexShrink: 1 }}>{b.barang.nama}</B><SlidersHorizontalIcon size={16} color={W.sekunder} /></Kotak>{!!ket && <T s={15} w="sekunder">{ket}</T>}</Kotak><B angka>{rupiah(Number(n.total))}</B></Tekan>
            <Kotak baris gap={8}>
              <TombolIkon u={46} Ikon={satu ? Trash2Icon : MinusIcon} label={satu ? `Hapus ${b.barang.nama}` : `Kurangi ${b.barang.nama}`} onTekan={() => onUbah(i, satu ? null : { jumlah: tambahSatu(b.jumlah, -1) })} />
              <Tekan skala={0.97} label={`Jumlah ${b.barang.nama}, ${angkaBiasa(n.jumlah)} ${n.satuan}. Tekan buat ganti`} onTekan={() => aturKetik(i)} luar={{ flex: 1, minWidth: 0 }} style={{ minHeight: 46, borderRadius: 16, backgroundColor: W.abu, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 }}><T x s={18} angka>{angkaBiasa(n.jumlah)}</T><T s={16} numberOfLines={1} style={{ flexShrink: 1 }}>{satuanBaris(b).nama}</T><ChevronRightIcon size={16} color={W.sekunder} /></Tekan>
              <TombolIkon u={46} Ikon={PlusIcon} label={`Tambah ${b.barang.nama}`} onTekan={() => onUbah(i, { jumlah: tambahSatu(b.senilai ? n.jumlah.replace('.', ',') : b.jumlah, 1), senilai: undefined })} />
            </Kotak>
            {pesanan && <><Ketikan label={`Pesan buat dapur, ${b.barang.nama}`} jenis="teks" rata="left" alas="abu" maks={80} contoh="Ada pesan khusus?" nilai={b.catatan ?? ''} onUbah={(t) => onUbah(i, { catatan: t })} style={{ paddingHorizontal: 15 }} />
              {minta.length > 0 && <Keping label="Pesan yang sering" alas="abu" nyala="hijau" banyak={(b.catatan ?? '').split(', ')} opsi={minta.map((m) => ({ nilai: m, teks: m }))} nilai="" onUbah={(m) => { const l = (b.catatan ?? '').split(', ').filter(Boolean); onUbah(i, { catatan: (l.includes(m) ? l.filter((x) => x !== m) : [...l, m]).join(', ').slice(0, 80) }); }} />}</>}
          </Samping>
        );
      })}
      {app && pesanan && onAturan && <Isian style={{ marginTop: 10 }} label={app.label} opsional maks={40} contoh={app.contoh} nilai={aturan.app ?? ''} onUbah={(t) => onAturan({ ...aturan, app: t })} />}
      {onAturan && <Tekan skala={0.98} onTekan={() => aturNota(true)} luar={{ marginTop: 8 }} style={{ minHeight: 48, borderRadius: 16, backgroundColor: W.abu, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15 }}><TagIcon size={18} color={W.teks} /><B s={16} style={{ flex: 1 }} numberOfLines={1}>{tanda ? tanda[0]!.toUpperCase() + tanda.slice(1) : 'Diskon dan pembeli'}</B><ChevronRightIcon size={18} color={W.sekunder} /></Tekan>}
      <Panel buka={atur !== null && !!isi[atur]} onBuka={() => aturAtur(null)} judul={atur === null ? '' : isi[atur]?.barang.nama ?? ''} ket="Diskon, harga tawar, atau timbang pakai wadah.">
        {atur !== null && isi[atur] && <AturBarang key={atur} b={isi[atur]!} n={baris[atur]!} onUbah={(x) => onUbah(atur, x)} onTutup={() => aturAtur(null)} />}
      </Panel>
      <PanelJumlah barang={diketik?.barang ?? null} awal={diketik} aturan={aturan} kelompok={kelompok} dipakai={isi.filter((x) => x !== diketik && x.barang.id === diketik?.barang.id).map((x) => x.satuan)} onBuka={() => aturKetik(null)} onSimpan={(h) => { onUbah(ketik!, h.satuan === diketik?.satuan ? h : { ...h, harga: undefined, alasan: undefined, diskon: null }); aturKetik(null); }} />
      <Panel buka={nota} onBuka={aturNota} judul="Diskon dan pembeli"><AturNota isi={baris} aturan={aturan} onUbah={onAturan ?? (() => {})} pelanggan={pesanan ? [] : pelanggan} petugas={pesanan ? [] : petugas} onTutup={() => aturNota(false)} /></Panel>
    </View>
  );
}
/** Total dan tombol bayar, selalu kelihatan di bawah keranjang. */
export function KakiKeranjang({ isi, hitung, sibuk, ringkas, onBayar, onSimpan, teksSimpan, kirim }: { teksSimpan?: string; isi: BarisKeranjang[]; hitung: HitunganKeranjang; sibuk: boolean; /** Untuk layar yang pendek. */ ringkas?: boolean; onBayar?: () => void; onSimpan?: () => void; /** Kirim ke dapur. `utama` berarti ini yang paling sering dipakai, bayarnya belakangan. */ kirim?: { teks: string; utama: boolean; onTekan: () => void } }) {
  const { baris, awal, total, tambahan, tagihan, salah } = hitung;
  const lihatModal = isi.some((b) => b.barang.modal !== undefined);
  const untung = baris.some((b) => !b.modal) ? null : baris.reduce((a, b) => a + Number(b.total) - kaliModal(b.modal!, b.jumlah), 0);
  const kirimUtama = kirim?.utama && <Tombol u={ringkas ? 'sedang' : 'besar'} teks={sibuk ? 'Lagi dikirim' : ringkas ? kirim.teks.split(' ')[0]! : kirim.teks} label={kirim.teks} mati={!!salah || sibuk} onTekan={kirim.onTekan} style={{ paddingHorizontal: 10 }} luar={ringkas ? { flex: 1, minWidth: 0 } : undefined} />;
  return (
    <View style={{ gap: 10 }}>
      {!ringkas && <DaftarTambahan isi={tambahan.length ? [['Barangnya', total], ...barisTambahan(tambahan)] : []} />}
      <Kotak baris antara gap={10}><View><T s={ringkas ? 16 : 18}>Total</T>{!tambahan.length && total < awal && <T s={16} w="sekunder" angka style={{ textDecorationLine: 'line-through' }}>{rupiah(awal)}</T>}</View><T x s={ringkas ? 24 : 32} angka accessibilityLiveRegion="polite">{rupiah(tagihan)}</T></Kotak>
      {lihatModal && !ringkas && <Kotak baris antara alas="mint" r={14} px={14} py={8}><T s={16}>Untung kotor</T><B s={16} angka w={untung !== null && untung < 0 ? 'bahaya' : 'teks'}>{untung === null ? 'Modal belum lengkap' : rupiah(untung)}</B></Kotak>}
      {salah && <T s={16} b w="bahaya" rata="center" accessibilityRole="alert">{salah}</T>}
      {/* Yang paling sering dipakai dapat satu baris sendiri, jadi tulisannya nggak kepecah. Di layar pendek semuanya sebaris dengan nama pendek. */}
      {!ringkas && kirimUtama}
      <Kotak baris gap={8}>{onSimpan && <Tombol gaya="kedua" u={ringkas ? 'sedang' : 'besar'} teks={teksSimpan ?? (ringkas ? 'Simpan' : 'Simpan dulu')} mati={!!salah || sibuk} onTekan={onSimpan} style={{ paddingHorizontal: 10 }} penuh />}{onBayar && <Tombol gaya={kirim?.utama ? 'kedua' : 'utama'} u={ringkas ? 'sedang' : 'besar'} teks={sibuk ? 'Lagi dicek' : 'Bayar'} mati={!!salah || sibuk} onTekan={onBayar} style={{ paddingHorizontal: 10 }} penuh />}{ringkas && kirimUtama}</Kotak>
      {kirim && !kirim.utama && <Tombol gaya="polos" u="kecil" teks={kirim.teks} mati={!!salah || sibuk} onTekan={kirim.onTekan} />}
    </View>
  );
}
export const GulungKeranjang = ({ children }: { children: React.ReactNode }) => <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 10 }}>{children}</ScrollView>;

/** Buah dan sayur ditimbang bareng wadahnya, yang ditagih cuma isinya. */
function Wadah({ jumlah, onUbah }: { jumlah: string; onUbah: (jumlah: string) => void }) {
  const [kotor, aturKotor] = useState('');
  const [wadah, aturWadah] = useState('');
  const hitung = (k: string, w: string) => { aturKotor(k); aturWadah(w); if (jumlahSah(k) && keRibu(desimal(k)) > Number(w || 0)) onUbah(dariRibu(keRibu(desimal(k)) - Number(w || 0)).replace('.', ',')); };
  const lebih = jumlahSah(kotor) && keRibu(desimal(kotor)) <= Number(wadah || 0);
  return (
    <View style={{ gap: 10 }}>
      <B>Ditimbang pakai wadah? <T w="sekunder">(boleh kosong)</T></B>
      <Kotak baris gap={10} style={{ alignItems: 'flex-start' }}><Isian style={{ flex: 1, minWidth: 0 }} label="Hasil timbang (kg)" jenis="desimal" contoh="0,85" maks={7} nilai={kotor} onUbah={(t) => hitung(t, wadah)} /><Isian style={{ flex: 1, minWidth: 0 }} label="Wadah (gram)" jenis="angka" contoh="50" nilai={wadah} onUbah={(t) => hitung(kotor, angkaSaja(t).slice(0, 5))} salah={lebih ? 'Wadahnya lebih berat dari isinya.' : undefined} /></Kotak>
      {!!kotor && !lebih && <T>Yang ditagih {angkaBiasa(jumlah)} kg.</T>}
    </View>
  );
}
export function AturBarang({ b, n, onUbah, onTutup }: { b: BarisKeranjang; n: BarisNota; onUbah: (x: Partial<BarisKeranjang>) => void; onTutup: () => void }) {
  const { khusus, aktif } = useRuang();
  const s = satuanBaris(b);
  const toko = n.harga_awal ?? n.harga;
  const kotor = n.senilai ? Number(n.senilai) : kaliRupiah(n.harga, n.ditagih ?? n.jumlah);
  const satuan = n.jumlah === '0' ? 0 : Math.round(Number(n.total) * 1000 / keRibu(n.jumlah));
  return (
    <>
      <Kotak alas="abu" r={22} px={18} py={14}><T>Harga toko</T><T x s={24} angka>{rupiah(Number(toko))} <T s={16} w="sekunder">per {s.nama}</T></T></Kotak>
      {aktif('timbang') && s.nama === 'kg' && <Wadah jumlah={n.jumlah} onUbah={(jumlah) => onUbah({ jumlah, senilai: undefined })} />}
      <IsianPotongan label="Diskon barang ini" dari={kotor} nilai={b.diskon ?? null} onUbah={(d) => onUbah({ diskon: d })} />
      {khusus('harga') && <Isian label="Ganti harga" opsional jenis="angka" contoh={rupiah(Number(toko))} nilai={b.harga ? rupiah(Number(b.harga)) : ''} onUbah={(t) => onUbah({ harga: angkaSaja(t).slice(0, 11) || undefined })} bantu={n.harga_awal ? (Number(n.harga) < Number(n.harga_awal) ? `Dicatat sebagai diskon ${rupiah(Number(n.harga_awal) - Number(n.harga))} per ${s.nama}.` : `Dicatat sebagai tambahan harga ${rupiah(Number(n.harga) - Number(n.harga_awal))} per ${s.nama}.`) : `Harga hasil tawar per ${s.nama}.`} />}
      {n.harga_awal && <Isian label="Kenapa harganya beda?" maks={160} contoh="Misalnya: langganan lama" nilai={b.alasan ?? ''} onUbah={(t) => onUbah({ alasan: t })} salah={b.alasan?.trim() ? undefined : 'Wajib diisi, biar gampang dicek.'} />}
      {b.barang.modal !== undefined && n.jumlah !== '0' && <Untung harga={satuan} modal={n.modal ? Number(n.modal) : null} label={`Untung per ${s.nama}`} />}
      <Tombol u="besar" teks={`Pakai, jadi ${rupiah(Number(n.total))}`} onTekan={onTutup} />
    </>
  );
}
function AturNota({ isi, aturan, onUbah, pelanggan, petugas, onTutup }: { isi: BarisNota[]; aturan: AturanNota; onUbah: (a: AturanNota) => void; pelanggan: Pelanggan[]; petugas: string[]; onTutup: () => void }) {
  const { bisnis } = useRuang();
  const asal = bisnis.kelompok_harga?.filter((k) => k.asal) ?? [];
  const sebelum = isi.reduce((a, b) => a + Number(b.total) + Number(b.potong_nota ?? 0), 0);
  return (
    <>
      <IsianPotongan label="Diskon semuanya" dari={sebelum} nilai={aturan.diskon} onUbah={(diskon) => onUbah({ ...aturan, diskon })} />
      {pelanggan.length > 0 && <IsianPilih label="Siapa yang beli?" opsional nilai={aturan.pelanggan} onUbah={(n) => onUbah({ ...aturan, pelanggan: n })} opsi={[{ nilai: '', teks: 'Pembeli umum' }, ...pelanggan.map((p) => ({ nilai: p.id, teks: p.nama, ket: bisnis.kelompok_harga?.find((k) => k.id === p.kelompok)?.nama }))]} />}
      {asal.length > 0 && <IsianPilih label="Pesannya dari mana?" nilai={aturan.asal} onUbah={(n) => onUbah({ ...aturan, asal: n })} bantu="Harga aplikasi selalu dipakai, bukan yang termurah." opsi={[{ nilai: '', teks: 'Langsung di sini' }, ...asal.map((k) => ({ nilai: k.id, teks: k.nama }))]} />}
      {petugas.length > 0 && <IsianPilih label="Dibawa sales siapa?" opsional nilai={aturan.sales} onUbah={(n) => onUbah({ ...aturan, sales: n })} bantu="Selisih di atas harga toko dihitung buat sales ini, sesuai aturan di Pengaturan." opsi={[{ nilai: '', teks: 'Bukan dari sales' }, ...petugas.map((n) => ({ nilai: n, teks: n }))]} />}
      <Tombol u="besar" teks="Pakai" onTekan={onTutup} />
    </>
  );
}

const NADA = { menunggu: ['biasa', 'Nunggu disetujui'], disetujui: ['aman', 'Disetujui'], ditolak: ['penting', 'Ditolak'] } as const;
/** Keranjang yang disimpan dulu, termasuk yang menunggu persetujuan. */
export function DaftarTahanan({ isi, onBuka, onHapus }: { isi: Tahanan[]; onBuka: (t: Tahanan) => void; onHapus: (t: Tahanan) => Promise<void> }) {
  if (!isi.length) return <T s={18}>Belum ada yang disimpan.</T>;
  return <Daftar style={{ padding: 0 }}>{isi.map((t, n) => (
    <Baris key={t.id} n={n} judul={t.nama} ket={`${t.ringkas}\n${kapan(t.waktu)}, ${t.oleh}${t.izin?.catatan ? `. ${t.izin.penyetuju}: ${t.izin.catatan}` : ''}`} kanan={<><B angka>{rupiah(Number(t.total))}</B>{t.izin && <Lencana nada={NADA[t.izin.status][0]} teks={NADA[t.izin.status][1]} />}</>}
      bawah={<Kotak baris lipat gap={8}><Tombol u="kecil" teks={t.izin?.status === 'disetujui' ? 'Buka dan bayar' : 'Buka lagi'} onTekan={() => onBuka(t)} /><TombolYakin u="kecil" teks="Hapus" yakin="Yakin? Tekan lagi" onYakin={() => onHapus(t)} /></Kotak>} />
  ))}</Daftar>;
}
