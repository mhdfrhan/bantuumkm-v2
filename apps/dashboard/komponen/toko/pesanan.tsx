'use client';
import { useState } from 'react';
import Link from 'next/link';
import { MessageCircleIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { tautanWa } from '@bantu/data/nota';
import { BALIKIN_LEWAT, barisPesananToko as isiBaris, CEK_TOKO, JAWAB_TOKO, KET_BLOKIR, KURIR_TOKO as KURIR, pesanWaCek, PROSES_TOKO, STATUS_PESANAN_TOKO as STATUS, tandaPembeli, tinggalIngatkan, terimaPesananToko as caraTerima } from '@bantu/data/toko';
import type { PesananToko, TokoKu } from '@bantu/data/tipe';
import { angkaSaja, Formulir, kapan } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useRuang } from '@/komponen/ruang';
import { useLanjut } from './lanjut';

export function DaftarPesanan({ toko, onUbah }: { toko: TokoKu; onUbah: () => void }) {
  const { cabang, boleh } = useRuang();
  const dari = useAmbil(`pesanan-toko|${cabang}|${toko.waiting_orders}|${toko.checking_orders}`, () => layanan.pesananToko(cabang));
  const { isi, lagi, sibuk } = useLanjut(dari.data, (lanjut) => layanan.pesananToko(cabang, lanjut));
  const [buka, aturBuka] = useState<{ p: PesananToko; jawab?: 'terima' | 'tolak'; /** Baru aja diterima, tinggal ditunjukin lanjutannya di mana. */ diterima?: boolean } | null>(null);
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); onUbah(); kabari(pesan); };
  const jawab = boleh('toko_online');
  return <>
    <Ambil dari={dari}>{() => {
      const nunggu = isi.filter((p) => p.status === 'pending'), cek = isi.filter((p) => p.need), lama = isi.filter((p) => p.status !== 'pending' && !p.need);
      if (!isi.length) return <Keadaan gambar="pak" judul="Belum ada pesanan">{!toko.addon ? 'Pesanan yang pernah masuk bakal ada di sini.' : toko.live ? 'Bagikan alamat tokomu. Begitu ada yang pesan, langsung muncul di sini.' : 'Terbitkan dulu tokomu, nanti pesanannya masuk ke sini.'}</Keadaan>;
      return <div className="grid gap-5">
        {nunggu.length > 0 && <ul className="grid gap-3 xl:grid-cols-2">{nunggu.map((p) => (
          <li key={p.id} className="grid content-start gap-4 rounded-[2rem] bg-krem p-6">
            <div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block text-xl font-extrabold tracking-[-0.03em]">{p.name ?? p.number}</b><span className="text-base">{p.number}, {kapan(p.at)}</span></span><b className="text-xl tabular-nums">{rupiah(Number(p.total))}</b></div>
            {tandaPembeli(p).length > 0 && <div className="flex flex-wrap gap-2">{tandaPembeli(p).map((x) => <Lencana key={x} nada="biasa">{x}</Lencana>)}</div>}
            <ul className="grid gap-1">{p.lines.map((l, n) => <li key={n}><b>{l.quantity}</b> {l.name}{l.unit && p.lines.length < 6 ? `, ${l.unit}` : ''}{l.note && <span className="block pl-5 text-base">{l.note}</span>}</li>)}</ul>
            <p>{caraTerima(p)}{p.address && <span className="block text-base">{p.address}</span>}{p.note && <span className="block pt-1 font-bold">{p.note}</span>}</p>
            {p.shipping === undefined && <p className="text-base font-bold">Ongkirnya belum pasti. Kamu isi waktu nerima.</p>}
            {p.current_total !== undefined && p.current_total !== p.total && p.shipping !== undefined && <p className="font-bold">Harga barangmu udah berubah jadi {rupiah(Number(p.current_total))}. Pembelinya tetap bayar {rupiah(Number(p.total))}.</p>}
            {p.payment?.status === 'paid' && <Lencana nada="aman">Udah dibayar</Lencana>}
            {jawab && <div className="flex flex-wrap gap-2 max-sm:*:flex-1"><Button onClick={() => aturBuka({ p, jawab: 'terima' })}>Terima</Button><Button variant="putih" onClick={() => aturBuka({ p, jawab: 'tolak' })}>Tolak</Button></div>}
          </li>
        ))}</ul>}
        {cek.length > 0 && <section><h2 className="px-2 pb-3 text-xl font-extrabold tracking-[-0.03em]">Perlu dicek</h2><Daftar>{cek.map((p, n) => <Baris key={p.id} n={n} judul={p.name ?? p.number} ket={`${isiBaris(p)}. ${kapan(p.at)}`} kanan={<><b>{rupiah(Number(p.total))}</b><Lencana nada="penting">{CEK_TOKO[p.need!][0]}</Lencana></>} onTekan={() => aturBuka({ p })} />)}</Daftar></section>}
        {lama.length > 0 && <section><h2 className="px-2 pb-3 text-xl font-extrabold tracking-[-0.03em]">Yang udah dijawab</h2><Daftar>{lama.map((p, n) => <Baris key={p.id} n={n} judul={p.name ?? p.number} ket={`${isiBaris(p)}. ${kapan(p.at)}`} kanan={<><b>{rupiah(Number(p.total))}</b><Lencana nada={p.status === 'accepted' && p.stage ? 'tunggu' : STATUS[p.status][0]}>{(p.status === 'accepted' && p.stage) || STATUS[p.status][1]}</Lencana></>} onTekan={() => aturBuka({ p })} />)}</Daftar></section>}
        {lagi && <Button variant="putih" className="justify-self-center" disabled={sibuk} onClick={() => void lagi()}>{sibuk ? 'Sebentar' : 'Lihat lagi'}</Button>}
      </div>;
    }}</Ambil>
    <Panel buka={!!buka} onBuka={(y) => { if (!y) aturBuka(null); }} judul={buka?.diterima ? 'Pesanannya udah diterima' : buka?.jawab === 'terima' ? 'Terima pesanannya?' : buka?.jawab === 'tolak' ? 'Tolak pesanannya?' : buka?.p.name ?? buka?.p.number ?? ''} ket={buka ? `${buka.p.number}, ${kapan(buka.p.at)}` : undefined} tengah={!!buka?.jawab}>
      {buka && (buka.diterima ? <Lanjutannya p={buka.p} onTutup={() => aturBuka(null)} /> : buka.jawab === 'terima' ? <Terima p={buka.p} onBeres={() => { aturBuka({ ...buka, diterima: true }); dari.ulang(); onUbah(); }} />
        : buka.jawab === 'tolak' ? <Formulir tombol="Tolak pesanannya" kirim={(d) => layanan.tolakPesananToko(cabang, buka.p.id, d('reason'))} onBeres={() => beres('Pesanannya ditolak')}>{(salah) => <Isian label="Alasannya" name="reason" maxLength={160} autoComplete="off" placeholder="Misalnya: barangnya baru habis" bantu={JAWAB_TOKO} salah={salah.reason} />}</Formulir>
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
      <p>{isiBaris(p)}. {caraTerima(p)}.</p>
      {!pasti && <Isian label="Ongkirnya" name="shipping" inputMode="numeric" autoComplete="off" placeholder="Rp0" value={ongkir === '' ? '' : rupiah(Number(ongkir))} onChange={(e) => atur(angkaSaja(e.target.value).slice(0, 8))} bantu="Kalau gratis, isi 0." salah={salah.shipping} />}
      <dl className="grid gap-2">{[['Harga barang', p.goods], ...(Number(p.extra) ? [[p.extra_name || 'Biaya lain', p.extra]] : []), ...(p.receive === 'pickup' ? [] : [['Ongkir', pasti ? p.shipping! : ongkir || '0']])].map(([l, n]) => <div key={l} className="flex justify-between gap-4"><dt className="text-sekunder">{l}</dt><dd className="font-bold tabular-nums">{rupiah(Number(n))}</dd></div>)}<div className="flex items-baseline justify-between gap-4 border-t border-garis pt-3"><dt className="font-bold">Total</dt><dd className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(total)}</dd></div></dl>
      {!p.paid && <p className="text-base text-sekunder">{Number(p.deposit) ? <>Belum dibayar. Minta uang mukanya dulu <b>{rupiah(Number(p.deposit))}</b>, terus catat begitu masuk.</> : 'Belum dibayar. Kabari pembelinya cara bayarnya, terus catat uangnya sesudah diterima.'}</p>}
    </>}</Formulir>
  );
}

