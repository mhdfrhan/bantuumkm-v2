'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { Bilah, Cari } from '@bantu/ui/components/alat';
import { kapan } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { IsianPanjang, IsianPilih } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import { cn } from '@bantu/ui/lib/utils';
import { sesiKini } from '@bantu/data/atur-usaha';
import { KELOMPOK_BANTUAN } from '@bantu/data/pengaturan';
import type { SuratSitus, Tiket } from '@bantu/data/tipe-admin';
import { Judul, Saklar, Saring } from '@/komponen/alat';
import { FormKoleksi } from '@/komponen/koleksi';
import { SesiAturUsaha } from '@/komponen/sesi-atur';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, useKoleksi, usePilihan } from '@/komponen/ruang';
import { PertanyaanWa } from './tanya-wa';

const STATUS = { baru: ['Baru', 'penting'], proses: ['Ditangani', 'tunggu'], tunggu: ['Nunggu pelanggan', 'biasa'], selesai: ['Selesai', 'aman'] } as const;
/** Sama dengan pilihan di dashboard pelanggan, ditambah Jasa yang dibikin sistem. */
const KELOMPOK = [...KELOMPOK_BANTUAN.filter((x) => x !== 'Lainnya'), 'Jasa', 'Lainnya'].map((x) => ({ nilai: x, teks: x }));

