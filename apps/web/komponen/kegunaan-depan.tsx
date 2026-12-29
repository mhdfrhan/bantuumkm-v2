'use client';
import { useRef, useState } from 'react';
import { Gambar, type NamaGambar } from '@bantu/ui/components/gambar';
import { Pilihan } from '@bantu/ui/components/pilihan';
import { Angka, batasi, majuGulir, PEGAS, rupiah, sedangDiam, useGulir, useTerlihat } from '@bantu/ui/gerak';
import { urut } from './judul';

const TIGA = 'grid-cols-3';

/* Uang laci */
const HARUSNYA = 535000;
const UANG = ['530000', '535000', '540000'] as const;
export function LaciUang() {
  const [uang, atur] = useState<(typeof UANG)[number]>('530000');
  const beda = Number(uang) - HARUSNYA;
  return (
    <div className="lembar__alat lembar__alat--putih">
      <p className="harusnya" data-masuk="naik"><span>Harusnya ada</span><b>{rupiah(HARUSNYA)}</b></p>
      <div data-masuk="naik"><Pilihan nama="laci" label="Uang yang kamu hitung" opsi={UANG.map((n) => ({ nilai: n, teks: rupiah(Number(n)) }))} nilai={uang} onUbah={atur} className="sm:grid-cols-3" /></div>
      <p className="hasil" role="status" data-masuk="naik"><span>{beda === 0 ? 'Pas, selisihnya' : beda < 0 ? 'Kurang' : 'Lebih'}</span> <b><Angka nilai={Math.abs(beda)} lama={800} /></b></p>
    </div>
  );
}

/* Sisa mi berkurang mengikuti guliran */
const KEMASAN: [NamaGambar, string, string][] = [['dus', '1 dus', '40 bungkus'], ['pak', '1 pak', '5 bungkus'], ['mi', 'Satuan', '2 bungkus']];
export function SisaMi() {
  const angka = useRef<HTMLElement>(null);
  const kemasan = useRef<HTMLUListElement>(null);
  useGulir(() => {
    const sisa = String(Math.round(batasi(majuGulir(kemasan.current!, 0.6, 0.34)) * -47 + 200));
    return () => { if (angka.current!.textContent !== sisa) angka.current!.textContent = sisa; };
  }, () => { angka.current!.textContent = '153'; });
  return (
    <>
      <div className="lembar__teks">
        <h3 id="l-stok" data-masuk="naik">Beli per dus, jual per bungkus</h3>
        <p data-masuk="naik">Punya 5 dus mi, isinya 200 bungkus. Laku satu dus, satu pak, sama dua bungkus. Sisanya? Nggak usah hitung sendiri.</p>
        <p className="sisa" data-masuk="naik"><span className="sr-only">Sisa 153 bungkus.</span><span aria-hidden="true">Sisa <b ref={angka}>153</b> bungkus</span></p>
      </div>
      <ul className="kemasan" ref={kemasan}>
        {KEMASAN.map(([g, n, i], k) => <li key={g} style={urut(k)} data-melayang={14 + (k % 3) * 14}><Gambar nama={g} sizes="(max-width: 639px) 90px, 250px" /><b>{n}</b><span>{i}</span></li>)}
      </ul>
    </>
  );
}

