'use client';
import { useState } from 'react';
import { Button } from '@bantu/ui/components/button';
import { Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { rupiah } from '@bantu/ui/gerak';
import { angkaBiasa, kaliModal } from '@bantu/data/hitung';
import { PEMILIK } from '@bantu/data/peran';
import type { Barang, PengajuanBeli, RencanaBeli, SaranBeli } from '@bantu/data/tipe';
import { angkaSaja, desimal, Formulir, kapan } from './alat';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

type Buka = { jenis: 'atur'; barang: string } | { jenis: 'setuju' | 'tolak'; p: PengajuanBeli } | null;
const keKolom = (n: string) => n.replace('.', ',');
const KOLOM = 'h-12 w-24 shrink-0 rounded-xl border-2 border-transparent bg-white px-3 text-center font-bold focus:border-hijau';

/** Cuma saran. Belanjanya baru ada sesudah disetujui orang yang boleh belanja. */
export function RencanaBeliCabang({ barang, onStok }: { barang: Barang[]; onStok: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`rencana|${cabang}`, () => layanan.rencanaBeli(cabang));
  const [buka, aturBuka] = useState<Buka>(null);
  const beres = (pesan: string) => { aturBuka(null); dari.ulang(); kabari(pesan); };
  return <Ambil dari={dari}>{(r) => {
    if (buka?.jenis === 'atur') return <Atur key={buka.barang} r={r} barang={barang} awal={buka.barang} onBalik={() => aturBuka(null)} onBeres={() => { onStok(); beres('Aturan belinya disimpan'); }} />;
    if (buka?.jenis === 'setuju') return <Setujui p={buka.p} saran={r.saran} barang={barang} onBalik={() => aturBuka(null)} onBeres={() => beres('Disetujui, dan masuk ke Belanja')} />;
    if (buka?.jenis === 'tolak') return <><Formulir tombol={buka.p.punyaku ? 'Batalin pengajuan' : 'Tolak'} kirim={(d) => layanan.tolakBeli(cabang, buka.p.id, d('alasan'))} onBeres={() => beres(buka.p.punyaku ? 'Pengajuannya dibatalin' : 'Pengajuannya ditolak')}>{(salah) => <Isian label="Alasannya" name="alasan" maxLength={160} autoComplete="off" salah={salah.alasan} />}</Formulir><Button variant="secondary" onClick={() => aturBuka(null)}>Balik</Button></>;
    return <Daftar key={r.saran.map((x) => x.barang_id + x.jumlah).join()} r={r} onBuka={aturBuka} onAtur={() => aturBuka({ jenis: 'atur', barang: '' })} onBeres={() => beres('Udah diajuin. Tinggal nunggu disetujui')} />;
  }}</Ambil>;
}

function Daftar({ r, onBuka, onAtur, onBeres }: { r: RencanaBeli; onBuka: (b: Buka) => void; onAtur: () => void; onBeres: () => void }) {
  const { cabang, boleh } = useRuang();
  const [jumlah, aturJumlah] = useState<Record<string, string>>(() => Object.fromEntries(r.saran.map((x) => [x.barang_id, keKolom(x.jumlah)])));
  const nunggu = r.pengajuan.filter((p) => p.status === 'menunggu');
  const beres = r.pengajuan.filter((p) => p.status !== 'menunggu');
  const pilih = r.saran.filter((x) => Number(desimal(jumlah[x.barang_id] ?? '')) > 0);
  const bisa = boleh('stok') || boleh('pembelian');
  return <>
    {nunggu.length > 0 && <section className="grid gap-2"><h3 className="font-bold">Nunggu disetujui</h3>{nunggu.map((p) => <Ajuan key={p.id} p={p} onBuka={onBuka} />)}</section>}
    <section className="grid gap-3"><h3 className="font-bold">Saran beli</h3>
      {!r.saran.length ? <p className="rounded-3xl bg-abu px-6 py-5">Belum ada yang perlu dibeli. Sarannya muncul kalau barangnya udah dijual minimal 7 hari dan stoknya mulai tipis.</p>
        : <Formulir tombol={pilih.length ? `Ajuin ${pilih.length} barang` : 'Isi jumlahnya dulu'} kirim={(d) => layanan.ajukanBeli(cabang, { catatan: d('catatan'), baris: pilih.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(jumlah[x.barang_id]!) })) })} onBeres={onBeres}>{(salah) => <>
          <ul className="grid gap-2">{r.saran.map((x) => (
            <li key={x.barang_id} className="grid gap-2 rounded-3xl bg-abu p-3 pl-5"><div className="flex items-center gap-3">
              <span className="min-w-0 flex-1"><b className="block leading-snug">{x.nama}</b><span className="text-base text-sekunder">Laku {angkaBiasa(x.sehari)} {x.satuan} sehari, {x.cukup > 0 ? `cukup ${x.cukup} hari lagi` : 'nggak cukup buat sehari'}</span></span>
              {bisa && <input inputMode="decimal" autoComplete="off" aria-label={`Jumlah beli ${x.nama} dalam ${x.satuan}`} value={jumlah[x.barang_id] ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => aturJumlah({ ...jumlah, [x.barang_id]: e.target.value.replace(/[^\d,.]/g, '').slice(0, 10) })} className={KOLOM} />}</div>
              <p className="text-base text-sekunder">Disaranin {angkaBiasa(x.jumlah)} {x.satuan}{x.satuan_beli !== x.satuan && ` (${angkaBiasa(x.jumlah_beli)} ${x.satuan_beli})`}{x.perkiraan && `, kira-kira ${rupiah(Number(x.perkiraan))}`}. Ada {angkaBiasa(x.stok)}{Number(x.datang) > 0 && `, lagi datang ${angkaBiasa(x.datang)}`}, kirimnya {x.lama_kirim} hari.</p>
              {x.pindah && <p className="rounded-2xl bg-krem px-4 py-2.5 text-base">{x.pindah.nama} kelebihan {angkaBiasa(x.pindah.jumlah)} {x.satuan}. Bisa dikirim dari sana lewat Antar cabang, jadi nggak perlu beli semua.</p>}
              {bisa && <Button type="button" variant="ghost" size="sm" className="justify-self-start bg-white" onClick={() => onBuka({ jenis: 'atur', barang: x.barang_id })}>Atur</Button>}</li>))}</ul>
          {bisa && <Isian label="Catatan" opsional name="catatan" maxLength={160} autoComplete="off" salah={salah.catatan} />}
          <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.baris}</p>
        </>}</Formulir>}
      {bisa && <Button variant="secondary" onClick={onAtur}>Atur barang lain</Button>}
    </section>
    {beres.length > 0 && <details><summary className="flex min-h-11 cursor-pointer items-center font-bold">Yang udah diputusin ({beres.length})</summary><ul>{beres.map((p) => <li key={p.id} className="border-b-2 border-abu py-3 last:border-0"><span className="flex justify-between gap-3"><b>{isiAjuan(p)}</b><Lencana nada={p.status === 'disetujui' ? 'aman' : 'penting'}>{p.status === 'disetujui' ? 'Disetujui' : 'Ditolak'}</Lencana></span><span className="text-base text-sekunder">{p.oleh}, {kapan(p.waktu)}. Diputusin {p.pemutus}{p.alasan && `: ${p.alasan}`}</span></li>)}</ul></details>}
  </>;
}
const isiAjuan = (p: PengajuanBeli) => p.baris.map((b) => `${b.nama} ${angkaBiasa(b.jumlah)} ${b.satuan}`).join(', ');
function Ajuan({ p, onBuka }: { p: PengajuanBeli; onBuka: (b: Buka) => void }) {
  const { boleh, peran } = useRuang();
  const setuju = boleh('pembelian') && (!p.punyaku || peran === PEMILIK);
  return <div className="grid gap-3 rounded-3xl bg-krem p-5"><span><b className="block leading-snug">{isiAjuan(p)}</b><span className="text-base">{p.oleh}, {kapan(p.waktu)}{p.catatan && `. ${p.catatan}`}</span></span>
    <div className="flex flex-wrap gap-2">{setuju && <Button onClick={() => onBuka({ jenis: 'setuju', p })}>Cek dan setujui</Button>}{(p.punyaku || boleh('pembelian')) && <Button variant="putih" onClick={() => onBuka({ jenis: 'tolak', p })}>{p.punyaku ? 'Batalin' : 'Tolak'}</Button>}</div></div>;
}

