import { Sampul } from './sampul';

export function Naskah({ judul, ringkas, bab }: { judul: string; ringkas: string; bab: [string, string][] }) {
  return (
    <>
      <Sampul judul={judul}>{ringkas}</Sampul>
      <div className="isi dua dua--isi">
        <nav className="daftar-isi" aria-label="Isi halaman">{bab.map(([a], i) => <a key={a} href={`#b-${i}`} data-masuk="samping">{a}</a>)}</nav>
        <div className="naskah">
          {bab.map(([a, b], i) => <section key={a} id={`b-${i}`} aria-labelledby={`n-${i}`} data-masuk="naik"><h2 id={`n-${i}`}>{a}</h2><p>{b}</p></section>)}
          <p>Ini masih rancangan per 22 Desember 2026. Isi akhirnya kami cek dulu sebelum layanan dibuka.</p>
        </div>
      </div>
    </>
  );
}
