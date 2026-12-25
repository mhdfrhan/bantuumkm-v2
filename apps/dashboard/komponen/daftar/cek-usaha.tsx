'use client';
import { useState, type FormEvent } from 'react';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from '@bantu/ui/components/button';
import { Gambar } from '@bantu/ui/components/gambar';
import { Isian } from '@bantu/ui/components/isian';
import { Switch } from '@bantu/ui/components/switch';
import { cn } from '@bantu/ui/lib/utils';
import { urut } from '@bantu/ui/lib/urut';
import { cariAlur, menuAlur, modulAlur } from '@bantu/data/alur';
import { cariModul, cariPola, cariSub, modulAktif, peta } from '@bantu/data/peta';
import type { IsianUsaha, TingkatGudang } from '@bantu/data/tipe';
import { Ikon } from '@/komponen/ikon';
import { temaPola } from '@/komponen/tema';
import type { Pengajuan } from './pendaftaran';

const GUDANG: Record<TingkatGudang, string> = { tanpa_stok: 'Usahamu nggak wajib catat stok, jadi menunya lebih ringkas.', stok_di_tempat: 'Stoknya dicatat di tempat usahamu langsung.' };
/** Usaha yang masih diajukan memakai susunan pola sementaranya. */
export const subDipakai = (u: IsianUsaha, p: Pengajuan | null) => cariSub(u.subkategori) ?? (p ? { nama: p.nama_usulan, pola: p.pola_sementara, gudang: 'stok_di_tempat' as const, modul_tambahan: [] as string[], modul_opsional: [] as string[], perhatian: null } : null);

