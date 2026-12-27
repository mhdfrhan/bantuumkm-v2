import type { Kotak } from '@bantu/data/putus';
/** Browser nggak punya tempat simpan yang terkunci, jadi versi web nggak bisa jualan tanpa internet. */
export const bukaKotak = async (_cabang: string): Promise<Kotak | null> => null;
