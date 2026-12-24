# 0001 · Aplikasi dipisah menurut alamat
Tanggal: 22 Des 2026. Diputuskan pemilik.

## Konteks
Halaman publik awalnya HTML statis. Pemilik meminta langsung memakai stack yang direncanakan dan memisahkan setiap bagian.

## Pilihan
| Folder | Alamat contoh | Untuk siapa | Port lokal |
|---|---|---|---|
| `apps/web` | bantuumkm.co.id | Calon pelanggan | 3000 |
| `apps/dashboard` | app.bantuumkm.co.id | Pemilik dan karyawan, termasuk daftar dan masuk | 3001 |
| `apps/admin` | admin.bantuumkm.co.id | Tim BantuUMKM | 3002 |
| `apps/api` | api.bantuumkm.co.id | Backend Go | 8080 |
| `apps/mobile` | Aplikasi Android | Kasir, dibuat nanti | |

- Next.js, TypeScript, Tailwind CSS, dan shadcn/ui dengan pnpm workspace sesuai [05](../blueprint-v2/docs/05-arsitektur.md).
- `packages/ui` berisi komponen, warna, dan gerak bersama. `packages/data` berisi peta usaha, bentuk data, pengaturan, dan data contoh.
- Tailwind untuk komponen dan tata letak dashboard. Susunan khusus halaman publik memakai CSS biasa dengan token yang sama, karena gerak dan bentuknya hanya dipakai sekali.
- TypeScript memakai seri 6 sampai pemeriksaan tipe Next.js terbukti jalan dengan seri 7.

## Konsekuensi
Tiap aplikasi dibangun dan dipasang sendiri. Sesi tidak dibagi antar alamat. Cookie dashboard hanya berlaku di alamat dashboard, sesuai [04](../blueprint-v2/docs/04-keamanan.md).

## Cara membatalkan
HTML lama ada di `pratinjau/halaman-publik` sampai pemilik menyetujui versi baru.