/** Menu kerja tempat pesanan toko diproses. Namanya ikut kategori usahanya. Kosong kalau orangnya nggak punya izin ke sana. */
const useMenuProses = () => { const { menu, sisanya } = useRuang(); return [...menu, ...sisanya].find((m) => m.modul === PROSES_TOKO); };
function Lanjutannya({ p, onTutup }: { p: PesananToko; onTutup: () => void }) {
  const m = useMenuProses();
  return <>
    <p>{m ? <>Sekarang siapin barangnya. Pesanannya nunggu kamu di menu <b>{m.label}</b>. Tiap tahapnya kamu majuin di sana, pembelinya langsung lihat.</> : 'Yang ngurus pesanan bakal nyiapin barangnya. Pembelinya udah lihat pesanannya diterima.'}</p>
    {!p.paid && m && <p className="text-base text-sekunder">Uangnya juga dicatat di sana begitu pembelinya bayar.</p>}
    <div className="grid gap-2">{m && <Button asChild size="lg"><Link href={`/${m.kunci}`}>Buka {m.label}</Link></Button>}<Button size="lg" variant={m ? 'secondary' : 'default'} onClick={onTutup}>{m ? 'Nanti aja' : 'Oke'}</Button></div>
  </>;
}

function Rincian({ p, toko, jawab, onBeres }: { p: PesananToko; toko: TokoKu; jawab: boolean; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const kirim = p.receive === 'parcel' && p.status === 'accepted', proses = useMenuProses();
  return <>
    {p.need && <PerluDicek p={p} jawab={jawab} onBeres={onBeres} />}
    <div className="flex flex-wrap gap-2">{!(p.status === 'accepted' && p.stage) && <Lencana nada={STATUS[p.status][0]}>{STATUS[p.status][1]}</Lencana>}{p.stage && <Lencana nada="tunggu">{p.stage}</Lencana>}{p.status === 'accepted' && <Lencana nada={p.paid ? 'aman' : 'biasa'}>{p.paid ? 'Lunas' : 'Belum lunas'}</Lencana>}{tandaPembeli(p).map((x) => <Lencana key={x} nada="biasa">{x}</Lencana>)}</div>
    {p.reason && <p className="rounded-3xl bg-abu px-5 py-4">{p.reason}{p.decider && <span className="block text-base text-sekunder">{p.decider}</span>}</p>}
    <ul className="grid gap-3">{p.lines.map((l, n) => <li key={n} className="flex justify-between gap-4"><span><b>{l.quantity}</b> {l.name}{l.unit && `, ${l.unit}`}{l.note && <span className="block text-base text-sekunder">{l.note}</span>}</span><b className="tabular-nums">{rupiah(Number(l.total))}</b></li>)}</ul>
    <dl className="grid gap-2 border-t border-garis pt-4">{[...(Number(p.extra) ? [[p.extra_name || 'Biaya lain', rupiah(Number(p.extra))]] : []), ...(p.receive === 'pickup' ? [] : [['Ongkir', p.shipping === undefined ? 'Belum diisi' : rupiah(Number(p.shipping))]]), ['Total', rupiah(Number(p.total))], ...(Number(p.deposit) ? [['Uang muka', rupiah(Number(p.deposit))]] : []), ...(Number(p.received) && !p.paid ? [['Udah masuk', rupiah(Number(p.received))]] : [])].map(([l, n]) => <div key={l} className="flex justify-between gap-4"><dt className="text-sekunder">{l}</dt><dd className="font-bold tabular-nums">{n}</dd></div>)}</dl>
    <div className="rounded-3xl bg-abu px-5 py-4"><b className="block">{caraTerima(p)}</b>{p.address}{p.note && <span className="block pt-1">{p.note}</span>}{p.order_number && <span className="block pt-1 text-base text-sekunder">Nomor di menu {proses?.label ?? 'Pesanan'}: {p.order_number}</span>}</div>
    {proses && p.status === 'accepted' && <Button asChild><Link href={`/${proses.kunci}`}>Proses di {proses.label}</Link></Button>}
    {p.phone && jawab && <Button asChild variant="secondary"><a href={tautanWa(p.phone, pesanWaCek(p, toko.draft.title))} target="_blank" rel="noopener noreferrer"><MessageCircleIcon aria-hidden />{tinggalIngatkan(p.need) ? 'Ingatkan lewat WA' : 'Chat lewat WA'}</a></Button>}
    {p.shipment && <p className="rounded-3xl bg-biru px-5 py-4"><b className="block">{KURIR[p.shipment.status]}</b>{p.shipment.service}{p.shipment.cost && `, ${rupiah(Number(p.shipment.cost))}`}</p>}
    {kirim && jawab && toko.courier_ready && toko.courier_connected && !p.tracking && (!p.shipment || p.shipment.status === 'failed') && <Formulir tombol="Panggil kurir" kirim={(d) => layanan.kurirToko(cabang, p.id, Number(angkaSaja(d('weight_grams'))))} onBeres={() => onBeres('Kurirnya lagi dipanggil')}>{(salah) => <Isian label="Berat paketnya" name="weight_grams" inputMode="numeric" autoComplete="off" bantu="Dalam gram, sama bungkusnya." salah={salah.weight_grams} />}</Formulir>}
    {kirim && jawab && !p.shipment && <form className="grid gap-4 rounded-3xl bg-abu p-5" onSubmit={async (e) => { e.preventDefault(); const d = new FormData(e.currentTarget); aturSibuk(true); const h = await layanan.resiToko(cabang, p.id, { shipped_with: String(d.get('shipped_with') ?? '').trim(), tracking: String(d.get('tracking') ?? '').trim() }); aturSibuk(false); if (h.ok) onBeres('Resinya disimpan, pembelinya udah bisa lihat'); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan); }}><Isian label="Dikirim pakai apa?" name="shipped_with" maxLength={40} defaultValue={p.shipped_with} placeholder="JNE, J&T, SiCepat" autoComplete="off" /><Isian label="Nomor resi" opsional name="tracking" maxLength={60} defaultValue={p.tracking} autoComplete="off" /><Button type="submit" variant="putih" disabled={sibuk}>{sibuk ? 'Lagi disimpan' : 'Simpan resinya'}</Button></form>}
    {jawab && p.blocked !== undefined && <Blokir p={p} onBeres={onBeres} />}
  </>;
}

