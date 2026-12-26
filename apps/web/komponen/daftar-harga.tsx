'use client';
import { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { TombolTautan } from '@bantu/ui/components/tombol';
import { PaketKhusus } from './paket-khusus';
import { paketDijual, PENGATURAN } from '@bantu/data/pengaturan';
import { Gambar } from '@bantu/ui/components/gambar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Angka, rupiah } from '@bantu/ui/gerak';

const MASA = [{ nilai: '1', teks: '1 bulan', ket: 'per bulan' }, { nilai: '6', teks: '6 bulan', ket: 'untuk 6 bulan' }, { nilai: '12', teks: '12 bulan', ket: 'untuk 12 bulan' }] as const;
type Masa = (typeof MASA)[number]['nilai'];

/** Tiap paket dapat semua yang ada di paket sebelumnya, jadi yang ditulis cuma tambahannya. */
function IsiPaket() {
  const tambah = (nama: string) => PENGATURAN.fiturPaket.filter((f) => f.paket === nama);
  return (
    <div className="isi-paket">
      <h3 data-masuk="naik">Isinya apa aja?</h3>
      <ul>
        <li data-masuk="naik"><h4>Semua paket</h4><ul>{PENGATURAN.dasarPaket.map((t) => <li key={t.nama}><CheckIcon aria-hidden strokeWidth={3} /><span><b>{t.nama}</b>{t.guna}</span></li>)}</ul></li>
        {paketDijual().map((p, n) => tambah(p.nama).length > 0 && <li key={p.kunci} data-masuk="naik"><h4>{p.nama}, ditambah</h4><ul>{tambah(p.nama).map((f) => <li key={f.kunci}><CheckIcon aria-hidden strokeWidth={3} /><span><b>{f.nama}</b>{f.guna}</span></li>)}</ul>{n === 1 && <p>Yang muncul cuma yang cocok sama jenis usahamu.</p>}</li>)}
      </ul>
    </div>
  );
}

export function DaftarHarga() {
  const [masa, atur] = useState<Masa>('1');
  const bulan = Number(masa) as 1 | 6 | 12;
  const { ket } = MASA.find((m) => m.nilai === masa)!;
  return (
    <section className="isi" id="paket" aria-label="Pilihan paket">
      <div data-masuk="naik"><Pilihan nama="masa" label="Lama langganan" labelTersembunyi opsi={MASA} nilai={masa} onUbah={atur} className="mx-auto max-w-[460px] grid-cols-3" /></div>
      <ul className="paket">
        {paketDijual().map((p) => (
          <li key={p.kunci} data-masuk="naik">
            <div><h3>{p.nama}</h3><p>{p.isi}</p></div>
            <div><b><Angka nilai={p.harga[bulan]} lama={900} /></b><span>{bulan === 1 ? ket : `${ket}, sekitar ${rupiah(Math.round(p.harga[bulan] / bulan / 1000) * 1000)} sebulan`}</span></div>
          </li>
        ))}
      </ul>
      <IsiPaket />
      <PaketKhusus><p className="khusus__aksi"><TombolTautan teks="Lihat cara kerjanya" href="/modul-khusus" variant="terang" /></p></PaketKhusus>
      <p className="pesan"><Gambar nama="label" kecil />Harganya masih rancangan ya, jadi bisa berubah sebelum pendaftaran dibuka.</p>
      <p className="sr-only" role="status">{masa !== '1' && `Harga ${ket} ditampilkan.`}</p>
    </section>
  );
}
