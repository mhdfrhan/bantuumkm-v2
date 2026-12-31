import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { idBaru } from '@bantu/data/hitung';
import type { ChatToko, IsiChatToko, PesanChatToko, TokoKu } from '@bantu/data/tipe';
import { kapan } from '@/lib/format';
import { layanan } from '@/lib/layanan';
import { B, Kotak, T, Tombol } from '@/ui/dasar';
import { Baris, Daftar, Keadaan, Lencana, Memuat } from '@/ui/daftar';
import { ingatkan, kabari } from '@/ui/kabar';
import { Gelembung, KetikPesan } from '@/ui/obrolan';
import { Panel } from '@/ui/panel';
import { TombolYakin } from '../alat';
import { Inisial } from '../foto-barang';
import { Ambil, useAmbil, useKabar, useRuang } from '../ruang';
import { useLanjut } from './lanjut';

/** Chat pembeli. Isinya datang lewat kabar langsung dari server, bukan dengan bertanya terus. */
export function DaftarChat({ toko, onUbah, minta }: { toko: TokoKu; onUbah: () => void; /** Langsung dibuka begitu daftarnya datang, dari notifikasi yang ditekan. */ minta?: string }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`chat-toko|${cabang}`, () => layanan.chatToko(cabang));
  const { isi, lagi, sibuk } = useLanjut(dari.data, (lanjut) => layanan.chatToko(cabang, lanjut));
  const [buka, aturBuka] = useState<ChatToko | null>(null);
  const [terbuka, aturTerbuka] = useState(false);
  const [dicari, aturDicari] = useState(minta);
  const ketemu = dicari ? isi.find((c) => c.id === dicari) : undefined;
  if (ketemu) { aturDicari(undefined); aturBuka(ketemu); aturTerbuka(true); }
  useKabar('chat', dari.ulang);
  return <>
    <Ambil dari={dari}>{() => isi.length ? <><Daftar>{isi.map((c, n) => (
      <Baris key={c.id} n={n} depan={<Inisial nama={c.name || 'Pembeli'} n={n} />} judul={c.name || 'Pembeli'} ket={<T s={16} b={c.unread > 0} w={c.unread ? 'teks' : 'sekunder'} numberOfLines={2}>{c.mine && 'Kamu: '}{c.last}</T>}
        kanan={<><T s={15} w="sekunder">{kapan(c.at)}</T>{c.unread > 0 ? <Lencana nada="penting" teks={`${c.unread} baru`} /> : c.blocked && <Lencana teks="Diblokir" />}</>} onTekan={() => { aturBuka(c); aturTerbuka(true); }} />
    ))}</Daftar>{lagi && <Tombol gaya="putih" luar={{ alignSelf: 'center' }} mati={sibuk} teks={sibuk ? 'Sebentar' : 'Lihat lagi'} onTekan={() => void lagi()} />}</>
      : <Keadaan gambar="hp" judul="Belum ada chat">{!toko.addon ? 'Chat yang pernah masuk bakal ada di sini.' : toko.live ? 'Kalau ada yang nanya dari halaman tokomu, langsung masuk ke sini.' : 'Terbitkan dulu tokomu, nanti pembeli bisa chat dari sana.'}</Keadaan>}</Ambil>
    <Obrolan key={buka?.id} c={buka} terbuka={terbuka} onTutup={() => { aturTerbuka(false); dari.ulang(); onUbah(); }} />
  </>;
}
const KOSONG: IsiChatToko = { name: '', blocked: false, seen: false, items: [] };
function Obrolan({ c, terbuka, onTutup }: { c: ChatToko | null; terbuka: boolean; onTutup: () => void }) {
  const { cabang, boleh } = useRuang();
  const [tulis, aturTulis] = useState('');
  const [sibuk, aturSibuk] = useState(false);
  const [lama, aturLama] = useState<{ items: PesanChatToko[]; next?: string } | null>(null);
  const [blokir, aturBlokir] = useState(c?.blocked ?? false);
  const kirimIni = useRef<{ id: string; text: string } | null>(null);
  const id = c?.id ?? '';
  const dari = useAmbil<IsiChatToko>(`isi-chat|${cabang}|${id}`, () => (id ? layanan.isiChatToko(cabang, id) : Promise.resolve({ ok: true as const, data: KOSONG })));
  useKabar('chat', dari.ulang, terbuka);
  const isi = [...(lama?.items ?? []), ...(dari.data?.items ?? []).filter((m) => !lama?.items.some((x) => x.id === m.id))], ujung = isi.at(-1);
  /* Dianggap kebaca cuma waktu panelnya kebuka dan aplikasinya lagi di depan. */
  useEffect(() => {
    if (!terbuka || ujung?.from !== 'buyer') return;
    const f = () => { if (AppState.currentState === 'active') void layanan.bacaChatToko(cabang, id); };
    f(); const a = AppState.addEventListener('change', f);
    return () => a.remove();
  }, [cabang, id, terbuka, ujung?.id, ujung?.from]);
  const next = lama ? lama.next : dari.data?.next, jawab = boleh('toko_online');
  async function kirim() {
    const text = tulis.trim();
    /* Dikirim ulang dengan nomor yang sama, jadi sinyal putus nggak bikin pesannya dobel. */
    if (kirimIni.current?.text !== text) kirimIni.current = { id: idBaru(), text };
    aturSibuk(true);
    const h = await layanan.balasChatToko(cabang, id, kirimIni.current);
    aturSibuk(false);
    if (!h.ok) { ingatkan(h.galat.pesan); return; }
    kirimIni.current = null; aturTulis('');
    dari.ubah((x) => (x.items.some((m) => m.id === h.data.id) ? x : { ...x, seen: false, items: [...x.items, h.data] }));
  }
  const aturBlok = async (ya: boolean) => { const h = await layanan.blokirChatToko(cabang, id, ya); if (h.ok) { aturBlokir(ya); if (ya) kabari('Pembelinya diblokir'); } else ingatkan(h.galat.pesan); };
  return (
    <Panel buka={terbuka} onBuka={(y) => { if (!y) onTutup(); }} judul={c?.name || 'Pembeli'} ket="Jangan minta kata sandi atau kode OTP pembeli." turun={ujung?.id ?? ''} milikku={ujung?.from === 'shop'}
      kaki={jawab && (blokir ? <Kotak alas="abu" r={22} px={18} py={13}><T rata="center">Pembeli ini lagi diblokir, jadi nggak bisa saling chat.</T></Kotak> : <KetikPesan label="Tulis balasan" contoh="Tulis balasan" maks={1000} nilai={tulis} onUbah={aturTulis} onKirim={() => void kirim()} sibuk={sibuk} />)}>
      {!!next && <Tombol u="kecil" gaya="kedua" luar={{ alignSelf: 'center' }} teks="Pesan sebelumnya" onTekan={async () => { const h = await layanan.isiChatToko(cabang, id, next); if (h.ok) aturLama({ items: [...h.data.items, ...(lama?.items ?? [])], ...(h.data.next && { next: h.data.next }) }); else ingatkan(h.galat.pesan); }} />}
      {!dari.data && !dari.galat ? <Memuat baris={2} /> : isi.map((m) => { const w = m.from === 'shop' ? 'putih' : 'teks'; return <Gelembung key={m.id} dari={m.from === 'shop' ? 'kamu' : 'kami'}><T w={w}>{m.text}</T><T s={15} w={w} rata="right">{m.from === 'shop' && m.sender ? `${m.sender}, ` : ''}{kapan(m.at)}</T></Gelembung>; })}
      {!!dari.galat && !dari.data && <B w="bahaya">{dari.galat.pesan}</B>}
      {dari.data?.seen && ujung?.from === 'shop' && <T s={16} w="sekunder" rata="right">Udah dibaca</T>}
      {jawab && !!id && (blokir ? <Tombol gaya="kedua" luar={{ alignSelf: 'center' }} teks="Buka blokir" onTekan={() => void aturBlok(false)} /> : <TombolYakin teks="Blokir pembeli ini" yakin="Yakin? Dia nggak bisa chat lagi" onYakin={() => aturBlok(true)} />)}
    </Panel>
  );
}