function Setujui({ p, saran, barang, onBalik, onBeres }: { p: PengajuanBeli; saran: SaranBeli[]; barang: Barang[]; onBalik: () => void; onBeres: () => void }) {
  const { cabang } = useRuang();
  const modal = (id: string) => Number(barang.find((b) => b.id === id)?.modal ?? 0);
  const [isi, aturIsi] = useState(() => p.baris.map((b) => ({ ...b, jumlah: keKolom(b.jumlah), total: modal(b.barang_id) ? String(kaliModal(modal(b.barang_id), b.jumlah)) : '' })));
  const ubah = (n: number, x: Partial<(typeof isi)[number]>) => aturIsi(isi.map((y, i) => (i === n ? { ...y, ...x } : y)));
  const dibeli = isi.filter((x) => Number(desimal(x.jumlah)) > 0);
  const total = dibeli.reduce((a, x) => a + Number(x.total || 0), 0);
  return <>
    <Formulir tombol="Setujui dan pesan" kirim={(d) => layanan.setujuiBeli(cabang, p.id, { dari: d('dari'), jatuh_tempo: d('jatuh_tempo') || null, baris: dibeli.map((x) => ({ barang_id: x.barang_id, jumlah: desimal(x.jumlah), total: x.total })) })} onBeres={onBeres}>{(salah) => <>
      <Isian label="Beli di mana?" name="dari" maxLength={80} autoComplete="off" defaultValue={saran.find((x) => x.barang_id === p.baris[0]!.barang_id)?.pemasok ?? ''} salah={salah.dari} />
      <ul className="grid gap-2">{isi.map((x, n) => <li key={x.barang_id} className="grid gap-2 rounded-3xl bg-abu p-3 pl-5"><b className="leading-snug">{x.nama}</b><div className="flex items-center gap-2"><input inputMode="decimal" autoComplete="off" aria-label={`Jumlah ${x.nama} dalam ${x.satuan}`} value={x.jumlah} onChange={(e) => ubah(n, { jumlah: e.target.value.replace(/[^\d,.]/g, '').slice(0, 10) })} className={KOLOM} /><span className="text-base">{x.satuan}</span><input inputMode="numeric" autoComplete="off" placeholder="Total harga" aria-label={`Total harga ${x.nama}`} value={x.total ? rupiah(Number(x.total)) : ''} onChange={(e) => ubah(n, { total: angkaSaja(e.target.value).slice(0, 12) })} className={`${KOLOM} w-auto min-w-0 flex-1 text-right`} /></div></li>)}</ul>
      <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.baris}</p>
      <p className="flex items-baseline justify-between gap-4 rounded-3xl bg-krem px-5 py-4">Total<b className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{rupiah(total)}</b></p>
      <Isian label="Harus dibayar sebelum" opsional name="jatuh_tempo" type="date" bantu="Stoknya baru nambah waktu barangnya datang." salah={salah.jatuh_tempo} />
    </>}</Formulir>
    <Button variant="secondary" onClick={onBalik}>Balik</Button>
  </>;
}

