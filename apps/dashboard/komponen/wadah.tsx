'use client';
import { useState } from 'react';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { rupiah } from '@bantu/ui/gerak';
import { daftarWadah } from '@bantu/data/khas';
import { bagianJaminan } from '@bantu/data/sebagian';
import type { Pelanggan } from '@bantu/data/tipe';
import { angkaSaja, Formulir, kapan, PilihCara, type CaraUang } from './alat';
import { layanan } from './layanan';
import { Ambil, useAmbil, useRuang } from './ruang';

export const tulisWadah = (p: Pick<Pelanggan, 'wadah'>) => (p.wadah ?? []).map((w) => `${w.sisa} ${w.nama.toLowerCase()}`).join(', ');
function Hitungan({ label, nilai, onUbah }: { label: string; nilai: number; onUbah: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-3xl bg-abu p-3 pl-5"><b className="min-w-0 leading-tight">{label}</b>
      <span className="flex shrink-0 items-center gap-1"><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Kurangi ${label.toLowerCase()}`} disabled={!nilai} onClick={() => onUbah(nilai - 1)}><MinusIcon /></Button><input aria-label={label} inputMode="numeric" value={nilai} onFocus={(e) => e.target.select()} onChange={(e) => onUbah(Number(angkaSaja(e.target.value).slice(0, 4)))} className="h-12 w-14 rounded-xl bg-transparent text-center text-2xl font-extrabold tabular-nums" /><Button type="button" variant="ghost" size="icon" className="size-12 bg-white" aria-label={`Tambah ${label.toLowerCase()}`} onClick={() => onUbah(Math.min(nilai + 1, 9999))}><PlusIcon /></Button></span></div>
  );
}
/** Tukar, pinjam, atau balikin wadah. Uang jaminannya dipisah dari jualan. */
export function FormWadah({ pelanggan, awal, onBeres }: { pelanggan: Pelanggan[]; awal?: { pelanggan_id?: string | null; tukar?: number }; onBeres: (p: Pelanggan) => void }) {
  const { cabang, bisnis, boleh } = useRuang();
  const jenis = daftarWadah(bisnis);
  const [nama, aturNama] = useState(jenis[0]?.nama ?? '');
  const [siapa, aturSiapa] = useState(awal?.pelanggan_id ?? '');
  const [keluar, aturKeluar] = useState(awal?.tukar ?? 0);
  const [kembali, aturKembali] = useState(awal?.tukar ?? 0);
  const [hilang, aturHilang] = useState(0);
  const [diisi, aturJaminan] = useState<string | null>(null);
  const [cara, aturCara] = useState<CaraUang>('tunai');
  const p = pelanggan.find((x) => x.id === siapa);
  const w = p?.wadah?.find((x) => x.nama === nama);
  const pergi = Math.max(keluar - kembali, 0);
  const pulang = Math.max(kembali - keluar, 0);
  const jaminan = diisi ?? String(pergi * Number(jenis.find((x) => x.nama === nama)?.jaminan ?? 0));
  const balik = bagianJaminan(w, pulang);
  const pakaiUang = (pergi > 0 && Number(jaminan) > 0) || balik > 0 || (hilang > 0 && (w?.jaminan ?? 0) > 0);
  const kecil = nama.toLowerCase();
  return (
    <Formulir tombol="Catat" onBeres={onBeres} kirim={() => layanan.catatWadah(cabang, { pelanggan_id: siapa, nama, keluar, kembali, hilang, jaminan: pergi && boleh('kas') ? jaminan || '0' : '0', cara })}>
      {(salah) => <>
        {!awal?.pelanggan_id && <IsianPilih label="Siapa yang bawa?" value={siapa} onChange={(e) => aturSiapa(e.target.value)}><option value="" disabled>Pilih pelanggan</option>{pelanggan.map((x) => <option key={x.id} value={x.id}>{x.nama}{x.wadah?.length ? `, bawa ${tulisWadah(x)}` : ''}</option>)}</IsianPilih>}
        {jenis.length > 1 && <Pilihan nama="jenis_wadah" label="Wadah apa?" opsi={jenis.map((x) => ({ nilai: x.nama, teks: x.nama }))} nilai={nama} onUbah={(n) => { aturNama(n); aturJaminan(null); }} className="grid-cols-2" />}
        {p && <p className="rounded-2xl bg-krem px-5 py-4">{w ? <>Sekarang bawa <b>{w.sisa} {kecil}</b>{w.jaminan > 0 && <>, jaminannya <b>{rupiah(w.jaminan)}</b></>}</> : `Belum bawa ${kecil} dari sini.`}</p>}
        <div className="grid gap-2"><Hitungan label="Dibawa pulang" nilai={keluar} onUbah={aturKeluar} /><Hitungan label="Kosong yang balik" nilai={kembali} onUbah={aturKembali} />{(w || hilang > 0) && <Hitungan label="Hilang atau pecah" nilai={hilang} onUbah={aturHilang} />}</div>
        <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.jumlah ?? salah.nama}</p>
        <p aria-live="polite" className="rounded-3xl bg-mint px-6 py-4">{!pergi && !pulang ? (keluar ? 'Cuma tukar, jadi nggak ada jaminan.' : 'Isi yang keluar atau yang balik.') : pergi ? <>Nambah <b>{pergi} {kecil}</b> yang dititip.</> : <>Titipannya berkurang <b>{pulang} {kecil}</b>.{balik > 0 && <> Balikin jaminan <b>{rupiah(balik)}</b>.</>}</>}</p>
        {pergi > 0 && boleh('kas') && <Isian label="Jaminan yang diterima" opsional inputMode="numeric" autoComplete="off" placeholder="Rp0" value={Number(jaminan) ? rupiah(Number(jaminan)) : ''} onChange={(e) => aturJaminan(angkaSaja(e.target.value).slice(0, 11))} bantu="Ini titipan, jadi nggak dihitung jualan." salah={salah.jaminan} />}
        {!pergi && <p role="alert" className="font-bold text-bahaya empty:hidden">{salah.jaminan}</p>}
        {pakaiUang && boleh('kas') && <PilihCara label="Jaminannya lewat apa?" nilai={cara} onUbah={aturCara} />}
        {hilang > 0 && (w?.jaminan ?? 0) > 0 && <p className="text-base text-sekunder">Yang hilang diganti dari jaminannya, dan itu baru dihitung uang masuk.</p>}
      </>}
    </Formulir>
  );
}
/** Wadah yang masih dibawa satu pelanggan, lengkap dengan catatannya. */
export function WadahPelanggan({ p, onCatat }: { p: Pelanggan; onCatat?: () => void }) {
  const { bisnis } = useRuang();
  const dari = useAmbil(`wadah|${p.id}|${JSON.stringify(p.wadah)}`, () => layanan.riwayatWadah(bisnis.id, p.id));
  return (
    <section className="grid gap-3 rounded-3xl bg-biru p-5"><h3 className="text-lg font-extrabold">Wadah yang dibawa</h3>
      {p.wadah?.length ? <ul className="grid gap-2">{p.wadah.map((w) => <li key={w.nama} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3"><span><b className="text-2xl font-extrabold tabular-nums">{w.sisa}</b> {w.nama.toLowerCase()}</span><span className="text-right text-base">{w.jaminan > 0 ? <>Jaminan <b className="block tabular-nums">{rupiah(w.jaminan)}</b></> : 'Tanpa jaminan'}</span></li>)}</ul> : <p>Nggak ada, semuanya udah balik.</p>}
      {onCatat && <Button variant="putih" onClick={onCatat}>Catat keluar atau balik</Button>}
      <Ambil dari={dari}>{({ isi }) => isi.length > 0 && <details><summary className="flex min-h-11 cursor-pointer items-center font-bold">Catatannya ({isi.length})</summary><ul>{isi.slice(0, 30).map((x) => <li key={x.id} className="flex justify-between gap-4 border-t-2 border-white py-2.5"><span>{[x.keluar && `Bawa ${x.keluar}`, x.kembali && `balik ${x.kembali}`, x.hilang && `hilang ${x.hilang}`].filter(Boolean).join(', ')} {x.nama.toLowerCase()}<span className="block text-base">{kapan(x.waktu)}, {x.oleh}</span></span>{Number(x.jaminan) !== 0 && <b className="shrink-0 tabular-nums">{Number(x.jaminan) < 0 ? '-' : '+'}{rupiah(Math.abs(Number(x.jaminan)))}</b>}</li>)}</ul></details>}</Ambil>
    </section>
  );
}