/** Yang nunggu keputusan orang, langsung dengan tombolnya. */
function PerluDicek({ p, jawab, onBeres }: { p: PesananToko; jawab: boolean; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [sibuk, aturSibuk] = useState(false);
  const [lewat, aturLewat] = useState<(typeof BALIKIN_LEWAT)[number]['nilai']>('transfer');
  const uangnya = Number(p.received), cerita = p.need === 'cancel' ? p.cancel_reason : p.trouble;
  const kirim = async (answer: 'cancel' | 'keep' | 'settled', pesan: string) => {
    aturSibuk(true);
    const h = await layanan.jawabPembeliToko(cabang, p.id, { answer, ...(answer === 'cancel' && uangnya > 0 && { refund_method: lewat }) });
    aturSibuk(false);
    if (h.ok) onBeres(pesan); else ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
  };
  return (
    <section className="grid gap-4 rounded-3xl bg-peach p-5">
      <div className="grid gap-1"><b className="text-xl font-extrabold tracking-[-0.03em]">{CEK_TOKO[p.need!][0]}</b><p>{CEK_TOKO[p.need!][1]}</p>{cerita && <blockquote className="pt-1 font-bold [overflow-wrap:anywhere]">“{cerita}”</blockquote>}</div>
      {jawab && p.need === 'cancel' && <>
        {uangnya > 0 && <Pilihan nama="lewat" alas="putih" label={`Uangnya udah masuk ${rupiah(uangnya)}. Dibalikin lewat apa?`} opsi={BALIKIN_LEWAT} nilai={lewat} onUbah={aturLewat} />}
        <div className="grid gap-2 sm:grid-cols-2"><Button disabled={sibuk} onClick={() => void kirim('cancel', 'Pesanannya dibatalin, stoknya udah balik')}>Batalin pesanannya</Button><Button variant="putih" disabled={sibuk} onClick={() => void kirim('keep', 'Pesanannya tetap jalan')}>Tetap lanjut</Button></div>
      </>}
      {jawab && p.need === 'trouble' && <Button disabled={sibuk} onClick={() => void kirim('settled', 'Ditandai beres')}>Masalahnya udah beres</Button>}
    </section>
  );
}

function Blokir({ p, onBeres }: { p: PesananToko; onBeres: (pesan: string) => void }) {
  const { cabang } = useRuang();
  const [yakin, aturYakin] = useState(false);
  const [sibuk, aturSibuk] = useState(false);
  return <div className="grid gap-2">
    {yakin && <p className="rounded-3xl bg-abu px-5 py-4 text-base">{KET_BLOKIR}</p>}
    <Button variant="ghost" disabled={sibuk} onClick={async () => {
      if (!p.blocked && !yakin) { aturYakin(true); return; }
      aturSibuk(true);
      const h = await layanan.blokirPembeliToko(cabang, p.id, !p.blocked);
      aturSibuk(false);
      if (h.ok) onBeres(p.blocked ? 'Nomornya bisa pesan lagi' : 'Nomornya diblokir'); else ingatkan(h.galat.pesan);
    }}>{p.blocked ? 'Buka blokir nomor ini' : yakin ? 'Iya, blokir nomornya' : 'Blokir nomor ini'}</Button>
  </div>;
}
