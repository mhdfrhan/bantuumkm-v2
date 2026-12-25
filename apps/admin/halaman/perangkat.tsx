'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { angkaSaja, Bilah, Cari } from '@bantu/ui/components/alat';
import { formatPanjang, kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { rupiah } from '@bantu/ui/gerak';
import { hargaSet, isiPesanan, LANJUT } from '@bantu/data/admin-perangkat';
import type { KlaimGaransi, PerangkatAdmin, PesananPerangkat, SetPerangkat, StatusPesanan } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, Saklar, Saring, TombolUnduh, useBagian } from '@/komponen/alat';
import { Huruf, KelolaKoleksi, PilihBanyak, type Kolom } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';

const BAGIAN = [{ kunci: 'pesanan', nama: 'Pesanan' }, { kunci: 'set', nama: 'Set komplit' }, { kunci: 'barang', nama: 'Barang dan stok' }];
const STATUS: Record<StatusPesanan, ['aman' | 'tunggu' | 'penting' | 'biasa', string]> = { diminta: ['penting', 'Perlu dihargai'], menunggu: ['tunggu', 'Nunggu dibayar'], dibayar: ['penting', 'Perlu disiapin'], disiapkan: ['penting', 'Perlu dikirim'], dikirim: ['tunggu', 'Di jalan'], diterima: ['tunggu', 'Perlu tes cetak'], selesai: ['aman', 'Selesai'], batal: ['biasa', 'Batal'] };
const KLAIM: Record<KlaimGaransi['status'], ['aman' | 'tunggu' | 'biasa', string]> = { dicek: ['tunggu', 'Lagi dicek'], diperbaiki: ['aman', 'Diperbaiki'], diganti: ['aman', 'Diganti'], ditolak: ['biasa', 'Ditolak'] };
const angka = (n: number) => n.toLocaleString('id-ID');
const Tanda = ({ s }: { s: StatusPesanan }) => <Lencana nada={STATUS[s][0]}>{STATUS[s][1]}</Lencana>;
const Nggak = () => <Lencana>Nggak dijual</Lencana>;

export function HalamanPerangkat() {
  const kini = useBagian(BAGIAN);
  return (
    <>
      <Judul ket="Jual printer, tablet, dan kertas ke pelanggan. Stoknya punya BantuUMKM, bukan stok dagangan mereka.">Perangkat</Judul>
      <Bagian semua={BAGIAN} kini={kini} />
      {kini === 'pesanan' && <Pesanan />}{kini === 'set' && <SetKomplit />}{kini === 'barang' && <Barang />}
    </>
  );
}

/** Tombol kurang dan tambah, dengan angka yang tetap bisa diketik. */
function Jumlah({ nama, ket, n, onUbah }: { nama: string; ket?: string; n: number; onUbah: (n: number) => void }) {
  const kotak = 'grid size-11 place-items-center rounded-full bg-white text-xl font-bold transition-[scale] ease-pegas active:scale-90 disabled:opacity-35';
  return <div className="flex min-h-[68px] items-center gap-3 rounded-3xl bg-abu px-4 py-2.5"><span className="min-w-0 flex-1 leading-snug"><b className="block">{nama}</b>{ket && <span className="text-base text-sekunder">{ket}</span>}</span><span className="flex shrink-0 items-center gap-1"><button type="button" className={kotak} disabled={!n} aria-label={`Kurangin ${nama}`} onClick={() => onUbah(n - 1)}>−</button><input aria-label={`Jumlah ${nama}`} inputMode="numeric" value={n} onChange={(e) => onUbah(Number(angkaSaja(e.target.value).slice(0, 3)))} className="h-11 w-11 rounded-xl bg-transparent text-center font-bold tabular-nums" /><button type="button" className={kotak} aria-label={`Tambah ${nama}`} onClick={() => onUbah(n + 1)}>+</button></span></div>;
}
const ubahIsi = (isi: Record<string, number>, id: string, n: number) => { const x = { ...isi }; if (n > 0) x[id] = n; else delete x[id]; return x; };

