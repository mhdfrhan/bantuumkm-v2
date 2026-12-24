import { useRuang } from '@/komponen/ruang';
import { Etalase } from './etalase';
import { Lantai } from './kerja/lantai';

/** Usaha makan mulai dari meja dan pesanannya, yang lain langsung dari barangnya. */
export default function Kasir() {
  return useRuang().bisnis.pola === 'fnb' ? <Lantai /> : <Etalase />;
}
