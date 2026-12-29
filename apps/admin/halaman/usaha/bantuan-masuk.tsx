'use client';
import { useState } from 'react';
import { CopyIcon } from 'lucide-react';
import { kapan } from '@bantu/data/waktu';
import type { Hasil } from '@bantu/data/tipe';
import type { BantuanMasuk, KeadaanBantuan, KodeBantuan } from '@bantu/data/tipe-admin';
import { Button } from '@bantu/ui/components/button';
import { Isian, IsianPanjang } from '@bantu/ui/components/isian';
import { ingatkan, kabari } from '@bantu/ui/components/kabar';
import { Panel } from '@bantu/ui/components/panel';
import { Formulir, TombolYakin } from '@/komponen/alat';
import { layanan } from '@/komponen/layanan';
import { Ambil, useAdmin, useAmbil } from '@/komponen/ruang';

const JALAN = new Set<KeadaanBantuan>(['menunggu', 'jeda', 'siap']);
/** Yang udah selesai cukup satu kalimat. */
const AKHIR: Partial<Record<KeadaanBantuan, string>> = {
  lewat: 'Permintaan terakhir lewat waktunya', dipakai: 'Kode terakhir udah dipakai pemiliknya', ditolak: 'Permintaan terakhir ditolak sama pemiliknya', nggak_disetujui: 'Permintaan terakhir nggak disetujui',
  batal: 'Permintaan terakhir dibatalin', ganti_nomor: 'Permintaan terakhir batal karena nomornya diganti', udah_masuk: 'Permintaan terakhir batal karena pemiliknya udah bisa masuk sendiri',
};
const ketJalan = (x: BantuanMasuk) => {
  if (x.keadaan === 'jeda') return `Timnya cuma kamu, jadi ada jeda sehari biar pemilik aslinya sempat nolak. Kodenya bisa dibuat ${kapan(x.siap!).toLowerCase()}.`;
  if (x.keadaan === 'menunggu') return x.punyaku ? 'Nunggu disetujui orang lain di tim. Pemiliknya udah dikabari.' : 'Cek lagi alasannya. Kalau ragu, tolak aja.';
  return `Kodenya boleh dibuat sampai ${kapan(x.sampai).toLowerCase()}. Bacain langsung ke orangnya, jangan ditaruh di grup.`;
};

/** Jalan terakhir buat pemilik yang nggak bisa lewat WA atau email. Aturan dan waktunya dijaga server, di sini cuma tampilannya. */
export function BantuanMasukPemilik({ id }: { id: string }) {
  /* Dibungkus, karena data kosong artinya masih dimuat. */
  const dari = useAmbil(`bantuan-masuk-${id}`, async (): Promise<Hasil<{ x: BantuanMasuk | null }>> => { const h = await layanan.bantuanMasuk(id); return h.ok ? { ok: true, data: { x: h.data } } : h; });
  const { jalankan } = useAdmin();
  const [minta, aturMinta] = useState(false);
  const [kode, aturKode] = useState<KodeBantuan | null>(null);
  const [sibuk, aturSibuk] = useState(false);
  const putuskan = async (ya: boolean, teks: string) => { aturSibuk(true); const h = await jalankan(() => layanan.putuskanBantuanMasuk(id, ya)); aturSibuk(false); if (h.ok) kabari(teks); else ingatkan(h.galat.pesan); dari.ulang(); };
  const bikin = async () => { aturSibuk(true); const h = await jalankan(() => layanan.kodeBantuanMasuk(id)); aturSibuk(false); if (h.ok) aturKode(h.data); else ingatkan(h.galat.pesan); dari.ulang(); };
  const salin = () => void navigator.clipboard.writeText(kode!.kode).then(() => kabari('Kodenya udah disalin'), () => ingatkan('Belum bisa disalin. Pilih tulisannya, terus salin manual.'));
  return (
    <section aria-label="Bantu bikin kata sandi baru" className="grid gap-3 rounded-3xl bg-abu p-5">
      <h3 className="text-lg font-extrabold tracking-[-0.02em]">Pemiliknya lupa kata sandi</h3>
      <Ambil dari={dari}>{({ x }) => (x && JALAN.has(x.keadaan) ? <>
        <p>{ketJalan(x)}</p>
        <dl className="grid gap-1 text-base"><div><dt className="inline text-sekunder">Diminta </dt><dd className="inline font-bold">{x.oleh}, {kapan(x.diminta).toLowerCase()}</dd></div><div><dt className="inline text-sekunder">Alasannya </dt><dd className="inline font-bold break-words">{x.alasan}</dd></div>{x.disetujui && <div><dt className="inline text-sekunder">Disetujui </dt><dd className="inline font-bold">{x.disetujui}</dd></div>}</dl>
        {x.keadaan === 'siap' && <Button disabled={sibuk} onClick={() => void bikin()}>{x.kode_sampai ? 'Buat kode baru' : 'Buat kodenya'}</Button>}
        {x.keadaan !== 'siap' && !x.punyaku && <Button disabled={sibuk} onClick={() => void putuskan(true, 'Udah disetujui')}>Setujui</Button>}
        <TombolYakin teks={x.punyaku ? 'Batalin permintaannya' : 'Tolak'} yakin="Yakin? Tekan lagi" disabled={sibuk} onYakin={() => putuskan(false, x.punyaku ? 'Permintaannya dibatalin' : 'Permintaannya ditolak')} />
      </> : <>
        <p className="text-sekunder">Kalau WA dan email dua-duanya nggak bisa, kasih kode sekali pakai. Dia bikin sendiri kata sandinya.</p>
        {x && <p className="text-base text-sekunder">{AKHIR[x.keadaan]}, {kapan(x.selesai ?? x.sampai).toLowerCase()}.</p>}
        <Button variant="secondary" onClick={() => aturMinta(true)}>Minta bantuan masuk</Button>
      </>)}</Ambil>
      <Panel buka={minta} onBuka={aturMinta} tengah judul="Pastiin dulu orangnya" ket="Penipu suka ngaku jadi pemilik. Telepon nomor yang tercatat, atau minta video call di tokonya. HP-nya hilang? Keluarin dulu semua perangkatnya.">
        <Formulir tombol="Minta bantuan masuk" kirim={(d) => layanan.mintaBantuanMasuk(id, d('alasan'))} onBeres={() => { aturMinta(false); kabari('Udah dicatat, dan pemiliknya dikabari'); dari.ulang(); }}>{(s) => <IsianPanjang label="Gimana kamu mastiinnya?" name="alasan" maxLength={200} salah={s.alasan} />}</Formulir>
      </Panel>
      <Panel buka={!!kode} onBuka={() => aturKode(null)} tengah judul="Bacain kode ini" ket="Suruh dia buka Lupa kata sandi, tekan Cara lain, terus Punya kode dari tim.">{kode && <div className="grid gap-4">
        <Isian label="Kode sekali pakai" readOnly value={kode.kode} onFocus={(e) => e.target.select()} bantu={`Berlaku sampai ${kapan(kode.sampai).toLowerCase()}. Cuma tampil sekarang.`} />
        <Button type="button" onClick={salin}><CopyIcon />Salin kode</Button>
      </div>}</Panel>
    </section>
  );
}
