'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PlusIcon } from 'lucide-react';
import { Bilah, Cari } from '@bantu/ui/components/alat';
import { formatPanjang } from '@bantu/data/waktu';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { Isian, IsianPilih } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { Keadaan } from '@bantu/ui/components/keadaan';
import { Panel } from '@bantu/ui/components/panel';
import type { StatusUsaha } from '@bantu/data/tipe-admin';
import { Bagian, Formulir, Judul, Saring, TombolUnduh, useBagian } from '@/komponen/alat';
import { Huruf } from '@/komponen/koleksi';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil, usePilihan } from '@/komponen/ruang';
import { STATUS } from './status';
import { BagianToko } from './toko';

const BAGIAN = [{ kunci: 'usaha', nama: 'Daftar usaha' }, { kunci: 'toko', nama: 'Toko online' }];
export function HalamanUsaha() {
  const kini = useBagian(BAGIAN);
  return <><Judul ket={kini === 'toko' ? 'Lihat dulu halaman dan barangnya sebelum tampil ke pembeli.' : 'Cari usahanya, terus tekan buat ngatur langganan atau benerin datanya.'}>Usaha</Judul><Bagian semua={BAGIAN} kini={kini} />{kini === 'toko' ? <BagianToko /> : <DaftarUsaha />}</>;
}
function DaftarUsaha() {
  const { boleh } = useAdmin();
  const router = useRouter();
  const awal = useSearchParams().get('status');
  const [status, aturStatus] = useState<StatusUsaha | 'semua'>(awal && awal in STATUS ? (awal as StatusUsaha) : 'semua');
  const [teks, aturTeks] = useState('');
  const [baru, bukaBaru] = useState(false);
  const dari = useAmbil('usaha', () => layanan.daftarUsaha());
  return (
    <>
      <Ambil dari={dari}>{(semua) => {
        const t = teks.trim().toLowerCase();
        const isi = semua.filter((u) => (status === 'semua' ? u.status !== 'terhapus' : u.status === status) && (!t || `${u.profil.nama} ${u.profil.pemilik} ${u.profil.nomor_wa} ${u.profil.email} ${u.nama_jenis}`.toLowerCase().includes(t)));
        const ada = (Object.keys(STATUS) as StatusUsaha[]).filter((s) => semua.some((u) => u.status === s));
        return (
          <>
            <Bilah>
              <Cari nilai={teks} onUbah={aturTeks} teks="Nama, pemilik, atau nomor WA" />
              <TombolUnduh apa="daftar-usaha" baris={() => [['Usaha', 'Pemilik', 'Nomor WA', 'Jenis', 'Paket', 'Status', 'Aktif sampai'], ...isi.map((u) => [u.profil.nama, u.profil.pemilik, u.profil.nomor_wa, u.nama_jenis, u.nama_paket, STATUS[u.status].nama, u.berakhir.slice(0, 10)])]} />
              {boleh('usaha', 'ubah') && <Button onClick={() => bukaBaru(true)}><PlusIcon />Daftarin usaha</Button>}
            </Bilah>
            <Saring label="Status" nilai={status} onUbah={aturStatus} opsi={[{ nilai: 'semua', teks: 'Semua' }, ...ada.map((s) => ({ nilai: s, teks: `${STATUS[s].nama} (${semua.filter((u) => u.status === s).length})` }))]} />
            {isi.length ? <Daftar>{isi.map((u, n) => <Baris key={u.id} n={Math.min(n, 12)} onTekan={() => router.push(`/usaha/${u.id}`)} depan={<Huruf teks={u.profil.nama} mati={u.status === 'terhapus'} />} judul={u.profil.nama} ket={`${u.profil.pemilik}, ${u.nama_jenis}`} kanan={<><Lencana nada={STATUS[u.status].nada}>{STATUS[u.status].nama}</Lencana><span className="hidden text-base text-sekunder sm:block">{u.nama_paket}, sampai {formatPanjang(u.berakhir)}</span></>} />)}</Daftar>
              : <Keadaan gambar="toko" judul="Nggak ketemu">Coba kata lain, atau pilih status yang beda.</Keadaan>}
          </>
        );
      }}</Ambil>
      <Panel buka={baru} onBuka={bukaBaru} judul="Daftarin usaha" ket="Langsung dapat masa coba. Pemiliknya bikin kata sandi sendiri.">{baru && <UsahaBaru onBeres={(id) => { bukaBaru(false); kabari('Usahanya udah jadi'); router.push(`/usaha/${id}`); }} />}</Panel>
    </>
  );
}
function UsahaBaru({ onBeres }: { onBeres: (id: string) => void }) {
  const jenis = usePilihan('jenis');
  const kategori = usePilihan('kategori');
  const paket = usePilihan('paket');
  return (
    <Formulir tombol="Daftarin" kirim={(d) => layanan.buatUsaha({ nama: d('nama'), pemilik: d('pemilik'), nomor_wa: d('nomor_wa'), email: d('email'), jenis: d('jenis'), paket: d('paket') })} onBeres={(u) => onBeres(u.id)}>{(salah) => <>
      <Isian label="Nama usaha" name="nama" maxLength={80} autoComplete="off" salah={salah.nama} />
      <Isian label="Nama pemilik" name="pemilik" maxLength={60} autoComplete="off" salah={salah.pemilik} />
      <Isian label="Nomor WA" name="nomor_wa" type="tel" autoComplete="off" placeholder="0812 0000 0000" salah={salah.nomor_wa} />
      <Isian label="Email" name="email" type="email" autoComplete="off" bantu="Tautan buat bikin kata sandinya dikirim ke sini." salah={salah.email} />
      <IsianPilih label="Jenis usaha" name="jenis" defaultValue="" salah={salah.jenis}><option value="" disabled>Pilih dulu</option>{kategori.map((k) => <optgroup key={k.id} label={k.nama}>{jenis.filter((j) => j.kategori === k.id).map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</optgroup>)}</IsianPilih>
      <IsianPilih key={paket.length} label="Paket" name="paket" salah={salah.paket}>{paket.filter((p) => p.dijual).map((p) => <option key={p.id} value={p.id}>{p.nama}, {p.cabang} cabang dan {p.karyawan} karyawan</option>)}</IsianPilih>
    </>}</Formulir>
  );
}
