import Link from 'next/link';
import { Logo } from '@bantu/ui/components/gambar';
import { KAKI } from '@/isi/menu';
import { KataBesar } from './kata-besar';

export function Kaki() {
  return (
    <footer className="kaki">
      <div className="kaki__atas">
        <div className="kaki__merek" data-masuk="naik">
          <Link href="/" aria-label="Ke halaman depan BantuUMKM"><Logo /></Link>
          <p>Catat jualan, stok, dan uang usahamu di satu aplikasi.</p>
        </div>
        <nav aria-label="Menu kaki halaman">
          {KAKI.map((k) => <div key={k.judul} data-masuk="naik"><p>{k.judul}</p>{k.isi.map((l) => <Link key={l.href} href={l.href}>{l.teks}</Link>)}</div>)}
        </nav>
      </div>
      <KataBesar />
      <p>© 2026 BantuUMKM</p>
    </footer>
  );
}