export function HalamanTiket() {
  const { boleh } = useAdmin();
  const dari = useKoleksi('tiket');
  const usaha = useAmbil('usaha', () => layanan.daftarUsaha()).data ?? [];
  const [status, aturStatus] = useState<'aktif' | 'punyaku' | 'situs' | 'wa' | Tiket['status']>(useSearchParams().get('bagian') === 'wa' ? 'wa' : 'aktif');
  const surat = useAmbil('surat', () => layanan.daftarSurat());
  const [teks, aturTeks] = useState('');
  const [buka, aturBuka] = useState<string | null>(useSearchParams().get('buka'));
  const [baru, aturBaru] = useState(false);
  const { sesi } = useAdmin();
  const duluan = (x: Tiket) => x.status !== 'selesai' && !!usaha.find((u) => u.id === x.usaha_id)?.didahulukan;
  const nama = (id: string | null) => usaha.find((u) => u.id === id)?.profil.nama ?? 'Belum terhubung ke usaha';
  return (
    <>
      <Judul ket="Keluhan dan pertanyaan dari pelanggan.">Tiket</Judul>
      <Ambil dari={dari}>{(semua) => {
        const t = teks.trim().toLowerCase();
        const isi = semua.filter((x) => (status === 'aktif' ? x.status !== 'selesai' : status === 'punyaku' ? x.petugas === sesi.anggota.id && x.status !== 'selesai' : x.status === status) && (!t || `${x.nomor} ${x.judul} ${nama(x.usaha_id)}`.toLowerCase().includes(t))).sort((a, b) => Number(b.tingkat === 'penting') - Number(a.tingkat === 'penting') || Number(duluan(b)) - Number(duluan(a)));
        const dibuka = semua.find((x) => x.id === buka);
        return (
          <>
            <Bilah><Cari nilai={teks} onUbah={aturTeks} teks="Judul, nomor, atau usaha" />{boleh('tiket', 'ubah') && <Button onClick={() => aturBaru(true)}><PlusIcon />Catat keluhan</Button>}</Bilah>
            <Saring label="Status tiket" nilai={status} onUbah={aturStatus} opsi={[{ nilai: 'aktif', teks: 'Belum selesai' }, { nilai: 'punyaku', teks: 'Punyaku' }, ...(Object.keys(STATUS) as Tiket['status'][]).map((s) => ({ nilai: s, teks: STATUS[s][0] })), { nilai: 'situs', teks: 'Dari situs' }, { nilai: 'wa', teks: 'Dari WA' }]} />
            {status === 'situs' ? <DariSitus dari={surat} teks={t} /> : status === 'wa' ? <PertanyaanWa pilih={(x) => x.sebab === 'minta_tim' && (!t || `${x.tanya} ${x.nomor ?? ''}`.toLowerCase().includes(t))} kosong={<Keadaan gambar="label" judul={t ? 'Nggak ketemu' : 'Nggak ada yang nunggu'}>{t ? 'Coba kata lain.' : 'Orang yang minta dibalas tim di WA muncul di sini.'}</Keadaan>} /> : isi.length ? <Daftar>{isi.map((x, n) => <Baris key={x.id} n={Math.min(n, 12)} onTekan={() => aturBuka(x.id)} judul={x.judul} ket={`${nama(x.usaha_id)}, ${kapan(x.pesan.at(-1)?.waktu ?? x.dibuat)}`} kanan={<><Lencana nada={STATUS[x.status][1]}>{STATUS[x.status][0]}</Lencana>{x.status !== 'selesai' && (x.tingkat === 'penting' ? <Lencana nada="penting">Mendesak</Lencana> : duluan(x) && <Lencana nada="biasa">Didahulukan</Lencana>)}</>} />)}</Daftar> : <Keadaan gambar="kopi" judul="Nggak ada tiket">Belum ada yang perlu dibalas di sini.</Keadaan>}
            <Panel buka={!!dibuka} onBuka={() => aturBuka(null)} judul={dibuka?.judul ?? 'Tiket'} ket={dibuka ? `${dibuka.nomor}, ${dibuka.kelompok}` : undefined}>{dibuka && <IsiTiket key={dibuka.id} t={dibuka} nama={nama(dibuka.usaha_id)} onUbah={dari.ulang} />}</Panel>
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={aturBaru} judul="Catat keluhan" ket="Buat yang lapor lewat WA atau telepon.">{baru && <FormKoleksi koleksi="tiket" awal={null} kosong={{ judul: '', kelompok: 'Data usaha', tingkat: 'biasa', status: 'baru', usaha_id: null, petugas: sesi.anggota.id, pesan: [] }} onBeres={() => { aturBaru(false); dari.ulang(); }} kolom={[
        { n: 'judul', label: 'Masalahnya apa?', jenis: 'teks' }, { n: 'usaha_id', gambar: (x, ubah) => <IsianPilih label="Usahanya" value={x.usaha_id ?? ''} onChange={(e) => ubah({ usaha_id: e.target.value || null })}><option value="">Belum tahu</option>{usaha.map((u) => <option key={u.id} value={u.id}>{u.profil.nama}</option>)}</IsianPilih> },
        { n: 'kelompok', label: 'Soal apa?', jenis: 'pilih', opsi: KELOMPOK }, { n: 'tingkat', label: 'Seberapa penting?', jenis: 'pilih', opsi: [{ nilai: 'biasa', teks: 'Biasa' }, { nilai: 'penting', teks: 'Mendesak' }] },
      ]} />}</Panel>
    </>
  );
}
/** Isinya ditulis orang luar, jadi tampil sebagai tulisan biasa. Nomor dan tautannya sengaja nggak bisa ditekan. */
function DariSitus({ dari, teks }: { dari: ReturnType<typeof useAmbil<SuratSitus[]>>; teks: string }) {
  const { boleh, jalankan } = useAdmin();
  const [buka, aturBuka] = useState<string | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const tandai = async (x: SuratSitus) => {
    aturSibuk(true);
    const h = await jalankan(() => layanan.tandaiSurat(x.id, !x.selesai));
    aturSibuk(false);
    if (!h.ok) return ingatkan(h.galat.pesan);
    kabari(x.selesai ? 'Pesannya dibuka lagi' : 'Pesannya selesai');
    aturBuka(null); dari.ulang();
  };
  return <Ambil dari={dari}>{(semua) => {
    const isi = semua.filter((x) => !teks || `${x.nama} ${x.usaha ?? ''} ${x.pesan}`.toLowerCase().includes(teks));
    const x = semua.find((y) => y.id === buka);
    return (
      <>
        {isi.length ? <Daftar>{isi.map((y, n) => <Baris key={y.id} n={Math.min(n, 12)} onTekan={() => aturBuka(y.id)} judul={y.nama} ket={`${y.topik === 'modul' ? 'Modul khusus' : 'Pertanyaan'}, ${kapan(y.waktu)}`} kanan={<Lencana nada={y.selesai ? 'aman' : 'penting'}>{y.selesai ? 'Selesai' : 'Belum dibalas'}</Lencana>} />)}</Daftar> : <Keadaan gambar="label" judul={teks ? 'Nggak ketemu' : 'Belum ada pesan'}>{teks ? 'Coba kata lain.' : 'Pesan dari halaman Kontak dan Modul khusus masuk ke sini.'}</Keadaan>}
        <Panel buka={!!x} onBuka={() => aturBuka(null)} judul={x?.nama ?? 'Pesan'} ket={x ? kapan(x.waktu) : undefined}>{x && <>
          <dl className="grid gap-4"><div><dt className="font-semibold text-sekunder">Balas ke</dt><dd className="text-xl font-bold wrap-anywhere">{x.balas}</dd></div>{x.usaha && <div><dt className="font-semibold text-sekunder">Usahanya</dt><dd className="font-bold wrap-anywhere">{x.usaha}</dd></div>}</dl>
          <p className="rounded-3xl bg-abu px-5 py-4 whitespace-pre-wrap wrap-anywhere">{x.pesan}</p>
          <p className="text-sekunder">Balasannya lewat WA atau email, bukan dari sini. Kalau isinya nyuruh buka tautan atau kirim data, jangan diikuti.</p>
          {x.selesai && <p className="text-sekunder">Diselesaikan {x.selesai.oleh}, {kapan(x.selesai.waktu)}. Dihapus sendiri 180 hari sesudahnya.</p>}
          {boleh('tiket', 'ubah') && <Button variant={x.selesai ? 'secondary' : 'default'} disabled={sibuk} onClick={() => tandai(x)}>{x.selesai ? 'Buka lagi' : 'Tandai udah dibalas'}</Button>}
        </>}</Panel>
      </>
    );
  }}</Ambil>;
}
function IsiTiket({ t, nama, onUbah }: { t: Tiket; nama: string; onUbah: () => void }) {
  const { boleh, khusus, jalankan, sesi } = useAdmin();
  const orang = usePilihan('anggota').filter((a) => a.aktif);
  const [teks, aturTeks] = useState('');
  const [dalam, aturDalam] = useState(false);
  const khususnya = usePilihan('khusus').find((k) => k.tiket === t.id);
  const [sibuk, aturSibuk] = useState(false);
  const bisa = boleh('tiket', 'ubah');
  const kirim = async (isi: Partial<Tiket>, kabar?: string) => { aturSibuk(true); const h = await jalankan(() => layanan.simpan('tiket', t.id, isi)); aturSibuk(false); if (!h.ok) { ingatkan(h.galat.pesan); return false; } if (kabar) kabari(kabar); onUbah(); return true; };
  const balas = async () => { if (!teks.trim()) return; const pesan = [...t.pesan, { id: '', waktu: '', dari: 'tim' as const, oleh: '', isi: teks, dalam }]; if (await kirim(dalam ? { pesan } : { pesan, status: 'tunggu', petugas: t.petugas ?? sesi.anggota.id }, dalam ? 'Catatannya disimpan' : 'Balasannya disimpan')) aturTeks(''); };
  return (
    <>
      {t.usaha_id && <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-abu py-3 pr-3 pl-5"><b>{nama}</b>{boleh('usaha') && <Button asChild size="sm"><Link href={`/usaha/${t.usaha_id}?bagian=${khusus('data_usaha') ? 'data' : 'langganan'}`}>{khusus('data_usaha') ? 'Benerin datanya' : 'Lihat usahanya'}</Link></Button>}</div>}
      {t.kelompok === 'Modul khusus' && boleh('paket') && <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-biru py-3 pr-3 pl-5"><b>{khususnya ? khususnya.nama : 'Belum ada tawarannya'}</b><Button asChild size="sm"><Link href={`/paket?bagian=khusus${khususnya ? `&buka=${khususnya.id}` : ''}`}>{khususnya?.status === 'baru' ? 'Bikin tawaran' : 'Lihat tawarannya'}</Link></Button></div>}
      <SesiAturUsaha t={t} bisa={bisa} onUbah={onUbah} />
      <ol className="grid gap-3" aria-label="Obrolan">{t.pesan.map((p) => <li key={p.id} className={cn('max-w-[88%] rounded-3xl px-5 py-3.5', p.dalam ? 'justify-self-end bg-krem' : p.dari === 'tim' ? 'justify-self-end bg-mint' : 'justify-self-start bg-abu')}><p className="whitespace-pre-wrap">{p.isi}</p><p className="pt-1 text-[0.9375rem] text-sekunder">{p.dalam && 'Catatan tim. '}{p.oleh}, {kapan(p.waktu)}</p></li>)}</ol>
      {bisa && <>
        <div className="grid gap-3"><IsianPanjang label={dalam ? 'Catatan buat tim' : 'Balasan'} value={teks} maxLength={2000} onChange={(e) => aturTeks(e.target.value)} className="[&_textarea]:min-h-28" /><Saklar nama="Cuma buat tim" ket="Pelanggan nggak lihat." nyala={dalam} onUbah={aturDalam} /><Button size="lg" disabled={sibuk || !teks.trim()} onClick={balas}>{dalam ? 'Simpan catatan' : 'Kirim balasan'}</Button></div>
        <div className="grid gap-4 border-t-2 border-abu pt-5 sm:grid-cols-2">
          <IsianPilih label="Status" value={t.status} disabled={sibuk} onChange={(e) => kirim({ status: e.target.value as Tiket['status'] }, 'Statusnya diganti')}>{(Object.keys(STATUS) as Tiket['status'][]).map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}</IsianPilih>
          <IsianPilih label="Yang nanganin" value={t.petugas ?? ''} disabled={sibuk} onChange={(e) => kirim({ petugas: e.target.value || null }, 'Petugasnya diganti')}><option value="">Belum ada</option>{orang.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</IsianPilih>
        </div>
        {t.status !== 'selesai' && !sesiKini(t.sesi) && <Button variant="secondary" disabled={sibuk} onClick={() => kirim({ status: 'selesai' }, 'Tiketnya selesai')}>Tandai selesai</Button>}
      </>}
    </>
  );
}