function Atur({ r, barang, awal, onBalik, onBeres }: { r: RencanaBeli; barang: Barang[]; awal: string; onBalik: () => void; onBeres: () => void }) {
  const { cabang } = useRuang();
  const [id, aturId] = useState(awal);
  const b = barang.find((x) => x.id === id);
  const a = r.aturan.find((x) => x.barang_id === id);
  return <>
    <IsianPilih label="Barangnya" value={id} onChange={(e) => aturId(e.target.value)}><option value="" disabled>Pilih barang</option>{barang.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</IsianPilih>
    {b && <Formulir key={id} tombol="Simpan" kirim={(d) => { const hari = d('lama_kirim'); return layanan.aturBeli(cabang, id, { batas: desimal(d('batas')) || '0', satuan_id: d('satuan_id'), lama_kirim: hari ? Number(hari) : -1 }); }} onBeres={onBeres}>{(salah) => <>
      <Isian label={`Ingatkan kalau tinggal berapa ${b.satuan_dasar}?`} name="batas" inputMode="decimal" autoComplete="off" defaultValue={keKolom(b.batas_menipis ?? '0')} salah={salah.batas} />
      {b.satuan.length > 1 ? <IsianPilih label="Biasanya beli per apa?" name="satuan_id" defaultValue={a?.satuan_id ?? b.satuan[0]!.id} salah={salah.satuan_id}>{b.satuan.map((s) => <option key={s.id} value={s.id}>{s.nama}{Number(s.faktor) !== 1 && `, isi ${angkaBiasa(s.faktor)} ${b.satuan_dasar}`}</option>)}</IsianPilih> : <input type="hidden" name="satuan_id" value={b.satuan[0]!.id} />}
      <Isian label="Berapa hari sampai barangnya datang?" name="lama_kirim" inputMode="numeric" autoComplete="off" maxLength={2} defaultValue={String(a?.lama_kirim ?? 2)} salah={salah.lama_kirim} />
    </>}</Formulir>}
    <Button variant="secondary" onClick={onBalik}>Balik</Button>
  </>;
}
