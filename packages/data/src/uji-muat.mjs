// Supaya Node bisa membaca impor tanpa akhiran .ts, seperti yang dilakukan Next.js.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({
  resolve(s, c, n) {
    if (s.startsWith('.') && !/\.\w+$/.test(s)) { const u = new URL(`${s}.ts`, c.parentURL); if (existsSync(fileURLToPath(u))) return n(u.href, c); }
    return n(s, c);
  },
});
