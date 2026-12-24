'use client';
import { Isian } from '@bantu/ui/components/isian';
import { kabari } from '@bantu/ui/components/kabar';
import { angkaSaja, Formulir } from './alat';
import { layanan } from './layanan';
import { useRuang } from './ruang';

export function BukaKasir({ onBeres }: { onBeres: () => void }) {
  const { cabang } = useRuang();
  return (
    <Formulir tombol="Buka kasir" kirim={(d) => layanan.bukaShift(cabang, angkaSaja(d('modal_awal')))} onBeres={() => { kabari('Kasirnya udah kebuka. Semangat jualannya!'); onBeres(); }}>
      {(salah) => <Isian label="Uang awal di laci" name="modal_awal" inputMode="numeric" autoComplete="off" placeholder="Rp0" bantu="Uang kembalian yang udah ada sebelum jualan. Kosong? Tulis 0." salah={salah.modal_awal} />}
    </Formulir>
  );
}
