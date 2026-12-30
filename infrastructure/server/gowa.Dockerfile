# Penghubung WA. Cuma programnya yang diambil dari kemasan resmi, tanpa alat gambar, suara, dan video.
# Kalau versinya diganti, ganti juga nama kemasannya di compose.yaml.
FROM ghcr.io/aldinokemal/go-whatsapp-web-multidevice:v10.11.1@sha256:e2e179b4b61dc039a395a72b415173db6dc5e5f6492ebf47c26b2162542718d5 AS asal

FROM alpine:3.25.1
RUN apk add --no-cache ca-certificates tzdata sqlite && adduser -D -u 10002 gowa && install -d -o gowa -g gowa -m 700 /data /data/storages /data/statics
COPY --from=asal --chmod=755 /app/whatsapp /usr/local/bin/gowa
COPY --chmod=755 infrastructure/server/gowa.sh /gowa.sh
USER gowa
WORKDIR /data
CMD ["/gowa.sh"]
