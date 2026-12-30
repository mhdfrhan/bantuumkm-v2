import type { Metadata } from 'next';
import { Sampul } from '@/komponen/sampul';

export const metadata: Metadata = { title: 'Lisensi', description: 'Karya orang lain yang dipakai BantuUMKM, beserta lisensinya.' };

/** Teks aslinya, jangan diterjemahkan atau diringkas. Salinan utuhnya di packages/data/LISENSI-OPENCV.txt. */
const OPENCV = [
  'By downloading, copying, installing or using the software you agree to this license. If you do not agree to this license, do not download, install, copy or use the software.',
  'License Agreement\nFor Open Source Computer Vision Library\n(3-clause BSD License)',
  'Copyright (C) 2000-2020, Intel Corporation, all rights reserved.\nCopyright (C) 2009-2011, Willow Garage Inc., all rights reserved.\nCopyright (C) 2009-2016, NVIDIA Corporation, all rights reserved.\nCopyright (C) 2010-2013, Advanced Micro Devices, Inc., all rights reserved.\nCopyright (C) 2015-2016, OpenCV Foundation, all rights reserved.\nCopyright (C) 2015-2016, Itseez Inc., all rights reserved.\nCopyright (C) 2019-2020, Xperience AI, all rights reserved.\nThird party copyrights are property of their respective owners.',
  'Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:',
  '* Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.',
  '* Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.',
  '* Neither the names of the copyright holders nor the names of the contributors may be used to endorse or promote products derived from this software without specific prior written permission.',
  'This software is provided by the copyright holders and contributors "as is" and any express or implied warranties, including, but not limited to, the implied warranties of merchantability and fitness for a particular purpose are disclaimed. In no event shall copyright holders or contributors be liable for any direct, indirect, incidental, special, exemplary, or consequential damages (including, but not limited to, procurement of substitute goods or services; loss of use, data, or profits; or business interruption) however caused and on any theory of liability, whether in contract, strict liability, or tort (including negligence or otherwise) arising in any way out of the use of this software, even if advised of the possibility of such damage.',
];

export default function Lisensi() {
  return (
    <>
      <Sampul judul="Lisensi">Karya orang lain yang ikut kami pakai, dan aturan pakainya.</Sampul>
      <div className="isi">
        <div className="naskah">
          <section aria-labelledby="l-opencv">
            <h2 id="l-opencv">OpenCV</h2>
            <p>Pola buat ngecek ada wajah di foto absen diringkas dari berkas milik OpenCV. Teks di bawah ini lisensi aslinya.</p>
            <div lang="en">{OPENCV.map((x) => <p key={x} className="whitespace-pre-line">{x}</p>)}</div>
          </section>
          <section aria-labelledby="l-huruf">
            <h2 id="l-huruf">Huruf</h2>
            <p>Plus Jakarta Sans, Onest, Bricolage Grotesque, Fraunces, dan Funnel Display dipakai dengan <a className="font-bold underline underline-offset-4" href="https://scripts.sil.org/OFL" target="_blank" rel="noopener">SIL Open Font License 1.1</a>.</p>
          </section>
        </div>
      </div>
    </>
  );
}
