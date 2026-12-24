'use client';
import { useRef, useState } from 'react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Tombol } from '@bantu/ui/components/tombol';
import { Angka, rupiah, useIsoEfek, useTerlihat } from '@bantu/ui/gerak';
import { urut } from './judul';

type Barang = { gambar: NamaGambar; usaha: string; satuan: string; nama: string; harga: number; tanya: string; uangAwal: string; ukuran: [string, string][] };
const BARANG: Barang[] = [
  { gambar: 'beras', usaha: 'Toko Bu Sari', satuan: 'kg', nama: 'Beras', harga: 16000, tanya: 'Berapa banyak?', uangAwal: '10000', ukuran: [['0.1', '100 g'], ['0.25', '250 g'], ['0.5', '500 g'], ['1', '1 kg']] },
  { gambar: 'kopi', usaha: 'Kopi Pojok', satuan: 'gelas', nama: 'Kopi susu', harga: 18000, tanya: 'Berapa gelas?', uangAwal: '50000', ukuran: [['1', '1 gelas'], ['2', '2 gelas'], ['3', '3 gelas'], ['4', '4 gelas']] },
  { gambar: 'cuci', usaha: 'Laundry Bersih', satuan: 'kg', nama: 'Cuci baju', harga: 7000, tanya: 'Berapa kilo?', uangAwal: '50000', ukuran: [['2', '2 kg'], ['3.5', '3,5 kg'], ['5', '5 kg'], ['8', '8 kg']] },
];
const UANG = [{ nilai: 'pas', teks: 'Uang pas' }, { nilai: '10000', teks: 'Rp10.000' }, { nilai: '20000', teks: 'Rp20.000' }, { nilai: '50000', teks: 'Rp50.000' }];
const EMPAT = 'mt-[26px] grid-cols-2 min-[600px]:max-[899.98px]:grid-cols-4 min-[1180px]:grid-cols-4';
const Nomor = ({ n, children }: { n: number; children: string }) => <span className="nomor-langkah"><i aria-hidden="true">{n}</i>{children}</span>;

export function CobaKasir() {
  const [pilih, aturPilih] = useState(0);
  const [banyak, aturBanyak] = useState('0.25');
  const [uang, aturUang] = useState('10000');
  const [lunas, aturLunas] = useState(false);
  const [kabar, aturKabar] = useState(false);
  const nota = useRef<HTMLDivElement>(null);
  const terlihat = useTerlihat(nota);
  const [cetakan, aturCetakan] = useState(0);
  useIsoEfek(() => {
    if (!terlihat) return;
    nota.current!.removeAttribute('data-buka');
    void nota.current!.offsetWidth;
    nota.current!.setAttribute('data-buka', '');
  }, [terlihat, cetakan]);

  const b = BARANG[pilih]!;
  const total = Math.round(b.harga * Number(banyak));
  const bayar = uang === 'pas' ? total : Number(uang);
  const cukup = bayar >= total;
  const gantiBarang = (n: number) => {
    aturPilih(n); aturBanyak(BARANG[n]!.ukuran[1]![0]); aturUang(BARANG[n]!.uangAwal); aturCetakan((c) => c + 1); aturKabar(true);
  };
  return (
    <div className="coba__isi">
      <form className="meja" onSubmit={(e) => {
        e.preventDefault();
        if (lunas) { aturLunas(false); gantiBarang(0); return; }
        if (cukup) { aturLunas(true); aturKabar(true); } else e.currentTarget.querySelector<HTMLInputElement>('input[name="uang"]:checked')?.focus();
      }}>
        <fieldset className="barang" disabled={lunas} data-masuk="naik">
          <legend><Nomor n={1}>Beli apa?</Nomor></legend>
          {BARANG.map((x, n) => (
            <label key={x.nama} data-masuk="muncul">
              <input type="radio" name="barang" checked={n === pilih} onChange={() => gantiBarang(n)} />
              <span><Gambar nama={x.gambar} kecil /><b>{x.nama}</b><small>{rupiah(x.harga)} per {x.satuan}</small></span>
            </label>
          ))}
        </fieldset>
        <div data-masuk="naik"><Pilihan nama="banyak" disabled={lunas} label={<Nomor n={2}>{b.tanya}</Nomor>} opsi={b.ukuran.map(([nilai, teks]) => ({ nilai, teks }))} nilai={banyak} onUbah={(n) => { aturBanyak(n); aturKabar(true); }} className={EMPAT} /></div>
        <div data-masuk="naik"><Pilihan nama="uang" disabled={lunas} label={<Nomor n={3}>Bayarnya berapa?</Nomor>} opsi={UANG} nilai={uang} onUbah={(n) => { aturUang(n); aturKabar(true); }} className={EMPAT} /></div>
        <p className="font-bold text-bahaya not-empty:pt-3" role="alert">{!cukup && `Uangnya kurang ${rupiah(total - bayar)}. Pilih yang lebih gede, ya.`}</p>
        <Tombol type="submit" size="lg" teks={lunas ? 'Pembeli berikutnya' : 'Terima uangnya'} className="mt-[26px] w-full" />
      </form>
      <div className="cetak">
        <div className="cetak__mesin" aria-hidden="true" data-masuk="muncul" />
        <div className="nota" ref={nota} role="group" aria-label="Struk" data-simpan={lunas || undefined}>
          <div className="nota__lipat" style={urut(0)}>
            <p className="nota__kepala"><b>{b.usaha}</b><span>Jl. Melati No. 8</span><span>22 Des 2026, 10.15</span></p>
            <p className="nota__barang"><b>{b.nama}</b><b><Angka nilai={total} lama={520} jeda={cetakan ? 0 : 420} /></b><span>{b.ukuran.find(([n]) => n === banyak)![1]}, {rupiah(b.harga)} per {b.satuan}</span></p>
          </div>
          <dl className="nota__lipat" style={urut(1)}>
            <div className="nota__total"><dt>Total</dt><dd><Angka nilai={total} lama={520} jeda={cetakan ? 0 : 420} /></dd></div>
            <div><dt>Dibayar</dt><dd><Angka nilai={bayar} lama={520} jeda={cetakan ? 0 : 420} /></dd></div>
          </dl>
          <div className="nota__lipat" style={urut(2)}>
            <dl><div className="nota__kembali"><dt>Kembalian</dt><dd>{cukup ? <Angka nilai={bayar - total} lama={520} jeda={cetakan ? 0 : 420} /> : 'Belum cukup'}</dd></div></dl>
            <p className="nota__salam"><span>Makasih, datang lagi ya</span><span className="cap" aria-hidden="true">Lunas</span></p>
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">{kabar && cukup && `${lunas ? 'Lunas. ' : ''}Total ${rupiah(total)}, kembalian ${rupiah(bayar - total)}.`}</p>
    </div>
  );
}