export function CekUsaha({ usaha, pengajuan, onUbah, onGanti, onCara, onLanjut }: { usaha: IsianUsaha; pengajuan: Pengajuan | null; onUbah: (u: IsianUsaha) => void; onGanti: () => void; onCara?: () => void; onLanjut: () => void }) {
  const [salah, aturSalah] = useState<string>();
  const sub = subDipakai(usaha, pengajuan);
  if (!sub) return null;
  const tema = temaPola(sub.pola);
  const alur = (usaha.alur ?? []).flatMap((k) => cariAlur(k) ?? []);
  const dariAlur = modulAlur(alur);
  const aktif = modulAktif(sub, [...usaha.modul_tambahan, ...dariAlur]);
  const pola = cariPola(sub.pola);
  /* Cuma tiga pertanyaan. Sisanya bisa dinyalakan kapan saja di menu Fitur. */
  const tanya = pola.tanya.filter((t) => sub.modul_opsional.includes(t.modul) && !dariAlur.includes(t.modul));
  const khusus = aktif.filter((m) => !peta.modul_inti.includes(m));
  const cabang = usaha.jumlah_cabang ?? 1;
  const ubah = (isi: Partial<IsianUsaha>) => onUbah({ ...usaha, ...isi });
  function kirim(e: FormEvent) {
    e.preventDefault();
    if (usaha.nama_usaha?.trim()) onLanjut();
    else { aturSalah('Nama usahanya belum diisi.'); document.getElementsByName('nama_usaha')[0]?.focus(); }
  }
  return (
    <form onSubmit={kirim} noValidate className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <section className={cn('flex animate-naik flex-col rounded-[2rem] p-7 sm:p-9 lg:sticky lg:top-6 lg:self-start', tema.alas)}>
        <h1 className="text-[clamp(2rem,4vw,3rem)] leading-[1.08] font-extrabold tracking-[-0.045em]">Udah pas belum?</h1>
        <div className="relative my-6 grid h-52 place-items-center" aria-hidden>
          <Gambar nama={tema.gambar} segera className="h-52 w-auto animate-lompat" /><Gambar nama={tema.teman} kecil segera className="absolute right-[4%] bottom-0 h-24 w-auto rotate-8 animate-lompat" style={urut(4)} />
        </div>
        <p className="text-2xl font-extrabold tracking-[-0.03em]">{sub.nama}</p>
        <p className="pt-1">{pengajuan ? `Lagi diajukan. Sementara pakai menu “${cariPola(sub.pola).nama}”.` : GUDANG[sub.gudang]}</p>
        {sub.perhatian && <p className="mt-4 rounded-2xl bg-white p-4 text-base">{sub.perhatian}</p>}
        {onCara && <div className="mt-4 grid gap-1 rounded-2xl bg-white p-4 text-base"><span className="text-sekunder">Cara jalannya</span>{alur.map((a) => <b key={a.kunci}>{a.nama}</b>)}</div>}
        <div className="flex flex-wrap gap-2 pt-5">{onCara && <Button variant="putih" onClick={onCara} type="button">Ganti caranya</Button>}<Button variant="putih" onClick={onGanti} type="button">Ganti jenis usaha</Button></div>
      </section>
      <div className="grid gap-9 py-3 lg:px-6">
        <div className="grid animate-naik gap-5" style={urut(1)}>
          <Isian label="Nama usaha" name="nama_usaha" autoComplete="organization" maxLength={80} value={usaha.nama_usaha ?? ''} onChange={(e) => { ubah({ nama_usaha: e.target.value }); aturSalah(undefined); }} placeholder="Misalnya: Toko Bu Sari" salah={salah} />
          <Isian label="Kota" opsional maxLength={60} value={usaha.kota ?? ''} onChange={(e) => ubah({ kota: e.target.value || null })} placeholder="Misalnya: Pekanbaru" />
          <div role="group" aria-label="Jumlah cabang" className="flex items-center justify-between gap-4">
            <span className="font-bold">Ada berapa cabang?</span>
            <span className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="icon" className="size-12" aria-label="Kurangi" disabled={cabang <= 1} onClick={() => ubah({ jumlah_cabang: cabang - 1 })}><MinusIcon /></Button>
              <output key={cabang} className="w-12 animate-lompat text-center text-2xl font-extrabold tabular-nums">{cabang}</output>
              <Button type="button" variant="secondary" size="icon" className="size-12" aria-label="Tambah" disabled={cabang >= 50} onClick={() => ubah({ jumlah_cabang: cabang + 1 })}><PlusIcon /></Button>
            </span>
          </div>
        </div>
        {tanya.length > 0 && (
          <fieldset className="animate-naik" style={urut(2)}>
            <legend className="text-2xl font-extrabold tracking-[-0.03em]">Biasanya gimana?</legend>
            <ul className="mt-4 grid gap-2">
              {tanya.map(({ modul: k, teks }) => {
                const m = cariModul(k)!;
                const dariLain = !usaha.modul_tambahan.includes(k) && aktif.includes(k);
                return (
                  <li key={k}><label className="flex min-h-16 cursor-pointer items-center justify-between gap-5 rounded-3xl bg-abu px-5 py-3.5 transition-colors has-data-checked:bg-mint"><span className="grid"><b>{teks}</b><span className="text-base text-sekunder">{dariLain ? 'Ikut nyala karena dibutuhin menu lain.' : m.nama}</span></span>
                    <Switch checked={aktif.includes(k)} disabled={dariLain} onCheckedChange={(v) => ubah({ modul_tambahan: v ? [...usaha.modul_tambahan, k] : usaha.modul_tambahan.filter((x) => x !== k) })} /></label></li>
                );
              })}
            </ul>
            <p className="pt-3 text-base text-sekunder">Belum yakin? Lewati aja. Bisa dinyalain nanti di menu Fitur.</p>
          </fieldset>
        )}
        <section className="animate-naik" style={urut(3)}>
          <h2 className="text-2xl font-extrabold tracking-[-0.03em]">Ini yang bakal kamu lihat</h2>
          <ul className="mt-4 grid grid-cols-5 rounded-[1.75rem] bg-abu p-1.5" aria-label="Menu bawah">{[{ label: 'Beranda', modul: 'ringkasan' }, ...menuAlur(pola, alur), { label: 'Lainnya', modul: 'fitur' }].map((x, n) => <li key={x.label} style={urut(n)} className={cn('grid min-h-[60px] min-w-0 animate-lompat place-content-center justify-items-center gap-0.5 rounded-2xl text-center text-[0.8125rem] leading-[1.05] font-bold', n === 0 && 'bg-hijau text-white')}><Ikon modul={x.modul} className="size-6" />{x.label}</li>)}</ul>
          <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">{khusus.map((m, n) => <li key={m} style={urut(n)} className="flex animate-samping items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-terang"><CheckIcon className="size-4" strokeWidth={3.5} aria-hidden /></span><span className="leading-snug"><b className="block">{cariModul(m)!.nama}</b><span className="text-base text-sekunder">{cariModul(m)!.guna}</span></span></li>)}</ul>
          <p className="pt-5 text-sekunder">Ditambah {peta.modul_inti.length} menu dasar, kayak transaksi, pengeluaran, laporan, dan karyawan.</p>
        </section>
        <Button type="submit" size="lg" className="w-full sm:w-auto sm:justify-self-start">Lanjut bikin akun</Button>
      </div>
    </form>
  );
}
