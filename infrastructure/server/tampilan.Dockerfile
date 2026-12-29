# Situs, dashboard, dan admin. APLIKASI memilih yang mana. Alamat ditanam waktu dibuat, jadi hasil percobaan tidak bisa dipakai di produksi.
FROM node:24.24.0-slim AS buat
RUN npm install -g pnpm@12.30.1
WORKDIR /kode
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/dashboard/package.json apps/dashboard/
COPY apps/admin/package.json apps/admin/
COPY apps/mobile/package.json apps/mobile/
COPY packages/data/package.json packages/data/
COPY packages/ui/package.json packages/ui/
# Skrip bawaan paket luar tidak dijalankan.
RUN pnpm install --frozen-lockfile --ignore-scripts --filter web... --filter dashboard... --filter admin...
COPY tsconfig.base.json ./
COPY contracts contracts
COPY infrastructure/server/buang-bawaan.mjs ./
COPY packages packages
COPY apps/web apps/web
COPY apps/dashboard apps/dashboard
COPY apps/admin apps/admin
ARG APLIKASI
ARG NEXT_PUBLIC_ALAMAT_WEB
ARG NEXT_PUBLIC_ALAMAT_DASHBOARD
ARG NEXT_PUBLIC_ALAMAT_ADMIN
ARG NEXT_PUBLIC_ALAMAT_API
ARG NEXT_PUBLIC_ALAMAT_API_ADMIN
ARG NEXT_PUBLIC_ALAMAT_CONTOH
ARG NEXT_PUBLIC_TOKO_DOMAIN
# contoh cuma buat usaha contoh pengunjung
ARG SUMBER=server
ENV NEXT_PUBLIC_SUMBER=$SUMBER NEXT_TELEMETRY_DISABLED=1 KEMASAN=1
RUN test -n "$NEXT_PUBLIC_ALAMAT_API" && cd "apps/$APLIKASI" && node node_modules/next/dist/bin/next build \
  && mkdir -p /hasil && cp -r .next/standalone/. /hasil/ && cp -r .next/static "/hasil/apps/$APLIKASI/.next/static" \
  && node /kode/buang-bawaan.mjs "/hasil/apps/$APLIKASI/.next" \
  && printf 'import("./apps/%s/server.js");\n' "$APLIKASI" > /hasil/mulai.cjs

FROM node:24.24.0-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=buat --chown=node:node /hasil ./
USER node
CMD ["node", "mulai.cjs"]