function Pesanan() {
  const { boleh } = useAdmin();
  const dari = useKoleksi('pesanan');
  const usaha = useAmbil('usaha', () => layanan.daftarUsaha()).data ?? [];
  const nama = (id: string) => usaha.find((u) => u.id === id)?.profil.nama ?? 'Usaha';
  const [status, aturStatus] = useState<StatusPesanan | 'semua'>('semua');
  const [teks, aturTeks] = useState('');
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  const [baru, aturBaru] = useState(false);
  const beres = (pesan: string) => { kabari(pesan); dari.ulang(); };
  return (
    <>
      <Ambil dari={dari}>{(semua) => {
        const isi = semua.filter((p) => (status === 'semua' || p.status === status) && `${p.nomor} ${nama(p.usaha_id)} ${p.resi} ${p.seri.map((s) => s.nomor).join(' ')}`.toLowerCase().includes(teks.trim().toLowerCase()));
        const p = semua.find((x) => x.id === buka);
        return (
          <>
            <Bilah>{semua.length > 0 ? <Cari nilai={teks} onUbah={aturTeks} teks="Nomor, usaha, resi, atau seri" /> : <span className="flex-1" />}{semua.length > 0 && <TombolUnduh apa="pesanan-perangkat" baris={() => [['Nomor', 'Usaha', 'Tanggal', 'Total', 'Status', 'Kurir', 'Resi'], ...isi.map((x) => [x.nomor, nama(x.usaha_id), x.dibuat.slice(0, 10), x.total, STATUS[x.status][1], x.kurir, x.resi])]} />}{boleh('perangkat', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Bikin pesanan</Button>}</Bilah>
            {semua.length > 0 && <Saring label="Status pesanan" nilai={status} onUbah={aturStatus} opsi={[{ nilai: 'semua', teks: 'Semua' }, ...(Object.keys(STATUS) as StatusPesanan[]).filter((s) => semua.some((x) => x.status === s)).map((s) => ({ nilai: s, teks: `${STATUS[s][1]} (${semua.filter((x) => x.status === s).length})` }))]} />}
            {isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} judul={nama(x.usaha_id)} ket={`${x.nomor}, ${x.baris.map((b) => (b.jumlah > 1 ? `${b.jumlah} ${b.nama}` : b.nama)).join(', ')}`} kanan={<>{x.status !== 'diminta' && <b>{rupiah(Number(x.total))}</b>}<Tanda s={x.status} /></>} />)}</Daftar> : <Keadaan gambar="toko" judul={semua.length ? 'Nggak ketemu' : 'Belum ada pesanan'}>{semua.length ? 'Coba kata lain, atau pilih status yang beda.' : 'Isi harga dan stok barangnya dulu, terus bikin pesanan buat pelanggan.'}</Keadaan>}
            <Panel buka={!!p} onBuka={() => aturBuka(null)} judul={p ? `Pesanan ${p.nomor}` : 'Pesanan'}>{p && <Isi key={`${p.id}${p.status}${p.klaim.length}`} p={p} nama={nama(p.usaha_id)} onBeres={beres} />}</Panel>
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={aturBaru} judul="Pesanan baru" ket="Tagihannya ikut dibikin. Stok baru kepotong setelah lunas.">{baru && <Baru usaha={usaha.filter((u) => u.status !== 'terhapus').map((u) => ({ id: u.id, nama: u.profil.nama }))} onBeres={(p) => { aturBaru(false); beres(`Pesanan ${p.nomor} udah jadi`); }} />}</Panel>
    </>
  );
}
function Baru({ usaha, onBeres }: { usaha: { id: string; nama: string }[]; onBeres: (p: PesananPerangkat) => void }) {
  const barang = usePilihan('perangkat');
  const set = usePilihan('set');
  const [pilih, aturPilih] = useState<{ barang: Record<string, number>; set: Record<string, number> }>({ barang: {}, set: {} });
  const [yakin, aturYakin] = useState(false);
  const [ongkir, aturOngkir] = useState('0');
  const [tempo] = useState(() => new Date(Date.now() + 3 * 86400000).toLocaleDateString('sv'));
  const dijual = barang.filter((b) => b.dijual);
  const setJual = set.filter((s) => s.dijual);
  const total = dijual.reduce((n, b) => n + Number(b.harga) * (pilih.barang[b.id] ?? 0), 0) + setJual.reduce((n, s) => n + (hargaSet(barang, s) ?? 0) * (pilih.set[s.id] ?? 0), 0);
  if (!dijual.length && !setJual.length) return <Keadaan gambar="koin" judul="Belum ada yang dijual">Isi harga barangnya dulu di Barang dan stok, terus nyalain Dijual.</Keadaan>;
  return (
    <Formulir tombol={`Bikin pesanan ${rupiah(total + Number(ongkir))}`} onBeres={onBeres} kirim={(d) => layanan.bikinPesanan({ usaha_id: d('usaha_id'), ...pilih, alamat: d('alamat'), ongkir: ongkir || '0', jatuh_tempo: d('jatuh_tempo'), ...(yakin && { yakin }) })}>{(s) => <>
      <IsianPilih label="Buat usaha" name="usaha_id" defaultValue="" salah={s.usaha_id}><option value="" disabled>Pilih dulu</option>{usaha.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</IsianPilih>
      {setJual.length > 0 && <fieldset className="grid gap-2"><legend className="pb-3 font-bold">Set komplit</legend>{setJual.map((x) => <Jumlah key={x.id} nama={x.nama} ket={rupiah(hargaSet(barang, x) ?? 0)} n={pilih.set[x.id] ?? 0} onUbah={(n) => aturPilih({ ...pilih, set: ubahIsi(pilih.set, x.id, n) })} />)}</fieldset>}
      <fieldset className="grid gap-2"><legend className="pb-3 font-bold">Barang satuan</legend>{dijual.map((x) => <Jumlah key={x.id} nama={x.nama} ket={`${rupiah(Number(x.harga))}${x.stok !== null ? `, sisa ${angka(x.stok)}` : ''}`} n={pilih.barang[x.id] ?? 0} onUbah={(n) => aturPilih({ ...pilih, barang: ubahIsi(pilih.barang, x.id, n) })} />)}<p role="alert" className="font-bold text-bahaya">{s.barang}</p></fieldset>
      {(s.yakin || yakin) && <div className="grid gap-3 rounded-3xl bg-krem p-4"><p role="alert" className="px-1">{s.yakin ?? 'Pelanggan udah punya alat pasangannya.'}</p><Saklar nama="Pelanggan udah punya alatnya" nyala={yakin} onUbah={aturYakin} /></div>}
      <IsianPanjang label="Dikirim ke mana?" name="alamat" maxLength={300} salah={s.alamat} />
      <Isian label="Ongkir" name="ongkir" inputMode="numeric" value={rupiah(Number(ongkir))} onChange={(e) => aturOngkir(angkaSaja(e.target.value).slice(0, 9) || '0')} salah={s.ongkir} bantu="Diisi manual dulu sampai layanan ongkir tersambung." />
      <Isian label="Jatuh tempo" name="jatuh_tempo" type="date" defaultValue={tempo} salah={s.jatuh_tempo} />
    </>}</Formulir>
  );
}
const TOMBOL: Partial<Record<StatusPesanan, string>> = { dibayar: 'Udah disiapin', disiapkan: 'Udah dikirim', dikirim: 'Udah diterima', diterima: 'Tes cetak berhasil, selesai' };
function Isi({ p, nama, onBeres }: { p: PesananPerangkat; nama: string; onBeres: (teks: string) => void }) {
  const { boleh } = useAdmin();
  const barang = usePilihan('perangkat');
  const [klaim, aturKlaim] = useState(false);
  const ubah = boleh('perangkat', 'ubah');
  const sebut = (id: string) => barang.find((b) => b.id === id)?.nama ?? id;
  const berseri = Object.entries(isiPesanan(p.baris)).filter(([id]) => barang.find((b) => b.id === id)?.berseri).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => ({ id, nama: `${sebut(id)}${n > 1 ? ` nomor ${i + 1}` : ''}`, kolom: `seri_${id}_${i}` })));
  const [hariIni] = useState(() => new Date().toLocaleDateString('sv'));
  const garansi = p.garansi.filter((g) => g.sampai >= hariIni);
  return (
    <>
      <div className="flex items-center justify-between gap-3"><b className="text-lg">{nama}</b><Tanda s={p.status} /></div>
      <dl className="grid gap-3 rounded-3xl bg-abu p-5">{p.baris.map((b, n) => <div key={n}><div className="flex justify-between gap-4"><dt>{b.jumlah > 1 && `${b.jumlah} x `}{b.nama}</dt>{p.tagihan_id && <dd className="font-bold tabular-nums">{rupiah(Number(b.harga) * b.jumlah)}</dd>}</div>{Object.keys(b.isi).length > 1 && <p className="text-base text-sekunder">{Object.entries(b.isi).map(([id, j]) => `${j} ${sebut(id)}`).join(', ')}</p>}</div>)}{p.tagihan_id && <><div className="flex justify-between gap-4"><dt>Ongkir</dt><dd className="font-bold tabular-nums">{rupiah(Number(p.ongkir))}</dd></div><div className="flex justify-between gap-4 border-t-2 border-white pt-3 text-lg font-extrabold"><dt>Total</dt><dd className="tabular-nums">{rupiah(Number(p.total))}</dd></div></>}</dl>
      <p><b>Kirim ke</b><br />{p.alamat}{p.resi && <><br />{p.kurir}, resi {p.resi}</>}</p>
      {p.status === 'diminta' && ubah && <Hargai p={p} onBeres={onBeres} />}
      {p.status === 'menunggu' && <p className="rounded-2xl bg-krem px-5 py-4">Nunggu tagihannya dibayar. Begitu ditandai lunas, stoknya kepotong dan bisa disiapin.</p>}
      {ubah && LANJUT[p.status] && <Formulir tombol={TOMBOL[p.status]!} kirim={(d) => layanan.majukanPesanan(p.id, { seri: berseri.map((b) => ({ perangkat: b.id, nomor: d(b.kolom) })), kurir: d('kurir'), resi: d('resi'), ket: d('ket') })} onBeres={(x) => onBeres(STATUS[x.status][1])}>{(s) => <>
        {p.status === 'dibayar' && berseri.map((b) => <Isian key={b.kolom} label={`Seri ${b.nama}`} name={b.kolom} autoComplete="off" autoCapitalize="characters" maxLength={40} />)}
        {s.seri && <p role="alert" className="font-bold text-bahaya">{s.seri}</p>}
        {p.status === 'disiapkan' && <><Isian label="Kurir" name="kurir" maxLength={40} salah={s.kurir} /><Isian label="Nomor resi" name="resi" autoComplete="off" maxLength={60} salah={s.resi} /></>}
        {p.status === 'diterima' && <Isian label="Catatan tes cetak" opsional name="ket" maxLength={200} />}
      </>}</Formulir>}
      {p.seri.length > 0 && <section aria-label="Nomor seri"><h3 className="pb-2 text-lg font-extrabold">Nomor seri dan garansi</h3><ul className="grid gap-2">{p.seri.map((s) => { const g = p.garansi.find((x) => x.perangkat === s.perangkat); return <li key={s.nomor} className="rounded-2xl bg-abu px-5 py-3.5 leading-snug"><b>{sebut(s.perangkat)}</b><span className="block text-base text-sekunder">{s.nomor}{g && `, garansi sampai ${formatPanjang(g.sampai)}`}</span></li>; })}</ul></section>}
      {p.klaim.length > 0 && <section aria-label="Klaim garansi" className="grid gap-3"><h3 className="text-lg font-extrabold">Klaim garansi</h3>{p.klaim.map((k) => <Klaim key={k.id + k.status} p={p} k={k} nama={sebut(k.perangkat)} ubah={ubah} onBeres={onBeres} />)}</section>}
      {ubah && garansi.length > 0 && (klaim ? <FormKlaim p={p} pilihan={garansi.map((g) => g.perangkat)} sebut={sebut} onBeres={() => { aturKlaim(false); onBeres('Klaimnya udah dicatat'); }} /> : <Button variant="secondary" onClick={() => aturKlaim(true)}>Catat klaim garansi</Button>)}
      <section aria-label="Perjalanan pesanan"><h3 className="pb-2 text-lg font-extrabold">Perjalanannya</h3><ol className="grid gap-2">{p.riwayat.toReversed().map((r, n) => <li key={n} className="leading-snug"><b>{STATUS[r.status][1]}</b><span className="block text-base text-sekunder">{r.oleh}, {kapan(r.waktu)}{r.ket && `. ${r.ket}`}</span></li>)}</ol></section>
    </>
  );
}
/** Pesanan dari pelanggan. Harganya dari daftar barang, yang diisi cuma ongkirnya. */
function Hargai({ p, onBeres }: { p: PesananPerangkat; onBeres: (teks: string) => void }) {
  const [ongkir, aturOngkir] = useState('');
  const [yakin, aturYakin] = useState(false);
  const [tolak, aturTolak] = useState(false);
  const [tempo] = useState(() => new Date(Date.now() + 3 * 86400000).toLocaleDateString('sv'));
  if (tolak) return <Formulir tombol="Tolak pesanan" ragam="destructive" kirim={(d) => layanan.tolakPesanan(p.id, d('alasan'))} onBeres={() => onBeres('Pesanannya ditolak')}>{(s) => <IsianPanjang label="Kenapa?" name="alasan" bantu="Pelanggan bisa baca ini." maxLength={200} salah={s.alasan} />}</Formulir>;
  return <>
    <Formulir tombol="Kirim harganya" kirim={(d) => layanan.hargaiPesanan(p.id, { ongkir, jatuh_tempo: d('jatuh_tempo'), ...(yakin && { yakin }) })} onBeres={() => onBeres('Harganya udah dikirim, tinggal nunggu dibayar')}>{(s) => <>
      {s.barang && <p role="alert" className="rounded-2xl bg-peach px-5 py-4">{s.barang} Isi harganya dulu di Barang dan stok, terus nyalain Dijual.</p>}
      {(s.yakin || yakin) && <div className="grid gap-3 rounded-3xl bg-krem p-4"><p role="alert" className="px-1">{s.yakin ?? 'Pelanggan udah punya alat pasangannya.'}</p><Saklar nama="Pelanggan udah punya alatnya" nyala={yakin} onUbah={aturYakin} /></div>}
      <Isian label="Ongkir" name="ongkir" inputMode="numeric" value={ongkir && rupiah(Number(ongkir))} onChange={(e) => aturOngkir(angkaSaja(e.target.value).slice(0, 9))} salah={s.ongkir} bantu="Kalau gratis, isi 0." />
      <Isian label="Jatuh tempo" name="jatuh_tempo" type="date" defaultValue={tempo} salah={s.jatuh_tempo} />
    </>}</Formulir>
    <Button variant="ghost" className="text-bahaya" onClick={() => aturTolak(true)}>Tolak pesanan</Button>
  </>;
}
function FormKlaim({ p, pilihan, sebut, onBeres }: { p: PesananPerangkat; pilihan: string[]; sebut: (id: string) => string; onBeres: () => void }) {
  const opsi = pilihan.flatMap((id) => { const s = p.seri.filter((x) => x.perangkat === id); return s.length ? s.map((x) => ({ nilai: `${id}|${x.nomor}`, teks: `${sebut(id)}, ${x.nomor}` })) : [{ nilai: `${id}|`, teks: sebut(id) }]; });
  return <Formulir tombol="Simpan klaim" kirim={(d) => { const [perangkat, seri] = d('barang').split('|'); return layanan.klaimGaransi(p.id, { perangkat: perangkat!, seri: seri ?? '', masalah: d('masalah') }); }} onBeres={onBeres}>{(s) => <><IsianPilih label="Barang yang mana?" name="barang" salah={s.perangkat ?? s.seri}>{opsi.map((o) => <option key={o.nilai} value={o.nilai}>{o.teks}</option>)}</IsianPilih><IsianPanjang label="Masalahnya apa?" name="masalah" maxLength={300} salah={s.masalah} /></>}</Formulir>;
}
function Klaim({ p, k, nama, ubah, onBeres }: { p: PesananPerangkat; k: KlaimGaransi; nama: string; ubah: boolean; onBeres: (teks: string) => void }) {
  const [hasil, aturHasil] = useState<KlaimGaransi['status']>('diperbaiki');
  return (
    <div className="grid gap-4 rounded-3xl bg-abu p-5">
      <div className="flex items-start justify-between gap-3"><span className="leading-snug"><b>{nama}{k.seri && `, ${k.seri}`}</b><span className="block text-base text-sekunder">{kapan(k.waktu)}. {k.masalah}</span></span><Lencana nada={KLAIM[k.status][0]}>{KLAIM[k.status][1]}</Lencana></div>
      {k.jawaban && <p>{k.jawaban}{k.seri_baru && ` Seri penggantinya ${k.seri_baru}.`}</p>}
      {ubah && k.status === 'dicek' && <Formulir tombol="Kirim jawaban" ragam="secondary" kirim={(d) => layanan.jawabKlaim(p.id, k.id, { status: hasil, jawaban: d('jawaban'), seri_baru: d('seri_baru') })} onBeres={() => onBeres('Klaimnya udah dijawab')}>{(s) => <>
        <IsianPilih label="Hasilnya" name="status" value={hasil} onChange={(e) => aturHasil(e.target.value as KlaimGaransi['status'])} salah={s.status}>{(['diperbaiki', 'diganti', 'ditolak'] as const).map((x) => <option key={x} value={x}>{KLAIM[x][1]}</option>)}</IsianPilih>
        {hasil === 'diganti' && k.seri && <Isian label="Nomor seri pengganti" name="seri_baru" autoComplete="off" maxLength={40} salah={s.seri_baru} />}
        <IsianPanjang label="Penjelasan buat pelanggan" name="jawaban" maxLength={300} salah={s.jawaban} />
      </>}</Formulir>}
    </div>
  );
}

