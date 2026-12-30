const { existsSync } = require('node:fs');
const { join } = require('node:path');

/* Isinya tetap di app.json. Berkas dari Firebase nggak ikut Git, jadi yang belum punya tetap bisa membangun aplikasinya, cuma tanpa kabar ke layar HP. */
const berkas = './google-services.json';
module.exports = ({ config }) => (existsSync(join(__dirname, berkas)) ? { ...config, android: { ...config.android, googleServicesFile: berkas } } : config);
