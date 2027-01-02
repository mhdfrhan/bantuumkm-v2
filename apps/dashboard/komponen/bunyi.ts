/* Bunyi pemindai, supaya kasir tahu hasilnya tanpa melihat layar. Dibuat di tempat, jadi nggak ada berkas suara yang diunduh. */
let alat: AudioContext | undefined;
export function bunyi(benar: boolean) {
  try {
    alat ??= new AudioContext();
    void alat.resume();
    const nada = alat.createOscillator(), keras = alat.createGain(), t = alat.currentTime, lama = benar ? 0.12 : 0.2;
    nada.type = benar ? 'sine' : 'sawtooth';
    nada.frequency.setValueAtTime(benar ? 880 : 220, t);
    nada.frequency.exponentialRampToValueAtTime(benar ? 1760 : 140, t + lama);
    keras.gain.setValueAtTime(0.14, t);
    keras.gain.exponentialRampToValueAtTime(0.001, t + lama);
    nada.connect(keras).connect(alat.destination);
    nada.start(t); nada.stop(t + lama);
  } catch { /* Browsernya belum mengizinkan suara. Tulisannya tetap muncul. */ }
}
