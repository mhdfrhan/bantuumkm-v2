'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Gelembung, KetikPesan, UjungObrolan } from '@bantu/ui/components/obrolan';
import { Isian } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { idBaru } from '@bantu/data/hitung';
import type { LayananPembeli, ObrolanToko } from '@bantu/data/tipe';
import { formatHari, formatJam } from '@bantu/data/waktu';
import { kunciBaru, type Gudang } from './gudang';

/** Chat dikabari server begitu ada balasan, tanpa bertanya terus. Sambungannya cuma dibuka kalau orangnya memang pernah chat. */
export function useChat({ toko, gudang, nyala, terbuka }: { toko: LayananPembeli; gudang: Gudang; nyala: boolean; terbuka: boolean }) {
  const [isi, aturIsi] = useState<ObrolanToko | null>(null);
  const [baru, aturBaru] = useState(false);
  const [putus, aturPutus] = useState(false);
  const [id, aturId] = useState<string | null>(null);
  const buka = useRef(terbuka), pernah = useRef(false);
  const tandai = useCallback((o: ObrolanToko) => {
    const c = gudang.baca().chat, akhir = o.messages.findLast((m) => m.from === 'shop');
    if (!c || !akhir || akhir.id === c.dibaca) { aturBaru(false); return; }
    if (buka.current) { gudang.ubah({ chat: { ...c, dibaca: akhir.id } }); aturBaru(false); } else { aturBaru(true); if (pernah.current) kabari('Ada balasan dari tokonya'); }
    pernah.current = true;
  }, [gudang]);
  const muat = useCallback(async () => {
    const c = gudang.baca().chat;
    if (!c) return;
    const h = await toko.bacaChat({ id: c.id, key: c.key });
    if (h.ok) { aturIsi(h.data); tandai(h.data); }
    /* Chat yang lama nggak dipakai dihapus server. Kuncinya udah nggak berguna, jadi mulai dari awal. */
    else if (h.galat.kode === 'not_found') { gudang.ubah({ chat: undefined }); aturId(null); aturIsi(null); }
  }, [toko, gudang, tandai]);
  useEffect(() => { aturId(gudang.baca().chat?.id ?? null); }, [gudang]);
  useEffect(() => { buka.current = terbuka; if (terbuka && isi) tandai(isi); }, [terbuka, isi, tandai]);
  useEffect(() => {
    const c = gudang.baca().chat;
    if (!nyala || !id || !c) return;
    return toko.dengarChat({ id: c.id, key: c.key }, { berubah: () => void muat(), sambung: (y) => aturPutus(!y) });
  }, [nyala, id, toko, gudang, muat]);

  const kirim = async (teks: string, nama: string, nomor: string): Promise<boolean> => {
    const lama = gudang.baca().chat, c = lama ?? { id: idBaru(), key: kunciBaru(), nama, dibaca: '' };
    /* Disimpan sebelum dikirim, jadi kalau sinyalnya putus di tengah, chatnya tetap bisa dibuka lagi. */
    if (!lama) gudang.ubah({ chat: c });
    const h = await toko.kirimChat({ id: c.id, key: c.key, name: c.nama || nama, message_id: nomor, text: teks });
    if (h.ok) { aturIsi(h.data); aturId(c.id); return true; }
    if (!lama && h.galat.kode !== 'jaringan') gudang.ubah({ chat: undefined });
    ingatkan(Object.values(h.galat.isian)[0] ?? h.galat.pesan);
    return false;
  };
  return { isi, baru, putus, mulai: !!id, kirim };
}

/** Kotak tulisnya selalu nempel di bawah panel, sebanyak apa pun obrolannya. */
export function Chat({ isi, putus, mulai, kirim, toko, nama, buka, onBuka }: ReturnType<typeof useChat> & { toko: string; nama: string; buka: boolean; onBuka: (buka: boolean) => void }) {
  const [teks, aturTeks] = useState('');
  /* Selama belum diketik, namanya ikut yang dipakai waktu pesan. */
  const [ketik, aturAku] = useState<string | null>(null);
  const aku = ketik ?? nama;
  const [sibuk, aturSibuk] = useState(false);
  const nomor = useRef('');
  const pesan = isi?.messages ?? [];
  return (
    <Panel buka={buka} onBuka={onBuka} judul={`Chat ${toko}`} kaki={<div className="grid gap-2">
      {putus && <p role="status" className="text-center text-base">Lagi disambungin lagi.</p>}
      {isi?.blocked ? <p className="rounded-3xl bg-krem px-5 py-4">Tokonya nutup chat ini. Hubungi lewat cara lain, ya.</p>
        : <KetikPesan label="Tulis pesan" contoh="Tulis pesan" alas="bg-abu" maks={1000} nilai={teks} sibuk={sibuk} onUbah={(t) => { aturTeks(t); nomor.current = ''; }} onKirim={async () => {
          if (!mulai && !aku.trim()) { ingatkan('Isi dulu namamu.'); return; }
          nomor.current ||= idBaru(); aturSibuk(true);
          const jadi = await kirim(teks.trim(), aku.trim(), nomor.current);
          aturSibuk(false);
          if (jadi) { aturTeks(''); nomor.current = ''; }
        }} />}
      <p className="text-center text-base text-sekunder">Jangan kirim kata sandi atau kode OTP di sini.</p>
    </div>}>
      <div className="grid gap-3">
        {!mulai && <><p className="text-sekunder">Tulis pertanyaanmu, nanti {toko} yang jawab. Balasannya muncul di sini selama halamannya kebuka.</p><Isian label="Namamu" maxLength={40} autoComplete="given-name" value={aku} onChange={(e) => aturAku(e.target.value)} /></>}
        {pesan.map((m, n) => {
          const hari = formatHari(m.at), beda = n === 0 || formatHari(pesan[n - 1]!.at) !== hari;
          return <div key={m.id} className="grid gap-3">{beda && <p className="pt-2 text-center text-base text-sekunder">{hari}</p>}<Gelembung dari={m.from === 'buyer' ? 'kamu' : 'kami'}><span className="whitespace-pre-line">{m.text}</span><span className={m.from === 'buyer' ? 'block pt-1 text-right text-[0.9375rem] text-white/85' : 'block pt-1 text-[0.9375rem] text-sekunder'}>{formatJam(m.at)}</span></Gelembung></div>;
        })}
        <UjungObrolan kunci={pesan.at(-1)?.id ?? ''} milikku={pesan.at(-1)?.from === 'buyer'} />
      </div>
    </Panel>
  );
}
