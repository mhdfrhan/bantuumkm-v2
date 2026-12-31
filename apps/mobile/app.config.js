const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { withAppBuildGradle } = require('expo/config-plugins');

/* Isinya tetap di app.json. Berkas dari Firebase nggak ikut Git, jadi yang belum punya tetap bisa membangun aplikasinya, cuma tanpa kabar ke layar HP. */
const berkas = './google-services.json';

/**
 * Tanda tangan rilis. Tempat kunci dan sandinya cuma dibaca dari lingkungan waktu membangun, nggak pernah ditulis ke berkas.
 * Kalau salah satunya kosong, pembangunannya berhenti. Nggak pernah diam-diam balik ke kunci percobaan.
 */
const TANDA = `        rilis {
            def perlu = { n -> def x = System.getenv(n); if (!x) throw new GradleException("Kunci rilis belum lengkap: " + n); x }
            storeFile file(perlu("BANTU_KUNCI"))
            storePassword perlu("BANTU_KUNCI_SANDI")
            keyAlias "unggah"
            keyPassword perlu("BANTU_KUNCI_SANDI")
        }
`;
const denganTandaRilis = (config) => withAppBuildGradle(config, (c) => {
  const isi = c.modResults.contents.replace(/\r\n/g, '\n').replace(/( {4}signingConfigs \{\n)/, (x) => x + TANDA).replace(/(\n {8}release \{[\s\S]*?signingConfig )signingConfigs\.debug/, '$1signingConfigs.rilis');
  if (!isi.includes(TANDA) || !/\n {8}release \{[^}]*?signingConfig signingConfigs\.rilis/.test(isi)) throw new Error('Susunan build.gradle berubah, tanda tangan rilisnya belum terpasang.');
  c.modResults.contents = isi;
  return c;
});

module.exports = ({ config }) => {
  const rilis = !!process.env.BANTU_RILIS, nomor = Number(process.env.BANTU_NOMOR ?? 1);
  if (!Number.isInteger(nomor) || nomor < 1 || (rilis && !process.env.BANTU_NOMOR)) throw new Error('BANTU_NOMOR harus angka bulat.');
  const jadi = { ...config, android: { ...config.android, versionCode: nomor, ...(existsSync(join(__dirname, berkas)) && { googleServicesFile: berkas }) } };
  if (!rilis) return jadi;
  if (!jadi.android.googleServicesFile) throw new Error('google-services.json belum ada, notifikasinya bakal mati.');
  return denganTandaRilis(jadi);
};
