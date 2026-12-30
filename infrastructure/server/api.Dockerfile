# Server API, server admin, dan perintah pemasangannya. Alat uji (seed, pay, mail, ai-lokal) sengaja tidak ikut.
FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS buat
WORKDIR /kode
COPY apps/api/go.mod apps/api/go.sum ./
RUN go mod download && go mod verify
COPY apps/api ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /hasil/ ./cmd/api ./cmd/admin ./cmd/setup ./cmd/migrate ./cmd/backup ./cmd/industry ./cmd/photos ./cmd/push

FROM alpine:3.25.1
RUN apk add --no-cache ca-certificates tzdata && adduser -D -u 10001 bantu && install -d -o bantu -g bantu -m 700 /cadangan
COPY --from=buat /hasil/ /usr/local/bin/
COPY infrastructure/db/roles.sql /roles.sql
USER bantu
CMD ["api"]