function SetKomplit() {
  const barang = usePilihan('perangkat');
  const pola = usePilihan('pola');
  const sebut = (id: string) => barang.find((b) => b.id === id)?.nama ?? id;
  const kolom: Kolom<SetPerangkat>[] = [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 }, { n: 'untuk', label: 'Cocok buat siapa?', jenis: 'panjang', maks: 160 },
    { n: 'isi', gambar: (x, ubah, s) => <fieldset className="grid gap-2"><legend className="pb-3 font-bold">Isinya</legend>{barang.map((b) => <Jumlah key={b.id} nama={b.nama} ket={b.harga ? rupiah(Number(b.harga)) : 'Belum ada harga'} n={x.isi[b.id] ?? 0} onUbah={(n) => ubah({ isi: ubahIsi(x.isi, b.id, n) })} />)}<p role="alert" className="font-bold text-bahaya">{s.isi}</p></fieldset> },
    { n: 'harga', label: 'Harga set', jenis: 'uang', opsional: true, bantu: 'Kosongin kalau mau dijumlah dari isinya.' },
    { n: 'pola', label: 'Ditawarin ke cara kerja', jenis: 'banyak', opsi: pola.map((p) => ({ nilai: p.id, teks: p.nama })) }, { n: 'dijual', label: 'Dijual', jenis: 'saklar' },
  ];
  return <KelolaKoleksi koleksi="set" tambah="Tambah set" kosong={{ nama: '', untuk: '', isi: {}, harga: null, pola: [], dijual: false }} kolom={() => kolom} cari={(x) => `${x.nama} ${x.untuk}`} baris={(x) => { const h = hargaSet(barang, x); return { judul: x.nama, ket: `${x.untuk}. Isinya ${Object.entries(x.isi).map(([id, n]) => (n > 1 ? `${n} ${sebut(id)}` : sebut(id))).join(', ')}.`, depan: <Huruf teks={x.nama.replace(/^Set /, '')} mati={!x.dijual} />, kanan: <>{h ? <b>{rupiah(h)}</b> : <span className="text-base text-sekunder">Harga belum lengkap</span>}{!x.dijual && <Nggak />}</> }; }} />;
}
function Barang() {
  const semua = usePilihan('perangkat');
  const kolom: Kolom<PerangkatAdmin>[] = [
    { n: 'nama', label: 'Nama', jenis: 'teks', maks: 60 }, { n: 'guna', label: 'Buat apa?', jenis: 'panjang', maks: 160 }, { n: 'harga', label: 'Harga', jenis: 'uang', opsional: true }, { n: 'stok', label: 'Stok', jenis: 'angka', opsional: true, bantu: 'Kosongin kalau nggak mau dihitung.' }, { n: 'dijual', label: 'Dijual', jenis: 'saklar' },
    { n: 'garansi_bulan', label: 'Garansi berapa bulan?', jenis: 'angka', bantu: 'Isi 0 kalau nggak ada.' }, { n: 'berseri', label: 'Punya nomor seri', jenis: 'saklar', bantu: 'Nomornya diisi waktu pesanan disiapin.' },
    { n: 'cocok', gambar: (x, ubah, s) => <IsiCocok x={x} semua={semua} ubah={ubah} salah={s.cocok} /> },
  ];
  return <KelolaKoleksi koleksi="perangkat" tambah="Tambah barang" kosong={{ nama: '', guna: '', harga: null, stok: null, dijual: false, cocok: [], garansi_bulan: 0, berseri: false }} kolom={() => kolom} cari={(p) => p.nama} baris={(p) => ({ judul: p.nama, ket: [p.guna, p.garansi_bulan > 0 && `Garansi ${p.garansi_bulan} bulan.`].filter(Boolean).join(' '), depan: <Huruf teks={p.nama} mati={!p.dijual} />, kanan: <>{p.harga && <b>{rupiah(Number(p.harga))}</b>}{!p.dijual ? <Nggak /> : p.stok !== null ? (p.stok ? <span className="text-base text-sekunder">Sisa {angka(p.stok)}</span> : <Lencana nada="penting">Habis</Lencana>) : undefined}</> })} />;
}
function IsiCocok({ x, semua, ubah, salah }: { x: PerangkatAdmin; semua: PerangkatAdmin[]; ubah: (p: Partial<PerangkatAdmin>) => void; salah?: string }) {
  return <PilihBanyak label="Cuma jalan sama" bantu="Misalnya kertas 80 mm sama printer 80 mm. Kosongin kalau bebas." opsi={semua.filter((p) => p.id !== x.id).map((p) => ({ nilai: p.id, teks: p.nama }))} nilai={x.cocok ?? []} onUbah={(cocok) => ubah({ cocok })} salah={salah} />;
}