/* Hak karyawan mengikuti docs/blueprint-v2/docs/03-akses.md */
type KunciHak = 'omzet' | 'jual' | 'stok' | 'modal' | 'keluar' | 'staf';
const DAFTAR_HAK: [KunciHak, string][] = [['omzet', 'Lihat total penjualan'], ['jual', 'Jualan di kasir'], ['stok', 'Hitung dan terima barang'], ['modal', 'Lihat harga modal'], ['keluar', 'Catat pengeluaran'], ['staf', 'Atur karyawan']];
const HAK = {
  pemilik: { omzet: 'Semua cabang', jual: 'Boleh', stok: 'Boleh', modal: 'Boleh', keluar: 'Boleh', staf: 'Boleh' },
  manajer: { omzet: 'Cabangnya saja', jual: 'Boleh', stok: 'Boleh', modal: 'Kalau diizinkan', keluar: 'Boleh' },
  kasir: { omzet: 'Punya sendiri', jual: 'Boleh' },
  stok: { stok: 'Boleh' },
  keuangan: { omzet: 'Yang ditugaskan', modal: 'Lihat saja', keluar: 'Boleh' },
} satisfies Record<string, Partial<Record<KunciHak, string>>>;
type Peran = keyof typeof HAK;
const PERAN: { nilai: Peran; teks: string }[] = [{ nilai: 'pemilik', teks: 'Pemilik' }, { nilai: 'manajer', teks: 'Manajer' }, { nilai: 'kasir', teks: 'Kasir' }, { nilai: 'stok', teks: 'Bagian stok' }, { nilai: 'keuangan', teks: 'Keuangan' }];
export function HakKaryawan() {
  const [peran, atur] = useState<Peran>('pemilik');
  const daftar = useRef<HTMLUListElement>(null);
  const hak: Partial<Record<KunciHak, string>> = HAK[peran];
  const ganti = (baru: Peran) => {
    const nanti: Partial<Record<KunciHak, string>> = HAK[baru];
    if (!sedangDiam()) DAFTAR_HAK.forEach(([k], i) => {
      if (nanti[k] !== hak[k]) daftar.current!.children[i]!.querySelector('b')!.animate([{ transform: 'scale(0.5)' }, { transform: 'none' }], { duration: 420, delay: i * 35, easing: PEGAS, fill: 'backwards' });
    });
    atur(baru);
  };
  return (
    <>
      <div className="lembar__teks">
        <h3 id="l-staf" data-masuk="naik">Karyawan cuma lihat yang perlu aja</h3>
        <p data-masuk="naik">Kasir nggak bisa lihat harga modal kamu. Coba pilih orangnya, terus lihat bedanya.</p>
        <div data-masuk="naik"><Pilihan nama="peran" label="Siapa yang masuk" labelTersembunyi opsi={PERAN} nilai={peran} onUbah={ganti} alas="putih" className="mt-7 flex max-w-[480px] flex-wrap" kelasOpsi="px-5 max-[359.98px]:px-3.5" /></div>
      </div>
      <div className="lembar__alat lembar__alat--putih">
        <ul className="hak" ref={daftar}>
          {DAFTAR_HAK.map(([k, t]) => <li key={k} className={hak[k] ? undefined : 'tutup'} data-masuk="samping"><span>{t}</span><b>{hak[k] ?? 'Nggak'}</b></li>)}
        </ul>
        <p className="sr-only" role="status">{peran !== 'pemilik' && DAFTAR_HAK.map(([k, t]) => `${t}: ${hak[k] ?? 'Nggak'}`).join('. ')}</p>
      </div>
    </>
  );
}

/* Cabang */
const CABANG = { semua: [3090000, 2101000], pasar: [1850000, 1295000], kampus: [1240000, 806000] } as const;
type Cabang = keyof typeof CABANG;
const PILIH_CABANG: { nilai: Cabang; teks: string }[] = [{ nilai: 'semua', teks: 'Semua' }, { nilai: 'pasar', teks: 'Pasar' }, { nilai: 'kampus', teks: 'Kampus' }];
export function PantauCabang() {
  const [cabang, atur] = useState<Cabang>('semua');
  const grafik = useRef<HTMLDListElement>(null);
  const terlihat = useTerlihat(grafik, 0.45);
  const [jual, modal] = CABANG[cabang];
  const isi: [string, number, string?][] = [['Hasil jualan', jual], ['Modal barangnya', modal, '#9fbcac'], ['Untung kotor', jual - modal, 'var(--terang)']];
  return (
    <>
      <div className="lembar__teks">
        <h3 id="l-cabang" data-masuk="naik">Cabang banyak? Pantau dari satu tempat</h3>
        <p data-masuk="naik">Mau lihat semua atau satu cabang aja, tinggal pilih.</p>
        <div data-masuk="naik"><Pilihan nama="cabang" label="Cabang" labelTersembunyi opsi={PILIH_CABANG} nilai={cabang} onUbah={atur} alas="putih" className={`mt-7 max-w-[480px] ${TIGA}`} /></div>
      </div>
      <div className="lembar__alat">
        <dl className="batang" ref={grafik} data-kosong={!terlihat || undefined}>
          {isi.map(([t, n, warna]) => (
            <div key={t} data-masuk="naik"><dt>{t}</dt><dd><Angka nilai={n} lama={1100} /></dd><span aria-hidden="true" style={{ '--n': n / CABANG.semua[0], background: warna } as React.CSSProperties} /></div>
          ))}
        </dl>
        <p className="sr-only" role="status">{cabang !== 'semua' && `Hasil jualan ${rupiah(jual)}, untung kotor ${rupiah(jual - modal)}.`}</p>
      </div>
    </>
  );
}
