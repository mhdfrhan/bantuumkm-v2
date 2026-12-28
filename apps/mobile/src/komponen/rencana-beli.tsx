import { useState } from 'react';
import { View } from 'react-native';
import { angkaBiasa, kaliModal } from '@bantu/data/hitung';
import { PEMILIK } from '@bantu/data/peran';
import type { Barang, PengajuanBeli, RencanaBeli, SaranBeli } from '@bantu/data/tipe';
import { angkaSaja, desimal, kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Galat, Kotak, T, Tombol } from '@/ui/dasar';
import { Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { Diam, Formulir, Isian, IsianPilih, IsianTanggal, Ketikan } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { Ambil, useAmbil, useRuang } from './ruang';

type Buka = { jenis: 'atur'; barang: string } | { jenis: 'setuju' | 'tolak'; p: PengajuanBeli } | null;
const keKolom = (n: string) => n.replace('.', ',');
const isiAjuan = (p: PengajuanBeli) => p.baris.map((b) => `${b.nama} ${angkaBiasa(b.jumlah)} ${b.satuan}`).join(', ');

/** Cuma saran. Belanjanya baru ada sesudah disetujui orang yang boleh belanja. */
export function RencanaBeliCabang({ barang, onStok }: { barang: Barang[]; onStok: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`rencana|${cabang}`, () => layanan.rencanaBeli(cabang));
  const [buka, aturBuka] = useState<Buka>(null);
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); kabari(pesan); };
  const balik = <Tombol gaya="kedua" teks="Balik" onTekan={() => aturBuka(null)} />;
  return <Ambil dari={dari}>{(r) => {
    if (buka?.jenis === 'atur') return <><Atur r={r} barang={barang} awal={buka.barang} onBeres={() => { onStok(); beres('Aturan belinya disimpan'); }} />{balik}</>;
    if (buka?.jenis === 'setuju') return <><Setujui p={buka.p} saran={r.saran} barang={barang} onBeres={() => beres('Disetujui, dan masuk ke Belanja')} />{balik}</>;
    if (buka?.jenis === 'tolak') return <><Formulir tombol={buka.p.punyaku ? 'Batalin pengajuan' : 'Tolak'} kirim={(d) => layanan.tolakBeli(cabang, buka.p.id, d('alasan'))} onBeres={() => beres(buka.p.punyaku ? 'Pengajuannya dibatalin' : 'Pengajuannya ditolak')}>{(salah) => <Isian label="Alasannya" name="alasan" maks={160} salah={salah.alasan} />}</Formulir>{balik}</>;
    return <DaftarSaran key={r.saran.map((x) => x.barang_id + x.jumlah).join()} r={r} onBuka={aturBuka} onBeres={() => beres('Udah diajuin. Tinggal nunggu disetujui')} />;
  }}</Ambil>;
}
function DaftarSaran({ r, onBuka, onBeres }: { r: RencanaBeli; onBuka: (b: Buka) => void; onBeres: () => void }) {
  const { cabang, boleh, peran } = useRuang();
  const [jumlah, aturJumlah] = useState<Record<string, string>>(() => Object.fromEntries(r.saran.map((x) => [x.barang_id, keKolom(x.jumlah)])));
  const nunggu = r.pengajuan.filter((p) => p.status === 'menunggu');
  const beres = r.pengajuan.filter((p) => p.status !== 'menunggu');
  const pilih = r.saran.filter((x) => Number(desimal(jumlah[x.barang_id] ?? '')) > 0);
  const bisa = boleh('stok') || boleh('pembelian');
  return <>
    {nunggu.length > 0 && <View style={{ gap: 8 }}><B>Nunggu disetujui</B>{nunggu.map((p) => (
      <Kotak key={p.id} alas="krem" r={24} p={16} gap={10}><View><B>{isiAjuan(p)}</B><T s={16}>{p.oleh}, {kapan(p.waktu)}{p.catatan ? `. ${p.catatan}` : ''}</T></View>
        <Kotak baris lipat gap={8}>{boleh('pembelian') && (!p.punyaku || peran === PEMILIK) && <Tombol teks="Cek dan setujui" onTekan={() => onBuka({ jenis: 'setuju', p })} />}{(p.punyaku || boleh('pembelian')) && <Tombol gaya="putih" teks={p.punyaku ? 'Batalin' : 'Tolak'} onTekan={() => onBuka({ jenis: 'tolak', p })} />}</Kotak></Kotak>))}</View>}
    <B>Saran beli</B>
    {!r.saran.length ? <Kotak alas="abu" r={24} p={18}><T>Belum ada yang perlu dibeli. Sarannya muncul kalau barangnya udah dijual minimal 7 hari dan stoknya mulai tipis.</T></Kotak>
      : <Formulir tombol={pilih.length ? `Ajuin ${pilih.length} barang` : 'Isi jumlahnya dulu'} kirim={(d) => layanan.ajukanBeli(cabang, { catatan: d('catatan'), baris: pilih.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(jumlah[x.barang_id]!) })) })} onBeres={onBeres}>{(salah) => <>
        <View style={{ gap: 8 }}>{r.saran.map((x) => (
          <Kotak key={x.barang_id} alas="abu" r={24} p={14} gap={8}>
            <Kotak baris gap={10}><Kotak isi><B>{x.nama}</B><T s={16} w="sekunder">Laku {angkaBiasa(x.sehari)} {x.satuan} sehari, {x.cukup > 0 ? `cukup ${x.cukup} hari lagi` : 'nggak cukup buat sehari'}</T></Kotak>{bisa && <Ketikan label={`Jumlah beli ${x.nama} dalam ${x.satuan}`} nilai={jumlah[x.barang_id] ?? ''} maks={10} onUbah={(t) => aturJumlah({ ...jumlah, [x.barang_id]: t })} style={{ width: 92 }} />}</Kotak>
            <T s={16} w="sekunder">Disaranin {angkaBiasa(x.jumlah)} {x.satuan}{x.satuan_beli !== x.satuan ? ` (${angkaBiasa(x.jumlah_beli)} ${x.satuan_beli})` : ''}{x.perkiraan ? `, kira-kira ${rupiah(Number(x.perkiraan))}` : ''}. Ada {angkaBiasa(x.stok)}{Number(x.datang) > 0 ? `, lagi datang ${angkaBiasa(x.datang)}` : ''}, kirimnya {x.lama_kirim} hari.</T>
            {!!x.pindah && <Kotak alas="krem" r={16} px={14} py={10}><T s={16}>{x.pindah.nama} kelebihan {angkaBiasa(x.pindah.jumlah)} {x.satuan}. Bisa dikirim dari sana lewat Antar cabang, jadi nggak perlu beli semua.</T></Kotak>}
            {bisa && <Tombol u="kecil" gaya="putih" teks="Atur" luar={{ alignSelf: 'flex-start' }} onTekan={() => onBuka({ jenis: 'atur', barang: x.barang_id })} />}
          </Kotak>))}</View>
        {bisa && <Isian label="Catatan" opsional name="catatan" maks={160} salah={salah.catatan} />}
        <Galat>{salah.baris}</Galat>
      </>}</Formulir>}
    {bisa && <Tombol gaya="kedua" teks="Atur barang lain" onTekan={() => onBuka({ jenis: 'atur', barang: '' })} />}
    {beres.length > 0 && <View style={{ gap: 12 }}><B>Yang udah diputusin</B>{beres.map((p) => <View key={p.id} style={{ gap: 4 }}><Kotak baris antara gap={10}><Kotak isi><B>{isiAjuan(p)}</B></Kotak><Lencana nada={p.status === 'disetujui' ? 'aman' : 'penting'} teks={p.status === 'disetujui' ? 'Disetujui' : 'Ditolak'} /></Kotak><T s={16} w="sekunder">{p.oleh}, {kapan(p.waktu)}. Diputusin {p.pemutus}{p.alasan ? `: ${p.alasan}` : ''}</T></View>)}</View>}
  </>;
}
function Setujui({ p, saran, barang, onBeres }: { p: PengajuanBeli; saran: SaranBeli[]; barang: Barang[]; onBeres: () => void }) {
  const { cabang } = useRuang();
  const modal = (id: string) => Number(barang.find((b) => b.id === id)?.modal ?? 0);
  const [isi, aturIsi] = useState(() => p.baris.map((b) => ({ ...b, jumlah: keKolom(b.jumlah), total: modal(b.barang_id) ? String(kaliModal(modal(b.barang_id), b.jumlah)) : '' })));
  const ubah = (n: number, x: Partial<(typeof isi)[number]>) => aturIsi(isi.map((y, i) => (i === n ? { ...y, ...x } : y)));
  const dibeli = isi.filter((x) => Number(desimal(x.jumlah)) > 0);
  return (
    <Formulir tombol="Setujui dan pesan" kirim={(d) => layanan.setujuiBeli(cabang, p.id, { dari: d('dari'), jatuh_tempo: d('jatuh_tempo') || null, baris: dibeli.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah), total: x.total })) })} onBeres={onBeres}>{(salah) => <>
      <Isian label="Beli di mana?" name="dari" maks={80} awal={saran.find((x) => x.barang_id === p.baris[0]!.barang_id)?.pemasok ?? ''} salah={salah.dari} />
      <View style={{ gap: 8 }}>{isi.map((x, n) => <Kotak key={x.barang_id} alas="abu" r={24} p={14} gap={8}><B>{x.nama}</B><Kotak baris gap={8}><Ketikan label={`Jumlah ${x.nama} dalam ${x.satuan}`} nilai={x.jumlah} maks={10} onUbah={(t) => ubah(n, { jumlah: t })} style={{ width: 84 }} /><T s={16}>{x.satuan}</T><Ketikan label={`Total harga ${x.nama}`} jenis="angka" contoh="Total harga" rata="right" maks={16} nilai={x.total ? rupiah(Number(x.total)) : ''} onUbah={(t) => ubah(n, { total: angkaSaja(t).slice(0, 12) })} style={{ flex: 1 }} /></Kotak></Kotak>)}</View>
      <Galat>{salah.baris}</Galat>
      <Kotak baris antara alas="krem" r={22} px={18} py={13}><T>Total</T><B s={22} angka>{rupiah(dibeli.reduce((a, x) => a + Number(x.total || 0), 0))}</B></Kotak>
      <IsianTanggal label="Harus dibayar sebelum" opsional name="jatuh_tempo" bantu="Stoknya baru nambah waktu barangnya datang." salah={salah.jatuh_tempo} />
    </>}</Formulir>
  );
}
function Atur({ r, barang, awal, onBeres }: { r: RencanaBeli; barang: Barang[]; awal: string; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [id, aturId] = useState(awal);
  const b = barang.find((x) => x.id === id);
  const a = r.aturan.find((x) => x.barang_id === id);
  return <>
    <IsianPilih label="Barangnya" nilai={id} onUbah={aturId} opsi={barang.map((x) => ({ nilai: x.id, teks: x.nama }))} />
    {b && <Formulir key={id} tombol="Simpan" kirim={(d) => { const hari = d('lama_kirim'); return layanan.aturBeli(cabang, id, { batas: desimal(d('batas')) || '0', satuan_id: d('satuan_id'), lama_kirim: hari ? Number(hari) : -1 }); }} onBeres={onBeres}>{(salah) => <>
      <Isian label={`Ingatkan kalau tinggal berapa ${b.satuan_dasar}?`} name="batas" jenis="desimal" awal={keKolom(b.batas_menipis ?? '0')} salah={salah.batas} />
      {b.satuan.length > 1 ? <IsianPilih label="Biasanya beli per apa?" name="satuan_id" awal={a?.satuan_id ?? b.satuan[0]!.id} salah={salah.satuan_id} opsi={b.satuan.map((s) => ({ nilai: s.id, teks: Number(s.faktor) === 1 ? s.nama : `${s.nama}, isi ${angkaBiasa(s.faktor)} ${b.satuan_dasar}` }))} /> : <Diam nama="satuan_id" nilai={b.satuan[0]!.id} />}
      <Isian label="Berapa hari sampai barangnya datang?" name="lama_kirim" jenis="angka" maks={2} awal={String(a?.lama_kirim ?? 2)} salah={salah.lama_kirim} />
    </>}</Formulir>}
  </>;
}
