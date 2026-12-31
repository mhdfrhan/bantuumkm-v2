import type { Metadata } from 'next';
import { KET_OPENCV, LISENSI_HURUF, LISENSI_OPENCV } from '@bantu/data/lisensi';
import { Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Lisensi', description: 'Karya orang lain yang dipakai BantuUMKM, beserta lisensinya.' };

export default function Lisensi() {
  return (
    <>
      <Sampul judul="Lisensi">Karya orang lain yang ikut kami pakai, dan aturan pakainya.</Sampul>
      <div className="isi">
        <div className="naskah">
          <section aria-labelledby="l-opencv">
            <h2 id="l-opencv">OpenCV</h2>
            <p>{KET_OPENCV}</p>
            <div lang="en">{LISENSI_OPENCV.map((x) => <p key={x} className="whitespace-pre-line">{x}</p>)}</div>
          </section>
          <section aria-labelledby="l-huruf">
            <h2 id="l-huruf">Huruf</h2>
            <p>Plus Jakarta Sans, Onest, Bricolage Grotesque, Fraunces, dan Funnel Display dipakai dengan <a className="font-bold underline underline-offset-4" href={LISENSI_HURUF} target="_blank" rel="noopener">SIL Open Font License 1.1</a>.</p>
          </section>
        </div>
      </div>
    </>
  );
}
