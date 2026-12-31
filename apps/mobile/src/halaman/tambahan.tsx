import { useState } from 'react';
import { angkaBiasa } from '@bantu/data/hitung';
import { cariTambahan, masihJalan } from '@bantu/data/tambahan';
import type { TambahanKu, TambahanUsaha } from '@bantu/data/tipe';
import { formatPanjang } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { BUKAN_DI_SINI } from '@/lib/paket';
import { B, Judul, Petak, T } from '@/ui/dasar';
import { Baris, Daftar, Kartu, Keadaan, Lencana } from '@/ui/daftar';
import { rupiah } from '@/ui/gerak';
import { ingatkan } from '@/ui/kabar';
import { Panel } from '@/ui/panel';
import { Saklar } from '@/ui/pilihan';
import { useLayar } from '@/ui/warna';
import { RincianBayar } from '@/komponen/bayar-tagihan';
import { Halaman } from '@/komponen/kerangka';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';

/** Fitur tambahan yang udah dipunya. Cuma pemilik yang bisa lihat, dan nggak ada yang dijual di sini, lihat `lib/paket.ts`. */
export default function Tambahan() {
  const { bisnis } = useRuang();
  const dari = useAmbil(`tambahan|${bisnis.id}`, () => layanan.tambahanUsaha(bisnis.id));
  return <Halaman><Ambil dari={dari}>{(d) => <Punyaku d={d} onUbah={(x) => dari.ubah(() => x)} />}</Ambil></Halaman>;
}
function Punyaku({ d, onUbah }: { d: TambahanUsaha; onUbah: (d: TambahanUsaha) => void }) {
  const { bisnis } = useRuang();
  const { isi: lebar } = useLayar();
  const [nota, bukaNota] = useState<TambahanUsaha['tagihan'][number] | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  if (!d.punya.length && !d.tagihan.length) return <Keadaan gambar="label" judul="Belum punya fitur tambahan">Nggak wajib kok. Semua menu dasar usahamu udah kebuka. {BUKAN_DI_SINI}</Keadaan>;
  const atur = async (p: TambahanKu, nyala: boolean) => { aturSibuk(true); const h = await layanan.aturPerpanjang(bisnis.id, p.id, nyala); aturSibuk(false); if (h.ok) onUbah(h.data); else ingatkan(h.galat.pesan); };
  const satu = (p: TambahanKu) => {
    const t = cariTambahan(p.kunci);
    const jalan = masihJalan(p);
    const banyak = p.jumlah * (p.isi ?? t.isi);
    const cabang = p.cabang_id && bisnis.cabang.length > 1 ? bisnis.cabang.find((c) => c.id === p.cabang_id)?.nama : null;
    const ket = p.saldo !== null ? `Sisa ${p.saldo} ${t.per.replace(/^\d+ /, '')}` : t.tagihan === 'jasa' ? `Buat ${banyak === 1 ? 'satu' : angkaBiasa(String(banyak))} ${t.per.replace(/^\d+ /, '')}, nunggu dijadwalin` : p.sampai ? `${t.jatah ? `+${banyak} ${t.jatah}. ` : ''}${jalan ? 'Sampai' : 'Selesai'} ${formatPanjang(p.sampai)}` : 'Punyamu terus';
    return (
      <Kartu key={p.id} judul={t.nama} kanan={<Lencana nada={jalan ? 'aman' : 'biasa'} teks={jalan ? 'Aktif' : 'Selesai'} />}>
        <T w="sekunder">{t.guna}</T>
        <B>{ket}{cabang ? `, ${cabang}` : ''}</B>
        {p.sampai && jalan && <Saklar judul="Ingatkan sebelum habis" ket={p.perpanjang ? 'Kami ingatkan 3 hari sebelumnya. Nggak ada yang kepotong otomatis.' : 'Mati. Berhenti sendiri di tanggal itu.'} nyala={p.perpanjang} mati={sibuk} onUbah={(n) => void atur(p, n)} />}
      </Kartu>
    );
  };
  const urut = [...d.punya].sort((a, b) => Number(masihJalan(b)) - Number(masihJalan(a)));
  return <>
    <Petak kolom={lebar >= 720 ? 2 : 1}>{urut.map(satu)}</Petak>
    {d.tagihan.length > 0 && <><Judul style={{ paddingHorizontal: 12, paddingTop: 8 }}>Riwayat bayar</Judul>
      <Daftar>{d.tagihan.map((x, n) => <Baris key={x.id} n={n} judul={x.baris[0]!.judul} ket={`${x.nomor}, ${formatPanjang(x.waktu)}`} kanan={<B angka>{rupiah(Number(x.total))}</B>} onTekan={() => bukaNota(x)} />)}</Daftar></>}
    <T s={16} w="sekunder" style={{ paddingHorizontal: 12 }}>{BUKAN_DI_SINI}</T>
    <Panel buka={!!nota} onBuka={() => bukaNota(null)} judul={nota?.nomor ?? ''} ket={nota ? formatPanjang(nota.waktu) : undefined}>{nota && <RincianBayar isi={nota} label="Totalnya" />}</Panel>
  </>;
}
