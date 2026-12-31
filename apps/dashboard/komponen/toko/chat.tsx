'use client';
import { useEffect, useRef, useState } from 'react';
import { BanIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Baris, Daftar, Lencana } from '@bantu/ui/components/daftar';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Keadaan, Memuat } from '@bantu/ui/components/keadaan';
import { Gelembung, KetikPesan, UjungObrolan } from '@bantu/ui/components/obrolan';
import { Panel } from '@bantu/ui/components/panel';
import { idBaru } from '@bantu/data/hitung';
import type { ChatToko, IsiChatToko, PesanChatToko, TokoKu } from '@bantu/data/tipe';
import { kapan, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAmbil, useKabar, useRuang } from '@/komponen/ruang';
import { useLanjut } from './lanjut';

/** Chat pembeli. Isinya datang lewat kabar langsung dari server, bukan dengan bertanya terus. */
export function DaftarChat({ toko, onUbah }: { toko: TokoKu; onUbah: () => void }) {
  const { cabang } = useRuang();
  const dari = useAmbil(`chat-toko|${cabang}`, () => layanan.chatToko(cabang));
  const { isi, lagi, sibuk } = useLanjut(dari.data, (lanjut) => layanan.chatToko(cabang, lanjut));
  const [buka, aturBuka] = useState<ChatToko | null>(null);
  const [terbuka, aturTerbuka] = useState(false);
  useKabar('chat', dari.ulang);
  return <>
    <Ambil dari={dari}>{() => isi.length ? <div className="grid gap-4"><Daftar>{isi.map((c, n) => (
      <Baris key={c.id} n={n} depan={<span aria-hidden className="grid size-13 shrink-0 place-items-center rounded-full bg-mint text-xl font-extrabold">{c.name[0]?.toUpperCase() ?? '?'}</span>} judul={c.name || 'Pembeli'} ket={<span className={c.unread ? 'line-clamp-2 font-bold text-teks' : 'line-clamp-2'}>{c.mine && 'Kamu: '}{c.last}</span>}
        kanan={<><span className="text-base text-sekunder">{kapan(c.at)}</span>{c.unread > 0 ? <Lencana nada="penting">{c.unread} baru</Lencana> : c.blocked && <Lencana>Diblokir</Lencana>}</>} onTekan={() => { aturBuka(c); aturTerbuka(true); }} />
    ))}</Daftar>{lagi && <Button variant="putih" className="justify-self-center" disabled={sibuk} onClick={() => void lagi()}>{sibuk ? 'Sebentar' : 'Lihat lagi'}</Button>}</div>
      : <Keadaan gambar="hp" judul="Belum ada chat">{!toko.addon ? 'Chat yang pernah masuk bakal ada di sini.' : toko.live ? 'Kalau ada yang nanya dari halaman tokomu, langsung masuk ke sini.' : 'Terbitkan dulu tokomu, nanti pembeli bisa chat dari sana.'}</Keadaan>}</Ambil>
    <Obrolan key={buka?.id} c={buka} terbuka={terbuka} onTutup={() => { aturTerbuka(false); dari.ulang(); onUbah(); }} />
  </>;
}

function Obrolan({ c, terbuka, onTutup }: { c: ChatToko | null; terbuka: boolean; onTutup: () => void }) {
  const { cabang, boleh } = useRuang();
  const [tulis, aturTulis] = useState('');
  const [sibuk, aturSibuk] = useState(false);
  const [lama, aturLama] = useState<{ items: PesanChatToko[]; next?: string } | null>(null);
  const [blokir, aturBlokir] = useState(c?.blocked ?? false);
  const kirimIni = useRef<{ id: string; text: string } | null>(null);
  const id = c?.id ?? '';
  const dari = useAmbil<IsiChatToko>(`isi-chat|${cabang}|${id}`, () => (id ? layanan.isiChatToko(cabang, id) : Promise.resolve({ ok: true as const, data: { name: '', blocked: false, seen: false, items: [] } })));
  useKabar('chat', dari.ulang, terbuka);
  const baru = dari.data?.items ?? [], isi = [...(lama?.items ?? []), ...baru.filter((m) => !lama?.items.some((x) => x.id === m.id))], ujung = isi.at(-1);
  /* Dianggap kebaca cuma waktu panelnya kebuka dan layarnya kelihatan. */
  useEffect(() => {
    if (!terbuka || ujung?.from !== 'buyer') return;
    const f = () => { if (document.visibilityState === 'visible') void layanan.bacaChatToko(cabang, id); };
    f(); document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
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
  return (
    <Panel buka={terbuka} onBuka={(y) => { if (!y) onTutup(); }} judul={c?.name || 'Pembeli'} ket="Jangan minta kata sandi atau kode OTP pembeli." kaki={jawab && (blokir ? <p className="rounded-3xl bg-abu px-5 py-4 text-center">Pembeli ini lagi diblokir, jadi nggak bisa saling chat.</p> : <KetikPesan label="Tulis balasan" contoh="Tulis balasan" alas="bg-abu" maks={1000} nilai={tulis} onUbah={aturTulis} onKirim={() => void kirim()} sibuk={sibuk} />)}>
      {!dari.data && !dari.galat ? <Memuat baris={3} /> : <div className="grid gap-3">
        {next && <Button variant="secondary" size="sm" className="justify-self-center" onClick={async () => { const h = await layanan.isiChatToko(cabang, id, next); if (h.ok) aturLama({ items: [...h.data.items, ...(lama?.items ?? [])], ...(h.data.next && { next: h.data.next }) }); else ingatkan(h.galat.pesan); }}>Pesan sebelumnya</Button>}
        {isi.map((m) => <Gelembung key={m.id} dari={m.from === 'shop' ? 'kamu' : 'kami'}><span className="whitespace-pre-line">{m.text}</span><span className="block pt-1 text-right text-[0.9375rem] opacity-80">{m.from === 'shop' && m.sender && `${m.sender}, `}{kapan(m.at)}</span></Gelembung>)}
        {dari.data?.seen && ujung?.from === 'shop' && <p className="text-right text-base text-sekunder">Udah dibaca</p>}
        <UjungObrolan kunci={ujung?.id ?? ''} milikku={ujung?.from === 'shop'} />
      </div>}
      {jawab && id && <div className="flex justify-center">{blokir ? <Button variant="secondary" onClick={async () => { const h = await layanan.blokirChatToko(cabang, id, false); if (h.ok) aturBlokir(false); else ingatkan(h.galat.pesan); }}><BanIcon />Buka blokir</Button> : <TombolYakin teks="Blokir pembeli ini" yakin="Yakin? Dia nggak bisa chat lagi" onYakin={async () => { const h = await layanan.blokirChatToko(cabang, id, true); if (h.ok) { aturBlokir(true); kabari('Pembelinya diblokir'); } else ingatkan(h.galat.pesan); }} />}</div>}
    </Panel>
  );
}
