import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MessageCircleIcon } from 'lucide-react-native';
import { tautanWa } from '@bantu/data/nota';
import { BALIKIN_LEWAT, barisPesananToko, CEK_TOKO, JAWAB_TOKO, KET_BLOKIR, KURIR_TOKO, pesanWaCek, PROSES_TOKO, STATUS_PESANAN_TOKO as STATUS, tandaPembeli, terimaPesananToko, tinggalIngatkan } from '@bantu/data/toko';
import type { PesananToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja, kapan } from '@/lib/format';
import { antrean, layanan } from '@/lib/layanan';
import { B, Judul, Kotak, Petak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana, Rinci } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Formulir, Isian } from '@/ui/isian';
import { ingatkan, kabari } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Pilihan } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { IsianUang } from '../alat';
import { Ambil, useAmbil, useRuang } from '../ruang';
import { useLanjut } from './lanjut';

const uang = (n: string) => rupiah(Number(n));
export function DaftarPesanan({ toko, onUbah }: { toko: TokoKu; onUbah: () => void }) {
  const { cabang, boleh } = useRuang();
  const { isi: lebar } = useLayar();
  const dari = useAmbil(`pesanan-toko|${cabang}|${toko.waiting_orders}|${toko.checking_orders}`, () => layanan.pesananToko(cabang));
  const { isi, lagi, sibuk } = useLanjut(dari.data, (lanjut) => layanan.pesananToko(cabang, lanjut));
  const [buka, aturBuka] = useState<{ p: PesananToko; jawab?: 'terima' | 'tolak'; /** Baru aja diterima, tinggal ditunjukin lanjutannya di mana. */ diterima?: boolean } | null>(null);
  /* Jawabannya harus langsung sampai ke pembeli, jadi nggak pernah diantrekan. */
  const { putus } = antrean.usePakai();
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); onUbah(); kabari(pesan); };
  const jawab = boleh('toko_online');
  return <>
    <Ambil dari={dari}>{() => {
      const nunggu = isi.filter((p) => p.status === 'pending'), cek = isi.filter((p) => p.need), lama = isi.filter((p) => p.status !== 'pending' && !p.need);
      if (!isi.length) return <Keadaan gambar="pak" judul="Belum ada pesanan">{!toko.addon ? 'Pesanan yang pernah masuk bakal ada di sini.' : toko.live ? 'Bagikan alamat tokomu. Begitu ada yang pesan, langsung muncul di sini.' : 'Terbitkan dulu tokomu, nanti pesanannya masuk ke sini.'}</Keadaan>;
      return <>
        {nunggu.length > 0 && <Petak kolom={lebar >= 820 && nunggu.length > 1 ? 2 : 1}>{nunggu.map((p) => (
          <Kotak key={p.id} alas="krem" r={28} p={20} gap={12}>
            <Kotak baris antara gap={10} style={{ alignItems: 'flex-start' }}><Kotak isi><Judul s={20}>{p.name ?? p.number}</Judul><T s={16}>{p.number}, {kapan(p.at)}</T></Kotak><B s={20} angka>{uang(p.total)}</B></Kotak>
            <Tanda p={p} />
            {p.lines.map((l, n) => <View key={n}><T><T b>{l.quantity}</T> {l.name}{l.unit ? `, ${l.unit}` : ''}</T>{!!l.note && <T s={16}>{l.note}</T>}</View>)}
            <View><T>{terimaPesananToko(p)}</T>{!!p.address && <T s={16}>{p.address}</T>}{!!p.note && <B>{p.note}</B>}</View>
            {p.shipping === undefined && <B s={16}>Ongkirnya belum pasti. Kamu isi waktu nerima.</B>}
            {p.current_total !== undefined && p.current_total !== p.total && p.shipping !== undefined && <B>Harga barangmu udah berubah jadi {uang(p.current_total)}. Pembelinya tetap bayar {uang(p.total)}.</B>}
            {p.payment?.status === 'paid' && <Lencana nada="aman" teks="Udah dibayar" />}
            {jawab && putus && <B s={16}>Lagi tanpa internet. Bisa dijawab begitu nyambung lagi.</B>}
            {jawab && <Kotak baris gap={8}><Tombol penuh mati={putus} teks="Terima" onTekan={() => aturBuka({ p, jawab: 'terima' })} /><Tombol penuh mati={putus} gaya="putih" teks="Tolak" onTekan={() => aturBuka({ p, jawab: 'tolak' })} /></Kotak>}
          </Kotak>
        ))}</Petak>}
        {cek.length > 0 && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 6 }}>Perlu dicek</Judul><Daftar>{cek.map((p, n) => <Baris key={p.id} n={n} judul={p.name ?? p.number} ket={`${barisPesananToko(p)}. ${kapan(p.at)}`} kanan={<><B angka>{uang(p.total)}</B><Lencana nada="penting" teks={CEK_TOKO[p.need!][0]} /></>} onTekan={() => aturBuka({ p })} />)}</Daftar></View>}
        {lama.length > 0 && <View style={{ gap: 10 }}><Judul s={20} style={{ paddingHorizontal: 6 }}>Yang udah dijawab</Judul><Daftar>{lama.map((p, n) => <Baris key={p.id} n={n} judul={p.name ?? p.number} ket={`${barisPesananToko(p)}. ${kapan(p.at)}`} kanan={<><B angka>{uang(p.total)}</B><Lencana nada={p.status === 'accepted' && p.stage ? 'tunggu' : STATUS[p.status][0]} teks={(p.status === 'accepted' && p.stage) || STATUS[p.status][1]} /></>} onTekan={() => aturBuka({ p })} />)}</Daftar></View>}
        {lagi && <Tombol gaya="putih" luar={{ alignSelf: 'center' }} mati={sibuk} teks={sibuk ? 'Sebentar' : 'Lihat lagi'} onTekan={() => void lagi()} />}
      </>;
    }}</Ambil>
    <Panel buka={!!buka} onBuka={(y) => { if (!y) aturBuka(null); }} judul={buka?.diterima ? 'Pesanannya udah diterima' : buka?.jawab === 'terima' ? 'Terima pesanannya?' : buka?.jawab === 'tolak' ? 'Tolak pesanannya?' : buka?.p.name ?? buka?.p.number ?? ''} ket={buka ? `${buka.p.number}, ${kapan(buka.p.at)}` : undefined}>
      {buka && (buka.diterima ? <Lanjutannya p={buka.p} onTutup={() => aturBuka(null)} /> : buka.jawab === 'terima' ? <Terima p={buka.p} onBeres={() => { aturBuka({ ...buka, diterima: true }); dari.ulang(); onUbah(); }} />
        : buka.jawab === 'tolak' ? <Formulir tombol="Tolak pesanannya" kirim={(d) => layanan.tolakPesananToko(cabang, buka.p.id, d('reason'))} onBeres={() => beres('Pesanannya ditolak')}>{(salah) => <Isian label="Alasannya" name="reason" maks={160} contoh="Misalnya: barangnya baru habis" bantu={JAWAB_TOKO} salah={salah.reason} />}</Formulir>
          : <Rincian p={buka.p} {...{ toko, jawab }} onBeres={beres} />)}
    </Panel>
  </>;
}
function Terima({ p, onBeres }: { p: PesananToko; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [ongkir, atur] = useState('');
  const pasti = p.shipping !== undefined, total = pasti ? Number(p.total) : Number(p.goods) + Number(p.extra) + Number(ongkir || 0);
  return (
    <Formulir tombol="Terima" kirim={() => layanan.terimaPesananToko(cabang, p.id, { total: String(total), ...(!pasti && ongkir && { shipping: ongkir }) })} onBeres={onBeres}>{(salah) => <>
      <T>{barisPesananToko(p)}. {terimaPesananToko(p)}.</T>
      {!pasti && <IsianUang label="Ongkirnya" name="shipping" nilai={ongkir} onUbah={(t) => atur(t.slice(0, 8))} bantu="Kalau gratis, isi 0." salah={salah.shipping} />}
      <View><Rinci isi={[['Harga barang', uang(p.goods)], ...(Number(p.extra) ? [[p.extra_name || 'Biaya lain', uang(p.extra)] as const] : []), ...(p.receive === 'pickup' ? [] : [['Ongkir', uang(pasti ? p.shipping! : ongkir || '0')] as const])]} /><Kotak baris antara gap={12}><B>Total</B><T x s={26}>{rupiah(total)}</T></Kotak></View>
      {!p.paid && <T s={16} w="sekunder">{Number(p.deposit) ? `Belum dibayar. Minta uang mukanya dulu ${uang(p.deposit!)}, terus catat begitu masuk.` : 'Belum dibayar. Kabari pembelinya cara bayarnya, terus catat uangnya sesudah diterima.'}</T>}
    </>}</Formulir>
  );
}
/** Menu kerja tempat pesanan toko diproses. Namanya ikut kategori usahanya. Kosong kalau orangnya nggak punya izin ke sana. */
const useMenuProses = () => { const { menu, sisanya } = useRuang(); return [...menu, ...sisanya].find((m) => m.modul === PROSES_TOKO); };
function Lanjutannya({ p, onTutup }: { p: PesananToko; onTutup: () => void }) {
  const m = useMenuProses(), router = useRouter();
  return <>
    <T>{m ? <>Sekarang siapin barangnya. Pesanannya nunggu kamu di menu <T b>{m.label}</T>. Tiap tahapnya kamu majuin di sana, pembelinya langsung lihat.</> : 'Yang ngurus pesanan bakal nyiapin barangnya. Pembelinya udah lihat pesanannya diterima.'}</T>
    {!p.paid && !!m && <T s={16} w="sekunder">Uangnya juga dicatat di sana begitu pembelinya bayar.</T>}
    <View style={{ gap: 8 }}>{!!m && <Tombol u="besar" teks={`Buka ${m.label}`} onTekan={() => { onTutup(); router.replace(`/${m.kunci}` as never); }} />}<Tombol u="besar" gaya={m ? 'kedua' : 'utama'} teks={m ? 'Nanti aja' : 'Oke'} onTekan={onTutup} /></View>
  </>;
}
function Rincian({ p, toko, jawab, onBeres }: { p: PesananToko; toko: TokoKu; jawab: boolean; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const kirim = p.receive === 'parcel' && p.status === 'accepted' && jawab, proses = useMenuProses(), router = useRouter();
  return <>
    {!!p.need && <PerluDicek p={p} jawab={jawab} onBeres={onBeres} />}
    <Kotak baris lipat gap={8}>{!(p.status === 'accepted' && p.stage) && <Lencana nada={STATUS[p.status][0]} teks={STATUS[p.status][1]} />}{!!p.stage && <Lencana nada="tunggu" teks={p.stage} />}{p.status === 'accepted' && <Lencana nada={p.paid ? 'aman' : 'biasa'} teks={p.paid ? 'Lunas' : 'Belum lunas'} />}</Kotak>
    <Tanda p={p} />
    {!!p.reason && <Kotak alas="abu" r={22} px={18} py={13}><T>{p.reason}</T>{!!p.decider && <T s={16} w="sekunder">{p.decider}</T>}</Kotak>}
    <Rinci isi={[...p.lines.map((l) => [`${l.quantity} ${l.name}`, uang(l.total), [l.unit, l.note].filter(Boolean).join('. ')] as const), ...(Number(p.extra) ? [[p.extra_name || 'Biaya lain', uang(p.extra)] as const] : []), ...(p.receive === 'pickup' ? [] : [['Ongkir', p.shipping === undefined ? 'Belum diisi' : uang(p.shipping)] as const]), ['Total', uang(p.total)], ...(Number(p.deposit) ? [['Uang muka', uang(p.deposit!)] as const] : []), ...(Number(p.received) && !p.paid ? [['Udah masuk', uang(p.received)] as const] : [])]} />
    <Kotak alas="abu" r={22} px={18} py={13} gap={2}><B>{terimaPesananToko(p)}</B>{!!p.address && <T>{p.address}</T>}{!!p.note && <T>{p.note}</T>}{!!p.order_number && <T s={16} w="sekunder">Nomor di menu {proses?.label ?? 'Pesanan'}: {p.order_number}</T>}</Kotak>
    {!!proses && p.status === 'accepted' && <Tombol teks={`Proses di ${proses.label}`} onTekan={() => router.replace(`/${proses.kunci}` as never)} />}
    {!!p.phone && jawab && <Tombol gaya="kedua" Ikon={MessageCircleIcon} teks={tinggalIngatkan(p.need) ? 'Ingatkan lewat WA' : 'Chat lewat WA'} onTekan={() => void Linking.openURL(tautanWa(p.phone!, pesanWaCek(p, toko.draft.title))).catch(() => ingatkan('WA belum bisa dibuka dari HP ini.'))} />}
    {p.shipment && <Kotak alas="biru" r={22} px={18} py={13}><B>{KURIR_TOKO[p.shipment.status]}</B><T>{p.shipment.service}{p.shipment.cost ? `, ${uang(p.shipment.cost)}` : ''}</T></Kotak>}
    {kirim && toko.courier_ready && toko.courier_connected && !p.tracking && (!p.shipment || p.shipment.status === 'failed') && <Formulir tombol="Panggil kurir" kirim={(d) => layanan.kurirToko(cabang, p.id, Number(angkaSaja(d('weight_grams'))))} onBeres={() => onBeres('Kurirnya lagi dipanggil')}>{(salah) => <Isian label="Berat paketnya" name="weight_grams" jenis="angka" bantu="Dalam gram, sama bungkusnya." salah={salah.weight_grams} />}</Formulir>}
    {kirim && !p.shipment && <Formulir tombol="Simpan resinya" kirim={(d) => layanan.resiToko(cabang, p.id, { shipped_with: d('shipped_with'), tracking: d('tracking') })} onBeres={() => onBeres('Resinya disimpan, pembelinya udah bisa lihat')}>{(salah) => <><Isian label="Dikirim pakai apa?" name="shipped_with" maks={40} awal={p.shipped_with} contoh="JNE, J&T, SiCepat" salah={salah.shipped_with} /><Isian label="Nomor resi" opsional name="tracking" maks={60} awal={p.tracking} salah={salah.tracking} /></>}</Formulir>}
    {jawab && p.blocked !== undefined && <Blokir p={p} onBeres={onBeres} />}
  </>;
}
const Tanda = ({ p }: { p: PesananToko }) => { const isi = tandaPembeli(p); return isi.length ? <Kotak baris lipat gap={8}>{isi.map((x) => <Lencana key={x} nada="biasa" teks={x} />)}</Kotak> : null; };
/** Yang nunggu keputusan orang, langsung dengan tombolnya. */
function PerluDicek({ p, jawab, onBeres }: { p: PesananToko; jawab: boolean; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const { putus } = antrean.usePakai();
  const [sibuk, aturSibuk] = useState(false);
  const [lewat, aturLewat] = useState<(typeof BALIKIN_LEWAT)[number]['nilai']>('transfer');
  const uangnya = Number(p.received), cerita = p.need === 'cancel' ? p.cancel_reason : p.trouble, mati = sibuk || putus;
  const kirim = async (answer: 'cancel' | 'keep' | 'settled', pesan: string) => {
    aturSibuk(true);
    const h = await layanan.jawabPembeliToko(cabang, p.id, { answer, ...(answer === 'cancel' && uangnya > 0 && { refund_method: lewat }) });
    aturSibuk(false);
    if (h.ok) onBeres(pesan); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  };
  return (
    <Kotak alas="peach" r={24} p={18} gap={12}>
      <View style={{ gap: 4 }}><Judul s={20}>{CEK_TOKO[p.need!][0]}</Judul><T>{CEK_TOKO[p.need!][1]}</T>{!!cerita && <B>“{cerita}”</B>}</View>
      {jawab && putus && p.need !== 'arrived' && <B s={16}>Lagi tanpa internet. Bisa dijawab begitu nyambung lagi.</B>}
      {jawab && p.need === 'cancel' && <>
        {uangnya > 0 && <Pilihan alas="putih" label={`Uangnya udah masuk ${rupiah(uangnya)}. Dibalikin lewat apa?`} opsi={BALIKIN_LEWAT} nilai={lewat} onUbah={aturLewat} />}
        <View style={{ gap: 8 }}><Tombol mati={mati} teks="Batalin pesanannya" onTekan={() => void kirim('cancel', 'Pesanannya dibatalin, stoknya udah balik')} /><Tombol gaya="putih" mati={mati} teks="Tetap lanjut" onTekan={() => void kirim('keep', 'Pesanannya tetap jalan')} /></View>
      </>}
      {jawab && p.need === 'trouble' && <Tombol mati={mati} teks="Masalahnya udah beres" onTekan={() => void kirim('settled', 'Ditandai beres')} />}
    </Kotak>
  );
}
function Blokir({ p, onBeres }: { p: PesananToko; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [yakin, aturYakin] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  return <View style={{ gap: 8 }}>
    {yakin && <Kotak alas="abu" r={22} px={18} py={13}><T s={16}>{KET_BLOKIR}</T></Kotak>}
    <Tombol gaya="polos" mati={sibuk} teks={p.blocked ? 'Buka blokir nomor ini' : yakin ? 'Iya, blokir nomornya' : 'Blokir nomor ini'} onTekan={async () => {
      if (!p.blocked && !yakin) { aturYakin(true); return; }
      aturSibuk(true);
      const h = await layanan.blokirPembeliToko(cabang, p.id, !p.blocked);
      aturSibuk(false);
      if (h.ok) onBeres(p.blocked ? 'Nomornya bisa pesan lagi' : 'Nomornya diblokir'); else ingatkan(h.galat.pesan);
    }} />
  </View>;
}
