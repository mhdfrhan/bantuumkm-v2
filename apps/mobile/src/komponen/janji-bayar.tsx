import { habisGaransi, LAMA_BON } from '@bantu/data/alur';
import { Kotak } from '@/ui/dasar';
import { IsianTanggal } from '@/ui/isian';
import { Keping } from '@/ui/pilihan';

/** Kapan bonnya dijanjiin dibayar. Boleh dikosongin. */
export function JanjiBayar({ nilai, onUbah, salah }: { nilai: string; onUbah: (t: string) => void; salah?: string }) {
  return <Kotak gap={8}><IsianTanggal label="Janji bayarnya kapan?" opsional nilai={nilai} onUbah={onUbah} bantu="Di hari itu kamu dikabarin." salah={salah} /><Keping label="Lama janji bayar" alas="abu" nyala="hijau" opsi={LAMA_BON.map((h) => ({ nilai: habisGaransi(h), teks: `${h} hari` }))} nilai={nilai} onUbah={onUbah} /></Kotak>;
}
