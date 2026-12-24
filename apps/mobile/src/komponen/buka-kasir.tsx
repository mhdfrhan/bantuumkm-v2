import { layanan } from '@/lib/layanan';
import { angkaSaja } from '@/lib/format';
import { Formulir } from '@/ui/isian';
import { kabari } from '@/ui/kabar';
import { IsianUang } from './alat';
import { useRuang } from './ruang';

export function BukaKasir({ onBeres }: { onBeres: () => void }) {
  const { cabang } = useRuang();
  return <Formulir tombol="Buka kasir" kirim={(d) => layanan.bukaShift(cabang, angkaSaja(d('modal_awal')))} onBeres={() => { kabari('Kasirnya udah kebuka. Semangat jualannya!'); onBeres(); }}>{(salah) => <IsianUang label="Uang awal di laci" name="modal_awal" bantu="Uang kembalian yang udah ada sebelum jualan. Kosong? Tulis 0." salah={salah.modal_awal} />}</Formulir>;
}
